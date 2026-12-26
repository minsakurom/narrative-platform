import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

const COMMON_IGNORES = [
  "**/node_modules/**",
  "**/dist/**",
  "**/out/**",
  "**/release/**",
  "**/coverage/**",
  "**/.turbo/**",
  "**/.expo/**",
  "**/playwright-report/**",
  "**/test-results/**",
  "**/expo-env.d.ts",
];

/**
 * Build a flat ESLint configuration for a Narrative Platform workspace.
 *
 * @param {{
 *   node?: boolean;
 *   browser?: boolean;
 *   react?: boolean;
 *   extraGlobals?: Record<string, "readonly" | "writable" | "off">;
 *   ignores?: string[];
 * }} [options]
 */
export function createConfig(options = {}) {
  const { node = false, browser = false, react = false, extraGlobals = {}, ignores = [] } = options;

  /** @type {Record<string, "readonly" | "writable" | "off">} */
  const globalNames = {};
  if (node) Object.assign(globalNames, globals.node);
  if (browser) Object.assign(globalNames, globals.browser);
  Object.assign(globalNames, extraGlobals);

  /** @type {import("eslint").Linter.Config[]} */
  const config = [
    { ignores: [...COMMON_IGNORES, ...ignores] },
    js.configs.recommended,
    ...tseslint.configs.recommended,
    {
      languageOptions: {
        ecmaVersion: "latest",
        sourceType: "module",
        globals: globalNames,
      },
      rules: {
        "@typescript-eslint/consistent-type-imports": [
          "error",
          { prefer: "type-imports", fixStyle: "inline-type-imports" },
        ],
        "@typescript-eslint/no-unused-vars": [
          "error",
          { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
        ],
        "@typescript-eslint/no-explicit-any": "error",
        eqeqeq: ["error", "always"],
        "no-console": "off",
      },
    },
  ];

  if (react) {
    config.push({
      plugins: { "react-hooks": reactHooks },
      rules: {
        "react-hooks/rules-of-hooks": "error",
        "react-hooks/exhaustive-deps": "warn",
      },
    });
  }

  config.push(prettier);
  return config;
}

export function nodeConfig(options = {}) {
  return createConfig({ ...options, node: true });
}

export function reactConfig(options = {}) {
  return createConfig({ ...options, node: true, browser: true, react: true });
}

export default createConfig;
