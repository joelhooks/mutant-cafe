import { expect, it } from "@effect/vitest";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { MutantSource, Reporter, Scratch, type Mutant, type RunConfig } from "@mutant-cafe/core";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Stream from "effect/Stream";
import * as ChildProcess from "effect/process/ChildProcess";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import { runMutants, ScratchLive, TestRunnerLive } from "../src/index.ts";

const noGit = <A, E, R>(effect: Effect.Effect<A, E, R>) => Effect.gen(function* () {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  return yield* effect.pipe(Effect.provideService(ChildProcessSpawner.ChildProcessSpawner,
    { ...spawner, spawn: () => Effect.die("A non-Git project must not require a Git executable") }));
});

// Scratch copies are per job and land in the RAM-backed tmpdir, so ignored
// state trees (an .alchemy directory held 12 GB) must never be copied.
const tenMegabytes = new Uint8Array(10 * 1024 * 1024);

const git = (root: string, args: ReadonlyArray<string>) => Effect.scoped(Effect.gen(function* () {
  const child = yield* ChildProcess.make("git", ["-C", root, ...args], { stdin: "ignore" });
  const [code] = yield* Effect.all([child.exitCode, child.stdout.pipe(Stream.runDrain), child.stderr.pipe(Stream.runDrain)], { concurrency: "unbounded" });
  expect(Number(code)).toBe(0);
}));

it.live("copies tracked and untracked non-ignored files, leaves ignored files behind and keeps named mutation files", () => Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const root = yield* fs.realPath(yield* fs.makeTempDirectoryScoped({ prefix: "tracked-copy-" }));
  yield* git(root, ["init", "--quiet"]);
  yield* fs.makeDirectory(`${root}/src`, { recursive: true });
  yield* fs.makeDirectory(`${root}/.alchemy/app`, { recursive: true });
  yield* fs.makeDirectory(`${root}/build`, { recursive: true });
  yield* fs.writeFileString(`${root}/.gitignore`, ".alchemy/\nbuild/\nsrc/generated.ts\n");
  yield* fs.writeFileString(`${root}/src/tracked.ts`, "export const tracked = 1;");
  yield* git(root, ["add", ".gitignore", "src/tracked.ts"]);
  yield* fs.writeFileString(`${root}/src/untracked.ts`, "export const untracked = 2;");
  yield* fs.writeFile(`${root}/.alchemy/app/state.bin`, tenMegabytes);
  yield* fs.writeFileString(`${root}/build/out.js`, "export const built = 3;");
  yield* fs.writeFileString(`${root}/src/generated.ts`, "export const generated = 4;");
  const scratch = yield* Scratch.use(Effect.succeed).pipe(Effect.provide(ScratchLive));
  const copied = yield* scratch.acquire(root, { files: ["src/generated.ts"] });
  expect(yield* fs.readFileString(`${copied.path}/src/tracked.ts`)).toBe("export const tracked = 1;");
  expect(yield* fs.readFileString(`${copied.path}/src/untracked.ts`)).toBe("export const untracked = 2;");
  expect(yield* fs.exists(`${copied.path}/.alchemy`)).toBe(false);
  expect(yield* fs.exists(`${copied.path}/build`)).toBe(false);
  expect(yield* fs.readFileString(`${copied.path}/src/generated.ts`)).toBe("export const generated = 4;");
  // .gitignore, tracked, untracked and the kept mutation file.
  expect(copied.copied?.files).toBe(4);
  expect(copied.copied?.bytes).toBeLessThan(1024);
  // Without the keep list, an ignored source stays behind like any other.
  const plain = yield* scratch.acquire(root);
  expect(yield* fs.exists(`${plain.path}/src/generated.ts`)).toBe(false);
}).pipe(Effect.scoped, Effect.provide(NodeServices.layer)));

it.live("outside Git, skips build output, coverage and Alchemy state", () => Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const root = yield* fs.makeTempDirectoryScoped({ prefix: "untracked-copy-" });
  yield* fs.writeFileString(`${root}/keep.ts`, "export const keep = 1;");
  for (const dir of [".alchemy", "dist", ".turbo", "coverage"]) {
    yield* fs.makeDirectory(`${root}/${dir}`);
    yield* fs.writeFileString(`${root}/${dir}/file`, "skipped");
  }
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const copied = yield* Scratch.use(scratch => scratch.acquire(root)).pipe(Effect.provide(ScratchLive),
    Effect.provideService(ChildProcessSpawner.ChildProcessSpawner, { ...spawner, spawn: () => Effect.die("A non-Git project must not require a Git executable") }));
  expect(yield* fs.readFileString(`${copied.path}/keep.ts`)).toBe("export const keep = 1;");
  for (const dir of [".alchemy", "dist", ".turbo", "coverage"]) expect(yield* fs.exists(`${copied.path}/${dir}`), dir).toBe(false);
  expect(copied.copied?.files).toBe(1);
  // A build tree the package declares as an entry is still a runtime input.
  yield* fs.writeFileString(`${root}/package.json`, '{"exports":"./dist/index.js"}');
  const declared = yield* Scratch.use(scratch => scratch.acquire(root)).pipe(Effect.provide(ScratchLive),
    Effect.provideService(ChildProcessSpawner.ChildProcessSpawner, { ...spawner, spawn: () => Effect.die("A non-Git project must not require a Git executable") }));
  expect(yield* fs.readFileString(`${declared.path}/dist/file`)).toBe("skipped");
  for (const dir of [".alchemy", ".turbo", "coverage"]) expect(yield* fs.exists(`${declared.path}/${dir}`), dir).toBe(false);
}).pipe(Effect.scoped, Effect.provide(NodeServices.layer)));

it.live("copies ignored files matching copy.include and .env files under a wholly ignored directory", () => Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const root = yield* fs.realPath(yield* fs.makeTempDirectoryScoped({ prefix: "tracked-include-" }));
  yield* git(root, ["init", "--quiet"]);
  yield* fs.makeDirectory(`${root}/private-generated/nested`, { recursive: true });
  yield* fs.makeDirectory(`${root}/config/local`, { recursive: true });
  yield* fs.writeFileString(`${root}/.gitignore`, "private-generated/\nconfig/local/\n");
  yield* git(root, ["add", ".gitignore"]);
  yield* fs.writeFileString(`${root}/private-generated/bonus.js`, "export const bonus = 1;");
  yield* fs.writeFileString(`${root}/private-generated/nested/deep.js`, "export const deep = 2;");
  yield* fs.writeFileString(`${root}/private-generated/notes.txt`, "not matched");
  yield* fs.writeFileString(`${root}/config/local/.env.test`, "SECRET_PLACEHOLDER=1");
  yield* fs.writeFile(`${root}/config/local/state.bin`, tenMegabytes);
  const scratch = yield* Scratch.use(Effect.succeed).pipe(Effect.provide(ScratchLive));
  const plain = yield* scratch.acquire(root);
  // Git collapses config/local/ into one ignored directory; .env* inside it
  // is still listed and copied, the rest of the directory is not.
  expect(yield* fs.readFileString(`${plain.path}/config/local/.env.test`)).toBe("SECRET_PLACEHOLDER=1");
  expect(yield* fs.exists(`${plain.path}/config/local/state.bin`)).toBe(false);
  expect(yield* fs.exists(`${plain.path}/private-generated`)).toBe(false);
  const included = yield* scratch.acquire(root, { include: ["private-generated/**/*.js"] });
  expect(yield* fs.readFileString(`${included.path}/private-generated/bonus.js`)).toBe("export const bonus = 1;");
  expect(yield* fs.readFileString(`${included.path}/private-generated/nested/deep.js`)).toBe("export const deep = 2;");
  expect(yield* fs.exists(`${included.path}/private-generated/notes.txt`)).toBe(false);
}).pipe(Effect.scoped, Effect.provide(NodeServices.layer)));

it.live("keeps only a declared entry inside .alchemy, never the whole state tree", () => Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const root = yield* fs.realPath(yield* fs.makeTempDirectoryScoped({ prefix: "tracked-alchemy-" }));
  yield* git(root, ["init", "--quiet"]);
  yield* fs.makeDirectory(`${root}/.alchemy/out`, { recursive: true });
  yield* fs.makeDirectory(`${root}/.alchemy/state`, { recursive: true });
  yield* fs.writeFileString(`${root}/.gitignore`, ".alchemy/\n");
  yield* fs.writeFileString(`${root}/package.json`, JSON.stringify({ exports: { "./env": "./.alchemy/out/env.js" } }));
  yield* git(root, ["add", ".gitignore", "package.json"]);
  yield* fs.writeFileString(`${root}/.alchemy/out/env.js`, "export const env = 1;");
  yield* fs.writeFile(`${root}/.alchemy/state/big.bin`, tenMegabytes);
  const scratch = yield* Scratch.use(Effect.succeed).pipe(Effect.provide(ScratchLive));
  const copied = yield* scratch.acquire(root);
  expect(yield* fs.readFileString(`${copied.path}/.alchemy/out/env.js`)).toBe("export const env = 1;");
  expect(yield* fs.exists(`${copied.path}/.alchemy/state`)).toBe(false);
  // Outside Git the same rule holds.
  yield* fs.remove(`${root}/.git`, { recursive: true });
  const fallback = yield* noGit(Scratch.use(scratch => scratch.acquire(root)).pipe(Effect.provide(ScratchLive)));
  expect(yield* fs.readFileString(`${fallback.path}/.alchemy/out/env.js`)).toBe("export const env = 1;");
  expect(yield* fs.exists(`${fallback.path}/.alchemy/state`)).toBe(false);
}).pipe(Effect.scoped, Effect.provide(NodeServices.layer)));

it.live("outside Git, kept mutation files and copy.include matches win over the build-tree skip", () => Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const root = yield* fs.makeTempDirectoryScoped({ prefix: "untracked-keep-" });
  yield* fs.makeDirectory(`${root}/dist/lib`, { recursive: true });
  yield* fs.writeFileString(`${root}/dist/lib/target.js`, "export const target = 1;");
  yield* fs.writeFileString(`${root}/dist/lib/included.js`, "export const included = 2;");
  yield* fs.writeFileString(`${root}/dist/other.js`, "skipped");
  const copied = yield* noGit(Scratch.use(scratch => scratch.acquire(root, { files: ["dist/lib/target.js"], include: ["dist/**/included.js"] })).pipe(Effect.provide(ScratchLive)));
  expect(yield* fs.readFileString(`${copied.path}/dist/lib/target.js`)).toBe("export const target = 1;");
  expect(yield* fs.readFileString(`${copied.path}/dist/lib/included.js`)).toBe("export const included = 2;");
  expect(yield* fs.exists(`${copied.path}/dist/other.js`)).toBe(false);
}).pipe(Effect.scoped, Effect.provide(NodeServices.layer)));

it.live("outside Git, a package.json directory beside dist means no manifest", () => Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const root = yield* fs.makeTempDirectoryScoped({ prefix: "untracked-manifest-dir-" });
  yield* fs.makeDirectory(`${root}/package.json`);
  yield* fs.writeFileString(`${root}/package.json/readme`, "a directory, not a manifest");
  yield* fs.makeDirectory(`${root}/dist`);
  yield* fs.writeFileString(`${root}/dist/file`, "skipped");
  yield* fs.writeFileString(`${root}/keep.ts`, "export const keep = 1;");
  const copied = yield* noGit(Scratch.use(scratch => scratch.acquire(root)).pipe(Effect.provide(ScratchLive)));
  expect(yield* fs.readFileString(`${copied.path}/keep.ts`)).toBe("export const keep = 1;");
  expect(yield* fs.exists(`${copied.path}/dist`)).toBe(false);
}).pipe(Effect.scoped, Effect.provide(NodeServices.layer)));

it.live("outside Git, copies .env files from skipped build trees, keeps include globs out of node_modules and tolerates a dist file", () => Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const root = yield* fs.makeTempDirectoryScoped({ prefix: "untracked-edges-" });
  yield* fs.makeDirectory(`${root}/dist/node_modules/pkg`, { recursive: true });
  yield* fs.writeFileString(`${root}/dist/.env.test`, "FLAG=1");
  yield* fs.writeFileString(`${root}/dist/bundle.js`, "export const bundle = 1;");
  yield* fs.writeFileString(`${root}/dist/node_modules/pkg/index.js`, "export const pkg = 1;");
  yield* fs.writeFileString(`${root}/keep.ts`, "export const keep = 1;");
  const copied = yield* noGit(Scratch.use(scratch => scratch.acquire(root, { include: ["**/*.js"] })).pipe(Effect.provide(ScratchLive)));
  expect(yield* fs.readFileString(`${copied.path}/dist/.env.test`)).toBe("FLAG=1");
  expect(yield* fs.readFileString(`${copied.path}/dist/bundle.js`)).toBe("export const bundle = 1;");
  expect(yield* fs.exists(`${copied.path}/dist/node_modules`)).toBe(false);
  // A build-tree name can be a regular file; it is skipped, not walked.
  const fileRoot = yield* fs.makeTempDirectoryScoped({ prefix: "untracked-dist-file-" });
  yield* fs.writeFileString(`${fileRoot}/dist`, "not a directory");
  yield* fs.writeFileString(`${fileRoot}/keep.ts`, "export const keep = 1;");
  const plain = yield* noGit(Scratch.use(scratch => scratch.acquire(fileRoot, { include: ["**/*.js"] })).pipe(Effect.provide(ScratchLive)));
  expect(yield* fs.readFileString(`${plain.path}/keep.ts`)).toBe("export const keep = 1;");
  expect(yield* fs.exists(`${plain.path}/dist`)).toBe(false);
}).pipe(Effect.scoped, Effect.provide(NodeServices.layer)));

it.live("a wildcard .alchemy entry copies only the files its pattern matches", () => Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const root = yield* fs.realPath(yield* fs.makeTempDirectoryScoped({ prefix: "tracked-alchemy-glob-" }));
  yield* git(root, ["init", "--quiet"]);
  yield* fs.makeDirectory(`${root}/.alchemy/out/sub`, { recursive: true });
  yield* fs.writeFileString(`${root}/.gitignore`, ".alchemy/\n");
  yield* fs.writeFileString(`${root}/package.json`, JSON.stringify({ exports: { "./out/*": "./.alchemy/out/*.js" } }));
  yield* git(root, ["add", ".gitignore", "package.json"]);
  yield* fs.writeFileString(`${root}/.alchemy/out/a.js`, "export const a = 1;");
  yield* fs.writeFileString(`${root}/.alchemy/out/sub/b.js`, "export const b = 2;");
  yield* fs.writeFile(`${root}/.alchemy/out/state.bin`, tenMegabytes);
  const scratch = yield* Scratch.use(Effect.succeed).pipe(Effect.provide(ScratchLive));
  for (const copied of [yield* scratch.acquire(root), yield* Effect.gen(function* () {
    yield* fs.remove(`${root}/.git`, { recursive: true });
    return yield* noGit(Scratch.use(scratch => scratch.acquire(root)).pipe(Effect.provide(ScratchLive)));
  })]) {
    expect(yield* fs.readFileString(`${copied.path}/.alchemy/out/a.js`)).toBe("export const a = 1;");
    expect(yield* fs.readFileString(`${copied.path}/.alchemy/out/sub/b.js`)).toBe("export const b = 2;");
    expect(yield* fs.exists(`${copied.path}/.alchemy/out/state.bin`)).toBe(false);
  }
}).pipe(Effect.scoped, Effect.provide(NodeServices.layer)));

it.live("agent and VCS directories are never copied, even when kept or included", () => Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const root = yield* fs.realPath(yield* fs.makeTempDirectoryScoped({ prefix: "tracked-hard-skip-" }));
  yield* git(root, ["init", "--quiet"]);
  yield* fs.makeDirectory(`${root}/.brain`, { recursive: true });
  yield* fs.writeFileString(`${root}/.gitignore`, ".brain/\n");
  yield* git(root, ["add", ".gitignore"]);
  yield* fs.writeFileString(`${root}/.brain/note.ts`, "export const note = 1;");
  const scratch = yield* Scratch.use(Effect.succeed).pipe(Effect.provide(ScratchLive));
  const copied = yield* scratch.acquire(root, { files: [".brain/note.ts"], include: [".brain/**"] });
  expect(yield* fs.exists(`${copied.path}/.brain`)).toBe(false);
}).pipe(Effect.scoped, Effect.provide(NodeServices.layer)));

const dependencies = decodeURIComponent(new URL("../../../fixtures/tagged-errors/node_modules", import.meta.url).pathname);
it.live("runs a mutation on a Git fixture without copying its ignored state and prints the copy size once", () => Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const console = yield* Console.Console;
  const root = yield* fs.realPath(yield* fs.makeTempDirectoryScoped({ prefix: "tracked-run-" }));
  yield* git(root, ["init", "--quiet"]);
  yield* fs.symlink(dependencies, `${root}/node_modules`);
  yield* fs.writeFileString(`${root}/.gitignore`, "node_modules\n.alchemy/\nmutants.out*/\n");
  yield* fs.writeFileString(`${root}/package.json`, '{"type":"module","scripts":{"test":"vitest run"}}');
  yield* fs.writeFileString(`${root}/tsconfig.json`, '{"compilerOptions":{"noEmit":true},"include":["value.ts"]}');
  const original = "export const value = () => true;";
  yield* fs.writeFileString(`${root}/value.ts`, original);
  yield* fs.writeFileString(`${root}/value.test.ts`, 'import { expect, it } from "vitest"; import { value } from "./value.ts"; it("value", () => expect(value()).toBe(true));');
  yield* fs.writeFileString(`${root}/vitest.config.ts`, 'export default { test: { maxWorkers: 1, include: ["value.test.ts"] } };');
  yield* git(root, ["add", ".gitignore", "package.json", "tsconfig.json", "value.ts", "value.test.ts", "vitest.config.ts"]);
  yield* fs.makeDirectory(`${root}/.alchemy`);
  yield* fs.writeFile(`${root}/.alchemy/state.bin`, tenMegabytes);
  const mutants: Mutant[] = [{ id: "wrong", file: "value.ts", functionName: "value", returnType: "boolean", genre: "BooleanFlip",
    description: "replace value with false", synthetic: false, span: { start: { line: 1, column: 1 }, end: { line: 1, column: original.length } },
    replacement: { startOffset: original.indexOf("true"), endOffset: original.indexOf("true") + 4, text: "false" } }];
  const config: RunConfig = { root, cold: true, tsconfig: "tsconfig.json", include: [], exclude: [], functionFilter: [],
    jobs: 2, timeoutMultiplier: 5, minimumTimeoutMs: 10_000, neverTimeoutMs: 1000, outDir: "mutants.out" };
  const warnings: string[] = [];
  const report = yield* runMutants(config, Stream.fromIterable(mutants)).pipe(
    Effect.provide(Layer.mergeAll(ScratchLive, TestRunnerLive)),
    Effect.provideService(MutantSource, { generate: () => Stream.empty, notMutated: () => Effect.succeed([]), checkViable: () => Effect.succeed({ viable: true, diagnostics: [] }) }),
    Effect.provideService(Reporter, { progress: () => Effect.void, write: () => Effect.void }),
    Effect.provideService(Console.Console, { ...console, warn: (...args: ReadonlyArray<unknown>) => { warnings.push(args.join(" ")); } })
  );
  expect(report.results.map(result => result.outcome)).toEqual(["caught"]);
  expect(yield* fs.readFileString(`${root}/value.ts`)).toBe(original);
  const sizes = warnings.filter(line => line.startsWith("Scratch copy per job:"));
  expect(sizes).toHaveLength(1);
  const match = /^Scratch copy per job: (\d+) files, (\d+) bytes \([\d.]+ MiB\); 2 jobs$/.exec(sizes[0]!);
  expect(match).not.toBeNull();
  expect(Number(match![1])).toBe(6);
  expect(Number(match![2])).toBeLessThan(tenMegabytes.length);
}).pipe(Effect.scoped, Effect.provide(NodeServices.layer)), 90_000);
