import { cleanTelemetry, TestSpawnError, type TestRun } from "@mutant-cafe/core";
import * as Clock from "effect/Clock";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Stream from "effect/Stream";
import * as ChildProcess from "effect/process/ChildProcess";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import { acquireProcessTree } from "./ProcessTree.ts";

const BUN_TEST_PATTERN = /(?:^|[\s;&|])bun(?:\s+--?\S+(?:=\S+)?)*\s+test(?=\s|$|[;&|])/;
const TEST_FILE_PATTERN = /(?:\.(?:test|spec)|_(?:test|spec)_?)\.[cm]?[jt]sx?$/;
const SOURCE_FILE_PATTERN = /\.[cm]?[jt]sx?$/;
const SKIP_DIRS = new Set([
  "node_modules", ".git", ".brain", ".pi", ".agent_sources", "mutants.out", "dist", ".next", ".turbo", "coverage",
]);

const CONTROLLED_FLAGS_NO_VALUE = new Set([
  "--pass-with-no-tests",
  "--bail",
]);

const CONTROLLED_FLAGS_WITH_VALUE = new Set([
  "--bail",
  "--timeout",
  "--reporter",
  "--reporter-outfile",
]);

const FLAGS_WITH_VALUE = new Set([
  "--preload", "-r", "--env-file", "--cwd", "--config", "-c",
  "--rerun-each", "--retry", "--seed", "--coverage-reporter", "--coverage-dir",
  "-t", "--test-name-pattern", "--max-concurrency", "--path-ignore-patterns",
  "--changed", "--parallel", "--parallel-delay", "--shard", "--timings",
]);

export function isBunTestScript(script: string | undefined): boolean {
  return typeof script === "string" && BUN_TEST_PATTERN.test(script);
}

function tokenize(input: string): Array<string> {
  const tokens: Array<string> = [];
  let current = "";
  let quote: "'" | '"' | null = null;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i]!;
    if (quote !== null) {
      if (ch === quote) quote = null;
      else if (ch === "\\" && quote === '"' && i + 1 < input.length) current += input[++i]!;
      else current += ch;
    } else if (ch === "'" || ch === '"') {
      quote = ch;
    } else if (/\s/.test(ch)) {
      if (current.length > 0) {
        tokens.push(current);
        current = "";
      }
    } else {
      current += ch;
    }
  }
  if (current.length > 0) tokens.push(current);
  return tokens;
}

export interface ParsedBunTestScript {
  readonly env: Readonly<Record<string, string>>;
  readonly preArgs: ReadonlyArray<string>;
  readonly extraArgs: ReadonlyArray<string>;
  readonly patterns: ReadonlyArray<string>;
}

export function parseBunTestScript(script: string | undefined): ParsedBunTestScript {
  if (!script || !isBunTestScript(script)) return { env: {}, preArgs: [], extraArgs: [], patterns: [] };
  const segments = script.split(/&&|\|\||;/);
  const segment = segments.find((part) => isBunTestScript(part));
  if (!segment) return { env: {}, preArgs: [], extraArgs: [], patterns: [] };
  const tokens = tokenize(segment);
  let i = 0;
  // Preserve leading env assignments (e.g. NODE_ENV=test)
  const env: Record<string, string> = {};
  while (i < tokens.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[i]!)) {
    const token = tokens[i]!;
    const eq = token.indexOf("=");
    env[token.slice(0, eq)] = token.slice(eq + 1);
    i++;
  }
  // Preserve any Bun options before `test` (e.g. bun --env-file=.env.test test)
  if (tokens[i] === "bun") i++;
  const preArgs: Array<string> = [];
  while (i < tokens.length && tokens[i] !== "test") {
    preArgs.push(tokens[i]!);
    i++;
  }
  if (tokens[i] === "test") i++;

  const extraArgs: Array<string> = [];
  const patterns: Array<string> = [];
  while (i < tokens.length) {
    const token = tokens[i]!;
    const eqIndex = token.indexOf("=");
    const flagName = eqIndex === -1 ? token : token.slice(0, eqIndex);
    if (CONTROLLED_FLAGS_WITH_VALUE.has(flagName)) {
      if (eqIndex === -1 && i + 1 < tokens.length && !tokens[i + 1]!.startsWith("-")) {
        i += 2;
      } else {
        i += 1;
      }
      continue;
    }
    if (CONTROLLED_FLAGS_NO_VALUE.has(flagName)) {
      i += 1;
      continue;
    }
    if (token.startsWith("-")) {
      extraArgs.push(token);
      if (eqIndex === -1 && FLAGS_WITH_VALUE.has(flagName) && i + 1 < tokens.length) {
        extraArgs.push(tokens[++i]!);
      }
      i += 1;
      continue;
    }
    patterns.push(token);
    i += 1;
  }
  return { env, preArgs, extraArgs, patterns };
}

export interface BunPackageInfo {
  readonly kind: "bun" | "vitest";
  readonly script: string | undefined;
  readonly parsed: ParsedBunTestScript;
}

function parseJsonSafe(raw: string): Record<string, unknown> | undefined {
  try {
    const value: unknown = JSON.parse(raw);
    return value !== null && typeof value === "object" ? (value as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

export const detectRunnerKind = Effect.fn("BunTest.detectRunnerKind")(function* (root: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const manifestPath = path.join(root, "package.json");
  const raw = yield* fs.readFileString(manifestPath).pipe(Effect.orElseSucceed(() => "{}"));
  const pkg = parseJsonSafe(raw);
  const scripts = pkg?.scripts !== null && typeof pkg?.scripts === "object" ? (pkg.scripts as Record<string, unknown>) : undefined;
  const script = typeof scripts?.test === "string" ? scripts.test : undefined;
  const kind = isBunTestScript(script) ? ("bun" as const) : ("vitest" as const);
  return { kind, script, parsed: parseBunTestScript(script) } satisfies BunPackageInfo;
});

export const resolveBunExecutable = Effect.fn("BunTest.resolveBunExecutable")(function* () {
  if (process.versions.bun !== undefined) return process.execPath;
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const delimiter = process.platform === "win32" ? ";" : ":";
  const candidates: Array<string> = [];
  for (const dir of (process.env.PATH ?? "").split(delimiter)) {
    if (dir) candidates.push(path.join(dir, "bun"));
  }
  if (process.env.BUN_INSTALL) candidates.push(path.join(process.env.BUN_INSTALL, "bin", "bun"));
  if (process.env.HOME) candidates.push(path.join(process.env.HOME, ".bun", "bin", "bun"));
  for (const candidate of candidates) {
    const exists = yield* fs.exists(candidate).pipe(Effect.orElseSucceed(() => false));
    if (exists) return candidate;
  }
  return "bun";
});

export interface ParsedJunit {
  readonly tests: number;
  readonly failures: number;
  readonly errors: number;
  readonly testFiles: ReadonlyArray<string>;
  readonly testDurations: Record<string, number>;
  readonly testFileDurations: Record<string, number>;
}

function readAttr(tag: string, name: string): string | undefined {
  const match = new RegExp(`\\b${name}="([^"]*)"`).exec(tag);
  return match?.[1];
}

export function parseBunJunit(xml: string): ParsedJunit {
  const rootMatch = /<testsuites\b([^>]*)>/.exec(xml);
  const rootAttrs = rootMatch?.[1] ?? "";
  const tests = Number(readAttr(rootAttrs, "tests") ?? 0) || 0;
  const failures = Number(readAttr(rootAttrs, "failures") ?? 0) || 0;
  const errors = Number(readAttr(rootAttrs, "errors") ?? 0) || 0;

  const testFilesSet = new Set<string>();
  const testFileDurations: Record<string, number> = {};
  const testDurations: Record<string, number> = {};

  for (const match of xml.matchAll(/<testsuite\b([^>]*)>/g)) {
    const attrs = match[1]!;
    const file = readAttr(attrs, "file");
    if (!file) continue;
    testFilesSet.add(file);
    // File-level testsuite has no `line` attribute; nested describe suites do.
    if (readAttr(attrs, "line") === undefined) {
      const time = Number(readAttr(attrs, "time") ?? 0);
      if (Number.isFinite(time) && time >= 0) {
        testFileDurations[file] = Math.max(testFileDurations[file] ?? 0, Math.round(time * 1000));
      }
    }
  }

  for (const match of xml.matchAll(/<testcase\b([^>]*)\/?>/g)) {
    const attrs = match[1]!;
    const file = readAttr(attrs, "file");
    if (!file) continue;
    testFilesSet.add(file);
    const time = Number(readAttr(attrs, "time") ?? 0);
    if (Number.isFinite(time) && time >= 0) {
      testDurations[file] = Math.max(testDurations[file] ?? 0, Math.round(time * 1000));
    }
  }

  return {
    tests,
    failures,
    errors,
    testFiles: [...testFilesSet],
    testDurations,
    testFileDurations,
  };
}

function outputShowsCollectedTests(output: string): boolean {
  return /(?:^|\n)\s*(?:✓|✗|\(pass\)|\(fail\))/.test(output)
    || /\bRan \d+ tests? across \d+ files?\b/.test(output);
}

/**
 * Static import-graph related test selection for Bun test projects.
 * Returns package-relative `./...` test file paths that transitively import `targetFile`.
 */
export const selectBunRelatedTests = Effect.fn("BunTest.selectBunRelatedTests")(function* (
  root: string,
  targetFile: string,
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const resolvedRoot = path.resolve(root);
  const resolvedTarget = path.resolve(resolvedRoot, targetFile);

  const sources = new Map<string, string>();
  const walk = (dir: string): Effect.Effect<void> =>
    Effect.gen(function* () {
      const entries = yield* fs.readDirectory(dir).pipe(Effect.catch(() => Effect.succeed([] as ReadonlyArray<string>)));
      for (const name of entries) {
        if (SKIP_DIRS.has(name)) continue;
        const full = path.join(dir, name);
        const stat = yield* fs.stat(full).pipe(Effect.catch(() => Effect.succeed(undefined)));
        if (!stat) continue;
        if (stat.type === "Directory") {
          yield* walk(full);
        } else if (stat.type === "File" && SOURCE_FILE_PATTERN.test(name) && !/\.d\.[cm]?ts$/.test(name)) {
          const text = yield* fs.readFileString(full).pipe(Effect.catch(() => Effect.succeed("")));
          sources.set(full, text);
        }
      }
    });

  yield* walk(resolvedRoot);

  const manifestRaw = yield* fs.readFileString(path.join(resolvedRoot, "package.json")).pipe(Effect.orElseSucceed(() => "{}"));
  const pkg = parseJsonSafe(manifestRaw);
  const pkgName = typeof pkg?.name === "string" ? pkg.name : undefined;
  const pkgExports = pkg?.exports !== null && typeof pkg?.exports === "object"
    ? (pkg.exports as Record<string, unknown>)
    : undefined;

  const resolveSourceFile = (candidate: string): string | undefined => {
    const variants = [
      candidate,
      candidate.replace(/\.[cm]?js$/, ".ts"),
      candidate.replace(/\.[cm]?js$/, ".tsx"),
      candidate.replace(/\.[cm]?js$/, ".mts"),
      candidate.replace(/\.[cm]?js$/, ".cts"),
      `${candidate}.ts`,
      `${candidate}.tsx`,
      `${candidate}.mts`,
      `${candidate}.cts`,
      path.join(candidate, "index.ts"),
      path.join(candidate, "index.tsx"),
      path.join(candidate, "index.mts"),
    ];
    return variants.find((v) => sources.has(v));
  };

  const resolveSelfExport = (specifier: string): string | undefined => {
    if (!pkgName || !pkgExports) return undefined;
    const key = specifier === pkgName ? "." : `./${specifier.slice(pkgName.length + 1)}`;
    const entry = pkgExports[key];
    if (typeof entry === "string") return resolveSourceFile(path.resolve(resolvedRoot, entry));
    if (entry && typeof entry === "object") {
      const obj = entry as Record<string, unknown>;
      for (const field of ["bun", "source", "import", "default"]) {
        if (typeof obj[field] === "string") {
          const found = resolveSourceFile(path.resolve(resolvedRoot, obj[field] as string));
          if (found) return found;
        }
      }
    }
    return undefined;
  };

  const edges = new Map<string, Set<string>>();
  for (const [file, text] of sources) {
    const deps = new Set<string>();
    edges.set(file, deps);
    const dir = path.dirname(file);
    for (const match of text.matchAll(/(?:from\s+|import\s*\(?\s*|require\s*\(\s*)["']([^"']+)["']/g)) {
      const specifier = match[1]!;
      let resolved: string | undefined;
      if (specifier.startsWith(".")) {
        resolved = resolveSourceFile(path.resolve(dir, specifier));
      } else if (pkgName && (specifier === pkgName || specifier.startsWith(`${pkgName}/`))) {
        resolved = resolveSelfExport(specifier);
      }
      if (resolved) deps.add(resolved);
    }
  }

  const reachesTarget = (start: string): boolean => {
    const visited = new Set<string>();
    const stack = [start];
    while (stack.length > 0) {
      const current = stack.pop()!;
      if (current === resolvedTarget) return true;
      if (visited.has(current)) continue;
      visited.add(current);
      for (const dep of edges.get(current) ?? []) {
        if (!visited.has(dep)) stack.push(dep);
      }
    }
    return false;
  };

  const related: Array<string> = [];
  for (const file of sources.keys()) {
    if (!TEST_FILE_PATTERN.test(file)) continue;
    if (reachesTarget(file)) {
      const rel = path.relative(resolvedRoot, file);
      related.push(rel.startsWith(".") ? rel : `./${rel}`);
    }
  }
  related.sort();
  return related as ReadonlyArray<string>;
});

export interface ExecuteBunOptions {
  readonly dirPath: string;
  readonly targets: ReadonlyArray<string>;
  readonly parsedScript: ParsedBunTestScript;
  readonly overallMs: number;
  readonly testTimeoutMs?: number | undefined;
  readonly isBaseline: boolean;
  readonly processesSince?: number | undefined;
  readonly onBackstop?: (ms: number) => void;
  readonly onCommand?: (command: ReadonlyArray<string>) => void;
}

export const executeBunTest = Effect.fn("BunTest.execute")(function* (options: ExecuteBunOptions) {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;

  const bunBin = yield* resolveBunExecutable();
  const reportDir = yield* fs.makeTempDirectoryScoped({ prefix: "mutant-bun-" }).pipe(
    Effect.mapError((error) => new TestSpawnError({ command: [bunBin, "test"], message: String(error) })),
  );
  const junitPath = path.join(reportDir, "junit.xml");

  const bunArgs = [
    ...options.parsedScript.preArgs,
    "test",
    "--pass-with-no-tests",
    "--bail=1",
    "--reporter=junit",
    `--reporter-outfile=${junitPath}`,
    ...(options.testTimeoutMs === undefined ? [] : [`--timeout=${options.testTimeoutMs}`]),
    ...options.parsedScript.extraArgs,
    ...(options.targets.length > 0 ? options.targets : options.parsedScript.patterns),
  ];

  const started = yield* Clock.currentTimeMillis;
  let backstopTotal = 0;
  const owned = yield* acquireProcessTree(
    options.dirPath,
    (ms) => {
      backstopTotal += ms;
      options.onBackstop?.(ms);
    },
    options.processesSince,
  ).pipe(
    Effect.provideService(FileSystem.FileSystem, fs),
    Effect.mapError((error) => new TestSpawnError({ command: [bunBin, ...bunArgs], message: error.message })),
  );

  const command = [bunBin, ...bunArgs];
  const chunks: Array<string> = [];
  let exitCode = 1;

  const child = Effect.scoped(Effect.gen(function* () {
    if (options.isBaseline) {
      yield* Console.error(`Baseline command: ${command.join(" ")} (cwd: ${options.dirPath})`);
    }
    options.onCommand?.(command);
    yield* owned.trace("cold-spawn-start", { budgetMs: options.overallMs });
    const handle = yield* spawner.spawn(ChildProcess.make(command[0]!, command.slice(1), {
      cwd: options.dirPath,
      env: { ...owned.env, ...options.parsedScript.env },
      detached: true,
      killSignal: "SIGKILL",
      forceKillAfter: "100 millis",
      stdin: "ignore",
    }));
    yield* Effect.sync(() => owned.addRoot(handle.pid));
    yield* owned.trace("cold-spawn", { childPid: handle.pid });
    const collect = handle.all.pipe(
      Stream.decodeText(),
      Stream.runForEach((chunk) => Effect.sync(() => { chunks.push(chunk); })),
    );
    const [code] = yield* Effect.all(
      [handle.exitCode.pipe(Effect.tap(() => owned.cleanup)), collect],
      { concurrency: "unbounded" },
    );
    exitCode = code;
    return code === 0 ? ("passed" as const) : ("failed" as const);
  }).pipe(Effect.onInterrupt(() => owned.cleanup)));

  const rawStatus = yield* child.pipe(
    Effect.timeout(options.overallMs),
    Effect.catchTag("TimeoutError", () => Effect.sync(() => {
      exitCode = 124;
      chunks.push(`\nBun test timed out after ${options.overallMs}ms overall, including startup.\n`);
      return "timedOut" as const;
    })),
  ).pipe(Effect.mapError((error) => new TestSpawnError({ command, message: error.message })));

  yield* owned.cleanup;
  const ended = yield* Clock.currentTimeMillis;
  const output = chunks.join("");

  const junitExists = yield* fs.exists(junitPath).pipe(Effect.catch(() => Effect.succeed(false)));
  const junitXml = junitExists
    ? yield* fs.readFileString(junitPath).pipe(Effect.catch(() => Effect.succeed("")))
    : "";
  const parsed = junitXml ? parseBunJunit(junitXml) : undefined;

  const testsCollected = parsed !== undefined
    ? parsed.tests > 0
    : outputShowsCollectedTests(output);

  const status = rawStatus === "timedOut"
    ? ("timedOut" as const)
    : rawStatus === "failed" || (parsed !== undefined && (parsed.failures > 0 || parsed.errors > 0))
      ? ("failed" as const)
      : !testsCollected
        ? ("untested" as const)
        : ("passed" as const);

  const run: TestRun = {
    status,
    durationMs: ended - started,
    command,
    output,
    testsCollected,
    ...(parsed === undefined ? {} : {
      testFiles: parsed.testFiles,
      testDurations: parsed.testDurations,
      testFileDurations: parsed.testFileDurations,
    }),
  };

  const cleaned = cleanTelemetry(run, "bun test run");
  return {
    ...cleaned.value,
    backstopMs: backstopTotal,
    telemetryWarnings: cleaned.warnings,
    exitCode,
  };
}, Effect.scoped);
