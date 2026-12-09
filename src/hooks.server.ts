import type { Handle } from "@sveltejs/kit";
import { sequence } from "@sveltejs/kit/hooks";
import { paraglideMiddleware } from "$lib/paraglide/server";
import { applyPublicCacheHeaders } from "$lib/server/cache-headers";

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

export const handle: Handle = sequence(logVisitor, handleCacheHeaders, handleParaglide);
