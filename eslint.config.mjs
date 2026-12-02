import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import quality from "./eslint-rules/index.cjs";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // The vendored ESLint plugin uses the toolkit's CommonJS distribution.
  { files: ["eslint-rules/**/*.cjs"], rules: { "@typescript-eslint/no-require-imports": "off" } },
  {
    files: ["src/**/*.{ts,tsx}"],
    plugins: { quality },
    rules: {
      "quality/max-lines": ["error", { max: 350 }],
      "quality/no-direct-console": ["warn", { logger: "operationalEvent from @/lib/observability" }],
      "quality/no-direct-data-access": ["error", {
        modules: ["@/lib/admin-challenge"], bindings: ["registerAdminChallenge"],
        layers: ["/src/components/"], extensions: [".tsx"],
      }],
    },
  },
  { files: ["src/lib/observability.ts"], rules: { "quality/no-direct-console": "off" } },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    ".next-audit-dev/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    ".agents/**",
    ".codex/**",
    "graphify-out/**",
  ]),
]);

export default eslintConfig;
