import { pluginLineNumbers } from "@expressive-code/plugin-line-numbers";
import { defineEcConfig } from "astro-expressive-code";

export default defineEcConfig({
  plugins: [pluginLineNumbers()],
  styleOverrides: {
    lineNumbers: { foreground: "#aab5bf", highlightForeground: "#eef4fb" },
    codeFontFamily:
      "'JetBrains Mono', 'LXGW WenKai', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
    uiFontFamily:
      "'LXGW WenKai', 'PingFang SC', 'Microsoft YaHei', system-ui, sans-serif",
  },
});
