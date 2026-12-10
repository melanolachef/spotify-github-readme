import type {
  SpotifyCredentials,
  SpotifyCurrentlyPlayingResponse,
  SpotifyEpisode,
  SpotifyImage,
  SpotifyRecentlyPlayedResponse,
  SpotifyTokenResponse,
  SpotifyTrack,
  TrackData,
} from './types.js';

const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token';
const SPOTIFY_CURRENTLY_PLAYING_URL =
  'https://api.spotify.com/v1/me/player/currently-playing?additional_types=track,episode';
const SPOTIFY_RECENTLY_PLAYED_URL =
  'https://api.spotify.com/v1/me/player/recently-played?limit=1';

const API_TIMEOUT_MS = 4000;
const IMAGE_TIMEOUT_MS = 3000;
const TOKEN_REFRESH_BUFFER_MS = 60_000;
const MAX_COVER_CACHE_ENTRIES = 25;
const MAX_COVER_BYTES = 512 * 1024; // 512 KB de segurança para manter o SVG leve no Camo

interface CachedToken {
  accessToken: string;
  expiresAt: number;
}

let cachedToken: CachedToken | null = null;
const coverCache = new Map<string, string>();

export class SpotifyApiError extends Error {
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'SpotifyApiError';
    this.status = status;
  }
}

export function getSpotifyCredentialsFromEnv(): SpotifyCredentials {
  const clientId = process.env.SPOTIFY_CLIENT_ID?.trim();
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET?.trim();
  const refreshToken = process.env.SPOTIFY_REFRESH_TOKEN?.trim();

  if (!clientId || !clientSecret || !refreshToken) {
    throw new SpotifyApiError('Missing Spotify environment variables');
  }

  return { clientId, clientSecret, refreshToken };
}

async function fetchAccessToken(
  credentials: SpotifyCredentials,
  forceRefresh = false,
): Promise<string> {
  const now = Date.now();
  if (!forceRefresh && cachedToken && cachedToken.expiresAt - TOKEN_REFRESH_BUFFER_MS > now) {
    return cachedToken.accessToken;
  }

  const basicAuth = Buffer.from(`${credentials.clientId}:${credentials.clientSecret}`).toString(
    'base64',
  );

  const response = await fetch(SPOTIFY_TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: credentials.refreshToken,
    }),
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
  });

  if (!response.ok) {
    cachedToken = null;
    throw new SpotifyApiError(`Spotify token exchange failed (${response.status})`, response.status);
  }

  const data = (await response.json()) as SpotifyTokenResponse;
  if (!data.access_token) {
    cachedToken = null;
    throw new SpotifyApiError('Spotify token response missing access_token');
  }

  cachedToken = {
    accessToken: data.access_token,
    expiresAt: now + Math.max(data.expires_in, 60) * 1000,
  };

  return cachedToken.accessToken;
}

async function spotifyFetch(
  url: string,
  credentials: SpotifyCredentials,
  retryOnUnauthorized = true,
): Promise<Response> {
  const accessToken = await fetchAccessToken(credentials, false);
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
  });

  if (response.status === 401 && retryOnUnauthorized) {
    cachedToken = null;
    const freshToken = await fetchAccessToken(credentials, true);
    return fetch(url, {
      headers: {
        Authorization: `Bearer ${freshToken}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
    });
  }

  return response;
}

/**
 * Seleciona a menor capa com largura >= 160px (tipicamente 300x300 no Spotify)
 * para manter alta nitidez em telas Retina sem inflar o Base64 do SVG.
 */
function selectOptimalImageUrl(images: readonly SpotifyImage[] | undefined): string | null {
  if (!images || images.length === 0) {
    return null;
  }

  const sortedAscending = [...images].sort(
    (a, b) => (a.width ?? Number.MAX_SAFE_INTEGER) - (b.width ?? Number.MAX_SAFE_INTEGER),
  );

  const preferred = sortedAscending.find((img) => (img.width ?? 0) >= 160);
  return preferred?.url ?? images[0]?.url ?? null;
}

function setCoverCache(url: string, dataUri: string): void {
  if (coverCache.size >= MAX_COVER_CACHE_ENTRIES) {
    const oldestKey = coverCache.keys().next().value;
    if (oldestKey) {
      coverCache.delete(oldestKey);
    }
  }
  coverCache.set(url, dataUri);
}

/**
 * Baixa a capa do álbum e converte para Data URI Base64.
 * Obrigatório porque o proxy Camo do GitHub bloqueia URLs externas em <image>.
 */
async function fetchCoverAsDataUri(imageUrl: string | null): Promise<string | null> {
  if (!imageUrl) {
    return null;
  }

  const cached = coverCache.get(imageUrl);
  if (cached) {
    return cached;
  }

  try {
    const response = await fetch(imageUrl, {
      signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS),
    });

    if (!response.ok) {
      return null;
    }

    const rawContentType = response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
    const contentType =
      rawContentType && /^image\/(?:jpeg|jpg|png|webp|gif)$/.test(rawContentType)
        ? rawContentType
        : 'image/jpeg';

    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.byteLength === 0 || buffer.byteLength > MAX_COVER_BYTES) {
      return null;
    }

    const dataUri = `data:${contentType};base64,${buffer.toString('base64')}`;
    setCoverCache(imageUrl, dataUri);
    return dataUri;
  } catch {
    return null;
  }
}

function isEpisode(item: SpotifyTrack | SpotifyEpisode): item is SpotifyEpisode {
  return 'show' in item;
}

async function fetchRecentlyPlayed(credentials: SpotifyCredentials): Promise<TrackData> {
  const response = await spotifyFetch(SPOTIFY_RECENTLY_PLAYED_URL, credentials);

  if (response.status === 204) {
    return createOfflineTrack();
  }

  if (!response.ok) {
    throw new SpotifyApiError(
      `Spotify recently-played failed (${response.status})`,
      response.status,
    );
  }

  const data = (await response.json()) as SpotifyRecentlyPlayedResponse;
  const recent = data.items[0];
  if (!recent?.track) {
    return createOfflineTrack();
  }

  const { track, played_at: playedAt } = recent;
  const coverUrl = selectOptimalImageUrl(track.album.images);
  const coverDataUri = await fetchCoverAsDataUri(coverUrl);

  return {
    status: 'last_played',
    title: track.name,
    artist: track.artists.map((artist) => artist.name).join(', ') || 'Unknown Artist',
    album: track.album.name,
    coverDataUri,
    progressMs: null,
    durationMs: track.duration_ms ?? null,
    playedAt,
  };
}

export function createOfflineTrack(): TrackData {
  return {
    status: 'offline',
    title: 'Not Playing',
    artist: 'No recent Spotify activity',
    album: 'Spotify',
    coverDataUri: null,
    progressMs: null,
    durationMs: null,
    playedAt: null,
  };
}

export function createFallbackTrack(message = 'Spotify unavailable right now'): TrackData {
  return {
    status: 'error',
    title: 'Spotify',
    artist: message,
    album: 'Trying again shortly',
    coverDataUri: null,
    progressMs: null,
    durationMs: null,
    playedAt: null,
  };
}

/**
 * Consulta /currently-playing e faz fallback automático para /recently-played?limit=1
 * quando não há reprodução ativa (HTTP 204, item nulo ou anúncio).
 */
export async function getNowPlayingOrRecent(
  credentials: SpotifyCredentials = getSpotifyCredentialsFromEnv(),
): Promise<TrackData> {
  const response = await spotifyFetch(SPOTIFY_CURRENTLY_PLAYING_URL, credentials);

  if (response.status === 204) {
    return fetchRecentlyPlayed(credentials);
  }

  if (!response.ok) {
    throw new SpotifyApiError(
      `Spotify currently-playing failed (${response.status})`,
      response.status,
    );
  }

  const data = (await response.json()) as SpotifyCurrentlyPlayingResponse;

  // Anúncios ou sessão privada retornam item = null -> fallback para última faixa tocada
  if (!data.item || data.currently_playing_type === 'ad') {
    return fetchRecentlyPlayed(credentials);
  }

  const status = data.is_playing ? 'playing' : 'paused';

  if (isEpisode(data.item)) {
    const coverUrl = selectOptimalImageUrl(
      data.item.images.length > 0 ? data.item.images : data.item.show.images,
    );
    const coverDataUri = await fetchCoverAsDataUri(coverUrl);

    return {
      status,
      title: data.item.name,
      artist: data.item.show.name,
      album: 'Podcast',
      coverDataUri,
      progressMs: data.progress_ms ?? null,
      durationMs: data.item.duration_ms ?? null,
      playedAt: null,
    };
  }

  const coverUrl = selectOptimalImageUrl(data.item.album.images);
  const coverDataUri = await fetchCoverAsDataUri(coverUrl);

  return {
    status,
    title: data.item.name,
    artist: data.item.artists.map((artist) => artist.name).join(', ') || 'Unknown Artist',
    album: data.item.album.name,
    coverDataUri,
    progressMs: data.progress_ms ?? null,
    durationMs: data.item.duration_ms ?? null,
    playedAt: null,
  };
}
