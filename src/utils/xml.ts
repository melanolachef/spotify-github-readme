const XML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/**
 * Remove caracteres de controle inválidos em XML 1.0 (exceto tab, LF e CR)
 * e escapa entidades XML obrigatórias.
 */
export function escapeXml(input: string): string {
  // eslint-disable-next-line no-control-regex
  const cleaned = input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
  return cleaned.replace(/[&<>"']/g, (char) => XML_ESCAPE_MAP[char] ?? char);
}

/**
 * Trunca texto por code points Unicode (evita cortar emojis ou surrogate pairs ao meio)
 * e adiciona reticências quando excede o limite.
 */
export function truncateText(input: string, maxLength: number): string {
  const normalized = input.replace(/\s+/g, ' ').trim();
  if (maxLength <= 0) {
    return '';
  }

  const chars = Array.from(normalized);
  if (chars.length <= maxLength) {
    return normalized;
  }

  if (maxLength === 1) {
    return '…';
  }

  return `${chars.slice(0, maxLength - 1).join('').trimEnd()}…`;
}

/**
 * Trunca e escapa texto com segurança para inserção direta em nós <text> do SVG.
 */
export function safeSvgText(input: string, maxLength: number): string {
  return escapeXml(truncateText(input, maxLength));
}

/**
 * Valida se uma string é um Data URI de imagem Base64 seguro antes de injetar em <image href="...">.
 */
const SAFE_DATA_URI_RE = /^data:image\/(?:jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/;

export function isSafeImageDataUri(value: string | null): value is string {
  return value !== null && SAFE_DATA_URI_RE.test(value);
}

/**
 * Formata milissegundos em M:SS (ex.: 125000 -> "2:05").
 */
export function formatDuration(ms: number): string {
  const safeSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Formata timestamp ISO em rótulo curto relativo (ex.: "12m ago", "3h ago", "2d ago").
 */
export function formatRelativeTime(isoDate: string | null, nowMs: number = Date.now()): string | null {
  if (!isoDate) {
    return null;
  }

  const parsedMs = Date.parse(isoDate);
  if (Number.isNaN(parsedMs)) {
    return null;
  }

  const diffSeconds = Math.max(0, Math.floor((nowMs - parsedMs) / 1000));
  if (diffSeconds < 60) {
    return 'just now';
  }

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return `${diffMinutes}m ago`;
  }

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours}h ago`;
  }

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) {
    return `${diffDays}d ago`;
  }

  return `${Math.floor(diffDays / 30)}mo ago`;
}
