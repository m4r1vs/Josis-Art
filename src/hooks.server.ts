import type { Handle } from "@sveltejs/kit";
import { sequence } from "@sveltejs/kit/hooks";
import { paraglideMiddleware } from "$lib/paraglide/server";
import { formatVisitorLog } from "$lib/server/visitor-log";

const logVisitor: Handle = async ({ event, resolve }) => {
  console.log(formatVisitorLog(() => event.getClientAddress(), event.url.href));

  return resolve(event);
};

const handleParaglide: Handle = ({ event, resolve }) =>
  paraglideMiddleware(event.request, ({ request, locale }) => {
    event.request = request;

    return resolve(event, {
      transformPageChunk: ({ html }) => html.replace("%paraglide.lang%", locale)
    });
  });

export const handle: Handle = sequence(logVisitor, handleParaglide);
