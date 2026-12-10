import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { renderSpotifyCardSvg, resolveThemeName, THEMES } from '../src/svg-renderer.js';
import type { TrackData } from '../src/types.js';

const SAMPLE_COVER = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

const PLAYING_TRACK: TrackData = {
  status: 'playing',
  title: 'Cruel Angel\'s Thesis <Director\'s Cut> & Remix',
  artist: 'Yoko Takahashi',
  album: 'Neon Genesis Evangelion',
  coverDataUri: SAMPLE_COVER,
  progressMs: 92_000,
  durationMs: 245_000,
  playedAt: null,
};

describe('svg-renderer', () => {
  it('defaults to the shinji theme matching github-stats palette', () => {
    assert.equal(resolveThemeName(null), 'shinji');
    assert.equal(resolveThemeName('unknown'), 'shinji');
    assert.equal(resolveThemeName('dark'), 'dark');
    assert.equal(resolveThemeName('light'), 'light');

    const svg = renderSpotifyCardSvg(PLAYING_TRACK, {
      theme: 'shinji',
      compact: false,
      showProgress: true,
    });

    assert.ok(svg.includes(THEMES.shinji.bg));
    assert.ok(svg.includes(THEMES.shinji.border));
    assert.ok(svg.includes(THEMES.shinji.title));
    assert.ok(svg.includes(THEMES.shinji.accent));
    assert.ok(svg.includes('width="460"'));
    assert.ok(svg.includes('Now Playing'));
    assert.ok(svg.includes('1:32'));
    assert.ok(svg.includes('4:05'));
    assert.ok(svg.includes(SAMPLE_COVER));
    assert.ok(svg.includes('&lt;Director&#39;s Cut&gt;'));
    assert.ok(!svg.includes("<Director's Cut>"));
  });

  it('renders last_played fallback without progress bar', () => {
    const recentTrack: TrackData = {
      status: 'last_played',
      title: 'Fly Me to the Moon',
      artist: 'Claire Littley',
      album: 'Evangelion OST',
      coverDataUri: null,
      progressMs: null,
      durationMs: 270_000,
      playedAt: new Date(Date.now() - 10 * 60_000).toISOString(),
    };

    const svg = renderSpotifyCardSvg(recentTrack, {
      theme: 'light',
      compact: false,
      showProgress: true,
    });

    assert.ok(svg.includes('Last Played'));
    assert.ok(svg.includes(THEMES.light.bg));
    assert.ok(svg.includes('Evangelion OST'));
    assert.ok(svg.includes('10m ago'));
    assert.ok(!svg.includes('<image '));
  });

  it('renders compact variant with smaller dimensions', () => {
    const svg = renderSpotifyCardSvg(PLAYING_TRACK, {
      theme: 'shinji',
      compact: true,
      showProgress: true,
    });

    assert.ok(svg.includes('width="360"'));
    assert.ok(svg.includes('height="88"'));
  });
});
