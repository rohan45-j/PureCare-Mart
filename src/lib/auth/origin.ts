import { ForbiddenError } from "@/lib/utils/errors";

/**
 * Verifies same-origin for browser state-changing requests (CSRF defense-in-depth).
 * Blocks cross-site Fetch Metadata headers and validates Origin or Referer host.
 */
export function enforceSameOrigin(request: Request): void {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return;
  }

  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite && secFetchSite.toLowerCase() === "cross-site") {
    throw new ForbiddenError("Cross-site request blocked");
  }

  const originOrReferer =
    request.headers.get("origin") || request.headers.get("referer");
  if (!originOrReferer) {
    // Allow server-to-server / direct test callers without Origin or Referer
    return;
  }

  const host = request.headers.get("host");
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;

  try {
    const sourceHost = new URL(originOrReferer).host;
    const allowedHosts = new Set<string>();
    if (host) allowedHosts.add(host);
    if (appUrl) allowedHosts.add(new URL(appUrl).host);

    if (allowedHosts.size > 0 && !allowedHosts.has(sourceHost)) {
      throw new ForbiddenError("Cross-origin request blocked");
    }
  } catch (err) {
    if (err instanceof ForbiddenError) throw err;
    throw new ForbiddenError("Invalid request origin");
  }
}
