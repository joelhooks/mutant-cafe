import { cleanTelemetry, TestSpawnError, type TestRun } from "@mutant-cafe/core";
import * as Clock from "effect/Clock";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Stream from "effect/Stream";
import * as ChildProcess from "effect/process/ChildProcess";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import { runtimeArgs } from "./RuntimeArgs.ts";
import { acquireProcessTree, scopedProcessDirectory, type OwnedProcessTree } from "./ProcessTree.ts";

const TEST_FILE_PATTERN = /[._](?:test|spec)\.[cm]?[jt]sx?$/;
const SOURCE_FILE_PATTERN = /\.[cm]?[jt]sx?$/;
const SKIP_DIRS = new Set(["node_modules", ".git"]);

const CONTROLLED_FLAGS_NO_VALUE = new Set([
  "--pass-with-no-tests",
  "--bail",
]);

const CONTROLLED_FLAGS_WITH_VALUE = new Set([
  "--timeout",
  "--reporter",
  "--reporter-outfile",
]);

// Split a script into words without invoking a shell. Undefined means the
// script uses shell syntax (lists, pipelines, redirection, substitution) or
// unbalanced quotes. Quoted regex characters such as '|' stay literal.
function tokenize(input: string): Array<string> | undefined {
  const tokens: Array<string> = [];
  let current: string | undefined;
  let quote: "'" | '"' | null = null;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i]!;
    if (quote === "'") {
      if (ch === quote) quote = null;
      else current += ch;
    } else if (quote === '"') {
      if (ch === "\x60" || (ch === "$" && input[i + 1] === "(")) return undefined;
      if (ch === quote) quote = null;
      else if (ch === "\\" && /["\\$\x60]/.test(input[i + 1] ?? "")) current += input[++i]!;
      else current += ch;
    } else if (ch === "'" || ch === '"') {
      current ??= "";
      quote = ch;
    } else if (/[;&|\x60\n<>()]/.test(ch) || (ch === "$" && input[i + 1] === "(")) {
      return undefined;
    } else if (/\s/.test(ch)) {
      if (current !== undefined) {
        tokens.push(current);
        current = undefined;
      }
    } else {
      current = (current ?? "") + ch;
    }
  }
  if (quote !== null) return undefined;
  if (current !== undefined) tokens.push(current);
  return tokens;
}

export interface ParsedBunTestScript {
  readonly env: Readonly<Record<string, string>>;
  readonly baselineTimeout?: string;
  readonly preArgs: ReadonlyArray<string>;
  readonly args: ReadonlyArray<string>;
}

// Read simple bun test invocations only. Never invoke a shell or run setup commands.
export function parseBunTestScript(script?: string): ParsedBunTestScript {
  const empty = { env: {}, preArgs: [], args: [] };
  const tokens = script ? tokenize(script) : undefined;
  if (!tokens) return empty;
  const env: Record<string, string> = {};
  let i = 0;
  while (i < tokens.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[i]!)) {
    const token = tokens[i++]!;
    const eq = token.indexOf("=");
    const key = token.slice(0, eq);
    if (!/^(?:MUTANT_CAFE_.*|NODE_OPTIONS|BUN_OPTIONS)$/i.test(key)) env[key] = token.slice(eq + 1);
  }
  if (tokens[i++] !== "bun") return empty;
  const preArgs: string[] = [];
  while (tokens[i]?.startsWith("-")) {
    const flag = tokens[i++]!;
    preArgs.push(flag);
    if (["--preload", "-r", "--env-file", "--config", "-c"].includes(flag) && i < tokens.length) preArgs.push(tokens[i++]!);
  }
  if (tokens[i++] !== "test") return empty;
  let baselineTimeout: string | undefined;
  const args: string[] = [];
  let mayBeValue = false;
  while (i < tokens.length) {
    const token = tokens[i++]!;
    // A pattern can itself be "--" or a runner-controlled flag.
    if (!mayBeValue && takesSeparateValue(token) && i < tokens.length) {
      args.push(token, tokens[i++]!);
      continue;
    }
    mayBeValue = false;
    if (token === "--") {
      args.push(token, ...tokens.slice(i));
      break;
    }
    const flag = token.split("=")[0]!;
    if (CONTROLLED_FLAGS_NO_VALUE.has(flag)) continue;
    if (CONTROLLED_FLAGS_WITH_VALUE.has(flag)) {
      const value = token === flag ? (tokens[i]?.startsWith("-") ? undefined : tokens[i++]) : token.slice(flag.length + 1);
      if (flag === "--timeout" && value !== undefined) baselineTimeout = value;
      continue;
    }
    args.push(token);
    mayBeValue = mayConsumeValue(token);
  }
  return { env, preArgs, args, ...(baselineTimeout === undefined ? {} : { baselineTimeout }) };
}

function parseJsonSafe(raw: string): Record<string, unknown> | undefined {
  try {
    const value: unknown = JSON.parse(raw);
    return value !== null && typeof value === "object" ? (value as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

// A bare, unknown flag may consume the next token, even if it looks like -t.
// Only exempt regex values when the option position is unambiguous.
// Bun 1.4.3 test and runtime flags from `bun test --help` and `bun --help`.
// Bare --parallel leaves a following -t intact. Unknown flags stay conservative.
const BOOLEAN_FLAGS = new Set([
  "--no-orphans", "-u", "--update-snapshots", "--todo", "--only", "--concurrent",
  "--randomize", "--coverage", "--dots", "--only-failures", "--isolate", "--no-isolate",
  "--parallel", "--test-worker", "--update-timings",
  "--silent", "-v", "--version", "--revision", "-b", "--bun", "--workspaces",
  "--sequential", "--no-exit-on-error", "--watch", "--hot", "--no-clear-screen",
  "--check", "--smol", "--interactive", "--cpu-prof", "--cpu-prof-md", "--heap-prof",
  "--heap-prof-md", "--if-present", "-i", "--no-install", "--prefer-offline", "--prefer-latest",
  "--experimental-http2-fetch", "--experimental-http3-fetch", "--insecure-http-parser",
  "--experimental-stream-iter", "--expose-gc", "--no-deprecation", "--throw-deprecation",
  "--no-warnings", "--trace-warnings", "--trace-deprecation", "--pending-deprecation",
  "--zero-fill-buffers", "--use-system-ca", "--use-openssl-ca", "--use-bundled-ca",
  "--tls-min-v1.0", "--tls-min-v1.1", "--tls-min-v1.2", "--tls-min-v1.3", "--tls-max-v1.2",
  "--tls-max-v1.3", "--redis-preconnect", "--sql-preconnect", "--no-addons", "--no-ffi-cc",
  "--preserve-symlinks", "--preserve-symlinks-main", "--no-macros", "--jsx-side-effects",
  "--ignore-dce-annotations", "--no-env-file", "--no-color", "--color", "-h", "--help",
]);

function isTestNameFlag(arg: string): boolean {
  return arg === "-t" || arg === "--test-name-pattern";
}

// These options consume the following token even when it looks like another
// option. Keep optional-value flags (e.g. --parallel) out of this group.
const VALUE_FLAGS = new Set([
  "--conditions", "--preload", "-r", "--require", "--import", "--env-file", "--config", "-c",
  "--rerun-each", "--retry", "--seed", "--coverage-reporter", "--coverage-dir", "--max-concurrency",
  "--path-ignore-patterns", "--parallel-delay", "--shard", "--timings", "--elide-lines", "-F", "--filter",
  "--shell", "--watch-kill-signal", "--cpu-prof-name", "--cpu-prof-dir", "--cpu-prof-interval",
  "--heap-prof-name", "--heap-prof-dir", "--heap-prof-interval", "-e", "--eval", "-p", "--print",
  "--port", "--fetch-preconnect", "--max-http-header-size", "--dns-result-order", "--redirect-warnings",
  "--disable-warning", "--title", "--unhandled-rejections", "--console-depth", "--user-agent",
  "--cron-title", "--cron-period", "--main-fields", "--extension-order", "--tsconfig-override",
  "-d", "--define", "--drop", "--feature", "-l", "--loader", "--jsx-factory", "--jsx-fragment",
  "--jsx-import-source", "--jsx-runtime",
]);

function takesSeparateValue(arg: string): boolean {
  return isTestNameFlag(arg) || VALUE_FLAGS.has(arg);
}

function mayConsumeValue(arg: string): boolean {
  return arg.startsWith("-") && !arg.includes("=") && !BOOLEAN_FLAGS.has(arg);
}

export const readBunScript = Effect.fn("BunTest.readScript")(function* (root: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const manifestPath = path.join(root, "package.json");
  const raw = yield* fs.readFileString(manifestPath).pipe(Effect.orElseSucceed(() => "{}"));
  const pkg = parseJsonSafe(raw);
  const scripts = pkg?.scripts !== null && typeof pkg?.scripts === "object" ? (pkg.scripts as Record<string, unknown>) : undefined;
  const script = typeof scripts?.test === "string" ? scripts.test : undefined;
  const parsed = parseBunTestScript(script);
  // Controlled runner flags separate these groups at launch. A value must
  // never come from the other group or consume a runner flag.
  if (parsed.preArgs.includes("--")) {
    return yield* new TestSpawnError({ command: ["bun", "test"], message: "Bun option terminator must follow the test command" });
  }
  for (const args of [parsed.preArgs, parsed.args]) {
    let positional = false;
    let mayBeValue = false;
    for (let i = 0; i < args.length; i++) {
      let arg = args[i]!;
      if (arg === "--") positional = true;
      const isOption = !positional && !mayBeValue;
      mayBeValue = mayConsumeValue(arg);
      if (isOption && /^(?:-t|--test-name-pattern)=/.test(arg)) continue;
      if (isOption && takesSeparateValue(arg)) {
        mayBeValue = false;
        if (isTestNameFlag(arg)) {
          if (++i === args.length) return yield* new TestSpawnError({ command: ["bun", "test"], message: "Missing Bun test name pattern" });
          continue;
        }
        // Validate the value as data without interpreting it as another flag.
        if (i + 1 < args.length) arg = args[++i]!;
      }
      if (/^--cwd(?:=|$)|(?:^|=)(?:[A-Za-z]:|\/)|(?:^|[=/])\.\.(?:\/|$)/.test(arg.replaceAll("\\", "/"))) {
        return yield* new TestSpawnError({ command: ["bun", "test"], message: "Use package-relative bun test paths inside the scratch copy" });
      }
    }
  }
  // Normalize preloads for the child runtime, even when Node launched the CLI.
  const inherited = runtimeArgs(process.execArgv, process.cwd(), true);
  return { ...parsed, preArgs: [...inherited.args, ...parsed.preArgs] };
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
  readonly skipped: number;
  readonly failures: number;
  readonly errors: number;
  readonly testFiles: ReadonlyArray<string>;
  readonly testDurations: Record<string, number>;
  readonly testFileDurations: Record<string, number>;
}

const XML_ENTITIES: Readonly<Record<string, string>> = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'" };

// One pass, so "&amp;lt;" stays the literal text "&lt;".
function decodeXml(value: string): string {
  return value.replace(/&(?:#x([0-9A-Fa-f]+)|#([0-9]+)|([A-Za-z]+));/g, (entity, hex?: string, dec?: string, name?: string) => {
    if (name !== undefined) return Object.hasOwn(XML_ENTITIES, name) ? XML_ENTITIES[name]! : entity;
    const code = Number.parseInt(hex ?? dec!, hex === undefined ? 10 : 16);
    return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : entity;
  });
}

function readAttr(tag: string, name: string): string | undefined {
  const match = new RegExp(`\\b${name}="([^"]*)"`).exec(tag);
  return match === null ? undefined : decodeXml(match[1]!);
}

export function parseBunJunit(xml: string): ParsedJunit {
  const rootMatch = /<testsuites\b([^>]*)>/.exec(xml);
  const rootAttrs = rootMatch?.[1] ?? "";
  const tests = Number(readAttr(rootAttrs, "tests") ?? 0) || 0;
  const skipped = Number(readAttr(rootAttrs, "skipped") ?? 0) || 0;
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
    skipped,
    failures,
    errors,
    testFiles: [...testFilesSet],
    testDurations,
    testFileDurations,
  };
}

function outputShowsCollectedTests(output: string): boolean {
  return /(?:^|\n)\s*(?:✓|✗|\(pass\)|\(fail\))/.test(output)
    || /(?:^|\n)\s*[1-9]\d* (?:pass|fail)\b/.test(output);
}

const REGEX_KEYWORDS = new Set([
  "return", "typeof", "instanceof", "in", "of", "new", "delete", "void", "throw", "case", "do", "else", "yield", "await",
]);
// Contextual keywords that are also valid binding names: `of / 2` divides a
// variable named `of`, while `for (x of /re/)` starts a regex.
const CONTEXTUAL_KEYWORDS = new Set(["of", "yield", "await"]);

// Hide comments and literal text from the import scanner. Preserve module
// specifiers and the executable expressions inside template literals.
function moduleSource(text: string, jsx: boolean): string | undefined {
  // JSX prose can look like strings, comments or regexes. Only scan the
  // prefix before possible markup, and bail out if the rest could load code.
  const markup = jsx ? text.indexOf("<") : -1;
  if (markup >= 0) {
    if (/\b(?:import|from|mock|require|createRequire|globalThis|global|window)\b/.test(text.slice(markup))) return undefined;
    text = text.slice(0, markup);
  }
  const out = text.split("");
  const blank = (from: number, to: number) => {
    for (let k = from; k < to; k++) if (out[k] !== "\n") out[k] = " ";
  };
  const templates: Array<number> = [];
  let prev = "";
  let i = 0;
  if (text.startsWith("#!")) {
    i = text.indexOf("\n") < 0 ? text.length : text.indexOf("\n");
    blank(0, i);
  }
  while (i < text.length) {
    const ch = text[i]!;
    if (ch === "/" && text[i + 1] === "/") {
      const end = text.indexOf("\n", i) < 0 ? text.length : text.indexOf("\n", i);
      blank(i, end);
      i = end;
    } else if (ch === "/" && text[i + 1] === "*") {
      const end = text.indexOf("*/", i + 2);
      if (end < 0) return undefined;
      blank(i, end + 2);
      i = end + 2;
    } else if (ch === "'" || ch === '"') {
      let j = i + 1;
      for (; j < text.length && text[j] !== ch; j++) {
        if (text[j] === "\n") break;
        if (text[j] === "\\") j++;
      }
      if (text[j] !== ch) return undefined;
      if (prev !== "from" && prev !== "import") blank(i + 1, j);
      i = j + 1;
      prev = "\"";
    } else if (ch === "\x60" || (ch === "}" && templates.at(-1) === 0)) {
      if (ch === "}") templates.pop();
      let j = i + 1;
      for (; j < text.length && text[j] !== "\x60" && !(text[j] === "$" && text[j + 1] === "{"); j++) {
        if (text[j] === "\\") j++;
      }
      if (j >= text.length) return undefined;
      blank(i + 1, j);
      if (text[j] === "\x60") {
        i = j + 1;
        prev = "\"";
      } else {
        templates.push(0);
        i = j + 2;
        prev = "{";
      }
    } else if ((ch === "+" || ch === "-") && text[i + 1] === ch) {
      // A slash after a postfix increment or decrement denotes division.
      prev = ch + ch;
      i += 2;
    } else if (text.startsWith("...", i)) {
      // Spread precedes an expression, never a property name.
      prev = "...";
      i += 3;
    } else if (/\s/.test(ch)) {
      i++;
    } else if (/[\w$]/.test(ch)) {
      let j = i;
      while (j < text.length && /[\w$]/.test(text[j]!)) j++;
      // A property name after `.`, `?.` or `#` is an operand even when it
      // spells a keyword: `obj.of / 2` divides.
      const word = text.slice(i, j);
      prev = (prev === "." || prev === "#") && REGEX_KEYWORDS.has(word) ? "_" : word;
      i = j;
    } else {
      if (ch === "/" && (prev === "" || prev === "..." || /^[(,=:[!&|?{};+\-*%<>~^]$/.test(prev) || REGEX_KEYWORDS.has(prev))) {
        let j = i + 1;
        let inClass = false;
        for (; j < text.length && text[j] !== "\n" && (inClass || text[j] !== "/"); j++) {
          if (text[j] === "\\") j++;
          else if (text[j] === "[") inClass = true;
          else if (text[j] === "]") inClass = false;
        }
        // A regex literal cannot span lines, so this slash was division.
        if (text[j] === "/") {
          // Either reading is possible and they blank different text.
          if (CONTEXTUAL_KEYWORDS.has(prev)) return undefined;
          blank(i + 1, j);
          i = j + 1;
          prev = "\"";
          continue;
        }
      }
      if (templates.length > 0 && ch === "{") templates[templates.length - 1]!++;
      if (templates.length > 0 && ch === "}") templates[templates.length - 1]!--;
      prev = ch;
      i++;
    }
  }
  return templates.length === 0 ? out.join("") : undefined;
}

const IDENT = "[A-Za-z_$][\\w$]*";
const TYPE_ONLY_HEAD = new RegExp(`^type\\b\\s*(?:\\*(?:\\s*as\\s+${IDENT})?|\\{[^{}]*\\}|${IDENT})$`);
const TYPE_ONLY_SPECIFIER = new RegExp(`^type\\s+(?!as\\b)${IDENT}(?:\\s+as\\s+${IDENT})?$`);

// `import type ...`, `export type ... from` and brace lists whose every
// specifier has an inline `type` modifier never load the module at runtime.
// Anything else, including `import {} from` and default bindings, is runtime.
function isTypeOnlyClause(clause: string): boolean {
  const trimmed = clause.trim();
  if (TYPE_ONLY_HEAD.test(trimmed)) return true;
  const list = /^\{([^{}]*)\}$/.exec(trimmed)?.[1];
  const specifiers = list?.split(",").map(item => item.trim()).filter(Boolean) ?? [];
  return specifiers.length > 0 && specifiers.every(item => TYPE_ONLY_SPECIFIER.test(item));
}

const MODULE_CLAUSE = /\b(?:import|export)\s+((?:(?!\b(?:import|export)\b)[^;"'\x60])*?)\bfrom\s*(["'])([^"']*)\2/g;
const MODULE_SPECIFIER = /\b(?:from|import)\s*(["'])([^"']+)\1/g;

// Both patterns end at the closing quote of the module specifier.
function specifierStart(match: RegExpExecArray, specifier: string): number {
  return match.index + match[0].length - specifier.length - 2;
}

function runtimeSpecifiers(code: string): Array<string> {
  const typeOnly = new Set<number>();
  for (const match of code.matchAll(MODULE_CLAUSE)) {
    if (isTypeOnlyClause(match[1]!)) typeOnly.add(specifierStart(match, match[3]!));
  }
  const specifiers: Array<string> = [];
  for (const match of code.matchAll(MODULE_SPECIFIER)) {
    if (!typeOnly.has(specifierStart(match, match[2]!))) specifiers.push(match[2]!);
  }
  return specifiers;
}

/**
 * Static import-graph related test selection for Bun test projects.
 * Returns package-relative `./...` test file paths that transitively import `targetFile`.
 * `discovered` holds the package-relative test files the clean baseline ran.
 * A selected file outside it would run only because it was named explicitly,
 * so any such file forces the full-suite fallback.
 */
export const selectBunRelatedTests = Effect.fn("BunTest.selectBunRelatedTests")(function* (
  root: string,
  targetFile: string,
  script: ParsedBunTestScript = parseBunTestScript(),
  discovered?: ReadonlySet<string>,
) {
  // Preserve the baseline's filters, custom configuration and preload semantics.
  if (script.preArgs.length || script.args.length || process.env.BUN_OPTIONS) return [];
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const resolvedRoot = path.resolve(root);
  const resolvedTarget = path.resolve(resolvedRoot, targetFile);

  const sources = new Map<string, ReadonlyArray<string>>();
  const walk = (dir: string): Effect.Effect<boolean> =>
    Effect.gen(function* () {
      const entries = yield* fs.readDirectory(dir).pipe(Effect.orElseSucceed(() => undefined));
      if (!entries) return false;
      for (const name of entries) {
        if (SKIP_DIRS.has(name)) continue;
        const full = path.join(dir, name);
        const stat = yield* fs.lstat(full).pipe(Effect.orElseSucceed(() => undefined));
        if (!stat || stat.type === "SymbolicLink") return false;
        if (stat.type === "Directory") {
          if (!(yield* walk(full))) return false;
        } else if (name === "bunfig.toml" || (name === "package.json" && dir !== resolvedRoot)) {
          return false;
        } else if (/^(?:ts|js)config.*\.json$/.test(name)) {
          const config = yield* fs.readFileString(full).pipe(Effect.orElseSucceed(() => undefined));
          if (!config || /"(?:paths|baseUrl|extends)"/.test(config)) return false;
        } else if (SOURCE_FILE_PATTERN.test(name)) {
          const text = yield* fs.readFileString(full).pipe(Effect.orElseSucceed(() => undefined));
          if (text === undefined) return false;
          // Bun also accepts JSX in plain .js files.
          const code = moduleSource(text, /\.(?:js|jsx|tsx)$/.test(name));
          if (code === undefined) return false;
          if (/\b(?:mock|require|createRequire|globalThis|global|window)\b|\bimport\s*\(|\b(?:import|from)\s*\//.test(code)) return false;
          sources.set(full, runtimeSpecifiers(code));
        }
      }
      return true;
    });

  if (!(yield* walk(resolvedRoot))) return [];

  // Narrow only when every dependency has an unambiguous local resolution.
  const extensions = [".ts", ".tsx", ".js", ".jsx", ".mts", ".cts", ".mjs", ".cjs"];
  const edges = new Map<string, Set<string>>();
  for (const [file, specifiers] of sources) {
    const deps = new Set<string>();
    edges.set(file, deps);
    const dir = path.dirname(file);
    for (const specifier of specifiers) {
      if (specifier === "bun:test") continue;
      // node:module can load arbitrary local files, including via aliased createRequire.
      if (specifier.startsWith("node:") && specifier !== "node:module") continue;
      if (!specifier.startsWith(".")) return [];
      const base = path.resolve(dir, specifier);
      const candidates = [base, ...extensions.flatMap(ext => [base + ext, path.join(base, "index" + ext)])];
      const found = candidates.filter(candidate => sources.has(candidate));
      if (found.length !== 1) return [];
      deps.add(found[0]!);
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
    const rel = path.relative(resolvedRoot, file);
    // Bun's default discovery skips hidden directories, though their modules
    // still resolve as dependencies. Naming such a test would run it anyway.
    if (rel.split(path.sep).slice(0, -1).some(segment => segment.startsWith("."))) continue;
    if (reachesTarget(file)) {
      if (discovered !== undefined && !discovered.has(rel.split(path.sep).join("/"))) return [];
      // Always a path: a bare ".name.test.ts" would be a substring filter.
      related.push(`./${rel}`);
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

  let junitPath: string | undefined;
  const started = yield* Clock.currentTimeMillis;
  let backstopTotal = 0;
  let owned: OwnedProcessTree | undefined;
  let command: ReadonlyArray<string> = ["bun", "test"];
  // Drain both streams to EOF, retaining only the most recent 64 KiB for diagnostics.
  const tail = new Uint8Array(64 * 1024);
  // A killed process may never write JUnit. Preserve collection evidence even
  // when later output evicts the marker, including markers split across reads.
  const evidenceDecoder = new TextDecoder();
  let pending = "";
  let sawTests = false;
  let written = 0;
  let timeoutMessage = "";
  let exited: number | undefined;

  // One deadline covers ownership setup, startup and the test run itself.
  const child = Effect.gen(function* () {
    const bunBin = yield* resolveBunExecutable();
    const reportDir = yield* scopedProcessDirectory(fs, "mutant-bun-").pipe(
      Effect.mapError((error) => new TestSpawnError({ command: [bunBin, "test"], message: String(error) })),
    );
    junitPath = path.join(reportDir, "junit.xml");

    // Match cold Vitest's default while keeping the clean baseline and EffectNever budgets.
    const testTimeoutMs = options.testTimeoutMs ?? (options.isBaseline ? options.parsedScript.baselineTimeout : Math.max(1, Math.floor(options.overallMs / 2)));
    const bunArgs = [
      ...options.parsedScript.preArgs,
      "--pass-with-no-tests",
      "--bail=1",
      "--reporter=junit",
      `--reporter-outfile=${junitPath}`,
      ...(testTimeoutMs === undefined ? [] : [`--timeout=${testTimeoutMs}`]),
      ...options.parsedScript.args,
      ...options.targets,
    ];

    const tree = yield* acquireProcessTree(
      options.dirPath,
      (ms) => {
        backstopTotal += ms;
        options.onBackstop?.(ms);
      },
      options.processesSince,
    ).pipe(
      Effect.provideService(FileSystem.FileSystem, fs),
      Effect.mapError((error) => new TestSpawnError({ command: [bunBin, "test", ...bunArgs], message: error.message })),
    );
    owned = tree;
    // A global preload before "test" can make Bun dispatch scripts.test instead.
    command = [bunBin, "test", "--preload", tree.preloadPath, ...bunArgs];
    yield* Effect.scoped(Effect.gen(function* () {
      if (options.isBaseline) {
        yield* Console.error(`Baseline command: ${command.join(" ")} (cwd: ${options.dirPath})`);
      }
      options.onCommand?.(command);
      yield* tree.trace("cold-spawn-start", { budgetMs: options.overallMs });
      const handle = yield* spawner.spawn(ChildProcess.make(command[0]!, command.slice(1), {
        cwd: options.dirPath,
        env: { ...tree.env, ...options.parsedScript.env },
        detached: true,
        killSignal: "SIGKILL",
        forceKillAfter: "100 millis",
        stdin: "ignore",
      }));
      yield* Effect.sync(() => tree.addRoot(handle.pid));
      yield* tree.trace("cold-spawn", { childPid: handle.pid });
      const collect = handle.all.pipe(
        Stream.runForEach((chunk) => Effect.sync(() => {
          if (!sawTests) {
            const text = pending + evidenceDecoder.decode(chunk, { stream: true });
            sawTests = outputShowsCollectedTests(text);
            const line = text.lastIndexOf("\n") + 1;
            pending = text.length - line <= 64 ? text.slice(line) : "_";
          }
          written += chunk.length;
          const bytes = chunk.subarray(-tail.length);
          const start = (written - bytes.length) % tail.length;
          const first = Math.min(bytes.length, tail.length - start);
          tail.set(bytes.subarray(0, first), start);
          tail.set(bytes.subarray(first), 0);
        })),
      );
      // Descendants can hold the output pipes open after Bun exits. Cleanup
      // stops them so draining reaches EOF.
      yield* Effect.all(
        [handle.exitCode.pipe(Effect.tap((code) => Effect.sync(() => { exited = code; })), Effect.tap(() => tree.cleanup)), collect],
        { concurrency: "unbounded" },
      );
    })).pipe(Effect.onInterrupt(() => tree.cleanup));
  });

  const deadlineHit = yield* child.pipe(
    Effect.as(false),
    Effect.timeoutOrElse({ duration: options.overallMs, orElse: () => Effect.succeed(true) }),
    Effect.mapError((error) => error._tag === "TestSpawnError" ? error : new TestSpawnError({ command, message: error.message })),
  );

  // Cleanup must finish before the scratch copy is reused, but it never
  // changes the verdict of a Bun process that already exited. A degraded
  // sweep, or a live unowned process the scratch backstop found, is reported
  // separately: the caller must retire this scratch copy.
  const processCleanup = owned === undefined ? "clean" as const
    : (yield* owned.cleanup) === "warning" || (yield* owned.unownedSurvivors).length > 0 ? "warning" as const : "clean" as const;
  const exitCode = exited ?? 124;
  const rawStatus = exited === undefined ? ("timedOut" as const) : exited === 0 ? ("passed" as const) : ("failed" as const);
  if (exited === undefined) {
    timeoutMessage = `\nBun test timed out after ${options.overallMs}ms overall, including startup.\n`;
  } else if (deadlineHit) {
    timeoutMessage = `\nBun exited before the ${options.overallMs}ms deadline; process cleanup or output draining finished after it.\n`;
  }
  const ended = yield* Clock.currentTimeMillis;
  const offset = written % tail.length;
  const decoder = new TextDecoder();
  const output = (written <= tail.length
    ? decoder.decode(tail.subarray(0, written))
    : "[Earlier Bun output truncated]\n" + decoder.decode(tail.subarray(offset), { stream: true }) + decoder.decode(tail.subarray(0, offset))
  ) + timeoutMessage;

  const junitXml = junitPath === undefined ? ""
    : yield* fs.readFileString(junitPath).pipe(Effect.orElseSucceed(() => ""));
  const parsed = junitXml ? parseBunJunit(junitXml) : undefined;

  const testsCollected = parsed !== undefined
    ? parsed.tests > parsed.skipped
    : sawTests;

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
    processCleanup,
  };
}, Effect.scoped);
