import react from "@vitejs/plugin-react";
import { defineConfig, lazyPlugins } from "vite-plus";

// https://vite.dev/config/
export default defineConfig({
  base: process.env.GITHUB_PAGES === "true" ? "/honey-do/" : "/",
  staged: {
    "*": "vp check --fix",
  },
  fmt: {},
  lint: {
    plugins: ["react", "typescript", "oxc"],
    rules: {
      "no-empty": "error",
      "no-empty-function": "error",
      "honey-do-noop/no-noop-block": "error",
      "honey-do/no-raw-json-parse": "error",
      "honey-do-completed/no-inline-completed-check": "error",
      "react/rules-of-hooks": "error",
      "react/only-export-components": [
        "warn",
        {
          allowConstantExport: true,
        },
      ],
      "vite-plus/prefer-vite-plus-imports": "error",
    },
    options: {
      typeAware: true,
      typeCheck: true,
    },
    jsPlugins: [
      {
        name: "vite-plus",
        specifier: "vite-plus/oxlint-plugin",
      },
      {
        name: "honey-do-noop",
        specifier: "./lint/no-noop-blocks.mjs",
      },
      {
        name: "honey-do",
        specifier: "./lint/no-raw-json-parse.mjs",
      },
      {
        name: "honey-do-completed",
        specifier: "./lint/no-inline-completed-check.mjs",
      },
    ],
  },
  plugins: lazyPlugins(() => [react()]),
});
