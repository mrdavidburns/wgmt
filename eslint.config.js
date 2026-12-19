import js from "@eslint/js";
import globals from "globals";

export default [
  { ignores: ["_site/", "node_modules/", "playwright-report/", "test-results/"] },
  js.configs.recommended,
  {
    // Site JavaScript runs in visitors' browsers.
    files: ["src/assets/js/**/*.js"],
    languageOptions: { globals: globals.browser, sourceType: "module" },
  },
  {
    // Build config, Eleventy data files, tests and scripts run in Node.
    files: ["*.js", "src/**/*.11tydata.js", "src/_data/**/*.js", "tests/**/*.js"],
    languageOptions: { globals: globals.node, sourceType: "module" },
  },
];
