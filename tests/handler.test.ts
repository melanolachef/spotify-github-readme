import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { GET, HEAD } from '../api/spotify.js';
import { THEMES } from '../src/svg-renderer.js';

describe('api/spotify handler', () => {
  it('returns HTTP 200 with graceful fallback SVG when credentials are missing', async () => {
    const prevId = process.env.SPOTIFY_CLIENT_ID;
    const prevSecret = process.env.SPOTIFY_CLIENT_SECRET;
    const prevRefresh = process.env.SPOTIFY_REFRESH_TOKEN;

    delete process.env.SPOTIFY_CLIENT_ID;
    delete process.env.SPOTIFY_CLIENT_SECRET;
    delete process.env.SPOTIFY_REFRESH_TOKEN;

    try {
      const response = await GET(new Request('https://example.vercel.app/api/spotify?theme=shinji'));
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('content-type'), 'image/svg+xml; charset=utf-8');
      assert.equal(response.headers.get('cache-control'), 'public, max-age=0, s-maxage=15');
      assert.equal(response.headers.get('x-content-type-options'), 'nosniff');

      const body = await response.text();
      assert.ok(body.startsWith('<svg '));
      assert.ok(body.includes(THEMES.shinji.bg));
      assert.ok(body.includes('Spotify unavailable right now'));
    } finally {
      if (prevId !== undefined) process.env.SPOTIFY_CLIENT_ID = prevId;
      if (prevSecret !== undefined) process.env.SPOTIFY_CLIENT_SECRET = prevSecret;
      if (prevRefresh !== undefined) process.env.SPOTIFY_REFRESH_TOKEN = prevRefresh;
    }
  });

  it('respects theme and compact query params on fallback responses', async () => {
    const response = await GET(
      new Request('https://example.vercel.app/api/spotify?theme=light&compact=true'),
    );
    const body = await response.text();
    assert.ok(body.includes(THEMES.light.bg));
    assert.ok(body.includes('width="360"'));
    assert.ok(body.includes('height="88"'));
  });

  it('responds to HEAD with valid SVG and CDN cache headers', async () => {
    const response = await HEAD();
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), 'image/svg+xml; charset=utf-8');
    assert.equal(
      response.headers.get('cache-control'),
      'public, max-age=0, s-maxage=30, stale-while-revalidate=60',
    );
  });
});
