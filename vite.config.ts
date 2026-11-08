import { paraglideVitePlugin } from "@inlang/paraglide-js";
import devtoolsJson from "vite-plugin-devtools-json";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";
import { enhancedImages } from "@sveltejs/enhanced-img";
import path from "node:path";

const root = path.resolve(".");

export default defineConfig({
  root,
  plugins: [
    sveltekit(),
    devtoolsJson(),
    paraglideVitePlugin({
      project: path.resolve(root, "project.inlang"),
      outdir: path.resolve(root, "src/lib/paraglide"),
      strategy: ["url", "cookie", "preferredLanguage", "baseLocale"]
    }),
    enhancedImages()
  ],
  server: {
    watch: {
      usePolling: true,
      interval: 100,
      ignored: ["**/.direnv/**"]
    }
  }
});
