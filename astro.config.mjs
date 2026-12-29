import { unified } from "@astrojs/markdown-remark";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import tailwind from "@astrojs/tailwind";
import terser from "@rollup/plugin-terser";
import { defineConfig } from "astro/config";
import expressiveCode from "astro-expressive-code";
import icon from "astro-icon";
import rehypeExternalLinks from "rehype-external-links";
import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";

import { CODE_THEME, USER_SITE } from "./src/config.ts";

import updateConfig from "./src/integration/updateConfig.ts";

import { remarkReadingTime } from "./src/plugins/remark-reading-time";

import react from "@astrojs/react";
import blogRedirects from "./src/blogRedirects.ts";

// https://astro.build/config
export default defineConfig({
  site: USER_SITE,
  output: "static",
  redirects: blogRedirects,
  style: {
    scss: {
      includePaths: ["./src/styles"],
    },
  },
  integrations: [updateConfig(), expressiveCode({
    themes: [CODE_THEME],
    styleOverrides: {
      borderRadius: "0.75rem",
    },
  }), mdx(), icon(), terser({
    compress: true,
    mangle: true,
  }), sitemap(), tailwind({
    configFile: "./tailwind.config.mjs",
  }), react()],
  markdown: {
    processor: unified({
    remarkPlugins: [remarkMath, remarkReadingTime],
    rehypePlugins: [
      rehypeKatex,
      [
        rehypeExternalLinks,
        {
          rel: "noopener noreferrer",
          content: { type: "text", value: "↗" },
        },
      ],
    ],
    }),
  },

  // Content Security Policy
  vite: {
    plugins: [
      {
        name: "stable-webfonts",
        enforce: "pre",
        transform(css, id) {
          // Late slices should never reflow a paragraph that is already visible.
          if (/\/(lxgw-wenkai-webfont|@fontsource\/jetbrains-mono)\/[^/]+\.css$/.test(id)) {
            return css.replaceAll("font-display: swap", "font-display: optional");
          }
        },
      },
      {
        name: 'csp-headers',
        transformIndexHtml() {
          return [
            {
              tag: 'meta',
              attrs: {
                'http-equiv': 'Content-Security-Policy',
                content: [
                  "default-src 'self'",
                  "script-src 'self' 'unsafe-inline' 'unsafe-eval' cdn.staticfile.net cdn.jsdelivr.net",
                  "style-src 'self' 'unsafe-inline' fonts.googleapis.com cdn.staticfile.net",
                  "img-src 'self' data: https:",
                  "font-src 'self' data: fonts.gstatic.com cdn.staticfile.net",
                  "connect-src 'self' https:",
                  "frame-src 'self' https:",
                  "media-src 'self' https:",
                ].join('; '),
              },
            },
          ];
        },
      },
    ],
    css: {
      preprocessorOptions: {
        scss: {
          api: "modern-compiler",
        },
      },
    },
  },
});
