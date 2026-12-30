import adapter from "svelte-adapter-bun";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";

/** @type {import('@sveltejs/kit').Config} */
const config = {
  preprocess: [vitePreprocess()],
  kit: {
    adapter: adapter({
      out: "build",
      serveAssets: true,
      precompress: true
    }),
    csp: {
      mode: "auto",
      directives: {
        "default-src": ["self"],
        "base-uri": ["self"],
        "object-src": ["none"],
        "frame-ancestors": ["none"],
        "form-action": ["self"],
        "script-src": ["self"],
        "img-src": ["self", "data:"],
        "font-src": ["self"],
        "media-src": ["self"],
        "style-src": ["self", "unsafe-inline"]
      }
    }
  }
};

export default config;
