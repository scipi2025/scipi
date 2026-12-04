const FALLBACK_SITE_URL = 'https://scipi.ro';

/**
 * Public address of the site, used for links in e-mails (no trailing slash):
 * NEXT_PUBLIC_APP_URL when set, else the origin of the current request, else https://scipi.ro.
 */
export function siteUrl(request?: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');

  if (request) {
    try {
      return new URL(request.url).origin;
    } catch {
      // fall through to the default
    }
  }

  return FALLBACK_SITE_URL;
}
