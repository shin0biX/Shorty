export const RESERVED_CODES = new Set([
  'assets', 'shorten-link', 'unlock', 'analytics', 'docs', 'redoc',
  'openapi.json', 'favicon.svg', 'robots.txt',
]);

export function isReservedCode(value) {
  return RESERVED_CODES.has(String(value || '').trim().toLowerCase());
}

export function isHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return ['http:', 'https:'].includes(parsed.protocol) && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function parseShortCode(value) {
  let code = String(value || '').trim();
  if (/^https?:\/\//i.test(code)) {
    try {
      const parsed = new URL(code);
      code = parsed.pathname.split('/').filter(Boolean).pop() || '';
    } catch {
      return '';
    }
  }
  try {
    const decoded = decodeURIComponent(code);
    if (!/^[A-Za-z0-9_-]+$/.test(decoded)) return '';
    return decoded;
  } catch {
    return '';
  }
}
