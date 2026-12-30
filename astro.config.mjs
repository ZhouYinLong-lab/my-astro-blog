import { unified } from "@astrojs/markdown-remark";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import tailwind from "tailwindcss";
import autoprefixer from "autoprefixer";
import { defineConfig } from "astro/config";
import expressiveCode from "astro-expressive-code";
import icon from "astro-icon";
import rehypeExternalLinks from "rehype-external-links";
import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";

import { CODE_THEME, USER_SITE } from "./src/config.ts";

import updateConfig from "./src/integration/updateConfig.ts";

import { remarkMdxImages } from "./src/plugins/remark-mdx-images";
import { remarkOutline } from "./src/plugins/remark-outline";
import { remarkReadingTime } from "./src/plugins/remark-reading-time";

import react from "@astrojs/react";
import blogRedirects from "./src/blogRedirects.ts";

// https://astro.build/config
export default defineConfig({
  site: USER_SITE,
  output: "static",
  redirects: blogRedirects,
  integrations: [updateConfig(), expressiveCode({
    themes: [CODE_THEME],
    styleOverrides: {
      borderRadius: "0.75rem",
    },
  }), mdx(), icon(), sitemap({
    filter: url => !["/blog/search", "/project"].includes(new URL(url).pathname.replace(/\/$/, "")),
  }), react()],
  markdown: {
    processor: unified({
      remarkPlugins: [remarkMath, remarkMdxImages, remarkOutline, remarkReadingTime],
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
    css: { postcss: { plugins: [tailwind("./tailwind.config.mjs"), autoprefixer()] } },
    plugins: [
      {
        name: "stable-webfonts",
        enforce: "pre",
        transform(css, id) {
          // Late slices should never reflow a paragraph that is already visible.
          if (/\/@fontsource\/jetbrains-mono\/[^/]+\.css$/.test(id)) {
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
  },
});
