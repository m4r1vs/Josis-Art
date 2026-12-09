import type { Handle } from "@sveltejs/kit";
import { sequence } from "@sveltejs/kit/hooks";
import { paraglideMiddleware } from "$lib/paraglide/server";
import { applyPublicCacheHeaders } from "$lib/server/cache-headers";
import { formatVisitorLog } from "$lib/server/visitor-log";

const logVisitor: Handle = async ({ event, resolve }) => {
  console.log(formatVisitorLog(() => event.getClientAddress(), event.url.href));

  return resolve(event);
};

const handleCacheHeaders: Handle = async ({ event, resolve }) => {
  const response = await resolve(event);
  return applyPublicCacheHeaders(event, response);
};

const handleParaglide: Handle = ({ event, resolve }) =>
  paraglideMiddleware(event.request, ({ request, locale }) => {
    event.request = request;

    return resolve(event, {
      transformPageChunk: ({ html }) => html.replace("%paraglide.lang%", locale)
    });
  });

const FALLBACK_CSP = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'";

const setSecurityHeaders: Handle = async ({ event, resolve }) => {
  const response = await resolve(event);

  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");

  if (!response.headers.has("content-security-policy")) {
    response.headers.set("Content-Security-Policy", FALLBACK_CSP);
  }

  return response;
};

export const handle: Handle = sequence(
  setSecurityHeaders,
  logVisitor,
  handleCacheHeaders,
  handleParaglide
);
