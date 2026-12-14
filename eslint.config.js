import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";
import prettier from "eslint-config-prettier";
import jsxA11y from "eslint-plugin-jsx-a11y";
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
    // Accessibility rules for JSX (TST-03): the recommended set runs in CI,
    // so a missing alt text or an interactive element without a keyboard
    // handler fails lint instead of reaching users.
    files: ["**/*.{ts,tsx}"],
    extends: [jsxA11y.flatConfigs.recommended],
    languageOptions: {
      globals: globals.browser,
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
    },
  },
  {
    // Service worker (public/sw.js) runs in a worker scope, not a page.
    files: ["public/sw.js"],
    extends: [js.configs.recommended, prettier],
    languageOptions: {
      globals: globals.serviceworker,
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
