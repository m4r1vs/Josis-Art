import { redirect } from "@sveltejs/kit";
import { localizeHref } from "$lib/paraglide/runtime";
import type { PageServerLoad } from "./$types";

// The work moved onto the landing page; keep old (and printed) /work links working.
// localizeHref yields "/de/" for the root, which SvelteKit would redirect again to "/de"
export const load: PageServerLoad = () => {
  redirect(301, localizeHref("/").replace(/(.)\/$/, "$1") + "#work");
};
