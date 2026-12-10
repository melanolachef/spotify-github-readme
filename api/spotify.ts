import { createFallbackTrack, getNowPlayingOrRecent, SpotifyApiError } from '../src/spotify-client.js';
import { renderSpotifyCardSvg, resolveThemeName } from '../src/svg-renderer.js';
import type { RenderOptions } from '../src/types.js';

const SUCCESS_CACHE_CONTROL = 'public, max-age=0, s-maxage=30, stale-while-revalidate=60';
const SUCCESS_CDN_CACHE = 'public, s-maxage=30, stale-while-revalidate=60';
const FALLBACK_CACHE_CONTROL = 'public, max-age=0, s-maxage=15';

function parseBooleanParam(value: string | null, defaultValue: boolean): boolean {
  if (value === null) {
    return defaultValue;
  }

  const normalized = value.trim().toLowerCase();
  if (normalized === 'true' || normalized === '1' || normalized === 'yes') {
    return true;
  }
  if (normalized === 'false' || normalized === '0' || normalized === 'no') {
    return false;
  }
  return defaultValue;
}

function parseRenderOptions(url: URL): RenderOptions {
  return {
    theme: resolveThemeName(url.searchParams.get('theme')),
    compact: parseBooleanParam(url.searchParams.get('compact'), false),
    showProgress: parseBooleanParam(url.searchParams.get('progress'), true),
  };
}

function buildSvgResponse(svg: string, isFallback: boolean): Response {
  const headers = new Headers({
    'Content-Type': 'image/svg+xml; charset=utf-8',
    'Cache-Control': isFallback ? FALLBACK_CACHE_CONTROL : SUCCESS_CACHE_CONTROL,
    'CDN-Cache-Control': isFallback ? FALLBACK_CACHE_CONTROL : SUCCESS_CDN_CACHE,
    'X-Content-Type-Options': 'nosniff',
  });

  // Sempre retorna HTTP 200 (mesmo em fallback) para que o GitHub Camo renderize
  // o card de fallback elegante em vez de exibir ícone de imagem quebrada.
  return new Response(svg, { status: 200, headers });
}

function resolveFallbackMessage(error: unknown): string {
  if (error instanceof SpotifyApiError) {
    if (error.status === 429) {
      return 'Rate limit reached — retrying soon';
    }
    if (error.status === 401 || error.status === 403) {
      return 'Spotify auth needs refresh';
    }
  }
  return 'Spotify unavailable right now';
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const options = parseRenderOptions(url);

  try {
    const track = await getNowPlayingOrRecent();
    const svg = renderSpotifyCardSvg(track, options);
    return buildSvgResponse(svg, false);
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Unknown error';
    console.error(`[api/spotify] Falling back to static SVG: ${reason}`);

    const fallbackSvg = renderSpotifyCardSvg(
      createFallbackTrack(resolveFallbackMessage(error)),
      options,
    );
    return buildSvgResponse(fallbackSvg, true);
  }
}

export async function HEAD(): Promise<Response> {
  return new Response(null, {
    status: 200,
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': SUCCESS_CACHE_CONTROL,
      'CDN-Cache-Control': SUCCESS_CDN_CACHE,
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
