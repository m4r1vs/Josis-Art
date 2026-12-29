# AGENTS.md — Technical Reference for Josi's Art (`josis-art`)

## 0. Agent Operating Rules & Working with Josi

### 0.1 Local Runtime (Always Use Bun-Only Mode)
- **Always run Vite and project scripts in Bun-only mode:** use `bun --bun run dev`, `bun --bun run build`, `bun --bun run preview`, and `bun --bun run check` (or work inside the Nix `devShell`, which only provides `bun`).
- **Why:** `project.inlang/plugins/*-stub.js` are imported by `@inlang/sdk` via `data:application/javascript,...` URLs that re-export bare `@inlang/*` specifiers. Plain `bun run dev` on machines that also have `node` on `PATH` follows Vite's `#!/usr/bin/env node` shebang, which fails with `ERR_UNSUPPORTED_RESOLVE_REQUEST` and causes SSR `500` errors (`m.site.name is not a function`). Running with `bun --bun` keeps everything in Bun and resolves the stubs cleanly.
- **Older Bun fallback (`< 1.3`):** Vite 8 checks `process.versions.node` (`>= 20.19` or `>= 22.12`). If a host has an older Bun binary (e.g. `1.2.14`, reporting `22.6.0`) that fails Vite's startup check, either upgrade Bun or run under Node `22.12+` with a temporary external ESM `registerHooks` `--import` loader (outside the repo, e.g. in a scratch folder) that resolves bare specifiers from `data:` `parentURL`s relative to `<repo>/package.json`. Never modify `project.inlang/plugins/*` for local workarounds.
- **Paraglide `.gitignore` gotcha:** Paraglide/Inlang automatically rewrites `project.inlang/.gitignore` on startup (removing `!plugins/`). Always check `git status` and restore `project.inlang/.gitignore` (`git checkout -- project.inlang/.gitignore`) before committing so the plugin stubs stay tracked.

### 0.2 Git Workflow (Direct Commit & Push to `master`)
- Always **commit directly and push straight to `master`** after verifying your changes (no feature branches or PRs needed unless explicitly requested).
- Before committing, run the quality gate (`bun --bun run check`, or `bun run check` if using the Node fallback) and verify `git status` contains only intended changes.

### 0.3 Working with Josi (Artist & Site Owner)
Once the development environment is stable, **Josi herself** will operate you directly to evolve her website.
- **Who she is:** Josi has **no software development background**, but she has a **strong eye for visual design**. Communicate clearly in plain, everyday language (matching her language, typically German) without coding jargon, and handle all technical details (local servers, builds, Git commits/pushes, asset optimization) invisibly in the background.
- **Never make unilateral design decisions:** Your role is to help Josi shape her website *exactly* the way she wants it — not to impose your own taste. You may suggest better ways to communicate or explore ideas and ask clarifying questions, but **do not decide visual design choices on your own** (layout, colors, typography, spacing, imagery, motion, or mood always belong to Josi).
- **Proactively offer and use visual collaboration methods:**
  1. **Ask for reference examples:** Invite Josi to share links or screenshots of existing websites she likes (or dislikes) and ask what specifically appeals to her about them (layout, rhythm, typography, atmosphere, interaction).
  2. **Interactive local element-picker / annotation mode:** Offer to launch the website locally in a review mode where Josi can hover and select any element directly with her cursor and type feedback in the context of that exact element. Read that element-scoped context (element/component identity + her note) and implement the requested change directly.
  3. **Show multiple prototypes:** When exploring a new section, layout, or visual direction, build and present **several distinct prototypes** (e.g. 2–3 visual variants) and ask Josi which one she likes best — or which pieces from each variant she wants to combine.

---

## 1. Project Overview

- **Project Name:** `josis-art` (Josi's Art)
- **Live URL:** [https://josis.art](https://josis.art)
- **Repository:** `git@github.com:m4r1vs/Josis-Art.git` (`master` branch)
- **Current Status:** The landing page (`/`) is a flippable business card for the artist **Josepha Katharina Espirito Santo** (back: name, email, Instagram `https://www.instagram.com/josis.atelier/` + PayPal `https://www.paypal.me/josephaesanto` on paper; front, **shown first**: a full-bleed artwork, `src/lib/assets/card/card-image.png`), with 3D tilt, swipe-to-flip, a fly-in intro (the card drops in artwork side up and, while landing, makes one full turn to the right past the contact side) and ~0.4 mm card thickness. Scrolling throws the card out the way it flew in (shrinking as it goes) while the framed first picture scrolls up into view beneath it and the textured wall zooms in; below it, the same page shows the rest of the work (6 pictures in total, 3 films; no visible headings or placards) with the gallery components, each hung in a CSS picture frame that can be turned over (click / Enter / swipe) to show the back of the frame: plywood with a sticker carrying the artwork's name (films show the back of a television instead, with the name on its rating label). The old `/work` URL permanently redirects to `/#work`. `/demo` is a **frozen prototype** of the gallery design system ("Reforma 1969" white-cube look) and keeps its own older copy ("Josi's Art"); do not update it when changing the site's identity. All pages are fully translated (`en` / `de`). Technical identifiers keep the `josis` names (domain `josis.art`, package `josis-art`, repo).

---

## 2. Tech Stack & Tooling

- **Runtime & Package Manager:** [Bun](https://bun.sh/) (`bun.lock` + `bun.nix` generated via `bun2nix` in `postinstall`)
- **Framework:** [SvelteKit 2](https://svelte.dev/docs/kit) (`^2.58.0`) with [Svelte 5](https://svelte.dev/) (`^5.55.5`, using runes like `$props()`)
- **Bundler:** [Vite 8](https://vite.dev/) (`^8.0.10`)
- **Adapter:** [`svelte-adapter-bun`](https://github.com/gornostay25/svelte-adapter-bun) (`^1.0.1`), configured to output to `./build` with `serveAssets: true` and `precompress: true`
- **Internationalization (i18n):** [Paraglide JS](https://inlang.com/m/gerre34r/library-inlang-paraglideJs) (`@inlang/paraglide-js` `^2.18.0`)
- **Images:** `@sveltejs/enhanced-img` (`^0.10.4`) enabled as a Vite plugin (import artwork with `?enhanced` to get a `Picture` object; the work on `/` uses explicit vite-imagetools directives, see §4.6 "Loading")
- **Fonts:** Self-hosted *Reforma 1969* (`.woff2`, cuts Blanca / Blanca Itálica / Negra / Negra Itálica) in `src/lib/assets/fonts/Reforma1969/`, registered via `@font-face` in `src/routes/+layout.svelte`
- **Validation:** `zod` (`^4.4.1`) in runtime dependencies
- **Pre-installed Content / Styling Packages (for future expansion):**
  - `mdsvex` (`^0.12.7`), `@m4r1vs/mdsvex-enhanced-images`, `remark-math`, `@myriaddreamin/rehype-typst`, `shiki` (Markdown/math/code pipeline packages present in `devDependencies`, not yet wired into `svelte.config.js`)
  - `sass` (`^1.99.0`)
- **Type Checking & Linting:**
  - TypeScript `^6.0.3` + `svelte-check` `^4.4.6`
  - ESLint `^10.2.1` (`eslint.config.js` flat config with `typescript-eslint` and `eslint-plugin-svelte`)
  - Prettier `^3.8.3` with `prettier-plugin-svelte`
- **Git Hooks & Dev Environment:**
  - `lefthook` (`lefthook.yml`) runs `bun run check` on `pre-commit`
  - Nix Flake (`flake.nix` + `.envrc` for `direnv`) providing `bun` and `lefthook` in `devShell`

---

## 3. Repository Structure

```text
.
├── .envrc                        # direnv config (`use flake`)
├── .gitignore                    # Ignores build/, .svelte-kit/, server-bin, src/lib/paraglide, etc.
├── .npmrc                        # engine-strict=true
├── .prettierignore               # Ignores lockfiles, *.json, *.md, /static/, src/paraglide/**/*
├── .prettierrc                   # 2 spaces, double quotes, no trailing commas, 100 char width
├── bun.lock                      # Bun lockfile
├── bun.nix                       # Nix dependency manifest auto-updated by `bun2nix -o bun.nix`
├── eslint.config.js              # ESLint 10 flat config
├── flake.lock / flake.nix        # Nix devShell, derivation, and NixOS module (scaffolded from personal homepage)
├── lefthook.yml                  # Pre-commit hook running `bun run check`
├── messages/                     # Translation source files
│   ├── de.json                   # German translations
│   └── en.json                   # English translations (baseLocale)
├── package.json                  # Scripts and dependencies
├── project.inlang/               # Inlang / Paraglide configuration
│   ├── settings.json             # Defines locales ("en", "de") and message path pattern
│   └── plugins/                  # Local ESM re-export stubs for Inlang plugins (required for builds)
│       ├── m-function-matcher-stub.js
│       └── message-format-stub.js
├── src/
│   ├── app.d.ts                  # Global App types (`App.PageData` defines `origin?: string`)
│   ├── images.d.ts               # Types for image imports by query suffix: `*&enhanced` (Picture), `*&inline` (data URI), `*&format=webp` (URL)
│   ├── app.html                  # HTML shell with `%paraglide.lang%` placeholder
│   ├── hooks.server.ts           # Server hooks: GDPR-anonymized visitor IP logging + Paraglide middleware
│   ├── hooks.ts                  # Universal reroute hook: `deLocalizeUrl(request.url).pathname`
│   ├── lib/
│   │   ├── assets/
│   │   │   ├── art/              # Sample artwork (art-1..3.jpeg, video-1.mp4) used by /demo
│   │   │   ├── card/             # card-image.png: business-card front artwork (imported with ?enhanced)
│   │   │   ├── work/             # Work media on `/`: painting-*.jpg, print-*.jpg (?enhanced), film-*.mp4 + film-*-poster.jpg
│   │   │   └── fonts/Reforma1969/ # Self-hosted Reforma 1969 woff2 files (400/700, normal/italic)
│   │   ├── tilt.svelte.ts        # `tilt()` attachment (orientation → pointer/touch fallback) + iOS `motion` permission state
│   │   ├── swipe.ts              # `swipe()` attachment: horizontal touch/pen swipe with live drag + flick detection
│   │   ├── click-guard.ts        # `clickGuard()`: tells a deliberate click on a flip surface from a drag end / double-click / selection (card + frames)
│   │   ├── card-intro.ts         # `cardIntro()` attachment + `introPending()`: once-per-load fly-in / peek intro (CSS animation, JS only interrupts / gates it)
│   │   ├── scroll-throw.ts       # `scrollThrow()` attachment on the landing hero: JS fallback for the scroll-driven card throw + focus handling
│   │   ├── code128.ts            # `code128(text)`: Code 128 barcode as an SVG path (the TV rating labels)
│   │   ├── placeholder.ts        # `placeholderImage(dataUri, w, h)`: CSS background that blurs a tiny inline preview via an SVG feGaussianBlur
│   │   ├── seo.ts                # `localizedUrl(origin, path, locale)` (canonical/hreflang URLs) + `ogLocales`
│   │   ├── components/
│   │   │   ├── index.ts          # Public exports: Button, GalleryImage, GalleryVideo, LanguageSwitcher
│   │   │   ├── BusinessCard.svelte # INTERNAL (not exported, import by path): flippable tilting card used on `/` (artwork front, paper back)
│   │   │   ├── Button.svelte     # <button> or <a> (when `href` is set); `secondary`, `disabled` variants; bindable `ref`
│   │   │   ├── GalleryFigure.svelte # INTERNAL (not exported): shared figure / mat (`framed`) / picture frame (`pictureFrame`, turnable with `backLabel`) / placard markup + CSS
│   │   │   ├── GalleryImage.svelte  # Artwork image (enhanced `Picture` or URL string) inside GalleryFigure
│   │   │   ├── GalleryVideo.svelte  # Muted looping video (plays only while ≥25% visible) with a localized Play/Pause control: a placard button, or (turnable `pictureFrame`) a push button on the television back
│   │   │   ├── TurnableFrame.svelte # INTERNAL (used by GalleryFigure): turns a picture frame over to its plywood back (or a television's back, `back="television"`) with a name sticker
│   │   │   └── LanguageSwitcher.svelte # Footer language nav (one link per locale, full-reload navigation); currently only on /demo
│   │   └── paraglide/            # Auto-generated Paraglide runtime & messages (git-ignored, generated by Vite)
│   └── routes/
│       ├── +layout.server.ts     # Exposes `origin` (`env.ORIGIN || url.origin`)
│       ├── +layout.svelte        # Fonts, design tokens (light/dark + data-theme override), reset, wall texture, default <title>
│       ├── +page.svelte          # Landing page: visually hidden <h1> (name), sticky hero (<BusinessCard /> thrown away on scroll while the framed first picture scrolls up beneath it), framed pictures + films, SEO head; no footer
│       ├── work/
│       │   └── +page.server.ts   # 301 redirect `/work` → `/#work` (`/de/work` → `/de#work`); keeps old / printed links working
│       └── demo/
│           └── +page.svelte      # Design-system prototype: components, type specimens, color swatches, theme toggle
├── static/
│   └── favicon.svg               # SVG favicon using brand colors (#994d38, #faf9f6)
├── svelte.config.js              # SvelteKit config using svelte-adapter-bun
├── tsconfig.json                 # TypeScript config extending ./.svelte-kit/tsconfig.json
└── vite.config.ts                # Vite config (SvelteKit, devtoolsJson, paraglideVitePlugin, enhancedImages)
```

---

## 4. Architecture & Key Technical Details

### 4.1 Routing & Server Hooks
- **`src/hooks.server.ts`**: Chains two handlers via `sequence(logVisitor, handleParaglide)`:
  1. `logVisitor`: Extracts the client IP from `x-forwarded-for` (or `event.getClientAddress()`), zeroes out the last IPv4 octet or last IPv6 segment for GDPR compliance, and logs `Visitor connected: <anonymizedIp> requested <url>` to stdout.
  2. `handleParaglide`: Runs `paraglideMiddleware` and replaces `%paraglide.lang%` in `src/app.html` with the resolved `locale`.
- **`src/hooks.ts`**: Exports `reroute = (request) => deLocalizeUrl(request.url).pathname` so localized URL paths map cleanly to SvelteKit routes.
- **`src/routes/+layout.server.ts`**: Reads `env.ORIGIN` from `$env/dynamic/private` and falls back to `url.origin`, passing `{ origin }` in `PageData`.

### 4.2 Internationalization (Paraglide JS / Inlang)
- **Locales:** `en` (base locale) and `de`.
- **Strategy:** `["url", "cookie", "preferredLanguage", "baseLocale"]` configured in `vite.config.ts`. `url` comes first so an explicit `/de/...` path always wins over a stale `PARAGLIDE_LOCALE` cookie. Because unprefixed paths resolve to `en`, the `url` strategy always matches; nothing calls `setLocale`, so the cookie is never written by the app.
- **Language Switcher (`LanguageSwitcher.svelte`):** Renders one entry per locale in `locales`, named by its autonym ("English", "Deutsch", via a `Record<Locale, string>` map — add an entry when adding a locale). The current locale is a `<span aria-current="true">`; the others are links built with `localizeHref(page.url.pathname + page.url.search, { locale })` (from `$app/state`), carrying `hreflang`/`lang`.
  - The links use `data-sveltekit-reload` on purpose: `m()` calls are not reactive and `<html lang>` is set by the server hook, so a client-side navigation between `/demo` and `/de/demo` would keep the old language.
  - `<LanguageSwitcher />` is placed per page (not in `+layout.svelte`), inside the page's own footer. **`/` has no footer and therefore no language switcher** (removed on request); only `/demo` has one (`.gallery-footer`). Because the `url` strategy always resolves unprefixed paths to `en`, the German landing page is then only reachable via a direct `/de` link.
  - Side effect: switching language is a full reload, so a theme forced via the `/demo` toggle resets to "System".
- **URLs:** `en` is unprefixed (`/`, `/demo`), `de` is prefixed (`/de`, `/de/demo`); `/work` / `/de/work` only redirect. Internal links must go through `localizeHref(...)` from `$lib/paraglide/runtime` so they keep the current locale. `localizeHref("/")` yields `/de/`, which SvelteKit 308-redirects to `/de`; strip the trailing slash (as the `/work` redirect does) or use `localizedUrl` from `$lib/seo` for absolute URLs.
- **Plugin Stubs:** `project.inlang/settings.json` points to local stub files in `project.inlang/plugins/` (`message-format-stub.js` and `m-function-matcher-stub.js`) that re-export `@inlang/plugin-message-format` and `@inlang/plugin-m-function-matcher` from `node_modules`. Do not remove `project.inlang/plugins/` as the Vite build relies on them.
- **Generated Code:** `src/lib/paraglide/` is generated automatically during `vite dev` or `vite build` and is ignored by Git. Note: `.prettierignore` currently lists `src/paraglide/**/*` whereas generated files live in `src/lib/paraglide/` (which is covered by `.gitignore`, and ESLint reads `.gitignore` via `includeIgnoreFile`). If `src/lib/paraglide` exists locally when running Prettier, Prettier may check or format it unless `src/lib/paraglide` is clean or formatted.
- **Usage in Components:** Import `{ m } from "$lib/paraglide/messages.js"` and call message functions (e.g., `m["wip.title"]()`, `m["demo.room_label"]({ number: "I" })`). Components in `src/lib/components/` may import `m` directly (e.g. `GalleryVideo` uses `video.*`).
- **Message Groups (`messages/{en,de}.json`, nested JSON → dotted keys):**
  - `site.*` — identity values used across pages (`site.name`, `site.email`, `site.instagram_handle`, `site.paypal_handle`); **identical in both locales**, kept as messages so they are editable in the JSON. Inject them into other messages via parameters (e.g. `m["card.meta_description"]({ name: m["site.name"]() })`).
  - `card.*` — landing page (`/`): meta description (covers work + contact), the business card's artwork alt text, contact labels, the flip buttons' accessible names, "Enable motion"
  - `work.*` — the work on `/`: visually hidden section headings, the sticker text for untitled pieces (`work.untitled`), one `*_alt` per picture and one `*_label` (video `aria-label`) per film
  - `frame.*` — accessible names of the turnable frames' (invisible) turn buttons (`frame.turn_over` / `frame.turn_back`)
  - `demo.*` — `/demo` page (titles, labels, sample copy, `aria-label`s)
  - `video.*` — `GalleryVideo` Play/Pause labels and default accessible name
  - `nav.*` — shared navigation (`nav.language` = language switcher `aria-label`)
- **Translation Rules:**
  - Every user-visible string *and* every `aria-label` / `<title>` must be a message, added to **both** `en.json` and `de.json` (a missing `de` key silently falls back to English).
  - Keep markup out of messages: render inline elements next to the message instead (e.g. `{m["demo.variant_with"]()} <code>infoText</code>`); do not use `{@html}`.
  - The artist's name, email and Instagram handle live in `site.*`. Never hard-code them in markup or repeat them in new messages; pass them as parameters (`{name}`). Known exception: the old "Josi's Art" strings in `demo.*`, because `/demo` is a frozen prototype.
  - `aria-label`s must **start with the element's visible text** (WCAG 2.5.3 Label in Name), e.g. visible "Contact" → label "Contact: show details". Buttons without visible text (like the card's `.flip-hit`) just need a descriptive label.
  - Not translated: language autonyms in the switcher, "Instagram", artwork titles (e.g. "Familienportrait", "Lammsbräu", "Hände", "Kuss", "Whale" — set as `title` in the work arrays of `src/routes/+page.svelte`, shown on the frame's back sticker; untitled pieces show `work.untitled`), font cut names, CSS token names, the catalog numbers on `/demo` ("Fig. 01").
  - Avoid `ß` in strings rendered with `text-transform: uppercase` (it becomes "SS"); use non-breaking spaces (`\u00a0`) in measurements like `120 × 95 cm`.

### 4.3 Styling & Design System
Everything is defined globally in `src/routes/+layout.svelte` (`body` uses `min-height: 100svh` with a `100vh` fallback). The look is a minimalist "white-cube" gallery: 1px hairline borders, no border radius, uncropped artwork, museum-style placards beneath media.

- **Color tokens** (use only the active tokens in components; `*-light` / `*-dark` variants hold the raw values):

  | Token | Light ("Museum Alabaster") | Dark ("Archival Charcoal") | Role |
  | :--- | :--- | :--- | :--- |
  | `--bg-color` | `#faf9f6` | `#111110` | Gallery wall / page background |
  | `--surface-color` | `#f2f0ea` | `#1a1a18` | Mat, pedestal, framed stage, hover fill |
  | `--text-color` | `#161615` | `#f0eee9` | Primary ink, primary button fill |
  | `--muted-color` | `#666560` | `#9e9c94` | Placard captions, secondary text |
  | `--border-color` | `#dcd9d0` | `#2c2b28` | 1px hairlines |
  | `--accent-color` | `#994d38` | `#e07a5f` | Terracotta accent, focus outlines, hover, selection |

  Picture frame tokens: `--frame-hi` / `--frame-mid` / `--frame-lo` (same light/dark pattern; moulding top / sides / bottom, warm black in light, graphite in dark), `--mat-color` / `--mat-core` (white passe-partout and the cut edge of the mat around the artwork; **the same in both themes**, a mat stays white on the dark wall, so there are no `-light` / `-dark` variants), `--frame-shadow` (cast on the wall by non-turnable frames; inside turnable frames it is overridden with a hairline contact shadow) and `--frame-cast` (colour of a turnable frame's `.turn-shadow`).

  Wall effects: `--wall-vignette` (radial gradient on a fixed `body::after` layer), `--wall-texture` (painted drywall on an **absolute** `body::before` layer covering the body (`body` and `.landing` are `display: flow-root`, so the last child's bottom margin can't collapse out of the box the wall covers and leave a bare strip at the page bottom), so it scrolls with the page and framed pictures stay nailed to their spot; 420px tile; `/` hides it and uses its own extended, zooming `.landing::before` instead (§4.5): an inline SVG orange-peel relief, `feTurbulence` as a height map lit by `feDiffuseLighting` from the top left; `--wall-texture-light` maps flat paint to white so only the bumps' shading darkens (`multiply`), `--wall-texture-dark` maps it to black so only their lit sides lighten (`screen`); both opaque, so the layer opacity alone sets the strength) with `--wall-grain-opacity` (0.06 in both themes) / `--wall-grain-blend`. Keep it subtle: no low-frequency mottling (it read as cloudy and ugly). The landing page zooms this layer during the card throw (§4.5).
- **Theme switching:** Light tokens are the `:root` defaults; dark tokens apply under `@media (prefers-color-scheme: dark)` unless `<html data-theme="light">`. `<html data-theme="dark">` forces dark. The `/demo` theme toggle sets/removes this attribute client-side (it is not persisted and survives client-side navigation until reload).
- **Typography:** `--font-serif` = `"Reforma1969", Georgia, "Times New Roman", Times, serif` (body font via `--font-family`; weights 400 Blanca and 700 Negra, each with italics). `--font-mono` = `ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, monospace` for catalog tags, labels and placard numbers (usually uppercase with letter-spacing).
- **Spacing & layout:** `--space-xs` `0.375rem`, `--space-sm` `0.75rem`, `--space-md` `1.5rem`, `--space-lg` `3rem`, `--space-xl` `5rem`; `--max-width-gallery` `1120px`.
- **Accessibility conventions:** `:focus-visible` outlines use `--accent-color` (2px, offset); components provide `@media (forced-colors: active)` fallbacks; `GalleryVideo` only autoplays when `prefers-reduced-motion` is not set and always offers a Play/Pause control (on turnable film frames it is on the television back, so it takes a turn to reach).

### 4.4 Landing Page: Business Card, Flip, Swipe & Tilt
- **Card content:** portrait 55:85 on every viewport. Front = only the artwork (`<enhanced:img>`, `object-fit: cover`, eager + `fetchpriority="high"`, a pink/orange gradient placeholder while it loads). Back = name, email, Instagram, PayPal (no work link: the work is right below) (+ the iOS "Enable motion" button) on paper. Link URLs are built from the `site.*` handles in the component. The page's `<h1>` (the name) is visually hidden in `+page.svelte`, because the back face is `inert` while the artwork is shown.
- **Layering** in `BusinessCard.svelte` (one transform per element; mixing them is the usual failure):
  `.card-stage` (attachments `tilt()`, `swipe()`, `cardIntro()`; `perspective`; `container-type: inline-size`; sizing; angle custom properties) → `.card-shadow` (separate, does not flip) + `.card-tilt` (`rotateX/Y(var(--tilt-*))`) → `.card-inner` (`rotateY(var(--card-angle))`, grid) → two `.face`s (stacked via `grid-area: 1 / 1`) + four `.edge` strips.
  - Never put `opacity < 1`, `filter` or non-visible `overflow` on `.card-tilt` / `.card-inner`; it flattens `preserve-3d`. Faces are leaves and may use `overflow: clip`.
- **Default face:** the front (artwork). `turns` starts at `0`, so `--flip-angle` is `0deg` from the server-rendered style and the back is `inert` until turned.
- **Angle model:** registered properties `@property --flip-angle` / `--hint-angle` (`<angle>`) live on `.card-stage`; `--card-angle` = their sum. `--flip-angle` = `turns · 180° + dragAngle` (inline style), transitioned on the stage (0.7s; 80ms while dragging). `turns` accumulates (±1 per flip), so a swipe always turns the card the way the finger moves; the visible face is the parity of `turns`.
- **Flipping:** each face is covered by a transparent full-face `<button class="flip-hit">` (labels `card.show_back_label` / `card.show_front_label`; the back's is last in DOM order; links and `.actions` sit above it with `z-index: 2`). There are intentionally **no visible flip buttons**. Clicks are ignored after drags > 8px, double-clicks and text selections; keyboard clicks (`detail === 0`) always flip (`clickGuard()` in `click-guard.ts`, shared with the turnable frames). The hidden face is `inert` + `pointer-events: none`. If focus was on the card, it moves to the email link (back) or the front button (front) after `await tick()`.
- **`swipe.ts`:** touch/pen only (mouse uses click). 8px slop, then horizontal axis lock (|dx| > 1.5·|dy|), pointer capture, live `onDrag` (card follows the finger), commit on release past half the width or on a flick (≥ 0.5 px/ms, ≥ 30px), otherwise spring back. A second pointer (pinch) cancels. The click following a swipe is suppressed (capture-phase blocker). `lostpointercapture` only cancels when it targets the stage itself: taking capture makes the touched element lose its implicit touch capture, and that event bubbles up (synthetic tests can't catch this, because `setPointerCapture` throws for them).
- **Intro (`card-intro.ts` + CSS in `BusinessCard.svelte`):** a pure CSS animation on `.card-stage.intro`, so it starts with the first paint (no flash of the card at rest before hydration) and always ends at rest, even without JS. `card-drop` (0.15 s delay, 0.95 s) animates the stage's `translate` (from `-100vh - 100%`) and `rotate` (−7° → 0) — individual transform properties, never the 3D layers' `transform`; `card-shadow-drop` fades the shadow in; `card-peek` (from 0.6 s, i.e. while the card is still landing, 2.8 s) turns `--hint-angle` one continuous 0 → 360° (same direction as a right swipe): eases in from rest, drifts slowly 170° → 190° past the contact side, eases out; the bezier end/start slopes match the drift speed so the velocity is continuous at the keyframes. 360° looks like 0°, so the end needs no jump. All fill `backwards` only. Gated on `prefers-reduced-motion: no-preference`. The component renders the `intro` class only while `introPending()` (module flag, never set on the server), so it plays once per page load, not on client-side navigations back to `/`. The attachment: marks it played; on any pointerdown/keydown/wheel (a wheel scroll throws the card, which must not leave mid-turn) cancels the CSS animations (sticky for CSS animations) and eases `translate` / `rotate` / shadow opacity to rest and `--hint-angle` to 0° or (past 180°) forwards to 360° in 350 ms via WAAPI; pauses it while the tab is hidden and restarts it from 0 when visible; cancels `card-peek` without `CSS.registerProperty` (the angle would jump). It does not wait for the artwork (the gradient placeholder shows if it is still loading).
- **White-box fix / shadow:** the shadow is a filled, blurred rectangle (an outer `box-shadow` leaves an unpainted hole that showed mid-flip), moved via `transform` by `--tilt-n*` and scaled by `|cos(--card-angle)|` so it narrows with the card. `filter` is fine there (outside the 3D chain). Face children, the artwork and pseudo-elements also get `backface-visibility: hidden` (WebKit doesn't hide composited descendants of a back-facing face).
- **Thickness:** `--card-depth: clamp(2px, 0.8cqi, 4px)` (≈ 0.4 mm at card scale; never register it, `cqi` must resolve at the use site). Faces sit at `translateZ(±depth/2)`; four outward-facing, backface-hidden `.edge` strips (cream `--edge*` colours) close the sides. Mostly visible during the flip/hint.
- **Paper back:** fixed paper/ink colours on `.card-stage` (`--paper`, `--ink`, `--ink-muted`, `--paper-accent`, `--paper-line`; dimmed paper in dark mode — a real card stays paper-coloured). `.face.back` re-maps the theme tokens (`--bg-color`, `--text-color`, `--accent-color`, …) to them, so links, focus rings and `Button` follow. The texture is an inline SVG (feTurbulence grain + fibres, tinted/transparent via feColorMatrix) on the face background; a soft sheen (`::after`, `z-index: -1`) drifts with the tilt. No sheen on the artwork.
- **Sizing:** `width: min(100%, 16rem, max(14rem, (100svh - var(--card-reserved)) · 55/85))` (16rem keeps it a small object next to the framed paintings, which are ~27–30rem on desktop; the 650px source stays sharp on 2× screens); the landing page sets `--card-reserved: 5rem` (the hero view's block padding plus air); short landscape phones overflow below the 14rem floor. Text uses `clamp(<rem>, <n>cqi, <max>)`.
- **Reduced motion:** no tilt, no intro, no flip transition/rotation; faces crossfade, edges hidden; swipes still flip. **Forced colors:** shadow, sheen, edges and paper texture hidden; `CanvasText` borders.
- **`tilt.svelte.ts`**: writes `--tilt-x` / `--tilt-y` (deg) and `--tilt-nx` / `--tilt-ny` (−1…1) on its node.
  - Input priority: device sensors → mouse/pen position across the viewport → touch position while a finger is down on the card (`touch-action: pan-y pinch-zoom`: horizontal pans reach the swipe, vertical pans scroll the page and end the touch tilt / swipe with `pointercancel`).
  - Sensor sources, best first (a better source takes over for good and re-centres): `deviceorientation` → `deviceorientationabsolute` → the low-pass-filtered gravity vector of `devicemotion` (beta = atan2(y, z), gamma = atan2(−x, hypot(y, z))). Only non-null readings count; phones without a gyroscope send null `deviceorientation` values.
  - Orientation: neutral position is a wrapped exponential moving average (re-centres in ~2 s), deltas clamped to ±25° → ±10° tilt, gimbal-lock fade near ±90°, axes mapped by `screen.orientation.angle` (fallback `window.orientation`), 0.3° dead zone; the rAF loop stops once settled.
  - iOS: `motion.permission` is `"prompt"` only when `DeviceOrientationEvent.requestPermission` exists **and** the device is an iPhone/iPad (`isAppleTouchDevice()`; iPadOS reports a Mac UA with touch points). Chromium (desktop and Android) also exposes `requestPermission` but resolves it silently as `"granted"`, so a button there would do nothing. The card then shows an "Enable motion" button on the back that calls `requestOrientationPermission()` synchronously in the click handler. Any valid reading flips the state to `"granted"`.

### 4.5 Landing Page: Scroll Throw & Hero Frame
- **Structure** (`src/routes/+page.svelte`): `.hero#contact` (attachment `scrollThrow()`) → `.hero-view` (100svh, holding `.card-throw`, the full-width wrapper around `<BusinessCard />`; full width because the card is an inline-size container and would collapse in a shrink-to-fit wrapper) followed by `.hero-frame-view#work` (holding `.hero-frame`: the first picture, turnable `GalleryImage pictureFrame`, eager, exactly the size of the paintings that follow: `.hero-frame-view` has the gallery's content box (`--max-width-gallery`, `--gallery-pad`), the frame takes a painting column's width (`min(100%, 26rem)`, from 640px `(100% − --gap-col) / 2`; `--gap-col` lives on `.landing` for this), capped by `--fit-screen` so it fits one screen, and it shares the paintings' `--frame-ratio` and `sizes` (`frameRatio([heroPainting, ...paintings])`); clearly larger than the card). `#work` (target of the `/work` redirect) is the frame's view, so it lands with the frame centred. In the scrubbed layout the view is **not** a full screen (that left a big hole above the gallery): `padding-top: 50svh − frame height / 2`, `padding-bottom: --gap-row`, so the frame is centred when the view reaches the top (its centre stays at 150svh, the zoom origin) and the first paintings follow one row gap below. The frame height is computed in CSS from the same sizes the frame uses (`--hero-w` like `.hero-frame`'s width, written with padding percentages = the hero's width; moulding `1.6cqi`, mat `7cqi` (×1.15 at the bottom) clamped as in `GalleryFigure`; `--hero-window-ratio` from `+page.svelte`); keep it in sync when changing the frame's width formula or `GalleryFigure`'s moulding / mat sizes. The sticky range is therefore slightly shorter than a screen (≈ 86–98svh), after the card has left. The card comes first in the DOM, so Tab and screen readers reach it before the frame. The card's artwork painting is deliberately not part of the gallery. Then `.gallery` (pictures, films) and `.page-footer` (Contact link + `LanguageSwitcher`). `.landing` uses `overflow-x: clip` (not `hidden`, which would create a scroll container and break sticky).
- **Scroll throw:** `.hero-view` is `position: sticky; top: 0; z-index: 1` for one screen of scrolling (the hero is its two views), so the card stays in place while `.hero-frame-view` scrolls up beneath it in the normal flow (the frame is never faded or hidden). The sticky view covers the frame, so it has `pointer-events: none` and only the card (`.card-throw > *`) takes pointer input again; keep that, or the frame's turn button / swipe / hover stop working.
- **Animations:** three global keyframes, all `hero-*` (the prefix is what `scroll-throw.ts` matches, so keep it and don't reuse it elsewhere), animating only `translate` / `rotate` / `scale` so the compositor runs them in step with scrolling. Don't go back to animating a progress custom property and deriving transforms with `calc()`: that restyles the card subtree on the main thread every frame and lags behind the scroll (it was janky). Timing lives in the keyframes (`animation-timing-function` per keyframe):
  - `hero-card-throw` on `.card-throw`: `translate` 0 → `calc(-50vh - 100%)` (half the view plus the card's height, clear of the top at any scale) and `rotate` 0 → −7° (the way it flew in), ease-in cubic, done at 85%.
  - `hero-card-recede` on `.card-throw`: `scale` 1 → 0.55, ease-in-out, done at 85%: mid-scroll a small card hangs above the large painting rising beneath it.
  - `hero-approach` on `.landing::before` (the landing page's wall) **and** `.hero-frame`: `scale` 1/1.4 → 1 over the whole screen, ease-in-out, like walking up to the wall. Both scale about the same point, the first painting's centre: the frame about its own centre, the wall via `transform-origin: 50% 250svh` (the frame view spans 100–200svh; the layer reaches 100svh above the page: `top: -100svh`, `left/right: -25%`, `bottom: 0`, so scaled down it still covers the viewport; clipped sideways by `.landing`, overflow above the page isn't scrollable). So the painting stays nailed even mid-zoom, and everything ends at natural scale. Keep the two in sync (same keyframes, timeline, range) and keep the origin in step with the hero layout. Only declared inside `@supports (animation-timeline: scroll())`: its start (71%) is not a resting state, so the paused fallback would leave wall and painting small; without scroll timelines there is no zoom.
  - With `@supports (animation-timeline: scroll())` they get `animation-timeline: scroll(root)` + `animation-range: 0 100svh` (after the `animation` shorthand, which resets both). The wall scrolls with the page everywhere, so below the hero the pictures are nailed to it by construction. `.card-throw` must stay a separate element: `.card-stage`'s `translate` / `rotate` belong to `card-drop`, and `card-intro.ts` reads them back and calls `getAnimations({ subtree: true })` on it.
- **`scroll-throw.ts`:** where scroll timelines are unsupported, CSS gives the throw animations (no `hero-approach` there) `animation-duration: 1s` + `animation-play-state: paused`, and the attachment scrubs them on scroll (rAF-throttled): it sets `currentTime = progress · 1000` on every `CSSAnimation` named `hero-*` in `document.getAnimations()` (the only call that includes pseudo-element animations; re-queried each time because they are recreated when styles change). Without JavaScript they stay at rest: the card sits still for a screen and the frame scrolls in beneath it. In both paths, keyboard focus (`:focus-visible`) entering the thrown card scrolls back to the top, and entering the hero frame scrolls to `#work`; pointer focus is ignored so a press on a half-thrown card can't move the page before the click.
- **Reduced motion:** no sticky, no throw, no wall zoom: the card fills the first screen, the frame follows in the normal flow.

### 4.6 Work (on `/`)
- Data lives in `src/routes/+page.svelte`: `heroPainting` (the frame revealed beneath the card) and three arrays (`paintings`, `prints`, `films`). There are no catalog numbers, visible headings (the `h2`s are visually hidden) or title placards: every piece passes `backLabel={title ?? untitled}`, so its name sits on the back of the frame. Films have no placard row: their Play/Pause control is a button on the television back. To add a piece: put the file in `src/lib/assets/work/`, import it as described under "Loading" below (images: `?w=400;600;800;1200&enhanced` + a `…&inline` placeholder; films: plain video import + a `…&format=webp` poster + a placeholder), add an entry and its `work.*_alt` / `*_label` message in **both** locales.
- **Picture frames:** every piece uses the `pictureFrame` variant of `GalleryImage` / `GalleryVideo` (default off, so `/demo` is unaffected). In `GalleryFigure` the figure becomes an inline-size container; the moulding is a real `border` (`clamp(4px, 1.6cqi, 9px)`, four shades meeting in mitred corners, lit from above), the mat is padding (`--frame-mat`, default `clamp(14px, 7cqi, 40px)`, bottom ×1.15) and the media sits in a `.frame-window`. Shadows are only depth garnish, so under forced colors the frame collapses to a 1px `CanvasText` double rule. `--frame-width` / `--mat-width` live on the figure (unregistered, so `cqi` resolves at the use site) so the back can match them.
- **Turnable frames** (`backLabel` on `GalleryImage` / `GalleryVideo` → `GalleryFigure` → `TurnableFrame.svelte`; needs `pictureFrame`): only the `.artwork-stage` turns (any placard row stays below, outside the 3D chain). Same model as the card: accumulating `turns`; registered `@property --turn-angle` / `--hover-angle` on `.turn-stage`, transitioned there (0.7 s, 80 ms while dragging; hover 0.35 s), `--angle` = their sum. `.turn-inner` gets `translateZ(--lift · --lift-height) rotateY(--angle)` with `--lift = |sin(--angle)|`: the frame comes off the wall while turning (hover's 7° lifts it a touch). The wall shadow is a separate `.turn-shadow` (first child of `.turn-stage`, outside the turning part): a filled, blurred `--frame-cast` rectangle that at rest reproduces the old box-shadow and, with `--lift`, drops, blurs, spreads and fades a little, while its width follows `max(|cos(--angle)|, 0.06)`; hidden under forced colors, `swipe()` with `touch-action: pan-y pinch-zoom`, transparent `.flip-hit` buttons (`frame.turn_over` / `frame.turn_back`; the back's has `aria-describedby` → the sticker, so the name is announced), hidden side `inert`, focus follows after `tick()`. Both sides share one grid cell, so the back always has the frame's exact size and orientation (films stay landscape). Back (`back` prop, from `GalleryFigure`; `GalleryVideo` always passes `"television"`): **wood** (default): a raw-wood back rim at 2.6 × the moulding width that stands proud of the recessed plywood (per-side border shades lit from above, directional inset shadows the top / left rails cast on the plywood, a dark seam), plywood texture (inline SVG, 1200 × 400 tile, stretched `feTurbulence` grain; its filters' region is the tile (`x/y=0`, `100%`), so `stitchTiles` makes it seamless; each board shows its own cut (`--plywood-offset`) and a slightly lighter or darker sheet (`--plywood-tint`, ±6% white / black), drawn from the same seeded stream as the sticker, after it, so the sticker values don't change), a sawtooth hanger (nail at each end) that really stands off the board (see relief below), a paper sticker placed by hand: tilt (−5…4°) and offset (±12cqi sideways, −6…14cqi vertically) come from a mulberry32 PRNG seeded by the piece's position on the page (`seed` prop: `GalleryImage` / `GalleryVideo` → `GalleryFigure` → `TurnableFrame`; `+page.svelte` numbers the pieces top to bottom from 0 = hero via `paintingSeed` / `printSeed` / `filmSeed`), so it is the same on every load and on server and client; the TV rating labels ignore it and stay straight; fixed wood colours with a dimmer dark-mode set. **television** (films): black plastic in both themes, with the same raised-rim treatment as the wood (casing rim at 1.7 × the moulding width, per-side shades lit from above, directional inset shadows on the back panel, a dark seam; the housing is a real raised box (relief below) with bevelled top edges and a shadow painted on the panel; vent slots have a lit lower lip, so they read as cut in) (`--tv-*` on `.turn-stage.is-television`; the edges' back half follows via `--edge-back`), a raised rear housing with two rows of vent slots, four VESA mount holes and a recessed port panel, all CSS gradients on `aria-hidden` spans; the name is a mono, uppercase rating label with a real Code 128 barcode of it (`code128()` in `src/lib/code128.ts`: code set B, Latin-1 umlauts via FNC4, an SVG path with quiet zones; verified against JsBarcode and decoded with ZXing). A `backAction` snippet (`GalleryVideo` → `GalleryFigure` → `TurnableFrame`, television only) renders after the back's turn button (Tab reaches it next) and above it (`z-index: 2`): the film's Play/Pause push button (round cap in a recessed well showing the action's symbol, embossed label, green status LED while playing; both words share one grid cell with the inactive one `visibility: hidden`, so the width never changes and only the current word is in the accessible name; plain bordered text under forced colors). `.back-action` has `will-change: transform` (its own layer), so hover / press / label repaints don't repaint a patch of the rotated, textured back, which left 1px seams beside the button. Its decorations are hidden under forced colors. **Relief (real 3D):** what stands off a back can't live in the back face (`overflow: clip` and the face's own flattening would squash it), so `.relief` is a sibling of the faces in `.turn-inner`: inset by `--back-rim` (the back's border, 2.6 / 1.7 × the moulding width), `rotateY(180deg) translateZ(depth / 2)` like the back face, `preserve-3d`, `pointer-events: none`, `inert` / `.is-hidden` with the back. Each `.box` (`.hanger`, `.tv-housing`) is pushed out by `--depth` (hanger `clamp(3px, 1.1cqi, 7px)`, housing `clamp(6px, 2.2cqi, 14px)`) and has four `.wall`s (snippet `walls()`) rotated from its edges back down to the back (`--wall-*` colours, lit from above). The top surface and its children are backface-hidden; the walls are not (the frame occludes them from the front), so edge-on the strip / housing visibly sticks out of the frame's profile. Shadows on the board are painted in the back face (`.hanger-shadow`, `.housing-shadow`, same footprint). The television's rating label and the Play/Pause `backAction` live on the housing's top surface (positions relative to the housing); only `.back-action` takes pointer input, other clicks fall through to the back's `.flip-hit`, and in DOM order it follows the back face, so Tab reaches it right after the turn button. The wooden sticker stays in the back face (`sticker()` snippet, rendered in one place or the other). Reduced motion: relief and boxes flat (`transform: none`, `transform-style: flat`), walls hidden, crossfading with the back; forced colors: walls and decorations hidden. Depth: left/right `.edge` strips (`--frame-depth`). Media descendants get `backface-visibility: hidden` (WebKit). Hover (`hover: hover`, no reduced motion) sets `--hover-angle: 7deg` as an affordance. Reduced motion: crossfade; forced colors: plain `Canvas` back with `CanvasText` borders.
  - `--frame-ratio` (set per group with `frameRatio()`) gives every mat window in a group the narrowest piece's aspect ratio, so frames in a row are the same size and wider pieces get a little more mat above/below. It is skipped when a group's ratios differ by more than 10% and never set on films.
  - Prints get wider mats (`--frame-mat: clamp(16px, 9.5cqi, 44px)`) and closer spacing; films use `--frame-mat: 0px` (moulding only, near-black letterbox).
  - Gaps: `--gap-row` (`clamp(4rem, 9vw, 7rem)`, also beneath the hero frame) and `--gap-col` live on `.landing`. Layout: one column (max 26rem) on phones, the remaining two paintings side by side and the prints in pairs with the third centred from 640px, prints 3-up from 1000px (flex rows, centred). Keep `sizes` in sync: the artwork is ≈ 83% of its column.
- **Loading** (so a frame never shows an empty box with alt text while its picture loads):
  - **Placeholder:** every piece gets a tiny preview inlined into the HTML, generated at build time by the imagetools instance enhanced-img registers: `…jpg?w=24&format=webp&quality=40&blur=0.6&inline` (posters: `w=32`) → a ~300 B data URI (`blur=0.6` only shrinks the WebP; the visible blur is the SVG's) (`placeholder` in the work data → `placeholder` prop of `GalleryImage` / `GalleryVideo`). `placeholderImage()` (`src/lib/placeholder.ts`) wraps it in an SVG `feGaussianBlur` (a plain upscale looks blocky) and the components set it as `background-image` on the media element itself: the `<img>` box is exactly the artwork's (enhanced-img sets `width` / `height`), whereas `.frame-window` would spill it into the mat band of a `--frame-ratio` window. Never blur with CSS `filter` there: it gives the media its own compositor layer inside the turnable frame's 3D chain (the WebKit back-face problem). `img/video.artwork-media` has `background-size: cover` and `color: transparent` (hides the alt text Firefox / Safari draw while loading, Chrome doesn't; it stays in the accessibility tree). No fade-in: the picture simply paints over the preview.
  - **Widths:** `sizes` on `GalleryImage` does **not** decide which widths get generated: enhanced-img can't see it through a component prop and would fall back to half + full size (≈ 1000 / 2000 px). The widths come from the import (`?w=400;600;800;1200&enhanced`); `sizes` only picks among them. AVIF + WebP + JPEG fallback (enhanced-img's defaults).
  - **Posters:** `poster` takes a single URL, so they are resized by imagetools: `…-poster.jpg?w=1280&quality=70&format=webp`.
  - **Query order matters for TypeScript:** `src/images.d.ts` types the imports by their suffix (`*&enhanced`, `*&inline`, `*&format=webp`), so each query ends with that directive.
- Media prep (keep doing this for new files): convert HEIC/PNG to JPEG, strip metadata but keep the ICC profile (`exiftool -all= --icc_profile:all` — iPhone photos carry GPS), re-encode videos without audio and with `+faststart` (`ffmpeg -an -c:v libx264 -crf 24 -preset slow -pix_fmt yuv420p -movflags +faststart`) and extract a poster frame. Check exports for black frames (`ffmpeg -i film.mp4 -vf blackdetect=d=0.01:pix_th=0.10 -an -f null -`): `film-hands.mp4` came with 8-frame black gaps between its drawings (flicker), repaired by holding the previous drawing over each gap.

### 4.7 Development Server Notes
- `vite.config.ts` uses filesystem polling (`usePolling: true`, `interval: 100`, ignoring `**/.direnv/**`) for reliable HMR across environments.
- Always launch Vite in **Bun-only mode** (`bun --bun run dev`, see `§0.1`) so Paraglide's plugin stubs resolve cleanly without Node `data:`-URL resolution errors.

---

## 5. Build, Scripts & Deployment

### 5.1 NPM / Bun Scripts (`package.json`)
> Prefer `bun --bun run <script>` (Bun-only mode, see `§0.1`) on hosts that also have Node.js on `PATH`.

| Script | Command | Purpose |
| :--- | :--- | :--- |
| `bun --bun run dev` | `vite dev` | Start local development server (default `http://localhost:5173`) |
| `bun --bun run build` | `vite build` | Build production SvelteKit bundle into `./build` (via `svelte-adapter-bun`) |
| `bun --bun run build-bin` | `vite build && bun build --compile --outfile=server-bin --target=bun ./build/index.js` | Build SvelteKit output into `./build` AND compile `./build/index.js` into a standalone `./server-bin` binary |
| `bun --bun run preview` | `vite preview` | Preview production build locally |
| `bun --bun run check` | `prettier --check . && eslint . && svelte-kit sync && svelte-check --tsconfig ./tsconfig.json` | Full quality gate (formatting, linting, types) — also run by `lefthook` on `pre-commit` |
| `bun --bun run format` | `prettier --write .` | Format codebase with Prettier |
| `bun --bun run lint` | `prettier --check . && eslint .` | Check formatting and ESLint rules |
| `postinstall` | `if command -v bun2nix …; then bun2nix -o bun.nix; fi` | Regenerates `bun.nix` whenever dependencies are installed/updated; guarded so installs without devDependencies still succeed |

### 5.2 Nixner Deployment (Production)
- **Live Domain:** `https://josis.art` (`www.josis.art` 301-redirects to `https://josis.art`)
- **Hosting:** Hosted on `nixner` (GCP NixOS VM) via `configured.server.services.bun-sites` (`hosts/nixner/sites.nix`, site `josis-art`, binary `josis-art`), behind Nginx (ACME TLS + Brotli) over a Unix domain socket.
- **Deployment Mechanism:** Push-deployed via Nix (`nix build` → `nix copy` → restricted `deploy` SSH wrapper activating `/nix/var/nix/profiles/sites/josis-art` and restarting `site-josis-art.service`).
- **Environment Variables Injected by `bun-sites`:**
  - `NODE_ENV=production`
  - `ORIGIN=https://josis.art` (used by SvelteKit CSRF protection and `src/routes/+layout.server.ts`)
  - `SOCKET_PATH=/run/site-josis-art/server.sock` (bound natively by `svelte-adapter-bun`)
- **Server Documentation (`NixConfig`):**
  - [Server & Deployment Architecture (`DEPLOYMENT.md`)](https://github.com/m4r1vs/NixConfig/blob/main/nixos-modules/server/docs/DEPLOYMENT.md)
  - [Hosting Bun/SvelteKit Apps (`BUN-APPS.md`)](https://github.com/m4r1vs/NixConfig/blob/main/nixos-modules/server/docs/BUN-APPS.md)

### 5.3 Nix Flake (`flake.nix`)
- Originally scaffolded from `marius.niveri.dev` (`homepage-server`).
- Provides a reproducible `devShell` with `bun`, `lefthook`, and `ORIGIN = "http://localhost:5173"`, plus a `bun2nix` package derivation.
- Note: `bun2nix` is a devDependency, so a normal `bun install` provides it to the `postinstall` script; the `command -v` guard only skips regeneration when devDependencies are absent.
