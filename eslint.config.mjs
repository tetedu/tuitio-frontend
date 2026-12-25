// For more info, see https://github.com/storybookjs/eslint-plugin-storybook#configuration-flat-config-format
import storybook from "eslint-plugin-storybook";
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Every image must go through next/image for optimization and sizing.
      "@next/next/no-img-element": "error",
    },
  },
  // User-facing text belongs in lib/i18n. A warning rather than an error, so it
  // does not fail CI for branches written before the catalogue existed.
  {
    files: ["app/**/*.tsx", "components/**/*.tsx"],
    rules: {
      "react/jsx-no-literals": ["warn", { allowedStrings: ["·", "—", "/", "(", ")"] }],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "storybook-static/**",
  ]),
  ...storybook.configs["flat/recommended"],
  // Turn off stylistic rules that conflict with Prettier. Keep this last.
  prettier,
]);

export default eslintConfig;
