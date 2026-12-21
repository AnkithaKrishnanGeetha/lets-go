import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

// Every JavaScript or TypeScript source file under src.
const SOURCE_FILES = "src/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}";
// Import paths that point into src/server: "@/server..." and "../.../server..." (see block 1).
// \x2f is a slash: an esquery regex cannot contain a literal one.
const SERVER_PATH_REGEXES = [
  String.raw`/^@\x2fserver(\x2f|$)/`,
  String.raw`/^(\.\x2f)?(\.\.\x2f)+(.*\x2f)?server(\x2f|$)/`,
  // An alias that steps back up first, e.g. "@/lib/../server/a".
  String.raw`/^@\x2f(.*\x2f)?\.\.\x2f(.*\x2f)?server(\x2f|$)/`,
];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  prettier,
  // Architecture rules (CLAUDE.md section 2), proven by src/architectureRules.test.ts.
  // Note: in flat config a later block's "no-restricted-syntax" REPLACES an earlier one for the same
  // file. Blocks 1 and 3 both use it and never overlap (block 1 ignores src/server/**). Keep it so,
  // or merge their selectors into one block.
  // 1) Only API routes and src/server itself may import from src/server (2.2, 2.10).
  {
    files: [SOURCE_FILES],
    ignores: ["src/server/**", "src/app/api/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@/server",
                "@/server/**",
                "**/src/server",
                "**/src/server/**",
                "../**/server",
                "../**/server/**",
                "./../**/server",
                "./../**/server/**",
                "@/**/../server",
                "@/**/../server/**",
                "@/**/../**/server",
                "@/**/../**/server/**",
              ],
              message:
                "Only src/app/api/ (Route Handlers) and src/server/ may import from src/server/. Screens and shared code reach the backend through src/lib/apiClient.ts (CLAUDE.md 2.2, 2.3, 2.10).",
            },
          ],
        },
      ],
      // no-restricted-imports does not see dynamic import() or require(), so they are matched by
      // shape, with a plain string or a template literal. A path held in a variable cannot be
      // checked statically (accepted gap).
      "no-restricted-syntax": [
        "error",
        ...SERVER_PATH_REGEXES.flatMap((regex) =>
          [
            `ImportExpression[source.value=${regex}]`,
            `ImportExpression[source.type="TemplateLiteral"][source.quasis.0.value.cooked=${regex}]`,
            `CallExpression[callee.name="require"][arguments.0.value=${regex}]`,
            `CallExpression[callee.name="require"][arguments.0.type="TemplateLiteral"][arguments.0.quasis.0.value.cooked=${regex}]`,
          ].map((selector) => ({
            selector,
            message:
              "Only src/app/api/ and src/server/ may load code from src/server/ (CLAUDE.md 2.2, 2.10).",
          })),
        ),
      ],
    },
  },
  // 2) The global fetch is allowed only in the API client, the providers and tests (2.3, 2.5, 9.1).
  {
    files: [SOURCE_FILES],
    ignores: [
      "src/lib/apiClient.ts",
      "src/server/providers/**",
      "**/*.test.{ts,tsx}",
    ],
    rules: {
      "no-restricted-globals": [
        "error",
        {
          name: "fetch",
          message:
            "Do not call fetch here. Screens use src/lib/apiClient.ts; outside providers, src/server code must not call outside services (CLAUDE.md 2.3, 2.5, 9.1).",
        },
      ],
      "no-restricted-properties": [
        "error",
        ...["window", "globalThis", "self", "global"].map((object) => ({
          object,
          property: "fetch",
          message:
            "Do not call fetch here. Screens use src/lib/apiClient.ts; provider calls live in src/server/providers/ (CLAUDE.md 2.3, 9.1).",
        })),
      ],
    },
  },
  // 3) Every file in src/server starts with import "server-only" (2.10). Tests run without the guard.
  // The import must be the plain side-effect form: `import type {} from` is erased when compiled and
  // would not guard anything.
  {
    files: ["src/server/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}"],
    ignores: ["**/*.test.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            'Program > :first-child:not(ImportDeclaration[source.value="server-only"][importKind!="type"][specifiers.length=0])',
          message:
            'Every file in src/server/ must start with import "server-only" (CLAUDE.md 2.10).',
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
