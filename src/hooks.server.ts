import type { Handle } from "@sveltejs/kit";
import { sequence } from "@sveltejs/kit/hooks";
import { paraglideMiddleware } from "$lib/paraglide/server";

const logVisitor: Handle = async ({ event, resolve }) => {
  const clientAddress =
    event.request.headers.get("x-forwarded-for")?.split(",")[0] ?? event.getClientAddress();

  // Anonymize IP to comply with GDPR: zero out the last part
  const anonymizedIp = clientAddress.includes(".")
    ? clientAddress.replace(/\d+$/, "0")
    : clientAddress.replace(/[\da-fA-F]+$/, "0");

  console.log(`Visitor connected: ${anonymizedIp} requested ${event.url.href}`);

  return resolve(event);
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

export const handle: Handle = sequence(setSecurityHeaders, logVisitor, handleParaglide);
