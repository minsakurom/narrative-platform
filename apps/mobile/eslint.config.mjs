import { reactConfig } from "@narrative/config/eslint";

export default [
  ...reactConfig({
    extraGlobals: {
      __DEV__: "readonly",
    },
  }),
  {
    // Metro's configuration file is loaded as CommonJS by the Expo CLI.
    files: ["metro.config.js"],
    rules: {
      "@typescript-eslint/no-require-imports": "off",
    },
  },
];
