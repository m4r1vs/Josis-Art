export const PUBLIC_CACHE_CONTROL =
  "public, max-age=300, s-maxage=86400, stale-while-revalidate=604800";
export const PUBLIC_CDN_CACHE_CONTROL = "public, max-age=86400, stale-while-revalidate=604800";

const CACHEABLE_METHODS = new Set(["GET", "HEAD"]);
const CACHEABLE_HTML_ROUTES = new Set(["/", "/demo"]);
const CACHEABLE_REDIRECT_ROUTES = new Set(["/work"]);

export interface CacheableEvent {
  request: Request;
  route: { id: string | null };
}

export function isCacheablePublicResponse(event: CacheableEvent, response: Response): boolean {
  if (!CACHEABLE_METHODS.has(event.request.method)) return false;
  if (response.headers.has("set-cookie")) return false;
  if (response.headers.has("cache-control")) return false;

  const routeId = event.route.id;
  if (!routeId) return false;

  if (response.status === 200 && CACHEABLE_HTML_ROUTES.has(routeId)) {
    const contentType = response.headers.get("content-type") ?? "";
    return contentType.toLowerCase().startsWith("text/html");
  }

  if (response.status === 301 && CACHEABLE_REDIRECT_ROUTES.has(routeId)) {
    return true;
  }

  return false;
}

export function applyPublicCacheHeaders(event: CacheableEvent, response: Response): Response {
  if (!isCacheablePublicResponse(event, response)) {
    return response;
  }

  const headers = new Headers(response.headers);
  headers.set("cache-control", PUBLIC_CACHE_CONTROL);
  headers.set("cdn-cache-control", PUBLIC_CDN_CACHE_CONTROL);

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}
