import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";
import prettier from "eslint-config-prettier";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig([
  globalIgnores([
    "dist",
    "coverage",
    // Untracked local experiments; not part of the production tree.
    "data-baru",
    "design-lab",
    "prototype",
  ]),
  {
    files: ["**/*.{ts,tsx}"],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
      // Disables stylistic rules that conflict with Prettier formatting.
      prettier,
    ],
    languageOptions: {
      globals: globals.browser,
    },
  },
  {
    // Build config and helper scripts were previously outside the lint graph.
    files: ["**/*.{js,mjs,cjs}"],
    extends: [js.configs.recommended, prettier],
    languageOptions: {
      globals: globals.node,
    },
  },
]);
