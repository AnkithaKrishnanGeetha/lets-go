import path from "node:path";
import { ESLint } from "eslint";
import { beforeAll, describe, expect, it } from "vitest";

// Proves the architecture rules in eslint.config.mjs (CLAUDE.md section 2) really fire:
// each case lints a snippet as if it lived at the given path and checks the rule that answers.
const root = path.resolve(import.meta.dirname, "..");
let eslint: ESLint;

beforeAll(() => {
  eslint = new ESLint({ cwd: root });
});

// A snippet that does not parse, or a path ESLint ignores, would make every "allows" test pass
// for the wrong reason, so both fail loudly here.
async function rulesHit(filePath: string, code: string): Promise<string[]> {
  const absolute = path.join(root, filePath);
  if (await eslint.isPathIgnored(absolute)) {
    throw new Error(`ESLint ignores ${filePath}; the test would prove nothing`);
  }
  const [result] = await eslint.lintText(code, { filePath: absolute });
  const broken = result.messages.find((m) => m.fatal);
  if (broken)
    throw new Error(`Snippet for ${filePath} is broken: ${broken.message}`);
  return result.messages.flatMap((m) => (m.ruleId ? [m.ruleId] : []));
}

const serverImport =
  'import { createTrip } from "@/server/trips/createTrip";\n';

describe("only API routes and src/server import from src/server", () => {
  it.each([
    "src/lib/x.ts",
    "src/components/x.tsx",
    "src/app/page.tsx",
    "src/app/trips/new/page.tsx",
    "src/shared/x.ts",
  ])("rejects an import of @/server in %s", async (file) => {
    expect(await rulesHit(file, serverImport)).toContain(
      "no-restricted-imports",
    );
  });

  it("also rejects a type-only import and a re-export", async () => {
    expect(
      await rulesHit(
        "src/lib/x.ts",
        'import type { T } from "@/server/trips/createTrip";\nexport type { T };\n',
      ),
    ).toContain("no-restricted-imports");
    expect(
      await rulesHit(
        "src/lib/x.ts",
        'export { createTrip } from "@/server/trips/createTrip";\n',
      ),
    ).toContain("no-restricted-imports");
  });

  it("rejects relative paths into src/server", async () => {
    expect(
      await rulesHit(
        "src/lib/x.ts",
        'import { createTrip } from "../server/trips/createTrip";\n',
      ),
    ).toContain("no-restricted-imports");
    expect(
      await rulesHit(
        "src/app/trips/x.ts",
        'import { createTrip } from "../../../server/trips/createTrip";\n',
      ),
    ).toContain("no-restricted-imports");
  });

  it("rejects a dynamic import() and require()", async () => {
    for (const code of [
      'export const load = () => import("@/server/trips/createTrip");\n',
      'export const load = () => import("../server/trips/createTrip");\n',
      'export const load = () => require("@/server/trips/createTrip");\n',
      "export const load = () => import(`@/server/trips/createTrip`);\n",
      "export const load = (n: string) => import(`@/server/trips/${n}`);\n",
      "export const load = () => require(`../server/trips/createTrip`);\n",
    ]) {
      expect(await rulesHit("src/lib/x.ts", code)).toContain(
        "no-restricted-syntax",
      );
    }
  });

  it("rejects the ./../ spelling, static and dynamic", async () => {
    expect(
      await rulesHit(
        "src/lib/x.ts",
        'import { a } from "./../server/trips/createTrip";\n',
      ),
    ).toContain("no-restricted-imports");
    expect(
      await rulesHit(
        "src/lib/x.ts",
        'export const load = () => import("./../server/trips/createTrip");\n',
      ),
    ).toContain("no-restricted-syntax");
  });

  it("rejects an alias that steps back up before reaching server", async () => {
    for (const target of [
      "@/lib/../server/trips/createTrip",
      "@/lib/a/../../server/trips/createTrip",
    ]) {
      expect(
        await rulesHit("src/lib/x.ts", `import { a } from "${target}";\n`),
      ).toContain("no-restricted-imports");
      expect(
        await rulesHit(
          "src/lib/x.ts",
          `export const load = () => import("${target}");\n`,
        ),
      ).toContain("no-restricted-syntax");
    }
  });

  it.each([
    "../serverTime",
    "../../a/serverX",
    "@/serverless/a",
    "@/lib/serverClock",
    "@/lib/../serverless/a",
    "./server/local",
  ])("does not block import(%s), which is not src/server", async (target) => {
    const code = `export const load = () => import("${target}");\nexport const r = () => require("${target}");\n`;
    const hits = await rulesHit("src/lib/x.ts", code);
    expect(hits).not.toContain("no-restricted-syntax");
    expect(hits).not.toContain("no-restricted-imports");
  });

  it("allows dynamic import() of other code", async () => {
    expect(
      await rulesHit(
        "src/lib/x.ts",
        'export const load = () => import("@/lib/apiClient");\n',
      ),
    ).not.toContain("no-restricted-syntax");
  });

  it.each(["src/app/api/v1/trips/route.ts", "src/server/trips/x.ts"])(
    "allows the import in %s",
    async (file) => {
      const hits = await rulesHit(
        file,
        `${file.startsWith("src/server") ? 'import "server-only";\n' : ""}${serverImport}`,
      );
      expect(hits).not.toContain("no-restricted-imports");
    },
  );

  it("does not touch other packages that have a server folder", async () => {
    expect(
      await rulesHit(
        "src/lib/x.ts",
        'import { x } from "next/dist/server/lib/x";\n',
      ),
    ).not.toContain("no-restricted-imports");
  });
});

describe("the global fetch is only for the API client, providers and tests", () => {
  const call = "export const go = () => fetch('/api/v1/trips');\n";

  it.each([
    "src/app/trips/new/page.tsx",
    "src/components/x.tsx",
    "src/lib/tripForm/x.ts",
    "src/lib/otherClient.ts",
    "src/shared/x.ts",
    "src/app/api/v1/trips/route.ts",
    "src/server/trips/x.ts",
  ])("rejects fetch in %s", async (file) => {
    const prefix = file.startsWith("src/server")
      ? 'import "server-only";\n'
      : "";
    expect(await rulesHit(file, prefix + call)).toContain(
      "no-restricted-globals",
    );
  });

  it("has no exemption for try-scripts", async () => {
    expect(
      await rulesHit(
        "src/server/planb/x.try.ts",
        `import "server-only";\n${call}`,
      ),
    ).toContain("no-restricted-globals");
  });

  it.each(["window", "globalThis", "self", "global"])(
    "rejects %s.fetch",
    async (object) => {
      expect(
        await rulesHit(
          "src/components/x.tsx",
          `export const go = () => ${object}.fetch('/x');\n`,
        ),
      ).toContain("no-restricted-properties");
    },
  );

  it.each([
    "src/lib/apiClient.ts",
    "src/server/providers/googleFetch.ts",
    "src/lib/apiClient.test.ts",
    "src/server/providers/places.test.ts",
  ])("allows fetch in %s", async (file) => {
    const prefix =
      file.startsWith("src/server") && !file.endsWith(".test.ts")
        ? 'import "server-only";\n'
        : "";
    const hits = await rulesHit(file, prefix + call);
    expect(hits).not.toContain("no-restricted-globals");
  });
});

describe('every file in src/server starts with import "server-only"', () => {
  const body = "export const x = 1;\n";

  it("rejects a file without the import", async () => {
    expect(await rulesHit("src/server/trips/x.ts", body)).toContain(
      "no-restricted-syntax",
    );
  });

  it("rejects the import when it is not the first statement", async () => {
    expect(
      await rulesHit(
        "src/server/trips/x.ts",
        `import { z } from "zod";\nimport "server-only";\n${body}`,
      ),
    ).toContain("no-restricted-syntax");
  });

  it("rejects a different first import", async () => {
    expect(
      await rulesHit(
        "src/server/trips/x.ts",
        `import "server-only-not";\n${body}`,
      ),
    ).toContain("no-restricted-syntax");
  });

  it.each([
    'import type {} from "server-only";',
    'import * as guard from "server-only";',
    'import { x } from "server-only";',
  ])("rejects %s (it would not guard anything)", async (line) => {
    expect(
      await rulesHit("src/server/trips/x.ts", `${line}\n${body}`),
    ).toContain("no-restricted-syntax");
  });

  it("accepts the import first, with comments above it", async () => {
    expect(
      await rulesHit(
        "src/server/trips/x.ts",
        `// What this file does.\nimport "server-only";\n${body}`,
      ),
    ).not.toContain("no-restricted-syntax");
  });

  it("does not require it in test files or outside src/server", async () => {
    expect(await rulesHit("src/server/trips/x.test.ts", body)).not.toContain(
      "no-restricted-syntax",
    );
    expect(await rulesHit("src/lib/x.ts", body)).not.toContain(
      "no-restricted-syntax",
    );
  });
});

describe("all JavaScript and TypeScript file types are covered", () => {
  it.each(["src/lib/x.mts", "src/lib/x.js", "src/components/x.jsx"])(
    "applies the import and fetch rules to %s",
    async (file) => {
      const hits = await rulesHit(
        file,
        'import { createTrip } from "@/server/trips/createTrip";\nexport const go = () => fetch("/x");\n',
      );
      expect(hits).toContain("no-restricted-imports");
      expect(hits).toContain("no-restricted-globals");
    },
  );

  it.each(["src/server/trips/x.mts", "src/server/trips/x.js"])(
    "applies the server-only rule to %s",
    async (file) => {
      expect(await rulesHit(file, "export const x = 1;\n")).toContain(
        "no-restricted-syntax",
      );
    },
  );
});
