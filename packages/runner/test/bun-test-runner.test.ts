// @effect-diagnostics-next-line nodeBuiltinImport:off -- Synchronous availability gate for skipIf before Effect runtime starts.
import { existsSync } from "node:fs";
// @effect-diagnostics-next-line nodeBuiltinImport:off -- Synchronous path join for Bun executable availability gate.
import { join } from "node:path";
import { expect, it } from "@effect/vitest";
import { beforeEach } from "vitest";
import { MutantSource, Reporter, TestRunner, type Mutant } from "@mutant-cafe/core";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import { executeBunTest, parseBunJunit, parseBunTestScript, readBunScript, selectBunRelatedTests } from "../src/BunTest.ts";
import { ProcessInspector } from "../src/ProcessTree.ts";
import { preflight } from "../src/Preflight.ts";
import * as Layer from "effect/Layer";
import * as Stream from "effect/Stream";
import { runMutants, ScratchLive, TestRunnerLive } from "../src/index.ts";

// The Vitest host injects its own warning preload, which forces full-suite selection.
beforeEach(() => {
  const argv = process.execArgv;
  process.execArgv = [];
  return () => { process.execArgv = argv; };
});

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

it("only reads direct Bun commands and preserves filters after bare --bail", () => {
  expect(parseBunTestScript("echo bun test && vitest run")).toEqual(parseBunTestScript());
  expect(parseBunTestScript("bun run vitest")).toEqual(parseBunTestScript());
  expect(parseBunTestScript("MUTANT_CAFE_PROCESS_TOKEN=x mutant_cafe_process_ledger=y NODE_OPTIONS=z BUN_OPTIONS=q OK=yes bun test").env).toEqual({ OK: "yes" });
  expect(parseBunTestScript("bun test -- --bail --timeout=100").args).toEqual(["--", "--bail", "--timeout=100"]);
  expect(parseBunTestScript("bun test --bail test/unit").args).toEqual(["test/unit"]);
});

it("keeps quoted shell symbols in patterns but rejects real shell syntax", () => {
  expect(parseBunTestScript("bun test -t 'chosen|also'").args).toEqual(["-t", "chosen|also"]);
  expect(parseBunTestScript(`bun test -t "a;b&c" --test-name-pattern='(x)<y>' -t "\\$1"`).args)
    .toEqual(["-t", "a;b&c", "--test-name-pattern=(x)<y>", "-t", "$1"]);
  expect(parseBunTestScript("bun test -t '$(not run)' -t 'a\nb'").args).toEqual(["-t", "$(not run)", "-t", "a\nb"]);
  for (const script of [
    "bun test -t chosen|also", "bun test | tee out.txt", "bun test -t 'a' | cat", "bun test; echo done",
    "bun test && echo done", "bun test & wait", "bun test > out.txt", "bun test < in.txt", "(bun test)",
    "bun test -t $(cat filter)", 'bun test -t "$(cat filter)"', "bun test -t `cat filter`", 'bun test -t "`cat filter`"',
    "bun test -t 'unterminated", 'bun test -t "unterminated', "bun test\necho done",
  ]) expect(parseBunTestScript(script), script).toEqual(parseBunTestScript());
});

it("consumes test-name patterns before interpreting controlled flags or the terminator", () => {
  for (const flag of ["-t", "--test-name-pattern"]) {
    for (const pattern of ["--", "--timeout=100", "--bail", "--reporter", "--reporter-outfile=out.xml"]) {
      const parsed = parseBunTestScript(`bun test ${flag} '${pattern}' --timeout=1000 --bail -- ./test`);
      expect(parsed.args).toEqual([flag, pattern, "--", "./test"]);
      expect(parsed.baselineTimeout).toBe("1000");
    }
    for (const quote of ["''", '""']) {
      const empty = parseBunTestScript(`bun test ${flag} ${quote} --timeout=1000`);
      expect(empty.args).toEqual([flag, ""]);
      expect(empty.baselineTimeout).toBe("1000");
    }
    const chained = parseBunTestScript(`bun test --conditions -t ${flag} '--' --timeout=1000`);
    expect(chained.args).toEqual(["--conditions", "-t", flag, "--"]);
    expect(chained.baselineTimeout).toBe("1000");
    const value = parseBunTestScript(`bun test --conditions ${flag} --timeout=1000`);
    expect(value.args).toEqual(["--conditions", flag]);
    expect(value.baselineTimeout).toBe("1000");
  }
});

it("parses bun test script flags while stripping runner-controlled flags", () => {
  expect(parseBunTestScript("bun test --pass-with-no-tests")).toEqual({
    env: {},
    preArgs: [],
    args: [],
  });
  expect(
    parseBunTestScript(
      "NODE_ENV=test FOO=bar bun --env-file=.env.test test --preload ./setup.ts --bail=2 --timeout 3000 --reporter=junit --reporter-outfile=out.xml --concurrent test/unit",
    ),
  ).toEqual({
    env: { NODE_ENV: "test", FOO: "bar" },
    baselineTimeout: "3000",
    preArgs: ["--env-file=.env.test"],
    args: ["--preload", "./setup.ts", "--concurrent", "test/unit"],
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

it("decodes XML entities in JUnit file paths exactly once", () => {
  const xml = `<testsuites tests="3" failures="0" skipped="0">
  <testsuite name="a" file="test/a&amp;b.test.ts" time="0.1">
    <testcase name="x" file="test/a&amp;b.test.ts" time="0.002" />
  </testsuite>
  <testsuite name="n" file="test/&#60;n&#x3E;&quot;&apos;.test.ts" time="0.2">
    <testcase name="y" file="test/&#60;n&#x3E;&quot;&apos;.test.ts" time="0.003" />
  </testsuite>
  <testsuite name="d" file="test/&amp;lt;&amp;#38;&bogus;&#0;.test.ts" time="0.3">
    <testcase name="z" file="test/&amp;lt;&amp;#38;&bogus;&#0;.test.ts" time="0.004" />
  </testsuite>
</testsuites>`;
  const parsed = parseBunJunit(xml);
  const files = ["test/a&b.test.ts", `test/<n>"'.test.ts`, "test/&lt;&#38;&bogus;&#0;.test.ts"];
  expect(parsed.testFiles).toEqual(files);
  expect(parsed.testFileDurations).toEqual({ [files[0]!]: 100, [files[1]!]: 200, [files[2]!]: 300 });
  expect(parsed.testDurations).toEqual({ [files[0]!]: 2, [files[1]!]: 3, [files[2]!]: 4 });
});

it.live("default Vitest preflight still refuses Bun scripts", () =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const root = yield* fs.makeTempDirectoryScoped({ prefix: "bun-preflight-" }).pipe(Effect.flatMap(fs.realPath));
    yield* fs.writeFileString(
      `${root}/package.json`,
      JSON.stringify({ name: "bun-pkg", type: "module", scripts: { test: "bun test --pass-with-no-tests" } }),
    );
    const issues = yield* preflight(root, undefined, 10_000);
    expect(issues.some(issue => issue.kind === "runner")).toBe(true);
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
    yield* fs.writeFileString(`${root}/src/side-effect.ts`, "console.log(42);\n");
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
    expect(yield* selectBunRelatedTests(root, "src/a.ts", parseBunTestScript("bun test --preload ./setup.ts"))).toEqual([]);
    yield* fs.makeDirectory(`${root}/lib`);
    yield* fs.writeFileString(`${root}/lib/index.ts`, "export const fallback = 1;");
    yield* fs.writeFileString(`${root}/lib/package.json`, '{"main":"../src/a.ts"}');
    yield* fs.writeFileString(`${root}/test/package.test.ts`, 'import "../lib";');
    expect(yield* selectBunRelatedTests(root, "src/a.ts")).toEqual([]);
    yield* fs.remove(`${root}/lib`, { recursive: true });
    yield* fs.remove(`${root}/test/package.test.ts`);
    for (const text of [
      'import { a } from /* comment */ "../src/a.ts"',
      'import /* comment */ "../src/a.ts"',
      'import { type A, a } from "../src/a.ts"',
      'import a, { type A } from "../src/a.ts"',
      'import type, { a } from "../src/a.ts"',
      'import type from "../src/a.ts"',
      'import { type } from "../src/a.ts"',
      'import { type as A } from "../src/a.ts"',
      'import {} from "../src/a.ts"',
      'import * as ns from "../src/a.ts"',
      'export { a } from "../src/a.ts"',
      'export { type A, a } from "../src/a.ts"',
      'export * from "../src/a.ts"',
      'export type T = number;\nimport { a } from "../src/a.ts"',
      'const url = "http://example.test/*"; import { a } from "../src/a.ts"; // */',
      'const re = /\\/\\/[/]/; import { a } from "../src/a.ts"',
      'let i = 0; const half = i++ / 2; import { a } from "../src/a.ts"; const q = half / 2;',
      'let i = 0; const half = i-- / 2; import { a } from "../src/a.ts"; const q = half / 2;',
      'const half = 4 / 2; import { a } from "../src/a.ts"; const quarter = half / 2;',
      'const t = `${`/*`}`; import { a } from "../src/a.ts"; // */',
      '#!/usr/bin/env bun\nimport { a } from "../src/a.ts"',
    ]) {
      yield* fs.writeFileString(`${root}/test/other.test.ts`, text);
      expect(yield* selectBunRelatedTests(root, "src/a.ts"), text).toEqual(["./test/b.test.ts", "./test/other.test.ts"]);
      yield* fs.remove(`${root}/test/other.test.ts`);
    }
    for (const ext of ["tsx", "jsx", "js"]) {
      const banner = `${root}/src/Banner.${ext}`;
      yield* fs.writeFileString(banner, "export const Banner = () => <p>Don't panic</p>;");
      expect(yield* selectBunRelatedTests(root, "src/a.ts")).toEqual(["./test/b.test.ts"]);
      yield* fs.writeFileString(banner, "import './a.ts'; export const Banner = () => <p>Don't panic</p>;");
      yield* fs.writeFileString(`${root}/test/banner.test.ts`, 'import "../src/Banner";');
      expect(yield* selectBunRelatedTests(root, "src/a.ts")).toEqual(["./test/b.test.ts", "./test/banner.test.ts"]);
      for (const body of [
        "<p>Don't panic</p>; export { a } from './a.ts';",
        "<p>Hello</p>; export { a } from './a.ts';",
        "<p>Hello</p>; export { a } from './a.ts'; //'",
        "<p>{globalThis.x}</p>",
        "<p>{global.x}</p>",
        "<p>{window.x}</p>",
        "<p>{mock.module}</p>",
        "<p>{createRequire(path)}</p>",
        "<div><p>Don't wait</p><button onClick={() => import('./a.ts')}>Load</button></div>",
        "<p>Don't {String(require('./a.ts').a)}</p>",
        "<p>Don't type /* here</p>;\nimport('./a.ts');\n/** doc */",
      ]) {
        yield* fs.writeFileString(banner, `export const Banner = () => ${body}`);
        expect(yield* selectBunRelatedTests(root, "src/a.ts"), body).toEqual([]);
      }
      yield* fs.remove(`${root}/test/banner.test.ts`);
      yield* fs.remove(banner);
    }
    // Type-only and commented-out imports never load the module at runtime,
    // even when their specifier would otherwise force a full-suite fallback.
    for (const text of [
      'import type{ A } from "../src/a.ts"',
      'const fake = "import \'../src/a.ts\'";',
      'const fake = `import "../src/a.ts"`;',
      'import type { A } from "../src/a.ts"',
      'import type A from "../src/a.ts"',
      'import type * as ns from "../src/a.ts"',
      'import { type A } from "../src/a.ts"',
      'import { type A, type B as C, } from "../src/a.ts"',
      'import type {\n  A,\n  B,\n} from "../src/a.ts"',
      'export type { A } from "../src/a.ts"',
      'export type * from "../src/a.ts"',
      'export type * as ns from "../src/a.ts"',
      'export { type A } from "../src/a.ts"',
      'import type { X } from "some-package"',
      '// import { a } from "../src/a.ts"',
      '/* import { a } from "../src/a.ts" */',
      '/**\n * import "@/unresolved";\n * require("./x"); globalThis.mock\n */',
      'const s = "not // a comment"; // import "../src/a.ts"',
    ]) {
      yield* fs.writeFileString(`${root}/test/other.test.ts`, text);
      expect(yield* selectBunRelatedTests(root, "src/a.ts"), text).toEqual(["./test/b.test.ts"]);
      yield* fs.remove(`${root}/test/other.test.ts`);
    }
    for (const [file, text] of [
      // Uncertain syntax forces a full-suite fallback.
      ["test/other.test.ts", '`unterminated\n// import "@/unresolved"'],
      ["test/other.test.ts", 'console.log(globalThis.shared)'],
      ["test/other.test.ts", 'import { a } from "@/a"'],
      ["test/other.test.ts", 'mock.module("../src/a", () => ({}))'],
      ["tsconfig.json", '{"compilerOptions":{"paths":{"@/*":["src/*"]}}}'],
      ["bunfig.toml", '[test]\npreload = ["./setup.ts"]'],
    ] as const) {
      yield* fs.writeFileString(`${root}/${file}`, text);
      expect(yield* selectBunRelatedTests(root, "src/a.ts")).toEqual([]);
      yield* fs.remove(`${root}/${file}`);
    }
  }).pipe(Effect.scoped, Effect.provide(NodeServices.layer)),
  20_000,
);

it.live("rejects absolute Windows paths and traversal in script arguments", () =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const root = yield* fs.makeTempDirectoryScoped();
    for (const command of [
      "bun -- test -t ../outside.test.ts", "bun -- test --test-name-pattern C:/outside.test.ts",
      "bun -t test ../outside.test.ts", "bun --test-name-pattern test C:/outside.test.ts",
      "bun -t test -- -t ../outside.test.ts", "bun test -t", "bun test --test-name-pattern"]) {
      yield* fs.writeFileString(`${root}/package.json`, JSON.stringify({ scripts: { test: command } }));
      expect((yield* readBunScript(root).pipe(Effect.flip))._tag).toBe("TestSpawnError");
    }
    const prefixes = ["-- -t", "-- --test-name-pattern", "--conditions -t", "--conditions --test-name-pattern", "--preload -t"];
    const positional = prefixes.flatMap(prefix => ["../outside.test.ts", "C:/outside.test.ts", "D:\\outside.test.ts"].map(file => `${prefix} ${file}`));
    for (const arg of ["C:/tests", "D:\\tests", "--preload=C:/setup.ts", "..\\tests", ...positional]) {
      yield* fs.writeFileString(`${root}/package.json`, JSON.stringify({ scripts: { test: `bun test ${arg}` } }));
      expect((yield* readBunScript(root).pipe(Effect.flip))._tag).toBe("TestSpawnError");
    }
  }).pipe(Effect.scoped, Effect.provide(NodeServices.layer)),
);

it.live.skipIf(!hasBun)("preserves test-name regexes that resemble Windows paths or Bun options", () =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const runner = yield* TestRunner;
    for (const filter of [
      "-t '--'", "--test-name-pattern '--timeout=100'",
      String.raw`-i -t '\d+'`, String.raw`-i --test-name-pattern '\d+'`,
      String.raw`--trace-warnings -t '\d+'`, String.raw`--use-system-ca -t '\d+'`,
      String.raw`--trace-deprecation --test-name-pattern '\d+'`, String.raw`--tls-min-v1.2 -t '\d+'`,
      String.raw`--smol -t '\d+'`, String.raw`--no-env-file -t '\d+'`,
      String.raw`-t '\d+'`, String.raw`--concurrent -t '\d+'`, '--test-name-pattern="A: works"', String.raw`--test-name-pattern="\d+"`,
    ]) {
      const root = yield* fs.makeTempDirectoryScoped().pipe(Effect.flatMap(fs.realPath));
      yield* fs.writeFileString(`${root}/package.json`, JSON.stringify({ scripts: { test: `bun test ${filter} --timeout=10000` } }));
      yield* fs.writeFileString(`${root}/a.test.ts`, 'import {test} from "bun:test"; test("A: works 123 --timeout=100", () => {}); test("unwanted", () => { throw Error("wrong test"); });');
      const dir = { path: root, apply: () => Effect.void, revert: () => Effect.void };
      yield* runner.open!(dir, false, false, 1, "bun");
      yield* runner.baseline(dir, undefined, 15_000);
      if (filter === "-t '--'") {
        const run = yield* runner.runRelated(dir, "a.ts", 15_000, 500);
        expect(run.command.filter(arg => arg.startsWith("--timeout="))).toEqual(["--timeout=500"]);
      }
    }
  }).pipe(Effect.scoped, Effect.provide(TestRunnerLive), Effect.provide(NodeServices.layer)),
  30_000,
);

it.live.skipIf(!hasBun)("keeps empty patterns and consumes option values exactly once", () =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const runner = yield* TestRunner;
    for (const flag of ["-t", "--test-name-pattern"]) {
      for (const filter of [`${flag} ''`, `--conditions -t ${flag} '--'`, `--conditions -t ${flag} '--timeout=100'`]) {
        const root = yield* fs.makeTempDirectoryScoped().pipe(Effect.flatMap(fs.realPath));
        const dir = { path: root, apply: () => Effect.void, revert: () => Effect.void };
        yield* fs.writeFileString(`${root}/package.json`, JSON.stringify({ scripts: { test: `bun test ${filter} --timeout=1000` } }));
        yield* fs.writeFileString(`${root}/a.test.ts`, [
          'import {test} from "bun:test";',
          'test("--timeout=1000", () => {});',
          'test("unwanted", () => { throw Error("unfiltered test ran"); });',
        ].join("\n"));
        yield* runner.open!(dir, false, false, 1, "bun");
        if (filter.endsWith("''")) {
          const failure = yield* runner.baseline(dir, undefined, 15_000).pipe(Effect.flip);
          expect(failure._tag).toBe("BaselineFailed");
          if (failure._tag === "BaselineFailed") expect(failure.output).toContain("unfiltered test ran");
        } else {
          const baseline = yield* runner.baseline(dir, undefined, 15_000);
          expect(baseline.testCommand).toContain("--timeout=1000");
        }
        const run = yield* runner.runRelated(dir, "a.ts", 15_000, 50);
        expect(run.command).toContain("--timeout=50");
        expect(run.command).not.toContain("--timeout=1000");
        expect(run.status).toBe(filter.endsWith("''") ? "failed" : "untested");
      }
    }
  }).pipe(Effect.scoped, Effect.provide(TestRunnerLive), Effect.provide(NodeServices.layer)),
  30_000,
);

it.live.skipIf(!hasBun)("scores passing Bun fallback as untested and selected survivors as missed in runMutants", () =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const root = yield* fs.makeTempDirectoryScoped().pipe(Effect.flatMap(fs.realPath));
    const original = "export const value = 1;";
    const offset = original.indexOf("1");
    for (const file of ["used.ts", "unused.ts"]) yield* fs.writeFileString(`${root}/${file}`, original);
    yield* fs.writeFileString(`${root}/value.test.ts`, 'import { test, expect } from "bun:test"; import { value } from "./used"; test("positive", () => expect(value).toBeGreaterThan(0));');
    const mutation = (file: string): Mutant => ({
      id: file, file, functionName: "value", returnType: "number", genre: "FnValue",
      description: "replace 1 with 2", synthetic: false,
      span: { start: { line: 1, column: offset + 1 }, end: { line: 1, column: offset + 2 } },
      replacement: { startOffset: offset, endOffset: offset + 1, text: "2" },
    });
    const run = (items: Stream.Stream<Mutant>) => runMutants({
      runner: "bun", root, tsconfig: "tsconfig.json", include: ["*.ts"], exclude: [], functionFilter: [],
      jobs: 1, timeoutMultiplier: 5, minimumTimeoutMs: 15_000, neverTimeoutMs: 1_000, outDir: "mutants.out",
    }, items).pipe(
      Effect.provideService(MutantSource, { notMutated: () => Effect.succeed([]), generate: () => Stream.empty,
        checkViable: () => Effect.succeed({ viable: true, diagnostics: [] }) }),
      Effect.provideService(Reporter, { progress: () => Effect.void, write: () => Effect.void }),
    );
    const report = yield* run(Stream.make(mutation("unused.ts"), mutation("used.ts")));
    expect(report.results.map(result => result.outcome)).toEqual(["untested", "missed"]);
    expect(report.results[0]?.testCommand).not.toContain("./value.test.ts");
    expect(report.results[1]?.testCommand).toContain("./value.test.ts");

    // A passing marker before the noisy hanging test must survive diagnostic truncation.
    const clean = "export const work = () => Promise.resolve(1);";
    const startOffset = clean.indexOf("Promise.resolve");
    yield* fs.writeFileString(`${root}/used.ts`, clean);
    yield* fs.writeFileString(`${root}/value.test.ts`, [
      'import { test } from "bun:test"; import { work } from "./used";',
      'test("first", () => {});',
      'test("noisy", async () => { console.error("x".repeat(150000)); await work(); }, 12000);',
    ].join("\n"));
    const hang = yield* run(Stream.make({
      ...mutation("used.ts"), genre: "EffectNever" as const, functionName: "work",
      replacement: { startOffset, endOffset: clean.indexOf(";"), text: "new Promise(() => {})" },
    }));
    expect(hang.results[0]?.output).toContain("truncated");
    expect(hang.results[0]?.output).toContain("Bun test timed out");
    expect(hang.results[0]?.outcome).toBe("caught");
  }).pipe(Effect.scoped, Effect.provide(Layer.merge(ScratchLive, TestRunnerLive)), Effect.provide(NodeServices.layer)),
  30_000,
);

it.live.skipIf(!hasBun)("fails empty, skip-only and filtered-out Bun baselines", () =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const runner = yield* TestRunner;
    for (const mode of ["empty", "skip", "filter"]) {
      const root = yield* fs.makeTempDirectoryScoped().pipe(Effect.flatMap(fs.realPath));
      if (mode === "skip") yield* fs.writeFileString(`${root}/a.test.ts`, 'import {test} from "bun:test"; test.skip("skip", () => {});');
      if (mode === "filter") {
        yield* fs.writeFileString(`${root}/a.test.ts`, 'import {test} from "bun:test"; test("pass", () => {});');
        yield* fs.writeFileString(`${root}/package.json`, JSON.stringify({ scripts: { test: "bun test missing-filter" } }));
      }
      const dir = { path: root, apply: () => Effect.void, revert: () => Effect.void };
      yield* runner.open!(dir, false, false, 1, "bun");
      const failure = yield* runner.baseline(dir, undefined, 15_000).pipe(Effect.flip);
      expect(failure._tag).toBe("BaselineFailed");
      if (failure._tag === "BaselineFailed") expect(failure.output).toContain("Bun baseline ran no tests");
    }
  }).pipe(Effect.scoped, Effect.provide(TestRunnerLive), Effect.provide(NodeServices.layer)),
  30_000,
);

it.live.skipIf(!hasBun)("runs quoted regex alternation and decodes real JUnit paths containing &", () =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const runner = yield* TestRunner;
    const root = yield* fs.makeTempDirectoryScoped().pipe(Effect.flatMap(fs.realPath));
    yield* fs.writeFileString(`${root}/package.json`, JSON.stringify({ scripts: { test: "bun test -t 'chosen|also' --timeout=10000" } }));
    yield* fs.writeFileString(`${root}/value.ts`, "export const value = 1;");
    yield* fs.writeFileString(`${root}/a&b.test.ts`, [
      'import { expect, test } from "bun:test"; import { value } from "./value";',
      'test("chosen", () => expect(value).toBe(1));',
      'test("also", () => {});',
      'test("unwanted", () => { throw Error("unfiltered test ran"); });',
    ].join("\n"));
    const dir = { path: root, apply: () => Effect.void, revert: () => Effect.void };
    yield* runner.open!(dir, false, false, 1, "bun");
    const baseline = yield* runner.baseline(dir, undefined, 15_000);
    expect(baseline.testCommand).toContain("chosen|also");
    expect(Object.keys(baseline.testDurations ?? {})).toEqual(["a&b.test.ts"]);
    const run = yield* executeBunTest({ dirPath: root, targets: [], parsedScript: parseBunTestScript("bun test -t 'chosen|also'"), overallMs: 15_000, isBaseline: false });
    expect(run.status).toBe("passed");
    expect(run.testFiles).toEqual(["a&b.test.ts"]);
    expect(Object.keys(run.testFileDurations ?? {})).toEqual(["a&b.test.ts"]);
  }).pipe(Effect.scoped, Effect.provide(TestRunnerLive), Effect.provide(NodeServices.layer)),
  30_000,
);

// Post-exit cleanup of a leaked descendant stays within each inspection cap
// but outlasts the whole run budget.
const slowInspections = () => {
  let calls = 0;
  const real = ProcessInspector.defaultValue();
  return { inspect: (args: ReadonlyArray<string>) => ++calls <= 3 ? Effect.sleep(1_200).pipe(Effect.andThen(real.inspect(args))) : real.inspect(args) };
};
const leakingTest = (body: string) => [
  'import { spawn } from "node:child_process"; import { test } from "bun:test";',
  `test("leaks", () => { spawn("sleep", ["30"], { stdio: "inherit", detached: true }).unref(); ${body} });`,
].join("\n");

it.live("includes Bun report setup in the execution deadline", () =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const run = yield* executeBunTest({
      dirPath: ".", targets: [], parsedScript: parseBunTestScript(), overallMs: 100, isBaseline: true,
    }).pipe(Effect.provideService(FileSystem.FileSystem, { ...fs, makeTempDirectoryScoped: () => Effect.never }));
    expect(run.status).toBe("timedOut");
  }).pipe(Effect.scoped, Effect.provide(NodeServices.layer)),
);

it.live.skipIf(!hasBun)("keeps a finished Bun verdict when post-exit cleanup outlasts the deadline", () =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const root = yield* fs.makeTempDirectoryScoped().pipe(Effect.flatMap(fs.realPath));
    const warnings: Array<string> = [];
    const original = yield* Console.Console;
    const execute = () => executeBunTest({ dirPath: root, targets: [], parsedScript: parseBunTestScript("bun test"), overallMs: 2_000, isBaseline: false })
      .pipe(Effect.provideService(ProcessInspector, slowInspections()),
        Effect.provideService(Console.Console, { ...original, warn: (...args: ReadonlyArray<unknown>) => { warnings.push(args.join(" ")); } }));
    yield* fs.writeFileString(`${root}/a.test.ts`, leakingTest(""));
    const passed = yield* execute();
    expect(passed.status).toBe("passed");
    expect(passed.exitCode).toBe(0);
    expect(passed.durationMs).toBeGreaterThanOrEqual(2_000);
    expect(passed.output).toContain("Bun exited before the 2000ms deadline");
    expect(passed.output).not.toContain("timed out");
    expect(warnings).toEqual([]);
    yield* fs.writeFileString(`${root}/a.test.ts`, leakingTest('throw Error("boom");'));
    const failed = yield* execute();
    expect(failed.status).toBe("failed");
    expect(failed.exitCode).toBe(1);

    // A Bun baseline is bounded by the run deadline alone, not by an outer one
    // that would also count post-exit cleanup.
    yield* fs.writeFileString(`${root}/a.test.ts`, leakingTest(""));
    const runner = yield* TestRunner;
    const dir = { path: root, apply: () => Effect.void, revert: () => Effect.void };
    yield* runner.open!(dir, false, false, 1, "bun");
    const baseline = yield* runner.baseline(dir, undefined, 2_000).pipe(Effect.provideService(ProcessInspector, slowInspections()));
    expect(baseline.durationMs).toBeGreaterThanOrEqual(2_000);

    // Hangs still time out, and their cleanup finishes before the result returns.
    yield* fs.writeFileString(`${root}/a.test.ts`, 'import { test } from "bun:test"; import { writeFileSync } from "node:fs"; test("hang", () => { writeFileSync("hung.pid", String(process.pid)); while (true) {} });');
    const hung = yield* executeBunTest({ dirPath: root, targets: [], parsedScript: parseBunTestScript("bun test"), overallMs: 1_500, testTimeoutMs: 60_000, isBaseline: false });
    expect(hung.status).toBe("timedOut");
    expect(hung.exitCode).toBe(124);
    expect(hung.output).toContain("Bun test timed out after 1500ms");
    const pid = Number(yield* fs.readFileString(`${root}/hung.pid`));
    expect(pid).toBeGreaterThan(0);
    expect(() => process.kill(pid, 0)).toThrowError(expect.objectContaining({ code: "ESRCH" }));
    const failure = yield* runner.baseline(dir, undefined, 1_500).pipe(Effect.flip);
    expect(failure._tag).toBe("BaselineTimedOut");
  }).pipe(Effect.scoped, Effect.provide(TestRunnerLive), Effect.provide(NodeServices.layer)),
  40_000,
);

it.live.skipIf(!hasBun)("drains output when a surviving descendant holds the pipes after Bun exits", () =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const root = yield* fs.makeTempDirectoryScoped().pipe(Effect.flatMap(fs.realPath));
    yield* fs.writeFileString(`${root}/a.test.ts`, leakingTest('console.log("spawned marker");'));
    const started = performance.now();
    const run = yield* executeBunTest({ dirPath: root, targets: [], parsedScript: parseBunTestScript("bun test"), overallMs: 15_000, isBaseline: false });
    expect(run.status).toBe("passed");
    expect(run.output).toContain("spawned marker");
    expect(run.output).not.toContain("deadline");
    expect(performance.now() - started).toBeLessThan(12_000);
  }).pipe(Effect.scoped, Effect.provide(NodeServices.layer)),
  30_000,
);

it.live.skipIf(!hasBun)("drains noisy Bun tests while retaining a bounded diagnostic tail", () =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const root = yield* fs.makeTempDirectoryScoped().pipe(Effect.flatMap(fs.realPath));
    yield* fs.writeFileString(`${root}/noisy.test.ts`, 'import { test } from "bun:test"; test("noise", () => { console.log("x".repeat(2000000)); console.log("last marker"); });');
    const dir = { path: root, apply: () => Effect.void, revert: () => Effect.void };
    const runner = yield* TestRunner;
    yield* runner.open!(dir, false, false, 1, "bun");
    const run = yield* runner.runRelated(dir, "unused.ts", 15_000);
    expect(run.status).toBe("untested");
    expect(run.testsCollected).toBe(true);
    expect(run.output).toContain("truncated");
    expect(run.output).toContain("last marker");
    expect(run.output.length).toBeLessThan(66_000);
  }).pipe(Effect.scoped, Effect.provide(TestRunnerLive), Effect.provide(NodeServices.layer)),
  20_000,
);

it.live.skipIf(!hasBun)("keeps the only failing test when JSX precedes a re-export", () =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const root = yield* fs.makeTempDirectoryScoped().pipe(Effect.flatMap(fs.realPath));
    yield* fs.writeFileString(`${root}/a.ts`, "export const a = 1;");
    yield* fs.writeFileString(`${root}/Banner.tsx`, "/* @jsxRuntime classic */\nexport const Banner = () => <p>Don't panic</p>; export { a } from './a.ts';");
    yield* fs.writeFileString(`${root}/direct.test.ts`, 'import "./a"; import { test } from "bun:test"; test("direct", () => {});');
    yield* fs.writeFileString(`${root}/banner.test.ts`, 'import { a } from "./Banner"; import { test, expect } from "bun:test"; test("banner", () => expect(a).toBe(1));');
    const dir = { path: root, apply: () => Effect.void, revert: () => Effect.void };
    const runner = yield* TestRunner;
    yield* runner.open!(dir, false, false, 1, "bun");
    yield* runner.baseline(dir, undefined, 15_000);
    yield* fs.writeFileString(`${root}/a.ts`, "export const a = 0;");
    const run = yield* runner.runRelated(dir, "a.ts", 15_000);
    expect(run.status).toBe("failed");
    expect(run.output).toContain("banner.test.ts");
  }).pipe(Effect.scoped, Effect.provide(TestRunnerLive), Effect.provide(NodeServices.layer)),
  30_000,
);

it.live.skipIf(!hasBun)("includes indirect createRequire consumers alongside direct imports", () =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const root = yield* fs.makeTempDirectoryScoped({ prefix: "bun-require-" }).pipe(Effect.flatMap(fs.realPath));
    yield* fs.writeFileString(`${root}/value.ts`, "export const value = 1;");
    yield* fs.writeFileString(`${root}/direct.test.ts`, 'import "./value"; import { test } from "bun:test"; test("direct", () => {});');
    yield* fs.writeFileString(`${root}/indirect.test.ts`, [
      'import { createRequire } from "node:module";',
      'import { test, expect } from "bun:test";',
      'const load = createRequire(import.meta.url);',
      'test("indirect", () => expect(load("./value.ts").value).toBe(1));',
    ].join("\n"));
    const dir = { path: root, apply: () => Effect.void, revert: () => Effect.void };
    const runner = yield* TestRunner;
    if (runner.open) yield* runner.open(dir, false, false, 1, "bun");
    yield* runner.baseline(dir, undefined, 15_000);
    yield* fs.writeFileString(`${root}/value.ts`, "export const value = 2;");
    const run = yield* runner.runRelated(dir, "value.ts", 15_000);
    expect(run.status).toBe("failed");
    expect(run.command).not.toContain("./direct.test.ts");
    expect(run.command.some(arg => arg.startsWith("--timeout="))).toBe(true);
  }).pipe(Effect.scoped, Effect.provide(TestRunnerLive), Effect.provide(NodeServices.layer)),
  30_000,
);

it.live.skipIf(!hasBun)("runs preload-dependent tests in the full suite even with a direct importer", () =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const root = yield* fs.makeTempDirectoryScoped({ prefix: "bun-preload-" }).pipe(Effect.flatMap(fs.realPath));
    process.execArgv = ["--conditions=source", "--preload", `${root}/setup.ts`];
    yield* fs.writeFileString(`${root}/package.json`, JSON.stringify({ scripts: { test: "bun test" } }));
    yield* fs.writeFileString(`${root}/value.ts`, "export const value = 1;");
    yield* fs.writeFileString(`${root}/setup.ts`, 'import { value } from "./value"; globalThis.value = value;');
    yield* fs.writeFileString(`${root}/direct.test.ts`, 'import "./value"; import { test } from "bun:test"; test("direct", () => {});');
    yield* fs.writeFileString(`${root}/indirect.test.ts`, 'import { test, expect } from "bun:test"; test("indirect", () => expect(globalThis.value).toBe(1));');
    const dir = { path: root, apply: () => Effect.void, revert: () => Effect.void };
    const runner = yield* TestRunner;
    if (runner.open) yield* runner.open(dir, false, false, 1, "bun");
    const baseline = yield* runner.baseline(dir, undefined, 15_000);
    expect(baseline.testCommand).toContain("--conditions=source");
    expect(baseline.testCommand).toContain(`--preload=${root}/setup.ts`);
    yield* fs.writeFileString(`${root}/value.ts`, "export const value = 2;");
    const run = yield* runner.runRelated(dir, "value.ts", 15_000);
    expect(run.status).toBe("failed");
    expect(run.command).not.toContain("./direct.test.ts");
  }).pipe(Effect.scoped, Effect.provide(TestRunnerLive), Effect.provide(NodeServices.layer)),
  30_000,
);

it.live.skipIf(!hasBun)("runs bun test baseline, catches failing mutants, misses surviving mutants, and handles timeouts", () =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const root = yield* fs.makeTempDirectoryScoped({ prefix: "bun-e2e-" }).pipe(Effect.flatMap(fs.realPath));
    yield* fs.makeDirectory(`${root}/src`, { recursive: true });
    yield* fs.makeDirectory(`${root}/test`, { recursive: true });
    yield* fs.writeFileString(
      `${root}/package.json`,
      JSON.stringify({ name: "bun-e2e", type: "module", scripts: { test: "MC_TEST=yes bun test --timeout=10000 --pass-with-no-tests" } }),
    );
    yield* fs.writeFileString(`${root}/src/calc.ts`, "export const add = (a: number, b: number) => a + b;\n");
    yield* fs.writeFileString(
      `${root}/test/calc.test.ts`,
      'import { expect, test } from "bun:test"; import { add } from "../src/calc.ts"; test("add", () => { expect(process.env.MC_TEST).toBe("yes"); expect(add(2, 3)).toBe(5); });\n',
    );
    const dir = { path: root, apply: () => Effect.void, revert: () => Effect.void };
    const runner = yield* TestRunner;

    if (runner.open) yield* runner.open(dir, false, false, 3, "bun");
    const baseline = yield* runner.baseline(dir, undefined, 15_000);
    expect(baseline.testCommand).toContain("--timeout=10000");
    expect(baseline.testCommand[1]).toBe("test");
    expect(baseline.runnerMode).toBe("cold");
    expect(baseline.unreliable).toEqual([]);
    expect(Object.keys(baseline.testDurations ?? {})).toContain("test/calc.test.ts");

    // A leading global flag would dispatch this script instead of the native test subcommand.
    yield* fs.writeFileString(`${root}/package.json`, JSON.stringify({ scripts: { test: "exit 42" } }));
    const fallback = yield* runner.runRelated(dir, "src/no-importers.ts", 15_000);
    expect(fallback.status).toBe("untested");
    expect(fallback.testsCollected).toBe(true);
    expect(fallback.command).not.toContain("./test/calc.test.ts");

    // Surviving mutant (still passes)
    yield* fs.writeFileString(`${root}/src/calc.ts`, "export const add = (a: number, b: number) => a + b + 0;\n");
    const missed = yield* runner.runRelated(dir, "src/calc.ts", 15_000);
    expect(missed.status).toBe("passed");
    expect(missed.command).toContain("./test/calc.test.ts");
    expect(missed.testsCollected).toBe(true);

    // Caught mutant (fails assertion)
    yield* fs.writeFileString(`${root}/src/calc.ts`, "export const add = (a: number, b: number) => a - b;\n");
    const caught = yield* runner.runRelated(dir, "src/calc.ts", 15_000);
    expect(caught.status).toBe("failed");

    // Hanging mutant (outer deadline)
    yield* fs.writeFileString(
      `${root}/src/calc.ts`,
      "export const add = (_a: number, _b: number) => { while (true) {} };\n",
    );
    const timedOut = yield* runner.runRelated(dir, "src/calc.ts", 1_500, 500);
    expect(timedOut.status).toBe("timedOut");
    expect(timedOut.command).toContain("--timeout=500");
    yield* fs.writeFileString(`${root}/test/calc.test.ts`, 'import { test } from "bun:test"; test.skip("skip", () => {});');
    expect((yield* runner.runRelated(dir, "src/calc.ts", 15_000)).status).toBe("untested");
    yield* fs.remove(`${root}/test/calc.test.ts`);
    expect((yield* runner.runRelated(dir, "src/calc.ts", 15_000)).status).toBe("untested");
  }).pipe(Effect.scoped, Effect.provide(TestRunnerLive), Effect.provide(NodeServices.layer)),
  30_000,
);
