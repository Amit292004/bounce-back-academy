const ALLOWED_MEDIA_EXACT_HOSTS = new Set([
  'drive.google.com',
  'drive.usercontent.google.com',
  'docs.google.com',
  'lh3.googleusercontent.com',
  'res.cloudinary.com',
  'i.ytimg.com',
]);

const ALLOWED_MEDIA_SUFFIXES = [
  '.googleusercontent.com',
  '.usercontent.google.com',
  '.public.blob.vercel-storage.com',
  '.blob.vercel-storage.com',
  '.supabase.co',
  '.ytimg.com',
];

function isPrivateOrLocalHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower === '[::1]' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }

  // Block RFC1918 / loopback / link-local IPv4 literals
  const ipv4Match = lower.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [, a, b] = ipv4Match.map(Number);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    ) {
      return true;
    }
  }

  return false;
}

function isHostAllowlisted(hostname: string, sameOriginHost?: string): boolean {
  const lower = hostname.toLowerCase();
  if (sameOriginHost && lower === sameOriginHost.toLowerCase()) {
    return true;
  }
  if (isPrivateOrLocalHostname(lower)) {
    return false;
  }
  if (ALLOWED_MEDIA_EXACT_HOSTS.has(lower)) {
    return true;
  }
  return ALLOWED_MEDIA_SUFFIXES.some((suffix) => lower.endsWith(suffix));
}

/**
 * Validates that a proxied or downloaded URL targets an allowed external media/storage
 * host over HTTPS (or a relative same-origin path), preventing SSRF attacks.
 */
export function validateAllowedMediaUrl(rawUrl: string, requestUrl?: string): URL | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let parsed: URL;
  let sameOriginHost: string | undefined;

  if (requestUrl) {
    try {
      sameOriginHost = new URL(requestUrl).hostname;
    } catch {
      sameOriginHost = undefined;
    }
  }

  try {
    if (trimmed.startsWith('/')) {
      if (trimmed.startsWith('//') || !requestUrl) return null;
      parsed = new URL(trimmed, requestUrl);
      return parsed;
    }
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  const isSameOrigin = Boolean(sameOriginHost && parsed.hostname.toLowerCase() === sameOriginHost.toLowerCase());
  if (parsed.protocol !== 'https:' && !(isSameOrigin && parsed.protocol === 'http:')) {
    return null;
  }

  if (!isHostAllowlisted(parsed.hostname, sameOriginHost)) {
    return null;
  }

  return parsed;
}

/**
 * Validates that a client redirect target is a safe internal relative path.
 */
export function getSafeRedirectPath(rawRedirect: string | null | undefined, fallback = '/'): string {
  if (!rawRedirect) return fallback;
  const trimmed = rawRedirect.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return fallback;
  }
  if (trimmed.startsWith('/login') || trimmed.startsWith('/register')) {
    return fallback;
  }
  return trimmed;
}
