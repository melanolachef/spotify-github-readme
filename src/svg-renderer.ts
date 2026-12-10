import type { PlaybackStatus, RenderOptions, ThemeName, ThemePalette, TrackData } from './types.js';
import {
  escapeXml,
  formatDuration,
  formatRelativeTime,
  isSafeImageDataUri,
  safeSvgText,
} from './utils/xml.js';

/**
 * Paletas sincronizadas com o repositório melanolachef/github-stats
 * para manter consistência visual no README do perfil.
 */
export const THEMES: Record<ThemeName, ThemePalette> = {
  shinji: {
    bg: '#0e0d11',
    border: '#3a3122',
    title: '#f2c249',
    text: '#f3eee6',
    muted: '#a1988e',
    accent: '#e04754',
    track: '#1e1b22',
  },
  dark: {
    bg: '#0d1117',
    border: '#30363d',
    title: '#58a6ff',
    text: '#e6edf3',
    muted: '#8b949e',
    accent: '#58a6ff',
    track: '#21262d',
  },
  light: {
    bg: '#ffffff',
    border: '#d0d7de',
    title: '#0969da',
    text: '#1f2328',
    muted: '#656d76',
    accent: '#0969da',
    track: '#eaeef2',
  },
  tokyonight: {
    bg: '#1a1b27',
    border: '#2f3549',
    title: '#70a5fd',
    text: '#c0caf5',
    muted: '#7aa2f7',
    accent: '#bf91f3',
    track: '#24283b',
  },
  catppuccin: {
    bg: '#1e1e2e',
    border: '#313244',
    title: '#cba6f7',
    text: '#cdd6f4',
    muted: '#a6adc8',
    accent: '#89b4fa',
    track: '#313244',
  },
};

export function resolveThemeName(raw: string | null): ThemeName {
  const normalized = raw?.trim().toLowerCase();
  if (normalized && normalized in THEMES) {
    return normalized as ThemeName;
  }
  return 'shinji';
}

function getStatusLabel(status: PlaybackStatus): string {
  switch (status) {
    case 'playing':
      return 'Now Playing';
    case 'paused':
      return 'Paused';
    case 'last_played':
      return 'Last Played';
    case 'offline':
      return 'Spotify';
    case 'error':
      return 'Spotify';
  }
}

function renderSpotifyIcon(x: number, y: number, size: number, color: string): string {
  const scale = (size / 24).toFixed(4);
  return `<g transform="translate(${x}, ${y}) scale(${scale})">
    <path fill="${color}" d="M12 1.5C6.201 1.5 1.5 6.201 1.5 12S6.201 22.5 12 22.5 22.5 17.799 22.5 12 17.799 1.5 12 1.5Zm4.817 15.146a.813.813 0 0 1-1.119.269c-3.063-1.872-6.92-2.295-11.462-1.258a.813.813 0 1 1-.362-1.585c4.971-1.136 9.235-.648 12.674 1.455a.813.813 0 0 1 .269 1.119Zm1.285-2.859a1.016 1.016 0 0 1-1.397.335c-3.506-2.155-8.852-2.779-13.001-1.52a1.017 1.017 0 0 1-.59-1.946c4.739-1.438 10.629-.742 14.653 1.734a1.017 1.017 0 0 1 .335 1.397Zm.11-2.976c-4.205-2.497-11.142-2.727-15.157-1.509a1.22 1.22 0 1 1-.708-2.335c4.61-1.399 12.271-1.129 17.11 1.744a1.22 1.22 0 0 1-1.245 2.1Z"/>
  </g>`;
}

function renderEqualizer(x: number, y: number, color: string, animated: boolean): string {
  const barClass = animated ? 'eq-bar' : 'eq-bar-static';
  return `<g transform="translate(${x}, ${y})" aria-hidden="true">
    <rect class="${barClass} eq-1" x="0" y="2" width="3" height="12" rx="1.5" fill="${color}"/>
    <rect class="${barClass} eq-2" x="5.5" y="0" width="3" height="14" rx="1.5" fill="${color}"/>
    <rect class="${barClass} eq-3" x="11" y="4" width="3" height="10" rx="1.5" fill="${color}"/>
    <rect class="${barClass} eq-4" x="16.5" y="1" width="3" height="13" rx="1.5" fill="${color}"/>
  </g>`;
}

function renderCoverArt(
  x: number,
  y: number,
  size: number,
  radius: number,
  clipId: string,
  coverDataUri: string | null,
  theme: ThemePalette,
): string {
  const center = size / 2;
  const outerRing = Math.round(size * 0.34);
  const innerRing = Math.round(size * 0.11);

  if (isSafeImageDataUri(coverDataUri)) {
    return `<g>
      <rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${radius}" fill="${theme.track}"/>
      <image x="${x}" y="${y}" width="${size}" height="${size}" href="${coverDataUri}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})"/>
      <rect x="${x + 0.5}" y="${y + 0.5}" width="${size - 1}" height="${size - 1}" rx="${radius}" stroke="${theme.border}" stroke-opacity="0.85"/>
    </g>`;
  }

  return `<g>
    <rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${radius}" fill="${theme.track}" stroke="${theme.border}" stroke-opacity="0.85"/>
    <circle cx="${x + center}" cy="${y + center}" r="${outerRing}" fill="none" stroke="${theme.accent}" stroke-opacity="0.7" stroke-width="2"/>
    <circle cx="${x + center}" cy="${y + center}" r="${innerRing}" fill="${theme.title}"/>
  </g>`;
}

function renderFullCard(track: TrackData, theme: ThemePalette, showProgress: boolean): string {
  const width = 460;
  const height = 148;
  const statusLabel = getStatusLabel(track.status);
  const titleText = safeSvgText(track.title, 34);
  const artistText = safeSvgText(track.artist, 44);
  const albumText = safeSvgText(track.album, 46);
  const ariaLabel = escapeXml(`${statusLabel}: ${track.title} — ${track.artist}`);

  const hasProgress =
    showProgress &&
    (track.status === 'playing' || track.status === 'paused') &&
    track.progressMs !== null &&
    track.durationMs !== null &&
    track.durationMs > 0;

  let headerRight = '';
  if (track.status === 'playing') {
    headerRight = renderEqualizer(416, 17, theme.accent, true);
  } else if (track.status === 'paused') {
    headerRight = renderEqualizer(416, 17, theme.muted, false);
  } else if (track.status === 'last_played') {
    const relative = formatRelativeTime(track.playedAt);
    if (relative) {
      headerRight = `<text x="436" y="29" text-anchor="end" class="font muted" fill="${theme.muted}">${escapeXml(relative)}</text>`;
    }
  }

  let bottomSection = '';
  if (hasProgress && track.progressMs !== null && track.durationMs !== null) {
    const barWidth = 324;
    const ratio = Math.min(1, Math.max(0, track.progressMs / track.durationMs));
    const fillWidth = Math.max(6, Number((barWidth * ratio).toFixed(2)));
    const elapsed = formatDuration(track.progressMs);
    const total = formatDuration(track.durationMs);

    bottomSection = `<g class="fade" style="animation-delay: 180ms">
      <rect x="112" y="110" width="${barWidth}" height="5" rx="2.5" fill="${theme.track}"/>
      <rect x="112" y="110" width="${fillWidth}" height="5" rx="2.5" fill="url(#spotify-accent)"/>
      <text x="112" y="129" class="font time" fill="${theme.muted}">${elapsed}</text>
      <text x="436" y="129" text-anchor="end" class="font time" fill="${theme.muted}">${total}</text>
    </g>`;
  } else {
    bottomSection = `<g class="fade" style="animation-delay: 180ms">
      <text x="112" y="120" class="font album" fill="${theme.muted}" fill-opacity="0.85">${albumText}</text>
    </g>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none" role="img" aria-label="${ariaLabel}">
  <title>${ariaLabel}</title>
  <defs>
    <clipPath id="spotify-card">
      <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="8"/>
    </clipPath>
    <clipPath id="cover-clip">
      <rect x="24" y="57" width="72" height="72" rx="8"/>
    </clipPath>
    <linearGradient id="spotify-accent" x1="0" y1="0" x2="${width}" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${theme.title}"/>
      <stop offset="100%" stop-color="${theme.accent}"/>
    </linearGradient>
  </defs>
  <style>
    .font { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; }
    .header { font-size: 14px; font-weight: 600; }
    .track { font-size: 15px; font-weight: 700; }
    .artist { font-size: 12.5px; font-weight: 500; }
    .album { font-size: 11.5px; font-weight: 500; }
    .muted { font-size: 12px; font-weight: 500; }
    .time { font-size: 11px; font-weight: 500; }
    .fade { opacity: 0; animation: fadeIn 0.45s ease forwards; }
    .eq-bar { transform-box: fill-box; transform-origin: bottom; animation: eqBounce 0.9s ease-in-out infinite alternate; }
    .eq-bar-static { transform-box: fill-box; transform-origin: bottom; transform: scaleY(0.35); opacity: 0.55; }
    .eq-1 { animation-duration: 0.72s; animation-delay: 0ms; }
    .eq-2 { animation-duration: 0.58s; animation-delay: 140ms; }
    .eq-3 { animation-duration: 0.84s; animation-delay: 260ms; }
    .eq-4 { animation-duration: 0.66s; animation-delay: 90ms; }
    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(3px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes eqBounce {
      0% { transform: scaleY(0.25); }
      50% { transform: scaleY(1); }
      100% { transform: scaleY(0.45); }
    }
    @media (prefers-reduced-motion: reduce) {
      .fade { opacity: 1; animation: none; }
      .eq-bar { animation: none; transform: scaleY(0.75); }
    }
  </style>
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="8" fill="${theme.bg}" stroke="${theme.border}"/>
  <rect x="0.5" y="0.5" width="${width - 1}" height="2.5" fill="url(#spotify-accent)" clip-path="url(#spotify-card)"/>
  ${renderSpotifyIcon(24, 17, 15, theme.accent)}
  <text x="46" y="29" class="font header" fill="${theme.title}">${escapeXml(statusLabel)}</text>
  ${headerRight}
  <line x1="24" y1="43" x2="436" y2="43" stroke="${theme.border}" stroke-opacity="0.65"/>
  <g class="fade" style="animation-delay: 80ms">
    ${renderCoverArt(24, 57, 72, 8, 'cover-clip', track.coverDataUri, theme)}
  </g>
  <g class="fade" style="animation-delay: 130ms">
    <text x="112" y="77" class="font track" fill="${theme.text}">${titleText}</text>
    <text x="112" y="96" class="font artist" fill="${theme.muted}">${artistText}</text>
  </g>
  ${bottomSection}
</svg>`;
}

function renderCompactCard(track: TrackData, theme: ThemePalette): string {
  const width = 360;
  const height = 88;
  const statusLabel = getStatusLabel(track.status);
  const titleText = safeSvgText(track.title, 28);
  const artistText = safeSvgText(track.artist, 34);
  const ariaLabel = escapeXml(`${statusLabel}: ${track.title} — ${track.artist}`);

  const rightStatus =
    track.status === 'playing'
      ? renderEqualizer(324, 18, theme.accent, true)
      : track.status === 'paused'
        ? renderEqualizer(324, 18, theme.muted, false)
        : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none" role="img" aria-label="${ariaLabel}">
  <title>${ariaLabel}</title>
  <defs>
    <clipPath id="spotify-card">
      <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="8"/>
    </clipPath>
    <clipPath id="cover-clip">
      <rect x="16" y="18" width="52" height="52" rx="6"/>
    </clipPath>
    <linearGradient id="spotify-accent" x1="0" y1="0" x2="${width}" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${theme.title}"/>
      <stop offset="100%" stop-color="${theme.accent}"/>
    </linearGradient>
  </defs>
  <style>
    .font { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; }
    .status { font-size: 11px; font-weight: 600; }
    .track { font-size: 14px; font-weight: 700; }
    .artist { font-size: 12px; font-weight: 500; }
    .fade { opacity: 0; animation: fadeIn 0.45s ease forwards; }
    .eq-bar { transform-box: fill-box; transform-origin: bottom; animation: eqBounce 0.9s ease-in-out infinite alternate; }
    .eq-bar-static { transform-box: fill-box; transform-origin: bottom; transform: scaleY(0.35); opacity: 0.55; }
    .eq-1 { animation-duration: 0.72s; animation-delay: 0ms; }
    .eq-2 { animation-duration: 0.58s; animation-delay: 140ms; }
    .eq-3 { animation-duration: 0.84s; animation-delay: 260ms; }
    .eq-4 { animation-duration: 0.66s; animation-delay: 90ms; }
    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(3px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes eqBounce {
      0% { transform: scaleY(0.25); }
      50% { transform: scaleY(1); }
      100% { transform: scaleY(0.45); }
    }
    @media (prefers-reduced-motion: reduce) {
      .fade { opacity: 1; animation: none; }
      .eq-bar { animation: none; transform: scaleY(0.75); }
    }
  </style>
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="8" fill="${theme.bg}" stroke="${theme.border}"/>
  <rect x="0.5" y="0.5" width="${width - 1}" height="2.5" fill="url(#spotify-accent)" clip-path="url(#spotify-card)"/>
  <g class="fade" style="animation-delay: 60ms">
    ${renderCoverArt(16, 18, 52, 6, 'cover-clip', track.coverDataUri, theme)}
  </g>
  ${renderSpotifyIcon(82, 20, 12, theme.accent)}
  <text x="99" y="30" class="font status" fill="${theme.title}">${escapeXml(statusLabel)}</text>
  ${rightStatus}
  <g class="fade" style="animation-delay: 120ms">
    <text x="82" y="51" class="font track" fill="${theme.text}">${titleText}</text>
    <text x="82" y="68" class="font artist" fill="${theme.muted}">${artistText}</text>
  </g>
</svg>`;
}

export function renderSpotifyCardSvg(track: TrackData, options: RenderOptions): string {
  const theme = THEMES[options.theme];
  return options.compact
    ? renderCompactCard(track, theme)
    : renderFullCard(track, theme, options.showProgress);
}
