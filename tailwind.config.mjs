/** @type {import('tailwindcss').Config} */
import { addDynamicIconSelectors } from "@iconify/tailwind";
import typography from "@tailwindcss/typography";
import daisyUI from "daisyui";
import { SITE_THEME } from "./src/config";

export default {
  content: ["./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "'LXGW WenKai'",
          '"PingFang SC"',
          '"Microsoft YaHei"',
          "system-ui",
          "sans-serif",
        ],
        serif: [
          "'LXGW WenKai'",
          '"Noto Serif SC"',
          '"Songti SC"',
          "serif",
        ],
        mono: [
          "'JetBrains Mono'",
          "'LXGW WenKai'",
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Monaco",
          "Consolas",
          "monospace",
        ],
      },
    },
  },
  safelist: [
    "alert",
    "alert-info",
    "alert-success",
    "alert-warning",
    "alert-error",
  ],
  plugins: [daisyUI, typography, addDynamicIconSelectors()],
  daisyui: {
    themes: [
      {
        [SITE_THEME.light]: {
          "color-scheme": "light",
          primary: "#2E6A52",
          "primary-content": "#FAFBF9",
          secondary: "#A86D3F",
          "secondary-content": "#FAFBF9",
          accent: "#4E7A69",
          "accent-content": "#FAFBF9",
          neutral: "#243029",
          "neutral-content": "#F1F4F0",
          "base-100": "#FAFBF9",
          "base-200": "#F1F4F0",
          "base-300": "#E1E7E0",
          "base-content": "#1A231E",
          info: "#3D6E7D",
          success: "#2E6A52",
          warning: "#A86D3F",
          error: "#A14A42",
          "--rounded-box": "1rem",
          "--rounded-btn": "0.625rem",
          "--rounded-badge": "0.375rem",
        },
      },
      {
        [SITE_THEME.dark]: {
          "color-scheme": "dark",
          primary: "#7CC4A6",
          "primary-content": "#0E1411",
          secondary: "#D4A373",
          "secondary-content": "#0E1411",
          accent: "#6DA38C",
          "accent-content": "#0E1411",
          neutral: "#1B2520",
          "neutral-content": "#E4EBE6",
          "base-100": "#141C18",
          "base-200": "#0E1411",
          "base-300": "#1F2A24",
          "base-content": "#E4EBE6",
          info: "#7BB2C2",
          success: "#7CC4A6",
          warning: "#D4A373",
          error: "#D47F76",
          "--rounded-box": "1rem",
          "--rounded-btn": "0.625rem",
          "--rounded-badge": "0.375rem",
        },
      },
    ],
    darkTheme: SITE_THEME.dark,
    logs: false,
  },
};
