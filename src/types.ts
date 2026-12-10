export type ThemeName = 'shinji' | 'dark' | 'light' | 'tokyonight' | 'catppuccin';

export interface ThemePalette {
  readonly bg: string;
  readonly border: string;
  readonly title: string;
  readonly text: string;
  readonly muted: string;
  readonly accent: string;
  readonly track: string;
}

export type PlaybackStatus = 'playing' | 'paused' | 'last_played' | 'offline' | 'error';

export interface TrackData {
  readonly status: PlaybackStatus;
  readonly title: string;
  readonly artist: string;
  readonly album: string;
  readonly coverDataUri: string | null;
  readonly progressMs: number | null;
  readonly durationMs: number | null;
  readonly playedAt: string | null;
}

export interface RenderOptions {
  readonly theme: ThemeName;
  readonly compact: boolean;
  readonly showProgress: boolean;
}

export interface SpotifyCredentials {
  readonly clientId: string;
  readonly clientSecret: string;
  readonly refreshToken: string;
}

/** Subconjuntos tipados das respostas da Spotify Web API */

export interface SpotifyImage {
  readonly url: string;
  readonly width: number | null;
  readonly height: number | null;
}

export interface SpotifyArtist {
  readonly name: string;
}

export interface SpotifyAlbum {
  readonly name: string;
  readonly images: readonly SpotifyImage[];
}

export interface SpotifyTrack {
  readonly name: string;
  readonly duration_ms: number;
  readonly artists: readonly SpotifyArtist[];
  readonly album: SpotifyAlbum;
}

export interface SpotifyEpisode {
  readonly name: string;
  readonly duration_ms: number;
  readonly images: readonly SpotifyImage[];
  readonly show: {
    readonly name: string;
    readonly images: readonly SpotifyImage[];
  };
}

export interface SpotifyCurrentlyPlayingResponse {
  readonly is_playing: boolean;
  readonly progress_ms: number | null;
  readonly currently_playing_type: 'track' | 'episode' | 'ad' | 'unknown';
  readonly item: SpotifyTrack | SpotifyEpisode | null;
}

export interface SpotifyRecentlyPlayedResponse {
  readonly items: readonly {
    readonly track: SpotifyTrack;
    readonly played_at: string;
  }[];
}

export interface SpotifyTokenResponse {
  readonly access_token: string;
  readonly token_type: string;
  readonly expires_in: number;
  readonly scope?: string;
}
