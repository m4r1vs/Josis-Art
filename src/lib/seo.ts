import { localizeUrl, type Locale } from "$lib/paraglide/runtime";

/** Open Graph locale tags; add an entry when adding a locale */
export const ogLocales: Record<Locale, string> = {
  en: "en_US",
  de: "de_DE"
};

/**
 * Absolute, localized URL of `path` for canonical / hreflang / og:url tags.
 * localizeUrl yields "/de/" for the root, which SvelteKit (trailingSlash: "never") redirects to
 * "/de", so trailing slashes are stripped.
 */
export function localizedUrl(origin: string, path: string, locale: Locale): string {
  const url = localizeUrl(new URL(path, origin), { locale });
  if (url.pathname !== "/") url.pathname = url.pathname.replace(/\/+$/, "");
  return url.href;
}
