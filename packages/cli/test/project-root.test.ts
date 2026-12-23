import { expect, it } from "@effect/vitest";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { RunReport } from "@mutant-cafe/core";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as ChildProcess from "effect/process/ChildProcess";
// @effect-diagnostics-next-line nodeBuiltinImport:off -- Synchronous availability gate for skipIf before Effect runtime starts.
import { spawnSync } from "node:child_process";

const hasBun = spawnSync("bun", ["--version"], { stdio: "ignore" }).status === 0;

for (const mode of ["cold", "warm"] as const) it.live(`scores only the selected package with --project-root (${mode})`, () => Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const root = yield* fs.makeTempDirectoryScoped({ prefix: "mutant-project-root-" }).pipe(Effect.flatMap(fs.realPath));
  const target = `${root}/packages/target`;
  const sibling = `${root}/packages/sibling`;
  yield* fs.makeDirectory(`${root}/node_modules`);
  yield* fs.symlink(path.resolve(import.meta.dirname, "../../../fixtures/tagged-errors/node_modules/vitest"), `${root}/node_modules/vitest`);
  yield* fs.writeFileString(`${root}/package.json`, '{"type":"module","private":true}');
  yield* fs.writeFileString(`${root}/pnpm-workspace.yaml`, 'packages: ["packages/*"]\n');
  yield* fs.writeFileString(`${root}/vitest.config.ts`, 'export default { test: { include: ["packages/sibling/checks/*.fixture.ts"] } };');
  for (const location of [target, sibling]) {
    yield* fs.makeDirectory(`${location}/checks`, { recursive: true });
    yield* fs.writeFileString(`${location}/package.json`, JSON.stringify({ name: path.basename(location), type: "module", scripts: { test: "vitest run" } }));
  }
  yield* fs.writeFileString(`${sibling}/checks/other.fixture.ts`, 'import { it, expect } from "vitest"; it("sibling only", () => expect(1).toBe(1));');
  yield* fs.writeFileString(`${target}/vitest.config.ts`, `
    import { existsSync } from "node:fs";
    if (!existsSync("./package-cwd.marker")) throw new Error("Vitest must run from the target package");
    export default { test: { include: ["checks/*.fixture.ts"], maxWorkers: 1 } };
  `);
  yield* fs.writeFileString(`${target}/package-cwd.marker`, "target");
  yield* fs.writeFileString(`${target}/tsconfig.json`, '{"compilerOptions":{"module":"NodeNext","target":"ESNext","noEmit":true},"include":["value.ts"]}');
  yield* fs.writeFileString(`${target}/value.ts`, 'export const accept = (n: number): boolean => n > 0;');
  yield* fs.writeFileString(`${target}/checks/value.fixture.ts`, 'import { it, expect } from "vitest"; import { accept } from "../value.ts"; it("checks both inputs", () => expect([accept(1), accept(0)]).toEqual([true, false]));');

  const bin = path.resolve(import.meta.dirname, "../src/bin.ts");
  const cli = yield* ChildProcess.make(process.execPath, [bin, "--project-root", mode === "cold" ? "packages/target" : target, `--${mode}`, "--file", "value.ts"], { cwd: root });
  const [stdout, stderr, exit] = yield* Effect.all([Stream.mkString(Stream.decodeText(cli.stdout)), Stream.mkString(Stream.decodeText(cli.stderr)), cli.exitCode], { concurrency: "unbounded" });
  expect(Number(exit), stderr + stdout).toBe(0);
  const report = yield* Schema.decodeEffect(Schema.fromJsonString(RunReport))(yield* fs.readFileString(`${target}/mutants.out/outcomes.json`));
  expect(report.root).toBe(target);
  expect(report.baseline.runnerMode).toBe(mode);
  expect(report.baseline.unreliable).toEqual([]);
  expect(report.results.map(result => result.outcome)).toEqual(["caught", "caught"]);
}).pipe(Effect.scoped, Effect.provide(NodeServices.layer)), 30_000);

it.live.skipIf(!hasBun)("scores only the selected package with --project-root (bun)", () => Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const root = yield* fs.makeTempDirectoryScoped({ prefix: "mutant-project-root-bun-" }).pipe(Effect.flatMap(fs.realPath));
  const target = `${root}/packages/target`;
  const sibling = `${root}/packages/sibling`;
  yield* fs.writeFileString(`${root}/package.json`, '{"type":"module","private":true,"workspaces":["packages/*"]}');
  yield* fs.writeFileString(`${root}/bunfig.toml`, '[test]\npreload = ["./wrong-root.ts"]\n');
  yield* fs.writeFileString(`${root}/wrong-root.ts`, 'throw new Error("Bun must use the target package config");');
  for (const location of [target, sibling]) {
    yield* fs.makeDirectory(location, { recursive: true });
    yield* fs.writeFileString(`${location}/package.json`, JSON.stringify({ name: path.basename(location), type: "module", scripts: { test: "bun test" } }));
  }
  yield* fs.writeFileString(`${sibling}/other.test.ts`, 'import { it } from "bun:test"; it("must not run", () => { throw new Error("sibling ran"); });');
  yield* fs.writeFileString(`${target}/bunfig.toml`, '[test]\npreload = ["./setup.ts"]\n');
  yield* fs.writeFileString(`${target}/setup.ts`, 'process.env.TARGET_SETUP = "yes";');
  yield* fs.writeFileString(`${target}/tsconfig.json`, '{"compilerOptions":{"module":"NodeNext","target":"ESNext","noEmit":true},"include":["value.ts"]}');
  yield* fs.writeFileString(`${target}/value.ts`, 'export const accept = (n: number): boolean => n > 0;');
  yield* fs.writeFileString(`${target}/value.test.ts`, 'import { it, expect } from "bun:test"; import { accept } from "./value.ts"; it("checks both inputs", () => { expect(process.env.TARGET_SETUP).toBe("yes"); expect([accept(1), accept(0)]).toEqual([true, false]); });');

  const bin = path.resolve(import.meta.dirname, "../src/bin.ts");
  const cli = yield* ChildProcess.make(process.execPath, [bin, "--project-root", "packages/target", "--runner", "bun", "--file", "value.ts"], { cwd: root });
  const [stdout, stderr, exit] = yield* Effect.all([Stream.mkString(Stream.decodeText(cli.stdout)), Stream.mkString(Stream.decodeText(cli.stderr)), cli.exitCode], { concurrency: "unbounded" });
  expect(Number(exit), stderr + stdout).toBe(0);
  const report = yield* Schema.decodeEffect(Schema.fromJsonString(RunReport))(yield* fs.readFileString(`${target}/mutants.out/outcomes.json`));
  expect(report.root).toBe(target);
  expect(report.baseline.testCommand.join(" ")).toContain("bun test");
  expect(report.results.map(result => result.outcome)).toEqual(["caught", "caught"]);
}).pipe(Effect.scoped, Effect.provide(NodeServices.layer)), 30_000);
