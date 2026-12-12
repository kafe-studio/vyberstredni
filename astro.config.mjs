import { defineConfig, fontProviders } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
import sitemap from "@astrojs/sitemap";
import { siteConfig } from "./src/config/site";
import tailwindcss from "@tailwindcss/vite";
import icon from "astro-icon";
import { unified } from "@astrojs/markdown-remark";
import remarkReadingTime from "remark-reading-time";

export default defineConfig({
  site: "https://jaknaskolu.cz",
  base: "/vyberstredni",
  output: "server",
  trailingSlash: "always",
  adapter: cloudflare({
    configPath: "./wrangler.jsonc",
    persistState: true,
    prerenderEnvironment: "node",
  }),
  integrations: [
    // While the quick quiz is off, /test/ is only a redirect page (see siteConfig.quickQuizEnabled).
    sitemap({ filter: (page) => siteConfig.quickQuizEnabled || !page.endsWith("/vyberstredni/test/") }),
    icon(),
  ],
  markdown: {
    processor: unified({
      remarkPlugins: [
        remarkReadingTime,
        () => {
          return function (_tree, file) {
            file.data.astro.frontmatter.minutesRead =
              file.data.readingTime.minutes;
          };
        },
      ],
    }),
  },
  prefetch: {
    prefetchAll: true,
    defaultStrategy: "hover",
  },
  build: {
    inlineStylesheets: "auto",
  },
  fonts: [
    {
      provider: fontProviders.fontsource(),
      name: "Nunito",
      cssVariable: "--font-nunito",
      weights: ["400 900"],
      styles: ["normal"],
      subsets: ["latin", "latin-ext"],
      fallbacks: ["ui-sans-serif", "system-ui", "sans-serif"],
    },
    {
      provider: fontProviders.fontsource(),
      name: "Caveat",
      cssVariable: "--font-caveat",
      weights: ["500 700"],
      styles: ["normal"],
      subsets: ["latin", "latin-ext"],
      fallbacks: ["cursive"],
    },
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
