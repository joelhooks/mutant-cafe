// @effect-diagnostics-next-line nodeBuiltinImport:off -- Synchronous availability gate for skipIf before Effect runtime starts.
import { existsSync } from "node:fs";
// @effect-diagnostics-next-line nodeBuiltinImport:off -- Synchronous path join for Bun executable availability gate.
import { join } from "node:path";
import { expect, it } from "@effect/vitest";
import { TestRunner } from "@mutant-cafe/core";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import { isBunTestScript, parseBunJunit, parseBunTestScript, selectBunRelatedTests } from "../src/BunTest.ts";
import { preflight } from "../src/Preflight.ts";
import { TestRunnerLive } from "../src/TestRunner.ts";

const hasBun = (() => {
  if (process.versions.bun !== undefined) return true;
  const delimiter = process.platform === "win32" ? ";" : ":";
  const candidates = [
    ...(process.env.PATH ?? "").split(delimiter).filter(Boolean).map((dir) => join(dir, "bun")),
    ...(process.env.BUN_INSTALL ? [join(process.env.BUN_INSTALL, "bin", "bun")] : []),
    ...(process.env.HOME ? [join(process.env.HOME, ".bun", "bin", "bun")] : []),
  ];
  return candidates.some((candidate) => existsSync(candidate));
})();

it("detects bun test scripts and rejects non-bun runners", () => {
  expect(isBunTestScript("bun test")).toBe(true);
  expect(isBunTestScript("bun test --pass-with-no-tests")).toBe(true);
  expect(isBunTestScript("NODE_ENV=test bun test --preload ./setup.ts")).toBe(true);
  expect(isBunTestScript("bun --env-file=.env test")).toBe(true);
  expect(isBunTestScript("bun run build && bun test")).toBe(true);

  expect(isBunTestScript(undefined)).toBe(false);
  expect(isBunTestScript("vitest run")).toBe(false);
  expect(isBunTestScript("bunx vitest run")).toBe(false);
  expect(isBunTestScript("bun run vitest")).toBe(false);
  expect(isBunTestScript("jest")).toBe(false);
  expect(isBunTestScript("node --test")).toBe(false);
});

it("parses bun test script flags while stripping runner-controlled flags", () => {
  expect(parseBunTestScript("bun test --pass-with-no-tests")).toEqual({
    env: {},
    preArgs: [],
    extraArgs: [],
    patterns: [],
  });
  expect(
    parseBunTestScript(
      "NODE_ENV=test FOO=bar bun --env-file=.env.test test --preload ./setup.ts --bail=2 --timeout 3000 --reporter=junit --reporter-outfile=out.xml --concurrent test/unit",
    ),
  ).toEqual({
    env: { NODE_ENV: "test", FOO: "bar" },
    preArgs: ["--env-file=.env.test"],
    extraArgs: ["--preload", "./setup.ts", "--concurrent"],
    patterns: ["test/unit"],
  });
});

it("parses Bun JUnit XML timings and failure counts", () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<testsuites name="bun test" tests="3" assertions="4" failures="1" skipped="0" time="0.412">
  <testsuite name="test/math.test.ts" file="test/math.test.ts" tests="3" assertions="4" failures="1" skipped="0" time="0.250" hostname="host">
    <testsuite name="math" file="test/math.test.ts" line="5" tests="3" assertions="4" failures="1" skipped="0" time="0.030" hostname="host">
      <testcase name="adds" classname="math" time="0.012" file="test/math.test.ts" line="6" assertions="2" />
      <testcase name="subtracts" classname="math" time="0.025" file="test/math.test.ts" line="10" assertions="2" />
    </testsuite>
  </testsuite>
</testsuites>`;
  const parsed = parseBunJunit(xml);
  expect(parsed.tests).toBe(3);
  expect(parsed.failures).toBe(1);
  expect(parsed.errors).toBe(0);
  expect(parsed.testFiles).toEqual(["test/math.test.ts"]);
  expect(parsed.testFileDurations).toEqual({ "test/math.test.ts": 250 });
  expect(parsed.testDurations).toEqual({ "test/math.test.ts": 25 });
});

it.live("preflight accepts bun test scripts without runner warnings", () =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const root = yield* fs.makeTempDirectoryScoped({ prefix: "bun-preflight-" }).pipe(Effect.flatMap(fs.realPath));
    yield* fs.writeFileString(
      `${root}/package.json`,
      JSON.stringify({ name: "bun-pkg", type: "module", scripts: { test: "bun test --pass-with-no-tests" } }),
    );
    const issues = yield* preflight(root, undefined, 10_000);
    expect(issues).toEqual([]);
  }).pipe(Effect.scoped, Effect.provide(NodeServices.layer)),
  20_000,
);

it.live("selects related bun test files via static import graph", () =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const root = yield* fs.makeTempDirectoryScoped({ prefix: "bun-related-" }).pipe(Effect.flatMap(fs.realPath));
    yield* fs.makeDirectory(`${root}/src`, { recursive: true });
    yield* fs.makeDirectory(`${root}/test`, { recursive: true });
    yield* fs.writeFileString(`${root}/package.json`, JSON.stringify({ name: "bun-pkg", type: "module" }));
    yield* fs.writeFileString(`${root}/src/a.ts`, "export const a = 1;\n");
    yield* fs.writeFileString(`${root}/src/b.ts`, 'import { a } from "./a.ts"; export const b = a + 1;\n');
    yield* fs.writeFileString(`${root}/src/unrelated.ts`, "export const u = 99;\n");
    yield* fs.writeFileString(`${root}/src/side-effect.ts`, "globalThis.__mcSideEffect = true;\n");
    yield* fs.writeFileString(
      `${root}/test/b.test.ts`,
      'import { expect, test } from "bun:test"; import { b } from "../src/b.ts"; test("b", () => expect(b).toBe(2));\n',
    );
    yield* fs.writeFileString(
      `${root}/test/side-effect.test.ts`,
      'import "../src/side-effect.ts"; import { expect, test } from "bun:test"; test("se", () => expect(true).toBe(true));\n',
    );
    yield* fs.writeFileString(
      `${root}/test/unrelated.test.ts`,
      'import { expect, test } from "bun:test"; import { u } from "../src/unrelated.ts"; test("u", () => expect(u).toBe(99));\n',
    );

    expect(yield* selectBunRelatedTests(root, "src/a.ts")).toEqual(["./test/b.test.ts"]);
    expect(yield* selectBunRelatedTests(root, "src/side-effect.ts")).toEqual(["./test/side-effect.test.ts"]);
    expect(yield* selectBunRelatedTests(root, "src/unrelated.ts")).toEqual(["./test/unrelated.test.ts"]);
  }).pipe(Effect.scoped, Effect.provide(NodeServices.layer)),
  20_000,
);

it.live.skipIf(!hasBun)("runs bun test baseline, catches failing mutants, misses surviving mutants, and handles timeouts", () =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const root = yield* fs.makeTempDirectoryScoped({ prefix: "bun-e2e-" }).pipe(Effect.flatMap(fs.realPath));
    yield* fs.makeDirectory(`${root}/src`, { recursive: true });
    yield* fs.makeDirectory(`${root}/test`, { recursive: true });
    yield* fs.writeFileString(
      `${root}/package.json`,
      JSON.stringify({ name: "bun-e2e", type: "module", scripts: { test: "bun test --pass-with-no-tests" } }),
    );
    yield* fs.writeFileString(`${root}/src/calc.ts`, "export const add = (a: number, b: number) => a + b;\n");
    yield* fs.writeFileString(
      `${root}/test/calc.test.ts`,
      'import { expect, test } from "bun:test"; import { add } from "../src/calc.ts"; test("add", () => { expect(add(2, 3)).toBe(5); });\n',
    );
    const dir = { path: root, apply: () => Effect.void, revert: () => Effect.void };
    const runner = yield* TestRunner;

    if (runner.open) yield* runner.open(dir, false, false, 3);
    const baseline = yield* runner.baseline(dir, undefined, 15_000);
    expect(baseline.runnerMode).toBe("cold");
    expect(baseline.unreliable).toEqual([]);
    expect(Object.keys(baseline.testDurations ?? {})).toContain("test/calc.test.ts");

    // Surviving mutant (still passes)
    yield* fs.writeFileString(`${root}/src/calc.ts`, "export const add = (a: number, b: number) => a + b + 0;\n");
    const missed = yield* runner.runRelated(dir, "src/calc.ts", 15_000);
    expect(missed.status).toBe("passed");
    expect(missed.testsCollected).toBe(true);

    // Caught mutant (fails assertion)
    yield* fs.writeFileString(`${root}/src/calc.ts`, "export const add = (a: number, b: number) => a - b;\n");
    const caught = yield* runner.runRelated(dir, "src/calc.ts", 15_000);
    expect(caught.status).toBe("failed");

    // Hanging mutant (hits per-test timeout -> failed/caught)
    yield* fs.writeFileString(
      `${root}/src/calc.ts`,
      "export const add = (_a: number, _b: number) => { while (true) {} };\n",
    );
    const timedOut = yield* runner.runRelated(dir, "src/calc.ts", 1_500, 500);
    expect(["timedOut", "failed"]).toContain(timedOut.status);
  }).pipe(Effect.scoped, Effect.provide(TestRunnerLive), Effect.provide(NodeServices.layer)),
  30_000,
);
