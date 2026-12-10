import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  escapeXml,
  formatDuration,
  formatRelativeTime,
  isSafeImageDataUri,
  safeSvgText,
  truncateText,
} from '../src/utils/xml.js';

describe('xml utilities', () => {
  it('escapes XML special characters and strips invalid control chars', () => {
    const raw = `Rock & Roll <"Live"> '2026'\u0000\u0007`;
    assert.equal(escapeXml(raw), 'Rock &amp; Roll &lt;&quot;Live&quot;&gt; &#39;2026&#39;');
  });

  it('truncates Unicode strings without splitting surrogate pairs', () => {
    const input = '🎵🔥🎧 Neon Genesis Evangelion Soundtrack';
    const truncated = truncateText(input, 10);
    assert.equal(truncated, '🎵🔥🎧 Neon…');
    assert.ok(Array.from(truncated).length <= 10);
    assert.ok(!truncated.includes('\uFFFD'));
  });

  it('combines truncation and XML escaping safely', () => {
    assert.equal(safeSvgText('A & B < C > D', 8), 'A &amp; B &lt;…');
  });

  it('validates safe Base64 image data URIs and rejects external URLs or scripts', () => {
    assert.equal(isSafeImageDataUri('data:image/jpeg;base64,/9j/4AAQSkZJRg=='), true);
    assert.equal(isSafeImageDataUri('https://i.scdn.co/image/abc'), false);
    assert.equal(isSafeImageDataUri('data:image/svg+xml;base64,PHN2Zz4='), false);
    assert.equal(isSafeImageDataUri(null), false);
  });

  it('formats durations and relative timestamps', () => {
    assert.equal(formatDuration(0), '0:00');
    assert.equal(formatDuration(125_000), '2:05');
    assert.equal(formatRelativeTime('2026-12-10T15:00:00.000Z', Date.parse('2026-12-10T15:12:00.000Z')), '12m ago');
    assert.equal(formatRelativeTime('2026-12-10T12:00:00.000Z', Date.parse('2026-12-10T15:00:00.000Z')), '3h ago');
  });
});
