
const RECOGNIZED_PLATFORMS = [
  { domain: 'algo.edu.vn', defaultOrigin: 'https://learn.algo.edu.vn' },
  { domain: 'algorithmics.edu.vn', defaultOrigin: 'https://learn.algorithmics.edu.vn' },
  { domain: 'algorithmics.com.vn', defaultOrigin: 'https://learn.algorithmics.com.vn' },
];

/**
 * Parse a comma, semicolon, or space separated list of URLs from an environment variable.
 */
function parseConfiguredUrls(envValue) {
  if (!envValue || typeof envValue !== 'string') return [];
  return envValue
    .split(/[,;\s]+/)
    .map((item) => item.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

/**
 * Gets all configured main portal URLs from environment variables.
 * Supports a single URL or multiple comma-separated URLs:
 * VITE_MAIN_LOGIN_URL=https://learn.algorithmics.edu.vn,https://learn.algorithmics.com.vn
 */
export function getAllConfiguredPlatformUrls() {
  const envValue = import.meta.env.VITE_MAIN_LOGIN_URL || import.meta.env.VITE_ALLOWED_PLATFORM_ORIGINS || '';
  return parseConfiguredUrls(envValue);
}

/**
 * Dynamically resolves the main LMS portal URL for the current user session:
 * 1. If running on localhost / 127.0.0.1 -> returns http://localhost:5174
 * 2. If VITE_MAIN_LOGIN_URL contains a URL matching the current host domain -> uses that
 * 3. If running on a subdomain (e.g. ptsy1.learn.domain.com) -> dynamically derives https://learn.domain.com
 * 4. Falls back to the first URL configured in VITE_MAIN_LOGIN_URL or root "/"
 */
function isTrustedPortal(parsed) {
  if (parsed.protocol !== 'https:') return false;
  if (RECOGNIZED_PLATFORMS.some(p => parsed.origin === p.defaultOrigin)) return true;
  return getAllConfiguredPlatformUrls().some(value => {
    try { return new URL(value).origin === parsed.origin; } catch { return false; }
  });
}

export function getMainPlatformUrl() {
  if (typeof window !== 'undefined' && window.location) {
    const { hostname, protocol, search } = window.location;

    // Local development
    if (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname.startsWith('192.168.') ||
      hostname.startsWith('10.') ||
      hostname.startsWith('172.16.')
    ) {
      return 'http://localhost:5174';
    }

    // 1. URL search params platformOrigin
    try {
      const urlOrigin = new URLSearchParams(search).get('platformOrigin') || new URLSearchParams(search).get('portal');
      if (urlOrigin) {
        const parsed = new URL(urlOrigin);
        if (!isTrustedPortal(parsed)) throw new Error('Untrusted portal');
        if (typeof sessionStorage !== 'undefined') {
          sessionStorage.setItem('lms_platform_origin', parsed.origin);
        }
        return parsed.origin;
      }
    } catch {}

    // 2. Stored platform origin from secure handoff
    try {
      const storedOrigin =
        (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('lms_platform_origin')) ||
        (typeof localStorage !== 'undefined' && localStorage.getItem('lms_platform_origin'));
      if (storedOrigin) {
        const parsed = new URL(storedOrigin);
        if (!isTrustedPortal(parsed)) throw new Error('Untrusted portal');
        return parsed.origin;
      }
    } catch {}

    // 3. Recognized platform domains from current hostname
    for (const platform of RECOGNIZED_PLATFORMS) {
      if ((hostname.toLowerCase() === platform.domain || hostname.toLowerCase().endsWith('.' + platform.domain))) {
        if (hostname.includes('.learn.')) {
          const parts = hostname.split('.');
          if (parts.length >= 3) {
            return `${protocol}//${parts.slice(1).join('.')}`;
          }
        }
        return platform.defaultOrigin;
      }
    }

    const configuredUrls = getAllConfiguredPlatformUrls();

    // 4. Look for a configured URL matching the current root domain
    for (const urlStr of configuredUrls) {
      try {
        const parsed = new URL(urlStr);
        const currentParent = hostname.replace(/^[^.]+\./, '');
        if (hostname === parsed.hostname || hostname.endsWith('.' + parsed.hostname) || parsed.hostname === currentParent) {
          return urlStr;
        }
      } catch {}
    }

    // 5. Dynamic derivation if on a .learn. subdomain
    if (hostname.includes('.learn.') && RECOGNIZED_PLATFORMS.some(p => hostname.endsWith('.' + p.domain))) {
      const parts = hostname.split('.');
      if (parts.length >= 3) {
        return `${protocol}//${parts.slice(1).join('.')}`;
      }
    }

    // 6. Fallback to first configured URL
    if (configuredUrls.length > 0) {
      return configuredUrls[0];
    }
  }

  const configuredUrls = getAllConfiguredPlatformUrls();
  return configuredUrls[0] || 'https://learn.algorithmics.edu.vn';
}

/**
 * Resolves the origin (protocol + host + port) of the main portal.
 */
export function getMainPlatformOrigin() {
  const mainUrl = getMainPlatformUrl();
  try {
    const base = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5174';
    return new URL(mainUrl, base).origin;
  } catch {
    return mainUrl.replace(/\/+$/, '');
  }
}

/**
 * URL to redirect to when logging out.
 */
export function getMainPlatformSignOutUrl() {
  return `${getMainPlatformOrigin()}/auth/sign-out`;
}
