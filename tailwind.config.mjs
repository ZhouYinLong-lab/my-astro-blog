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
          primary: "#2F5145",
          "primary-content": "#F7F4EC",
          secondary: "#8C6A4A",
          "secondary-content": "#FAF7F0",
          accent: "#5A7368",
          "accent-content": "#F7F4EC",
          neutral: "#3A3832",
          "neutral-content": "#F5F1E8",
          "base-100": "#FAF7F0",
          "base-200": "#F1ECE1",
          "base-300": "#E4DCCB",
          "base-content": "#252420",
          info: "#4E6E81",
          success: "#3F6B54",
          warning: "#A67C37",
          error: "#9B4A3E",
          "--rounded-box": "0.75rem",
          "--rounded-btn": "0.5rem",
          "--rounded-badge": "0.375rem",
          "--animation-btn": "0.18s",
          "--btn-focus-scale": "0.98",
        },
      },
      {
        [SITE_THEME.dark]: {
          "color-scheme": "dark",
          primary: "#8FB3A2",
          "primary-content": "#101412",
          secondary: "#C49E76",
          "secondary-content": "#151816",
          accent: "#7E9489",
          "accent-content": "#101412",
          neutral: "#232824",
          "neutral-content": "#E6E0D3",
          "base-100": "#161917",
          "base-200": "#1E221F",
          "base-300": "#292F2B",
          "base-content": "#E6E0D3",
          info: "#7EA1B2",
          success: "#7BA68F",
          warning: "#C9A15A",
          error: "#C4746A",
          "--rounded-box": "0.75rem",
          "--rounded-btn": "0.5rem",
          "--rounded-badge": "0.375rem",
          "--animation-btn": "0.18s",
          "--btn-focus-scale": "0.98",
        },
      },
    ],
    darkTheme: SITE_THEME.dark,
    logs: false,
  },
};
