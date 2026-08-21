import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Codama output is generated from the existing Anchor IDL.
    "app/generated/**",
    // MediaPipe Emscripten runtime copied verbatim for local browser inference.
    "public/mediapipe/wasm/**",
  ]),
]);

export default eslintConfig;
