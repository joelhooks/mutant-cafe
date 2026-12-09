#!/usr/bin/env -S node --experimental-strip-types

// packages/cli/src/bin.ts
import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as NodeServices from "@effect/platform-node/NodeServices";

// packages/core/src/Config.ts
import * as Schema from "effect/Schema";
var DEFAULT_BASELINE_TIMEOUT_MS = 30 * 60 * 1e3;
var RunConfig = Schema.Struct({
  root: Schema.String,
  tsconfig: Schema.String,
  include: Schema.Array(Schema.String),
  explicitIncludes: Schema.optional(Schema.Boolean),
  exclude: Schema.Array(Schema.String),
  functionFilter: Schema.Array(Schema.String),
  inDiff: Schema.optional(Schema.String),
  exportedOnly: Schema.optional(Schema.Boolean),
  cold: Schema.optional(Schema.Boolean),
  warm: Schema.optional(Schema.Boolean),
  jobs: Schema.Int,
  timeoutMs: Schema.optional(Schema.Int),
  baselineTimeoutMs: Schema.optional(Schema.Int),
  timeoutMultiplier: Schema.Finite,
  minimumTimeoutMs: Schema.Int,
  neverTimeoutMs: Schema.Int,
  outDir: Schema.String
});
var ConfigFile = Schema.Struct({
  include: Schema.optional(Schema.Array(Schema.String)),
  exclude: Schema.optional(Schema.Array(Schema.String)),
  functionFilter: Schema.optional(Schema.Array(Schema.String)),
  jobs: Schema.optional(Schema.Int),
  timeoutMultiplier: Schema.optional(Schema.Finite),
  minimumTimeoutMs: Schema.optional(Schema.Int),
  baselineTimeoutMs: Schema.optional(Schema.Int)
});

// packages/core/src/Errors.ts
import * as Schema3 from "effect/Schema";

// packages/core/src/Mutant.ts
import * as Schema2 from "effect/Schema";

// packages/mutant-cafe/package.json
var package_default = {
  name: "mutant-cafe",
  version: "0.2.0",
  description: "Type-directed mutation testing for Effect TypeScript",
  license: "MIT",
  type: "module",
  bin: {
    "mutant-cafe": "./dist/bin.js"
  },
  files: [
    "dist",
    "README.md",
    "LICENSE"
  ],
  engines: {
    node: ">=24"
  },
  repository: {
    type: "git",
    url: "git+https://github.com/joelhooks/mutant-cafe.git"
  },
  homepage: "https://mutant.cafe",
  scripts: {
    build: "node build.mjs",
    prepack: "node build.mjs"
  },
  dependencies: {
    effect: "4.1.2",
    "@effect/platform-node": "4.1.2",
    typescript: "6.0.2",
    xstate: "6.0.0-alpha.73",
    "@xstate/effect": "1.0.0-alpha.12"
  },
  devDependencies: {
    "esbuild-wasm": "0.28.2"
  }
};

// packages/core/src/Mutant.ts
var Genre = Schema2.Literals([
  "EffectSucceed",
  "EffectFail",
  "SwallowTag",
  "TagToDefect",
  "EffectDie",
  "EffectNever",
  "OptionNone",
  "OptionSome",
  "StreamEmpty",
  "StreamOne",
  "StreamFail",
  "LayerFail",
  "LayerDie",
  "SchemaAcceptAnything",
  "BooleanFlip",
  "LiteralCycle",
  "FnValue"
]);
var Span = Schema2.Struct({
  start: Schema2.Struct({ line: Schema2.Int, column: Schema2.Int }),
  end: Schema2.Struct({ line: Schema2.Int, column: Schema2.Int })
});
var Replacement = Schema2.Struct({
  startOffset: Schema2.Int,
  endOffset: Schema2.Int,
  text: Schema2.String
});
var Mutant = Schema2.Struct({
  id: Schema2.String,
  file: Schema2.String,
  functionName: Schema2.String,
  returnType: Schema2.String,
  displayReturnType: Schema2.optional(Schema2.String),
  genre: Genre,
  description: Schema2.String,
  span: Span,
  replacement: Replacement,
  synthetic: Schema2.Boolean
});
var Outcome = Schema2.Literals(["caught", "missed", "unviable", "timeout", "untested", "unreliable"]);
var MutantResult = Schema2.Struct({
  mutant: Mutant,
  outcome: Outcome,
  durationMs: Schema2.Int,
  testCommand: Schema2.Array(Schema2.String),
  diagnostics: Schema2.Array(Schema2.String),
  output: Schema2.optional(Schema2.String),
  timeoutMs: Schema2.optional(Schema2.Int),
  outerTimeoutMs: Schema2.optional(Schema2.Int),
  backstopMs: Schema2.optional(Schema2.Finite),
  hangBudgetBaseMs: Schema2.optional(Schema2.Finite),
  telemetryWarnings: Schema2.optional(Schema2.Array(Schema2.String)),
  testWorkers: Schema2.optional(Schema2.Int),
  testConcurrency: Schema2.optional(Schema2.Int)
});
var SelectionIssue = Schema2.Union([
  Schema2.Struct({ kind: Schema2.Literal("runner"), reason: Schema2.String }),
  Schema2.Struct({ kind: Schema2.Literal("warning"), reason: Schema2.String }),
  Schema2.Struct({ kind: Schema2.Literal("target"), file: Schema2.String, reason: Schema2.String }),
  Schema2.Struct({ kind: Schema2.Literal("built"), files: Schema2.optional(Schema2.Array(Schema2.String)), testFiles: Schema2.Array(Schema2.String), reason: Schema2.String })
]);
var Baseline = Schema2.Struct({
  durationMs: Schema2.Int,
  testCommand: Schema2.Array(Schema2.String),
  unreliable: Schema2.optional(Schema2.Array(SelectionIssue)),
  testDurations: Schema2.optional(Schema2.Record(Schema2.String, Schema2.Finite)),
  testTimeouts: Schema2.optional(Schema2.Record(Schema2.String, Schema2.Finite)),
  testWorkers: Schema2.optional(Schema2.Int),
  testConcurrency: Schema2.optional(Schema2.Int),
  testFileDurations: Schema2.optional(Schema2.Record(Schema2.String, Schema2.Finite)),
  startupMs: Schema2.optional(Schema2.Int),
  probeSupported: Schema2.optional(Schema2.Boolean),
  testableMutants: Schema2.optional(Schema2.Int),
  telemetryWarnings: Schema2.optional(Schema2.Array(Schema2.String)),
  hostPid: Schema2.optional(Schema2.Int),
  testTimeoutDetails: Schema2.optional(Schema2.Record(Schema2.String, Schema2.Finite)),
  runnerMode: Schema2.optional(Schema2.Literals(["cold", "warm"])),
  runnerModeReason: Schema2.optional(Schema2.String),
  calibration: Schema2.optional(Schema2.Struct({ coldMs: Schema2.Int, warmMs: Schema2.Int, warmStartupMs: Schema2.Int, overheadMs: Schema2.optional(Schema2.Int), coldStartupMs: Schema2.optional(Schema2.Int), warmRunStartupMs: Schema2.optional(Schema2.Int), testFiles: Schema2.Int, mutants: Schema2.Int }))
});
var NotMutated = Schema2.Struct({
  // Optional on decode for existing schemaVersion 2 reports; discovery always supplies it.
  span: Schema2.optional(Span),
  file: Schema2.String,
  functionName: Schema2.String,
  reason: Schema2.String
});
var SelectionCounts = Schema2.Struct({
  selected: Schema2.Int,
  run: Schema2.Int,
  budgetSkipped: Schema2.Int
});
var reportIdentity = { idEpoch: 1, toolVersion: package_default.version };
var reportMetadata = (typescriptVersion) => ({
  ...reportIdentity,
  ...typescriptVersion === void 0 ? {} : { typescriptVersion }
});
var reportIdentityFields = {
  idEpoch: Schema2.optional(Schema2.Int),
  toolVersion: Schema2.optional(Schema2.String),
  typescriptVersion: Schema2.optional(Schema2.String)
};
var MutantList = Schema2.Struct({
  ...reportIdentityFields,
  schemaVersion: Schema2.Literal(2),
  tool: Schema2.Literal("mutant.cafe"),
  mutants: Schema2.Array(Mutant),
  notMutated: Schema2.Array(NotMutated),
  counts: SelectionCounts
});
var ReachabilityProbe = Schema2.Struct({
  file: Schema2.String,
  status: Schema2.Literals(["unreachable", "reachable", "unsupported"]),
  durationMs: Schema2.Int,
  testCommand: Schema2.Array(Schema2.String),
  output: Schema2.String
});
var RunReport = Schema2.Struct({
  ...reportIdentityFields,
  hostRestarts: Schema2.optional(Schema2.Int),
  poolResets: Schema2.optional(Schema2.Int),
  reachabilityProbes: Schema2.optional(Schema2.Array(ReachabilityProbe)),
  selected: Schema2.optional(Schema2.Int),
  run: Schema2.optional(Schema2.Int),
  budgetSkipped: Schema2.optional(Schema2.Int),
  schemaVersion: Schema2.Literal(2),
  tool: Schema2.Literal("mutant.cafe"),
  root: Schema2.String,
  baseline: Baseline,
  timeoutMs: Schema2.Int,
  results: Schema2.Array(MutantResult),
  failure: Schema2.optional(Schema2.String),
  notMutated: Schema2.optional(Schema2.Array(NotMutated))
});

// packages/core/src/Errors.ts
var ProgramLoadError = class extends Schema3.TaggedError()("ProgramLoadError", {
  tsconfig: Schema3.String,
  reason: Schema3.optional(Schema3.Literal("selection")),
  diagnostics: Schema3.Array(Schema3.String)
}) {
};
var MutationSite = Schema3.Struct({ file: Schema3.String, functionName: Schema3.String, genre: Genre, line: Schema3.Int });
var DuplicateMutantId = class extends Schema3.TaggedError()("DuplicateMutantId", {
  id: Schema3.String,
  first: MutationSite,
  second: MutationSite
}) {
  get message() {
    const site = (target) => `${target.file}:${target.line} (${target.functionName}, ${target.genre})`;
    return `Duplicate mutant ID ${this.id}: ${site(this.first)} and ${site(this.second)}. Generation stopped to prevent overwriting mutant artifacts. Please report this as a bug.`;
  }
};
var formatTestCommand = (command) => {
  const launcher = command.findIndex((arg) => !arg.startsWith("-") && /[\\/]mutant-vitest-[^\\/]+[\\/]launch\.mjs$/.test(arg));
  return launcher > 0 ? `vitest ${command.slice(launcher + 1).filter((arg) => arg === "--reporter=default" || !arg.startsWith("--reporter=")).join(" ")} (via ${command.join(" ")})` : command.join(" ");
};
var BaselineFailed = class extends Schema3.TaggedError()("BaselineFailed", {
  exitCode: Schema3.Int,
  command: Schema3.Array(Schema3.String),
  output: Schema3.String
}) {
};
var BaselineTimedOut = class extends Schema3.TaggedError()("BaselineTimedOut", {
  timeoutMs: Schema3.Int,
  command: Schema3.Array(Schema3.String),
  message: Schema3.String
}) {
};
var ScratchError = class extends Schema3.TaggedError()("ScratchError", {
  operation: Schema3.String,
  path: Schema3.String,
  message: Schema3.String
}) {
};
var TestSpawnError = class extends Schema3.TaggedError()("TestSpawnError", {
  kind: Schema3.optional(Schema3.Literals(["reporter", "vitest-version"])),
  command: Schema3.Array(Schema3.String),
  message: Schema3.String
}) {
};
var DiffParseError = class extends Schema3.TaggedError()("DiffParseError", {
  path: Schema3.String,
  message: Schema3.String
}) {
};
var ReportWriteError = class extends Schema3.TaggedError()("ReportWriteError", {
  path: Schema3.String,
  message: Schema3.String
}) {
};

// packages/core/src/Services.ts
import * as Context from "effect/Context";
var MutantSource = class extends Context.Service()("mutant.cafe/MutantSource") {
};
var Scratch = class extends Context.Service()("mutant.cafe/Scratch") {
};
var TestRunner = class extends Context.Service()("mutant.cafe/TestRunner") {
};
var Reporter = class extends Context.Service()("mutant.cafe/Reporter") {
};

// packages/core/src/Telemetry.ts
var telemetryInteger = (value) => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
var finite = (value) => typeof value === "number" && Number.isFinite(value) && value >= 0;
var numericRecord = (value) => typeof value === "object" && value !== null && !Array.isArray(value) && Object.values(value).every(finite);
var calibration = (value) => typeof value === "object" && value !== null && !Array.isArray(value) && ["coldMs", "warmMs", "warmStartupMs", "testFiles", "mutants"].every((key) => telemetryInteger(Reflect.get(value, key))) && Object.values(value).every((item) => item === void 0 || telemetryInteger(item));
var validators = {
  durationMs: telemetryInteger,
  timeoutMs: telemetryInteger,
  outerTimeoutMs: telemetryInteger,
  startupMs: telemetryInteger,
  testWorkers: telemetryInteger,
  testConcurrency: telemetryInteger,
  hostPid: telemetryInteger,
  testableMutants: telemetryInteger,
  hostRestarts: telemetryInteger,
  poolResets: telemetryInteger,
  firstTestStart: finite,
  hangBudgetBaseMs: finite,
  testDurations: numericRecord,
  testTimeouts: numericRecord,
  testFileDurations: numericRecord,
  testTimeoutDetails: numericRecord,
  calibration,
  backstopMs: finite,
  runnerModeReason: (value) => typeof value === "string",
  runnerMode: (value) => value === "cold" || value === "warm",
  telemetryWarnings: (value) => Array.isArray(value) && value.every((item) => typeof item === "string")
};
var describe = (value) => typeof value === "string" ? JSON.stringify(value.slice(0, 128)) : value === null || typeof value !== "object" ? String(value) : "[object]";
function cleanTelemetry(input, location, required = ["durationMs"]) {
  const value = { ...input };
  const warnings = [];
  for (const [key, valid] of Object.entries(validators)) {
    const item = Reflect.get(value, key);
    if (item === void 0 || valid(item)) continue;
    warnings.push(`Internal reporter telemetry error: ${location}.${key}=${describe(item)}; ${required.includes(key) ? "using zero" : "omitted"}`);
    if (required.includes(key)) Reflect.set(value, key, 0);
    else Reflect.deleteProperty(value, key);
  }
  return { value, warnings };
}
function sanitizeReportTelemetry(report) {
  const root = cleanTelemetry(report, "report", ["timeoutMs"]);
  const baseline = cleanTelemetry(report.baseline, "baseline");
  const results = report.results.map((result5, index) => cleanTelemetry(result5, `results[${index}]`));
  const warnings = [.../* @__PURE__ */ new Set([...root.warnings, ...baseline.warnings, ...baseline.value.telemetryWarnings ?? [], ...results.flatMap((result5) => [...result5.warnings, ...result5.value.telemetryWarnings ?? []])])];
  return { report: { ...root.value, baseline: { ...baseline.value, ...warnings.length ? { telemetryWarnings: warnings } : {} }, results: results.map((result5) => result5.value) }, warnings };
}

// packages/core/src/Selection.ts
import * as Effect from "effect/Effect";
import * as Path from "effect/Path";
var excludeLinkedCandidates = Effect.fn("Selection.excludeLinkedCandidates")(function* (root, candidates, linkedRoots) {
  const path = yield* Path.Path;
  const mutants = [];
  const skipped2 = [];
  for (const mutant of candidates) {
    const file = path.isAbsolute(mutant.file) ? path.relative(root, mutant.file) : mutant.file;
    const linked = linkedRoots.some((link) => {
      const relative2 = path.relative(link, file);
      return relative2 === "" || relative2 !== ".." && !relative2.startsWith(`..${path.sep}`) && !path.isAbsolute(relative2);
    });
    if (linked) skipped2.push({
      file: path.resolve(root, file),
      functionName: mutant.functionName,
      span: mutant.span,
      reason: "Source is in a linked ignored tree; original files are not mutation targets"
    });
    else mutants.push(mutant);
  }
  return { mutants, notMutated: [...new Map(skipped2.map((entry) => [JSON.stringify(entry), entry])).values()] };
});

// packages/engine/src/index.ts
import * as Effect2 from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Stream from "effect/Stream";
import * as Schema4 from "effect/Schema";

// packages/engine/src/Generate.ts
import { createHash } from "node:crypto";

// packages/engine/src/RuntimeEdit.ts
import ts from "typescript";
var erasedModifiers = /* @__PURE__ */ new Set([
  ts.SyntaxKind.DeclareKeyword,
  ts.SyntaxKind.AbstractKeyword,
  ts.SyntaxKind.ReadonlyKeyword,
  ts.SyntaxKind.OverrideKeyword,
  ts.SyntaxKind.PublicKeyword,
  ts.SyntaxKind.ProtectedKeyword,
  ts.SyntaxKind.PrivateKeyword
]);
var kindNames = /* @__PURE__ */ new Map();
for (const [name, value] of Object.entries(ts.SyntaxKind)) {
  if (typeof value === "number" && !/^(?:First|Last)[A-Z]/.test(name) && !kindNames.has(value)) kindNames.set(value, name);
}
var kindName = (node) => {
  const name = kindNames.get(node.kind);
  if (!name) throw new Error(`Missing runtime syntax name for ${ts.SyntaxKind[node.kind]}`);
  return name;
};
function numericText(node) {
  const raw = node.getText().replaceAll("_", "").toLowerCase();
  if (Math.abs(Number(node.text)) <= Number.MAX_SAFE_INTEGER) return node.text;
  return /^(?:0[xob][\da-f]+|[1-9]\d*)$/.test(raw) ? BigInt(raw).toString() : raw;
}
function importBinding(symbol) {
  const node = symbol?.declarations?.[0];
  if (!node) return;
  const clause = ts.isImportClause(node) ? node : ts.isNamespaceImport(node) ? node.parent : ts.isImportSpecifier(node) && !node.isTypeOnly ? node.parent.parent : void 0;
  if (!clause || clause.isTypeOnly || !ts.isImportDeclaration(clause.parent) || !ts.isStringLiteral(clause.parent.moduleSpecifier)) return;
  return [clause.parent.moduleSpecifier.text, ts.isImportClause(node) ? "default" : ts.isNamespaceImport(node) ? "*" : ts.isImportSpecifier(node) ? (node.propertyName ?? node.name).text : ""];
}
function referenceSymbol(node, checker) {
  return ts.isShorthandPropertyAssignment(node.parent) && node.parent.name === node ? checker.getShorthandAssignmentValueSymbol(node.parent) : checker.getSymbolAtLocation(node);
}
function sourceReferences(checker) {
  return (node) => isValueReference(node) ? importBinding(referenceSymbol(node, checker)) : void 0;
}
function bindingsAt(checker, site) {
  const cache = /* @__PURE__ */ new Map();
  return (name) => {
    if (!cache.has(name)) cache.set(name, importBinding(checker.resolveName(name, site, ts.SymbolFlags.Value | ts.SymbolFlags.Alias, false)));
    return cache.get(name);
  };
}
function runtimeSyntax(node, bindings, eraseTypes = true) {
  const syntax = (child) => runtimeSyntax(child, bindings, eraseTypes);
  if (eraseTypes) {
    if (ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isTypeAssertionExpression(node) || ts.isNonNullExpression(node) || ts.isExpressionWithTypeArguments(node)) return syntax(node.expression);
    if (ts.isTypeAliasDeclaration(node) || ts.isInterfaceDeclaration(node) || ts.isTypeNode(node) || ts.isHeritageClause(node) && node.token === ts.SyntaxKind.ImplementsKeyword) return void 0;
    if (ts.isFunctionDeclaration(node) && !node.body) return void 0;
    if (ts.canHaveModifiers(node) && ts.getModifiers(node)?.some((modifier) => modifier.kind === ts.SyntaxKind.DeclareKeyword)) return void 0;
    if (ts.isParameter(node) && ts.isIdentifier(node.name) && node.name.text === "this") return void 0;
  }
  if (ts.isParenthesizedExpression(node) && !ts.isOptionalChain(node.expression)) return syntax(node.expression);
  const kind = kindName(node);
  if (ts.isIdentifier(node)) return [kind, node.text, bindings?.(node)];
  if (ts.isStringLiteral(node)) return [kind, node.text];
  if (ts.isNumericLiteral(node)) return [kind, numericText(node)];
  const source = node.getSourceFile();
  const children = node.getChildren(source);
  if (!children.length) return node.kind < ts.SyntaxKind.FirstNode ? [kind, node.getText(source)] : [kind];
  const typed = node;
  const typeList = eraseTypes ? typed.typeArguments ?? typed.typeParameters : void 0;
  const keepModifier = (child) => !eraseTypes || ts.isParameter(node) && ts.isConstructorDeclaration(node.parent) || !erasedModifiers.has(child.kind);
  return [kind, ...children.filter((child, index) => {
    if (child.kind === ts.SyntaxKind.JSDocComment || eraseTypes && (child === typed.type || child === typed.questionToken || child === typed.exclamationToken)) return false;
    if (eraseTypes && typed.type && child.kind === ts.SyntaxKind.ColonToken && children[index + 1] === typed.type) return false;
    if (typeList && (child.kind === ts.SyntaxKind.LessThanToken || child.kind === ts.SyntaxKind.GreaterThanToken || child.kind === ts.SyntaxKind.SyntaxList && child.pos === typeList.pos && child.end === typeList.end)) return false;
    if (child.kind === ts.SyntaxKind.SemicolonToken && !ts.isForStatement(node) && !ts.isEmptyStatement(node)) return false;
    if (child.kind === ts.SyntaxKind.CommaToken && index === children.length - 1) return false;
    return keepModifier(child);
  }).flatMap((child) => {
    if (child.kind === ts.SyntaxKind.SyntaxList) return child.getChildren(source).filter((item, index, items) => keepModifier(item) && !(item.kind === ts.SyntaxKind.CommaToken && index === items.length - 1)).flatMap((item) => {
      const token2 = syntax(item);
      return token2 === void 0 ? [] : [token2];
    });
    const token = syntax(child);
    return token === void 0 ? [] : [token];
  })];
}
function isValueReference(node) {
  const parent = node.parent;
  return !((ts.isPropertyAccessExpression(parent) || ts.isPropertyAssignment(parent) || ts.isMethodDeclaration(parent) || ts.isPropertyDeclaration(parent) || ts.isGetAccessorDeclaration(parent) || ts.isSetAccessorDeclaration(parent)) && parent.name === node) && !(ts.isLabeledStatement(parent) || ts.isBreakOrContinueStatement(parent));
}
var editCache = /* @__PURE__ */ new Map();
var representativeCache = /* @__PURE__ */ new Map();
function remember(cache, key, value) {
  if (cache.size >= 256) cache.clear();
  cache.set(key, value);
  return value;
}
var parse = (expression) => ts.createSourceFile("runtime-edit.ts", expression === "{}" ? "{}" : `(${expression})`, ts.ScriptTarget.Latest, true);
function editTemplate(expression) {
  const source = parse(expression);
  let scoped9 = false;
  const visit = (node) => {
    if (ts.isVariableDeclaration(node) || ts.isParameter(node) || ts.isClassLike(node) || ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) && node.name) scoped9 = true;
    if (!scoped9) ts.forEachChild(node, visit);
  };
  visit(source);
  let checker;
  if (scoped9) {
    const options = { noLib: true, noResolve: true, types: [] };
    const host = ts.createCompilerHost(options);
    host.getSourceFile = (name) => name === source.fileName ? source : void 0;
    checker = ts.createProgram([source.fileName], options, host).getTypeChecker();
  }
  const free = /* @__PURE__ */ new Set();
  const syntax = runtimeSyntax(source, (node) => {
    if (isValueReference(node) && (!checker || !referenceSymbol(node, checker)?.declarations?.length)) {
      free.add(node.text);
      return ["free"];
    }
  });
  return { syntax, free: [...free].sort() };
}
function runtimeEditFingerprint(expression, additions, bindings, original, representative) {
  const template = editCache.get(expression) ?? remember(editCache, expression, editTemplate(expression));
  const imports2 = bindings ? template.free.flatMap((name) => {
    const binding = bindings(name);
    return binding ? [[name, binding]] : [];
  }) : [];
  const choice = representative === void 0 ? void 0 : representativeCache.get(representative) ?? remember(representativeCache, representative, runtimeSyntax(parse(representative), void 0, false));
  return JSON.stringify([template.syntax, imports2, additions, original, choice]);
}

// packages/engine/src/Generate.ts
function* generateFunction(fn13) {
  const issue = fn13.generationIssue?.();
  if (issue) return issue;
  const api = fn13.api;
  const candidate = (genre, expression, value = { text: "", synthetic: false }, description = expression, runtimeExpression = expression, original) => {
    const pinned = `((): ${fn13.returnType} => (${expression}))()`;
    const text = fn13.block ? `{ return ${fn13.generator ? "yield* " : ""}${pinned}; }` : `(${pinned})`;
    return makeMutant(fn13, genre, text, value.synthetic, description, runtimeExpression, original, value.text || void 0);
  };
  const shape = fn13.shape;
  const fits = (value) => new TextEncoder().encode(value.text).byteLength <= 2048;
  const values = "values" in shape ? shape.values.filter(fits) : [];
  switch (shape.kind) {
    case "Effect": {
      const succeed8 = api("Effect", "succeed");
      if (succeed8) {
        for (const value of values) {
          if (!fn13.equivalentValues.includes(value.text) && !(fn13.generator && value.text === fn13.literal)) yield candidate("EffectSucceed", `${succeed8}(${value.text})`, value);
        }
      }
      const fail4 = api("Effect", "fail");
      const catchTag4 = api("Effect", "catchTag");
      for (const error4 of shape.errors) {
        if (fail4 && fits(error4)) yield candidate("EffectFail", `${fail4}(${error4.text})`, error4, `${fail4}(${error4.text}) [${error4.synthetic ? "synthetic tag cast" : "constructed error"}]`);
        const recoveries = values.length ? shape.enumerateRecoveries ? values : values.slice(0, 1) : [void 0];
        const gen12 = api("Effect", "gen");
        const original = fn13.generator ? gen12 && `((): ${fn13.returnType} => ${gen12}(function* () ${fn13.original}))()` : fn13.block ? `((): ${fn13.returnType} => ${fn13.original})()` : `((): ${fn13.returnType} => (${fn13.original}))()`;
        for (const value of recoveries) {
          const die3 = api("Effect", "die");
          const recovery = value && succeed8 ? `${succeed8}(${value.text})` : die3 ? `${die3}(${JSON.stringify(`mutant.cafe: swallowed ${error4.tag}`)})` : void 0;
          if (catchTag4 && recovery && original) {
            const handler = `${catchTag4}(${JSON.stringify(error4.tag)}, () => ${recovery})`;
            yield candidate(
              value ? "SwallowTag" : "TagToDefect",
              `${original}.pipe(${handler})`,
              value,
              value ? `body.pipe(${handler})` : `turn ${error4.tag} into a defect`,
              fn13.generator ? `[${gen12}, ${handler}]` : handler,
              fn13.runtimeOriginal?.() ?? fn13.original
            );
          }
        }
      }
      const die2 = api("Effect", "die");
      if (die2) yield candidate("EffectDie", `${die2}("mutant.cafe")`);
      const never = api("Effect", "never");
      if (never) yield candidate("EffectNever", never);
      break;
    }
    case "Option": {
      const none = api("Option", "none");
      const some = api("Option", "some");
      if (none) yield candidate("OptionNone", `${none}()`);
      if (some) for (const value of values) yield candidate("OptionSome", `${some}(${value.text})`, value);
      break;
    }
    case "Stream": {
      const empty = api("Stream", "empty");
      const make13 = api("Stream", "make");
      const fail4 = api("Stream", "fail");
      if (empty) yield candidate("StreamEmpty", empty);
      if (make13) for (const value of values) yield candidate("StreamOne", `${make13}(${value.text})`, value);
      if (fail4) {
        for (const error4 of shape.errors) if (fits(error4)) yield candidate("StreamFail", `${fail4}(${error4.text})`, error4);
      }
      break;
    }
    case "Layer": {
      const layer2 = api("Layer", "effectContext");
      const fail4 = api("Effect", "fail");
      const die2 = api("Effect", "die");
      if (layer2 && die2) yield candidate("LayerDie", `${layer2}(${die2}("mutant.cafe"))`);
      if (layer2 && fail4) {
        for (const error4 of shape.errors) if (fits(error4)) yield candidate("LayerFail", `${layer2}(${fail4}(${error4.text}))`, error4);
      }
      break;
    }
    case "Void":
      if (!fn13.equivalentValues.includes("{}")) yield makeMutant(fn13, "FnValue", "{}", false, "an empty body", "{}");
      break;
    default: {
      const genre = shape.kind === "Boolean" ? "BooleanFlip" : shape.kind === "Literal" ? "LiteralCycle" : "FnValue";
      for (const value of values) {
        if (value.text === fn13.literal || fn13.equivalentValues.includes(value.text)) continue;
        yield candidate(genre, value.text, value);
      }
    }
  }
}
function makeMutant(fn13, genre, text, synthetic, description, expression, original, representative) {
  const additions = fn13.extraImports?.filter((item) => text.includes(`${item.namespace}.`)) ?? [];
  const prefix = fn13.sourcePrefix ?? "";
  const insertion = fn13.importInsertionOffset ?? 0;
  const replacement = additions.length && fn13.sourcePrefix !== void 0 ? { startOffset: 0, endOffset: fn13.endOffset, text: prefix.slice(0, insertion) + (insertion ? "\n" : "") + additions.map((item) => item.statement).join("\n") + "\n" + prefix.slice(insertion) + text } : { startOffset: fn13.startOffset, endOffset: fn13.endOffset, text };
  const fingerprint = runtimeEditFingerprint(expression, additions.map((item) => item.statement), fn13.runtimeBindings, original, representative);
  const id = createHash("sha256").update(JSON.stringify([fn13.identityFile ?? fn13.file, fn13.name, fn13.identityOrdinal ?? 0, genre, fn13.block, fn13.generator, fingerprint])).digest("hex").slice(0, 24);
  return {
    id,
    file: fn13.file,
    functionName: fn13.name,
    returnType: fn13.returnType,
    displayReturnType: fn13.displayReturnType,
    genre,
    description: `replace ${fn13.name} -> ${fn13.returnType} with ${description}`,
    span: fn13.span,
    replacement,
    synthetic
  };
}

// packages/engine/src/TypeScriptOracle.ts
import { dirname, resolve, relative, matchesGlob } from "node:path";
import ts2 from "typescript";
var compareText = (a, b) => a < b ? -1 : a > b ? 1 : 0;
function runtimeIdentity(checker, body) {
  let original;
  return {
    runtimeBindings: bindingsAt(checker, body.parent),
    runtimeOriginal: () => original ??= runtimeSyntax(body, sourceReferences(checker))
  };
}
var diagnosticsText = (items) => items.map((d) => {
  const message = ts2.flattenDiagnosticMessageText(d.messageText, "\n");
  if (!d.file || d.start === void 0) return `TS${d.code}: ${message}`;
  const position = d.file.getLineAndCharacterOfPosition(d.start);
  return `${d.file.fileName}:${position.line + 1}:${position.character + 1} TS${d.code}: ${message}`;
});
var ProgramSession = class {
  host;
  originals = /* @__PURE__ */ new Map();
  program;
  overlay;
  configPath;
  constructor(configPath) {
    this.configPath = configPath;
    const config = ts2.readConfigFile(configPath, ts2.sys.readFile);
    if (config.error) throw new ProgramLoadError({ tsconfig: configPath, diagnostics: diagnosticsText([config.error]) });
    const parsed = ts2.parseJsonConfigFileContent(config.config, ts2.sys, resolve(configPath, ".."));
    if (parsed.errors.length) throw new ProgramLoadError({ tsconfig: configPath, diagnostics: diagnosticsText(parsed.errors) });
    parsed.options.incremental = false;
    delete parsed.options.tsBuildInfoFile;
    this.host = ts2.createCompilerHost(parsed.options, true);
    const read = this.host.getSourceFile;
    this.host.getSourceFile = (file, languageVersion, onError, shouldCreateNewSourceFile) => {
      const absolute = resolve(file);
      if (this.overlay?.file === absolute) return ts2.createSourceFile(file, this.overlay.text, languageVersion, true);
      const cached = this.originals.get(absolute);
      if (cached) return cached;
      const source = read(file, languageVersion, onError, shouldCreateNewSourceFile);
      if (source) this.originals.set(absolute, source);
      return source;
    };
    this.program = ts2.createProgram(parsed.fileNames, parsed.options, this.host);
    const errors = [...this.program.getOptionsDiagnostics(), ...this.program.getSyntacticDiagnostics()];
    if (errors.length) throw new ProgramLoadError({ tsconfig: configPath, diagnostics: diagnosticsText(errors) });
  }
  check(mutant) {
    const file = resolve(mutant.file);
    const source = this.originals.get(file);
    if (!source) return { viable: false, diagnostics: [], analysisFailed: { file: mutant.file, functionName: mutant.functionName, span: mutant.span, reason: "analysis failed: source file was not loaded" } };
    const { startOffset, endOffset, text } = mutant.replacement;
    if (startOffset < 0 || endOffset < startOffset || endOffset > source.text.length) {
      return { viable: false, diagnostics: ["Replacement offsets are outside the original file"] };
    }
    const analysisFailed = (reason) => ({
      viable: false,
      diagnostics: [],
      analysisFailed: { file: mutant.file, functionName: mutant.functionName, span: mutant.span, reason }
    });
    this.overlay = { file, text: source.text.slice(0, startOffset) + text + source.text.slice(endOffset) };
    try {
      const mutated = ts2.createProgram({ rootNames: this.program.getRootFileNames(), options: this.program.getCompilerOptions(), host: this.host, oldProgram: this.program });
      const changed = mutated.getSourceFile(file);
      if (!changed) throw new Error(`Mutated source not found: ${file}`);
      const issue = typedCallIssue(changed, mutated.getTypeChecker(), true);
      if (issue) return analysisFailed(issue);
      const diagnostics = [...mutated.getSyntacticDiagnostics(changed), ...mutated.getSemanticDiagnostics(changed)];
      return { viable: diagnostics.length === 0, diagnostics: diagnosticsText(diagnostics) };
    } catch (error4) {
      return analysisFailed(`analysis failed: ${error4 instanceof Error ? error4.message : String(error4)}`);
    } finally {
      this.overlay = void 0;
    }
  }
};
function makeTypeScriptOracle() {
  const sessions = /* @__PURE__ */ new Map();
  const owners = /* @__PURE__ */ new Map();
  return {
    typescriptVersion: ts2.version,
    discover(config) {
      const notMutated = [];
      const functions = [];
      const configPath = resolve(config.root, config.tsconfig);
      let session = sessions.get(configPath);
      if (!session) {
        session = new ProgramSession(configPath);
        sessions.set(configPath, session);
      }
      const checker = session.program.getTypeChecker();
      const matched = /* @__PURE__ */ new Set();
      for (const source of session.program.getSourceFiles()) {
        const file = resolve(source.fileName);
        const local = relative(config.root, file).replaceAll("\\", "/");
        const project = relative(dirname(configPath), file).replaceAll("\\", "/");
        if (source.isDeclarationFile || local.startsWith("../") || /(?:^|\/)node_modules\//.test(project) || /\.(?:test|spec)\.[cm]?[jt]sx?$/.test(local)) continue;
        const includedBy = config.include.filter((glob) => matchesGlob(local, glob));
        if (/(?:^|\/)(?:__tests__|__mocks__|tests?)\//.test(project) && (config.explicitIncludes !== true || includedBy.length === 0)) continue;
        for (const glob of includedBy) matched.add(glob);
        if (config.include.length && includedBy.length === 0) continue;
        if (config.exclude.some((glob) => matchesGlob(local, glob))) continue;
        owners.set(file, session);
        const api = imports(source);
        const excluded = /* @__PURE__ */ new Set();
        const visit = (node) => {
          try {
            if (isFunction(node) && node.body && !mutable(node, checker)) {
              if (!ts2.findAncestor(node.parent, (parent) => excluded.has(parent))) notMutated.push({ file, functionName: `${functionName(node, checker)}.<callback>`, span: nodeSpan(node), reason: "callback position (not mutated yet)" });
            }
            if (isFunction(node) && node.body && mutable(node, checker)) {
              const name = functionName(node, checker);
              const reason = skipped(node) ? "excluded by @mutants-skip" : config.exportedOnly && !publicOwner(node, checker) ? "excluded by --exported-only" : config.functionFilter.length && !config.functionFilter.some((filter) => matchesGlob(name, filter)) ? "excluded by function filter" : void 0;
              if (reason) {
                excluded.add(node);
                notMutated.push({ file, functionName: name, span: nodeSpan(node.body), reason });
              }
              if (!reason && (!config.functionFilter.length || config.functionFilter.some((filter) => matchesGlob(name, filter)))) {
                const signature = checker.getSignatureFromDeclaration(node);
                if (signature) {
                  const wrapped = wrappedEffect(node, checker);
                  const type = wrapped ?? checker.getReturnTypeOfSignature(signature);
                  const generator = wrapped && ts2.isFunctionExpression(node) ? node : generatorBody(node, checker);
                  const body = generator?.body ?? node.body;
                  const start = body.getStart(source);
                  const end = body.getEnd();
                  const a = source.getLineAndCharacterOfPosition(start);
                  const b = source.getLineAndCharacterOfPosition(end);
                  const beforePipeables = wrapped && ts2.isFunctionExpression(node) ? generatorContract(node, checker) : void 0;
                  const shape = beforePipeables?.shape ?? shapeOf(type, checker, node, body);
                  const originals = generator ? equivalentLiteralValues(body) : equivalentSuccessValues(body, checker);
                  if (!beforePipeables && type.flags & ts2.TypeFlags.TypeParameter && !("values" in shape && shape.values.length) || (beforePipeables ? !nameableContract(beforePipeables, checker, node) : hasUnnameableType(type, checker, node))) {
                    notMutated.push({ file, functionName: name, span: nodeSpan(node), reason: "generic: naked or context-only type-parameter return" });
                  } else found.push({
                    file,
                    name,
                    functionLike: true,
                    functionSpan: nodeSpan(body),
                    generationIssue: () => typedCallIssue(body, checker),
                    notices: shapeNotices(shape, type, checker, node),
                    returnType: beforePipeables?.text ?? returnTypeText(type, checker, node),
                    displayReturnType: node.type?.getText(source) ?? checker.typeToString(type, node),
                    skipReason: beforePipeables ? `no synthesizable generator success value: ${beforePipeables.text}` : synthesisReason(type, checker, node),
                    equivalentValues: shape.kind === "Void" && ts2.isBlock(body) && body.statements.length === 0 ? ["{}"] : "values" in shape ? shape.values.filter((value) => isEquivalentSuccess(value.text, shape.kind === "Effect" ? originals : equivalentLiteralValues(body))).map((value) => value.text) : [],
                    span: { start: { line: a.line + 1, column: a.character + 1 }, end: { line: b.line + 1, column: b.character + 1 } },
                    startOffset: start,
                    endOffset: end,
                    original: body.getText(source),
                    identityFile: local,
                    ...runtimeIdentity(checker, body),
                    sourcePrefix: source.text.slice(0, start),
                    importInsertionOffset: importInsertionOffset(source),
                    extraImports: mutationImports(source),
                    literal: literalOfBody(body, checker),
                    block: ts2.isBlock(body),
                    generator: generator !== void 0,
                    shape,
                    api
                  });
                } else notMutated.push({ file, functionName: name, span: nodeSpan(node), reason: "missing callable signature" });
              }
            }
            if ((ts2.isVariableDeclaration(node) || ts2.isPropertyDeclaration(node) || ts2.isPropertyAssignment(node)) && node.initializer) {
              const type = checker.getTypeAtLocation(node.initializer);
              if (family(type, checker)?.kind === "Layer") {
                const name = valuePath(node);
                const reason = skippedNode(node) ? "excluded by @mutants-skip" : config.exportedOnly && !publicOwner(node, checker) ? "excluded by --exported-only" : config.functionFilter.length && !config.functionFilter.some((filter) => matchesGlob(name, filter)) ? "excluded by function filter" : void 0;
                if (reason) {
                  excluded.add(node.initializer);
                  notMutated.push({ file, functionName: name, span: nodeSpan(node.initializer), reason });
                }
                if (!reason) {
                  const body = node.initializer;
                  const a = source.getLineAndCharacterOfPosition(body.getStart(source));
                  const b = source.getLineAndCharacterOfPosition(body.getEnd());
                  found.push({
                    file,
                    name,
                    functionLike: false,
                    generationIssue: () => typedCallIssue(body, checker),
                    notices: shapeNotices(shapeOf(type, checker, node, body), type, checker, node),
                    returnType: returnTypeText(type, checker, node),
                    displayReturnType: checker.typeToString(type, node),
                    equivalentValues: [],
                    span: { start: { line: a.line + 1, column: a.character + 1 }, end: { line: b.line + 1, column: b.character + 1 } },
                    startOffset: body.getStart(source),
                    endOffset: body.getEnd(),
                    original: body.getText(source),
                    literal: void 0,
                    identityFile: local,
                    ...runtimeIdentity(checker, body),
                    sourcePrefix: source.text.slice(0, body.getStart(source)),
                    importInsertionOffset: importInsertionOffset(source),
                    extraImports: mutationImports(source),
                    block: false,
                    generator: false,
                    shape: shapeOf(type, checker, node, body),
                    api
                  });
                }
              }
            }
          } catch (error4) {
            const target = isFunction(node) ? node.body : ts2.isVariableDeclaration(node) || ts2.isPropertyDeclaration(node) || ts2.isPropertyAssignment(node) ? node.initializer : void 0;
            if (target) notMutated.push({
              file,
              functionName: valuePath(node),
              span: nodeSpan(target),
              reason: `analysis failed: ${error4 instanceof Error ? error4.message : String(error4)}`
            });
          }
          ts2.forEachChild(node, visit);
        };
        const found = [];
        visit(source);
        const occurrences = /* @__PURE__ */ new Map();
        for (const fn13 of found) {
          const ordinal = occurrences.get(fn13.name) ?? 0;
          occurrences.set(fn13.name, ordinal + 1);
          functions.push({ ...fn13, identityOrdinal: ordinal });
        }
      }
      const unmatched = config.include.filter((glob) => !matched.has(glob));
      if (unmatched.length) throw new ProgramLoadError({ tsconfig: configPath, reason: "selection", diagnostics: unmatched.map((glob) => {
        const target = relative(config.root, resolve(config.root, glob));
        const outside = target === ".." || target.startsWith("../");
        return `No source file matched ${JSON.stringify(glob)}${outside ? " (path is outside the package root)" : ""}`;
      }) });
      return { functions, notMutated: [...new Map(notMutated.map((item) => [JSON.stringify(item), item])).values()] };
    },
    checkViable(mutant) {
      const session = owners.get(resolve(mutant.file));
      if (!session) return { viable: false, diagnostics: [], analysisFailed: { file: mutant.file, functionName: mutant.functionName, span: mutant.span, reason: "analysis failed: generate mutants before checking viability" } };
      return session.check(mutant);
    }
  };
}
function typedCallIssue(body, checker, includeNested = false) {
  let issue;
  const visit = (node) => {
    if (isFunction(node) && !includeNested) return;
    if (ts2.isCallExpression(node) && node.typeArguments?.length) {
      const signature = checker.getResolvedSignature(node);
      if (!signature || !signature.declaration && checker.getTypeAtLocation(node.expression).flags & ts2.TypeFlags.Any) {
        issue = `analysis failed: compiler supplied no declaration for typed call ${node.expression.getText()}; check its import or receiver type`;
        return;
      }
    }
    ts2.forEachChild(node, visit);
  };
  visit(body);
  return issue;
}
function nodeSpan(node) {
  const source = node.getSourceFile();
  const a = source.getLineAndCharacterOfPosition(node.getStart(source));
  const b = source.getLineAndCharacterOfPosition(node.getEnd());
  return { start: { line: a.line + 1, column: a.character + 1 }, end: { line: b.line + 1, column: b.character + 1 } };
}
function isFunction(node) {
  return ts2.isFunctionDeclaration(node) || ts2.isArrowFunction(node) || ts2.isFunctionExpression(node) || ts2.isMethodDeclaration(node);
}
function functionValue(node, checker) {
  const wrapper = wrappedEffect(node, checker);
  return wrapper && checker.getTypeAtLocation(node.parent).getCallSignatures().length ? node.parent : node;
}
function returnedBy(node, checker) {
  let value = functionValue(node, checker);
  while (ts2.isParenthesizedExpression(value.parent)) value = value.parent;
  const parent = value.parent;
  if (ts2.isArrowFunction(parent) && parent.body === value) return parent;
  if (ts2.isReturnStatement(parent) && parent.expression === value && ts2.isBlock(parent.parent) && isFunction(parent.parent.parent)) return parent.parent.parent;
  return void 0;
}
function mutable(node, checker) {
  if (ts2.isMethodDeclaration(node) || ts2.isFunctionDeclaration(node)) return true;
  let current = wrappedEffect(node, checker) ? node.parent : node;
  while (ts2.isParenthesizedExpression(current.parent)) current = current.parent;
  return returnedBy(node, checker) !== void 0 || (ts2.isVariableDeclaration(current.parent) || ts2.isPropertyAssignment(current.parent) || ts2.isPropertyDeclaration(current.parent)) && current.parent.initializer === current;
}
function layerBody(boundary, checker) {
  let enclosing = boundary.parent;
  while (!ts2.isSourceFile(enclosing) && !isFunction(enclosing)) {
    if (ts2.isCallExpression(enclosing) && family(checker.getTypeAtLocation(enclosing), checker)?.kind === "Layer") return true;
    enclosing = enclosing.parent;
  }
  return false;
}
function returnsLayer(node, checker) {
  const signature = checker.getSignatureFromDeclaration(node);
  if (!signature) return false;
  const type = checker.getReturnTypeOfSignature(signature);
  return (type.isUnion() ? type.types : [type]).every((member) => family(member, checker)?.kind === "Layer");
}
function serviceProperty(node, boundary, checker) {
  if (!(ts2.isPropertyAssignment(node) || ts2.isShorthandPropertyAssignment(node)) || !ts2.isObjectLiteralExpression(node.parent)) return false;
  const object = node.parent;
  const call = object.parent;
  return ts2.isCallExpression(call) && call.arguments[0] === object && ts2.isPropertyAccessExpression(call.expression) && call.expression.name.text === "of" && ts2.isReturnStatement(call.parent) && call.parent.parent === boundary.body && layerBody(boundary, checker);
}
function serviceMethod(node, boundary, checker) {
  if (!layerBody(boundary, checker) || !boundary.body) return false;
  const declaration = ts2.findAncestor(node, ts2.isVariableDeclaration);
  let returned = false;
  const visit = (child) => {
    if (isFunction(child)) return;
    if (ts2.isReturnStatement(child) && child.expression && ts2.isCallExpression(child.expression)) {
      const call = child.expression;
      const object = call.arguments[0];
      if (ts2.isPropertyAccessExpression(call.expression) && call.expression.name.text === "of" && object && ts2.isObjectLiteralExpression(object)) {
        returned ||= object.properties.some((prop) => {
          if (ts2.isPropertyAssignment(prop) && (prop.initializer === functionValue(node, checker) || declaration && ts2.isIdentifier(prop.initializer) && checker.getSymbolAtLocation(prop.initializer)?.valueDeclaration === declaration)) return true;
          if (ts2.isShorthandPropertyAssignment(prop)) return checker.getShorthandAssignmentValueSymbol(prop)?.valueDeclaration === declaration;
          return false;
        });
      }
    }
    ts2.forEachChild(child, visit);
  };
  visit(boundary.body);
  return returned;
}
function exportedBinding(binding, checker) {
  let declaration = binding;
  let symbol = binding.name ? checker.getSymbolAtLocation(binding.name) : void 0;
  let container = ts2.findAncestor(binding, (node) => ts2.isSourceFile(node) || ts2.isModuleBlock(node));
  while (container) {
    const module = ts2.isSourceFile(container) ? checker.getSymbolAtLocation(container) : ts2.isModuleBlock(container) && ts2.isModuleDeclaration(container.parent) ? checker.getSymbolAtLocation(container.parent.name) : void 0;
    if (!module || !checker.getExportsOfModule(module).some((item) => {
      const target = item.flags & ts2.SymbolFlags.Alias ? checker.getAliasedSymbol(item) : item;
      return target === symbol || target.valueDeclaration === declaration;
    })) return false;
    if (ts2.isSourceFile(container)) return true;
    if (!ts2.isModuleBlock(container) || !ts2.isModuleDeclaration(container.parent)) return false;
    declaration = container.parent;
    symbol = module;
    container = ts2.findAncestor(container.parent, (node) => ts2.isSourceFile(node) || ts2.isModuleBlock(node));
  }
  return false;
}
function publicOwner(node, checker, seen = /* @__PURE__ */ new Set()) {
  if (seen.has(node)) return false;
  seen.add(node);
  let current = node;
  let binding;
  let value = isFunction(node) ? node : void 0;
  let throughService = false;
  while (!ts2.isSourceFile(current)) {
    if (current !== node && isFunction(current)) {
      const method = value ? serviceMethod(value, current, checker) : serviceProperty(node, current, checker);
      if (!(value && returnedBy(value, checker) === current) && !method && !(throughService && returnsLayer(current, checker))) return false;
      throughService ||= method;
      value = current;
    }
    if (ts2.isVariableDeclaration(current) || ts2.isFunctionDeclaration(current) || ts2.isClassDeclaration(current)) binding = current;
    current = current.parent;
  }
  if (!binding) return false;
  if (exportedBinding(binding, checker)) return true;
  let exposed = false;
  const declaration = binding;
  const visit = (child) => {
    if (exposed) return;
    const referenced = ts2.isShorthandPropertyAssignment(child) ? checker.getShorthandAssignmentValueSymbol(child) : ts2.isPropertyAssignment(child) && ts2.isIdentifier(child.initializer) ? checker.getSymbolAtLocation(child.initializer) : ts2.isExportAssignment(child) && ts2.isIdentifier(child.expression) ? checker.getSymbolAtLocation(child.expression) : void 0;
    if (referenced?.valueDeclaration === declaration) {
      exposed = ts2.isExportAssignment(child) || publicOwner(child, checker, seen);
    }
    ts2.forEachChild(child, visit);
  };
  visit(current);
  return exposed;
}
function skipped(node) {
  return skippedNode(node);
}
function skippedNode(node) {
  let current = node;
  while (!ts2.isSourceFile(current)) {
    if (ts2.getJSDocTags(current).some((tag) => tag.tagName.text === "mutants-skip")) return true;
    current = current.parent;
  }
  return false;
}
function valuePath(node) {
  const parts = [];
  let current = node;
  while (!ts2.isSourceFile(current)) {
    if ((ts2.isVariableDeclaration(current) || ts2.isPropertyAssignment(current) || ts2.isPropertyDeclaration(current) || ts2.isMethodDeclaration(current) || ts2.isFunctionDeclaration(current) || ts2.isClassDeclaration(current) || ts2.isModuleDeclaration(current)) && current.name) parts.unshift(current.name.getText());
    current = current.parent;
  }
  return parts.join(".") || "default";
}
function functionName(node, checker) {
  let path = valuePath(node);
  let parent = returnedBy(node, checker);
  while (parent) {
    path += ".<inner>";
    parent = returnedBy(parent, checker);
  }
  return path;
}
function wrappedEffect(node, checker) {
  if (!ts2.isFunctionExpression(node) || !node.asteriskToken || !ts2.isCallExpression(node.parent)) return void 0;
  const result5 = checker.getTypeAtLocation(node.parent);
  if (family(result5, checker)?.kind === "Effect") return result5;
  const signature = result5.getCallSignatures()[0];
  if (!signature) return void 0;
  const returned = checker.getReturnTypeOfSignature(signature);
  return family(returned, checker)?.kind === "Effect" ? returned : void 0;
}
function nameableContract(contract, checker, node) {
  return contract.types.every((type) => !hasUnnameableType(type, checker, node));
}
function hasUnnameableType(type, checker, location) {
  if (isFunction(location) && location.type && !location.asteriskToken) return false;
  const printed = ts2.createSourceFile("contract.ts", `type Contract = ${returnTypeText(type, checker, location)};`, ts2.ScriptTarget.Latest, true);
  let missing = false;
  const visit = (node) => {
    if (ts2.isTypeReferenceNode(node) && ts2.isIdentifier(node.typeName) && !checker.resolveName(node.typeName.text, location, ts2.SymbolFlags.Type, false)) missing = true;
    ts2.forEachChild(node, visit);
  };
  visit(printed);
  return missing;
}
function generatorContract(node, checker) {
  const signature = checker.getSignatureFromDeclaration(node);
  if (!signature || !node.body) return void 0;
  const iterator = checker.getReturnTypeOfSignature(signature);
  const args = checker.getTypeArguments(iterator);
  const [yielded, success] = args;
  if (!yielded || !success) return void 0;
  const effects = (yielded.isUnion() ? yielded.types : [yielded]).flatMap((t) => {
    const f = family(t, checker);
    return f?.kind === "Effect" ? [f] : [];
  });
  const print = (t) => returnTypeText(t, checker, node);
  const union = (index) => [...new Set(effects.flatMap((f) => f.args[index] ? [print(f.args[index])] : []))].join(" | ") || "never";
  return {
    types: [success, ...effects.flatMap((effect5) => effect5.args.slice(1))],
    text: `import("effect/Effect").Effect<${print(success)}, ${union(1)}, ${union(2)}>`,
    shape: { kind: "Effect", values: boundedValues(success, checker, node).values, omittedValues: boundedValues(success, checker, node).omitted, synthesisIssues: boundedValues(success, checker, node).issues, enumerateRecoveries: smallFinite(success), errors: [...new Map(effects.flatMap((f) => f.args[1] ? taggedValues(f.args[1], checker, node) : []).map((e) => [e.tag, e])).values()] }
  };
}
function literalOfBody(body, checker) {
  const expression = returnedExpression(body);
  if (!expression) return void 0;
  if (ts2.isStringLiteral(expression)) return JSON.stringify(expression.text);
  if (ts2.isNumericLiteral(expression)) return String(Number(expression.text));
  if (expression.kind === ts2.SyntaxKind.TrueKeyword) return "true";
  if (expression.kind === ts2.SyntaxKind.FalseKeyword) return "false";
  if (expression.kind === ts2.SyntaxKind.NullKeyword) return "null";
  if (ts2.isIdentifier(expression)) {
    let symbol = checker.getSymbolAtLocation(expression);
    if (symbol && symbol.flags & ts2.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol);
    const constant = symbol?.declarations?.some((declaration) => ts2.isEnumMember(declaration) || ts2.isVariableDeclaration(declaration) && ts2.isVariableDeclarationList(declaration.parent) && !!(declaration.parent.flags & ts2.NodeFlags.Const));
    if (constant) {
      const type = checker.getTypeAtLocation(expression);
      if (type.isStringLiteral()) return JSON.stringify(type.value);
      if (type.isNumberLiteral()) return String(type.value);
      if (type.flags & ts2.TypeFlags.BooleanLiteral) return checker.typeToString(type);
    }
  }
  return void 0;
}
function generatorBody(node, checker) {
  if (!node.body) return void 0;
  const expression = ts2.isBlock(node.body) ? node.body.statements.length === 1 && ts2.isReturnStatement(node.body.statements[0]) ? node.body.statements[0].expression : void 0 : node.body;
  const signature = checker.getSignatureFromDeclaration(node);
  if (!signature || family(checker.getReturnTypeOfSignature(signature), checker)?.kind !== "Effect") return void 0;
  if (expression && ts2.isCallExpression(expression)) {
    return expression.arguments.find((arg) => ts2.isFunctionExpression(arg) && arg.asteriskToken !== void 0);
  }
  return void 0;
}
function imports(source) {
  const namespaces = /* @__PURE__ */ new Map();
  const named = /* @__PURE__ */ new Map();
  for (const statement of source.statements) {
    if (!ts2.isImportDeclaration(statement) || !ts2.isStringLiteral(statement.moduleSpecifier) || statement.importClause?.isTypeOnly) continue;
    const path = statement.moduleSpecifier.text;
    const bindings = statement.importClause?.namedBindings;
    if (!bindings) continue;
    if (ts2.isNamespaceImport(bindings)) {
      if (path.startsWith("effect/")) namespaces.set(path.slice(7), bindings.name.text);
      if (path === "effect") for (const module of ["Effect", "Option", "Stream", "Layer"]) namespaces.set(module, `${bindings.name.text}.${module}`);
    }
    if (ts2.isNamedImports(bindings)) for (const binding of bindings.elements) {
      if (binding.isTypeOnly) continue;
      const imported = (binding.propertyName ?? binding.name).text;
      if (path === "effect") namespaces.set(imported, binding.name.text);
      else if (path.startsWith("effect/")) named.set(`${path.slice(7)}.${imported}`, binding.name.text);
    }
  }
  return (module, member) => {
    const namespace = namespaces.get(module);
    return namespace ? `${namespace}.${member}` : named.get(`${module}.${member}`) ?? `${mutationNamespace(source, module)}.${member}`;
  };
}
function importInsertionOffset(source) {
  let offset = source.text.startsWith("#!") ? source.text.indexOf("\n") + 1 || source.text.length : 0;
  for (const statement of source.statements) {
    if (!ts2.isExpressionStatement(statement) || !ts2.isStringLiteral(statement.expression)) break;
    offset = statement.getEnd();
  }
  return offset;
}
function mutationNamespace(source, module) {
  let name = `__mutantCafe${module}`;
  while (source.text.includes(name)) name += "_";
  return name;
}
function mutationImports(source) {
  return ["Effect", "Option", "Stream", "Layer"].map((module) => {
    const namespace = mutationNamespace(source, module);
    return { namespace, statement: `import * as ${namespace} from "effect/${module}";` };
  });
}
function family(type, checker) {
  const symbol = type.aliasSymbol ?? type.getSymbol();
  const name = symbol?.getName();
  const fromEffect = symbol?.declarations?.some((d) => /(?:^|\/)effect\/(?:.*\/)?(?:Effect|Option|Stream|Layer)\.(?:d\.)?ts$/.test(d.getSourceFile().fileName));
  if (fromEffect && (name === "Effect" || name === "Option" || name === "Stream" || name === "Layer")) {
    const args = type.aliasTypeArguments ?? (type.flags & ts2.TypeFlags.Object && type.objectFlags & ts2.ObjectFlags.Reference ? checker.getTypeArguments(type) : []);
    return { kind: name, args };
  }
  const direct = type.getSymbol();
  if (direct && direct !== symbol) {
    const name2 = direct.getName();
    if ((name2 === "Effect" || name2 === "Stream" || name2 === "Layer") && direct.declarations?.some((d) => d.getSourceFile().fileName.includes("/effect/"))) {
      return { kind: name2, args: checker.getTypeArguments(type) };
    }
  }
  if (type.isUnion()) {
    const members = type.types;
    const option = members.every((member) => {
      const symbol2 = member.getSymbol();
      return (symbol2?.name === "Some" || symbol2?.name === "None") && symbol2.declarations?.some((d) => /\/effect\/.*Option\.(?:d\.)?ts$/.test(d.getSourceFile().fileName));
    });
    if (option && members[0]) {
      const first = members.find((m) => m.getSymbol()?.name === "Some") ?? members[0];
      return { kind: "Option", args: checker.getTypeArguments(first) };
    }
  }
  if (type.flags & ts2.TypeFlags.Object && type.objectFlags & (ts2.ObjectFlags.Class | ts2.ObjectFlags.Interface)) {
    for (const base of checker.getBaseTypes(type) ?? []) {
      const detected = family(base, checker);
      if (detected) return detected;
    }
  }
  return void 0;
}
function shapeOf(type, checker, node, body) {
  if (type.isUnion() && type.types.every((member) => family(member, checker)?.kind === "Effect")) {
    const shapes = type.types.map((member) => shapeOf(member, checker, node, body));
    const successes = type.types.flatMap((member) => family(member, checker)?.args[0] ?? []);
    const bounded2 = boundCandidates(successes.flatMap((success) => valuesOf(success, checker, node)), successes, node);
    const errors = shapes.flatMap((shape) => shape.kind === "Effect" ? shape.errors : []);
    return {
      kind: "Effect",
      values: bounded2.values,
      omittedValues: bounded2.omitted,
      synthesisIssues: shapes.flatMap((shape) => shape.synthesisIssues ?? []),
      enumerateRecoveries: bounded2.values.length <= 4 && successes.every(smallFinite),
      errors: [...new Map(errors.map((error4) => [error4.tag, error4])).values()].sort((a, b) => compareText(a.tag, b.tag))
    };
  }
  const detected = family(type, checker);
  if (detected) {
    const [a, e] = detected.args;
    if (detected.kind === "Layer") return { kind: "Layer", errors: e ? taggedValues(e, checker, node) : [] };
    const bounded2 = a ? boundedValues(a, checker, node) : { values: [], omitted: 0, issues: [] };
    const values2 = bounded2.values;
    if (detected.kind === "Option") return { kind: "Option", values: values2, omittedValues: bounded2.omitted, synthesisIssues: bounded2.issues };
    const errors = e ? taggedValues(e, checker, node) : [];
    return { kind: detected.kind, values: values2, errors, omittedValues: bounded2.omitted, synthesisIssues: bounded2.issues, enumerateRecoveries: a !== void 0 && smallFinite(a) };
  }
  if (type.flags & ts2.TypeFlags.Void) return { kind: "Void", values: [] };
  const members = type.isUnion() ? type.types : [type];
  const boolean = members.every((t) => (t.flags & (ts2.TypeFlags.Boolean | ts2.TypeFlags.BooleanLiteral)) !== 0);
  const literal = members.every((t) => t.isLiteral());
  const bounded = boundedValues(type, checker, node);
  const values = bounded.values;
  if (isFunction(node)) for (const parameter of node.parameters) {
    if (ts2.isIdentifier(parameter.name) && checker.isTypeAssignableTo(checker.getTypeAtLocation(parameter), type)) {
      values.push({ text: parameter.name.text, synthetic: false });
    }
  }
  return { kind: boolean ? "Boolean" : literal ? "Literal" : "Value", values, omittedValues: bounded.omitted, synthesisIssues: bounded.issues };
}
function taggedValues(type, checker, location) {
  return (type.isUnion() ? type.types : [type]).flatMap((member) => {
    const tag = member.getProperty("_tag");
    if (!tag) return [];
    const tagType = checker.getTypeOfSymbolAtLocation(tag, location);
    if (!tagType.isStringLiteral()) return [];
    const value = constructError(member, checker, location, tagType.value);
    return [{ ...value, tag: tagType.value }];
  });
}
function constructError(type, checker, location, tag) {
  const synthetic = (reason) => ({
    text: `({ _tag: ${JSON.stringify(tag)} } as unknown as ${returnTypeText(type, checker, location)})`,
    synthetic: true,
    ...reason ? { reason } : {}
  });
  const symbol = type.getSymbol();
  if (symbol) {
    const visible = checker.getSymbolsInScope(location, ts2.SymbolFlags.Value | ts2.SymbolFlags.Alias).find((candidate) => {
      if (candidate.declarations?.some((declaration) => ts2.isImportClause(declaration) && declaration.isTypeOnly || ts2.isImportSpecifier(declaration) && (declaration.isTypeOnly || declaration.parent.parent.isTypeOnly))) return false;
      const target = candidate.flags & ts2.SymbolFlags.Alias ? checker.getAliasedSymbol(candidate) : candidate;
      return target === symbol || (symbol.declarations?.some((declaration) => target.declarations?.includes(declaration)) ?? false);
    });
    if (visible) {
      const constructor = checker.getTypeOfSymbolAtLocation(visible, location).getConstructSignatures()[0];
      if (constructor) {
        const arguments_ = [];
        for (const param of constructor.parameters) {
          const fields = checker.getTypeOfSymbolAtLocation(param, location);
          if (fields.flags & (ts2.TypeFlags.Void | ts2.TypeFlags.Undefined)) continue;
          const issues = /* @__PURE__ */ new Set();
          const value = valuesOf(fields, checker, location, /* @__PURE__ */ new Set(), 0, issues)[0];
          if (!value || value.synthetic) {
            const reason = synthesisReason(fields, checker, location);
            const field = /\(field ([^)]+)\)/.exec(reason)?.[1];
            const detail = field ? `field ${field}` : `argument ${param.name} is not synthesizable`;
            return synthetic(detail + (issues.size ? ` (${[...issues].join("; ")})` : ""));
          }
          const declaration = param.valueDeclaration;
          const rest = declaration && ts2.isParameter(declaration) && declaration.dotDotDotToken;
          arguments_.push(`${rest ? "..." : ""}${value.text}`);
        }
        return { text: `new ${visible.name}(${arguments_.join(", ")})`, synthetic: false };
      }
    }
    if (symbol.declarations?.some(ts2.isClassDeclaration)) {
      return synthetic(visible ? "constructor arguments are not synthesizable" : "class is not available as a value; import its constructor");
    }
  }
  return synthetic();
}
function returnTypeText(type, checker, node) {
  if (isFunction(node) && node.type && !node.asteriskToken && checker.getTypeFromTypeNode(node.type) === type) return node.type.getText();
  const print = (t) => {
    if (t.isUnion()) return t.types.map(print).join(" | ");
    const symbol = t.getSymbol();
    if (symbol && !checker.resolveName(symbol.name, node, ts2.SymbolFlags.Type, false)) {
      const alias = checker.getSymbolsInScope(node, ts2.SymbolFlags.Type | ts2.SymbolFlags.Alias).find((candidate) => {
        const target = candidate.flags & ts2.SymbolFlags.Alias ? checker.getAliasedSymbol(candidate) : candidate;
        return !!target.declarations?.length && checker.getDeclaredTypeOfSymbol(target) === t;
      });
      if (alias) return alias.name;
    }
    return checker.typeToString(t, node, ts2.TypeFormatFlags.NoTruncation);
  };
  if (type.isUnion()) {
    const members = type.types.map((member) => family(member, checker));
    if (members.every((member) => member?.kind === "Effect")) {
      const args = [0, 1, 2].map((index) => [...new Set(members.flatMap((member) => member?.args[index] ? [print(member.args[index])] : []))].sort().join(" | ") || "never");
      return `import("effect/Effect").Effect<${args.join(", ")}>`;
    }
  }
  const detected = family(type, checker);
  if (detected) return `import("effect/${detected.kind}").${detected.kind}<${detected.args.map(print).join(", ")}>`;
  return print(type);
}
function literalData(node) {
  if (ts2.isParenthesizedExpression(node) || ts2.isAsExpression(node) || ts2.isSatisfiesExpression(node) || ts2.isTypeAssertionExpression(node) || ts2.isNonNullExpression(node)) return literalData(node.expression);
  if (ts2.isStringLiteral(node) || ts2.isNumericLiteral(node)) return [node.kind, node.text];
  if (ts2.isIdentifier(node) && node.text === "undefined") return ["undefined"];
  if (ts2.isPrefixUnaryExpression(node)) {
    const operand = literalData(node.operand);
    return operand === void 0 ? void 0 : [node.operator, operand];
  }
  if (ts2.isArrayLiteralExpression(node)) {
    const items = node.elements.map(literalData);
    return items.every((item) => item !== void 0) ? ["array", items] : void 0;
  }
  if (node.kind === ts2.SyntaxKind.TrueKeyword || node.kind === ts2.SyntaxKind.FalseKeyword || node.kind === ts2.SyntaxKind.NullKeyword) return [node.kind];
  if (ts2.isObjectLiteralExpression(node)) {
    const fields = [];
    for (const field of node.properties) {
      if (!ts2.isPropertyAssignment(field) || !field.name || ts2.isComputedPropertyName(field.name)) return void 0;
      const value = literalData(field.initializer);
      if (value === void 0) return void 0;
      fields.push([field.name.getText().replace(/^["']|["']$/g, ""), value]);
    }
    return fields.sort(([a], [b]) => compareText(a, b));
  }
  return void 0;
}
function unwrapped(node) {
  while (ts2.isParenthesizedExpression(node) || ts2.isAsExpression(node) || ts2.isSatisfiesExpression(node) || ts2.isTypeAssertionExpression(node) || ts2.isNonNullExpression(node)) node = node.expression;
  return node;
}
function returnedExpression(body) {
  if (!ts2.isBlock(body)) return unwrapped(body);
  const statement = body.statements.length === 1 ? body.statements[0] : void 0;
  return statement && ts2.isReturnStatement(statement) && statement.expression ? unwrapped(statement.expression) : void 0;
}
function equivalentLiteralValues(body) {
  const expression = returnedExpression(body);
  const value = expression && literalData(expression);
  return value === void 0 ? [] : [JSON.stringify(value)];
}
function equivalentSuccessValues(body, checker) {
  const expression = returnedExpression(body);
  if (!expression) return [];
  const namespace = (node, seen = /* @__PURE__ */ new Set()) => {
    node = unwrapped(node);
    if (!ts2.isIdentifier(node) && !ts2.isPropertyAccessExpression(node)) return false;
    if (ts2.isPropertyAccessExpression(node) && !namespace(node.expression, seen)) return false;
    let symbol = checker.getSymbolAtLocation(ts2.isPropertyAccessExpression(node) ? node.name : node);
    if (!symbol || seen.has(symbol)) return false;
    seen.add(symbol);
    if (symbol.flags & ts2.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol);
    return symbol.declarations?.some((declaration) => {
      if (ts2.isSourceFile(declaration)) return /\/node_modules\/effect\/(?:.*\/)?(?:Effect|index)\.(?:d\.)?ts$/.test(declaration.fileName);
      return ts2.isVariableDeclaration(declaration) && !!declaration.initializer && ts2.isVariableDeclarationList(declaration.parent) && !!(declaration.parent.flags & ts2.NodeFlags.Const) && namespace(declaration.initializer, seen);
    }) ?? false;
  };
  const member = (node, seen = /* @__PURE__ */ new Set()) => {
    node = unwrapped(node);
    if (!ts2.isIdentifier(node) && !ts2.isPropertyAccessExpression(node)) return void 0;
    if (ts2.isPropertyAccessExpression(node) && !namespace(node.expression)) return void 0;
    let symbol = checker.getSymbolAtLocation(ts2.isPropertyAccessExpression(node) ? node.name : node);
    if (!symbol || seen.has(symbol)) return void 0;
    seen.add(symbol);
    if (symbol.flags & ts2.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol);
    for (const declaration of symbol.declarations ?? []) {
      if (/\/node_modules\/effect\/(?:.*\/)?Effect\.(?:d\.)?ts$/.test(declaration.getSourceFile().fileName)) return symbol.name === "void_" ? "void" : symbol.name;
      if (ts2.isVariableDeclaration(declaration) && declaration.initializer && ts2.isVariableDeclarationList(declaration.parent) && declaration.parent.flags & ts2.NodeFlags.Const) return member(declaration.initializer, seen);
    }
    return void 0;
  };
  if (member(expression) === "void") return [JSON.stringify(["undefined"])];
  if (!ts2.isCallExpression(expression) || expression.arguments.length !== 1 || member(expression.expression) !== "succeed") return [];
  const value = literalData(expression.arguments[0]);
  return value === void 0 ? [] : [JSON.stringify(value)];
}
function isEquivalentSuccess(text, values) {
  const source = ts2.createSourceFile("literal.ts", `(${text})`, ts2.ScriptTarget.Latest, true);
  const statement = source.statements[0];
  if (!statement || !ts2.isExpressionStatement(statement)) return false;
  const value = literalData(statement.expression);
  return value !== void 0 && values.includes(JSON.stringify(value));
}
function synthesisReason(type, checker, node) {
  if (type.flags & (ts2.TypeFlags.TypeParameter | ts2.TypeFlags.IndexedAccess)) return "generic return cannot be synthesized";
  const valueType = family(type, checker)?.args[0] ?? type;
  const field = valueType.getProperties().find((field2) => /^[$\w]+$/.test(field2.name) && !(field2.flags & ts2.SymbolFlags.Optional) && !valuesOf(checker.getTypeOfSymbolAtLocation(field2, node), checker, node).length);
  const symbol = valueType.aliasSymbol ?? valueType.getSymbol();
  const name = symbol && !symbol.name.startsWith("__") ? symbol.name : valueType.isUnion() ? "union" : valueType.flags & ts2.TypeFlags.Object || valueType.isIntersection() ? "object" : checker.typeToString(valueType, node);
  return field ? `return not synthesizable (field ${field.name})` : `return not synthesizable (type ${name})`;
}
function valueKey(text) {
  const source = ts2.createSourceFile("value.ts", `(${text})`, ts2.ScriptTarget.Latest, true);
  const statement = source.statements[0];
  const data = statement && ts2.isExpressionStatement(statement) ? literalData(statement.expression) : void 0;
  return data === void 0 ? text : JSON.stringify(data);
}
function boundedValues(type, checker, node) {
  const issues = /* @__PURE__ */ new Set();
  return { ...boundCandidates(valuesOf(type, checker, node, /* @__PURE__ */ new Set(), 0, issues), [type], node), issues: [...issues] };
}
function smallFinite(type) {
  const members = type.isUnion() ? type.types : [type];
  return members.length <= 4 && members.every((member) => member.isLiteral() || !!(member.flags & (ts2.TypeFlags.Boolean | ts2.TypeFlags.BooleanLiteral | ts2.TypeFlags.Null | ts2.TypeFlags.Undefined | ts2.TypeFlags.Void)));
}
function boundCandidates(candidates, types3, node) {
  const unique = [...new Map(candidates.map((value) => [valueKey(value.text), value])).values()];
  const members = types3.flatMap((type) => type.isUnion() ? type.types : [type]);
  const finite2 = members.length <= 8 && members.every((member) => member.isLiteral() || !!(member.flags & (ts2.TypeFlags.Boolean | ts2.TypeFlags.BooleanLiteral | ts2.TypeFlags.Null | ts2.TypeFlags.Undefined)));
  if (finite2 || unique.length <= 6) return { values: unique, omitted: 0 };
  const absence = unique.find((value) => value.text === "undefined");
  const defined = unique.filter((value) => value !== absence);
  const preferred = ["null", '""', "0", "false", "[]", "({  })"].flatMap((text) => {
    const candidate = defined.find((value) => valueKey(value.text) === valueKey(text));
    return candidate ? [candidate] : [];
  });
  const original = returnedDiscriminants(node);
  const priority = defined.filter((candidate) => {
    const source = ts2.createSourceFile("value.ts", `(${candidate.text})`, ts2.ScriptTarget.Latest, true);
    const statement = source.statements[0];
    return statement && ts2.isExpressionStatement(statement) && objectDiscriminants(statement.expression).some((key) => original.has(key));
  });
  const selected = [.../* @__PURE__ */ new Set([...priority, ...preferred, ...defined])].slice(0, 6);
  if (absence) selected.push(absence);
  return { values: selected, omitted: unique.length - selected.length };
}
function objectDiscriminants(node) {
  while (ts2.isParenthesizedExpression(node) || ts2.isAsExpression(node) || ts2.isSatisfiesExpression(node)) node = node.expression;
  if (!ts2.isObjectLiteralExpression(node)) return [];
  return node.properties.flatMap((field) => {
    if (!ts2.isPropertyAssignment(field) || ts2.isComputedPropertyName(field.name)) return [];
    let value = field.initializer;
    while (ts2.isParenthesizedExpression(value) || ts2.isAsExpression(value) || ts2.isSatisfiesExpression(value)) value = value.expression;
    return ts2.isStringLiteral(value) || ts2.isNumericLiteral(value) ? [JSON.stringify([field.name.getText().replace(/^["']|["']$/g, ""), value.text])] : [];
  });
}
function returnedDiscriminants(node) {
  if (!isFunction(node) || !node.body) return /* @__PURE__ */ new Set();
  const result5 = new Set(objectDiscriminants(node.body));
  const visit = (child) => {
    if (isFunction(child)) return;
    if (ts2.isReturnStatement(child) && child.expression) for (const key of objectDiscriminants(child.expression)) result5.add(key);
    ts2.forEachChild(child, visit);
  };
  visit(node.body);
  return result5;
}
function shapeNotices(shape, type, checker, node) {
  const notices = [...shape.synthesisIssues ?? []];
  const valueType = family(type, checker)?.args[0] ?? type;
  if ("values" in shape && shape.values.some((value) => new TextEncoder().encode(value.text).byteLength > 2048)) notices.push("synthesized value exceeds 2048 bytes");
  const omitted = shape.omittedValues ?? 0;
  if (omitted) notices.push(`${omitted} more values not generated (representative cap)`);
  if ("errors" in shape) for (const error4 of shape.errors) {
    if (error4.reason !== void 0) notices.push(`cannot construct ${error4.tag}: ${error4.reason}`);
    if (new TextEncoder().encode(error4.text).byteLength > 2048) notices.push(`cannot construct ${error4.tag}: synthesized value exceeds 2048 bytes`);
  }
  if ("values" in shape && !shape.values.length && !(valueType.flags & ts2.TypeFlags.Never) && shape.kind !== "Void") {
    notices.push(synthesisReason(type, checker, node));
  }
  return notices;
}
function valuesOf(type, checker, location, ancestors = /* @__PURE__ */ new Set(), depth = 0, issues = /* @__PURE__ */ new Set()) {
  if (depth > 4) {
    issues.add("synthesis depth limit (4) reached");
    return [];
  }
  if (ancestors.has(type) || type.flags & ts2.TypeFlags.Never) return [];
  const values = synthesizeValues(type, checker, location, ancestors, depth, issues);
  const bounded = values.filter((value) => new TextEncoder().encode(value.text).byteLength <= 2048);
  if (bounded.length !== values.length) issues.add("synthesized value exceeds 2048 bytes");
  return bounded;
}
function synthesizeValues(type, checker, location, ancestors, depth, issues) {
  const descend = (inner) => valuesOf(inner, checker, location, /* @__PURE__ */ new Set([...ancestors, type]), depth + 1, issues);
  const value = (text) => ({ text, synthetic: false });
  const detected = family(type, checker);
  if (detected && (detected.kind === "Option" || detected.kind === "Effect")) {
    const api = imports(location.getSourceFile());
    const inner = detected.args[0];
    const values = inner ? descend(inner) : [];
    const wrap = api(detected.kind, detected.kind === "Option" ? "some" : "succeed");
    const none = detected.kind === "Option" ? api("Option", "none") : void 0;
    return [
      ...none ? [value(`${none}()`)] : [],
      ...wrap ? values.map((v) => ({ text: `${wrap}(${v.text})`, synthetic: v.synthetic })) : []
    ];
  }
  if (type.isIntersection()) {
    const primitive = type.types.find((member) => member.flags & (ts2.TypeFlags.String | ts2.TypeFlags.Number));
    const brand = type.types.some((member) => member.getProperties().some((prop) => prop.name.includes("Brand")));
    if (primitive && brand) return descend(primitive).map((v) => ({ ...v, text: `(${v.text} as ${returnTypeText(type, checker, location)})` }));
  }
  const symbol = type.getSymbol();
  if ((symbol?.name === "ReadonlySet" || symbol?.name === "Set" || symbol?.name === "ReadonlyMap" || symbol?.name === "Map") && symbol.declarations?.some((d) => /\/lib\.es.*\.d\.ts$/.test(d.getSourceFile().fileName))) {
    return [value(symbol.name.endsWith("Set") ? "new Set()" : "new Map()")];
  }
  if (type.isUnion()) {
    const members = [...type.types];
    const scalar = members.every((member) => member.isLiteral() || !!(member.flags & (ts2.TypeFlags.BooleanLiteral | ts2.TypeFlags.Null | ts2.TypeFlags.Undefined)));
    if (scalar) {
      members.sort((a, b) => a.isNumberLiteral() && b.isNumberLiteral() ? a.value - b.value : compareText(checker.typeToString(a), checker.typeToString(b)));
    }
    const variants = new Map(members.map((member) => [member, descend(member)]));
    const values = [...variants.values()].flat();
    if (scalar) return values;
    if (values.length > 6) {
      const annotation = isFunction(location) ? location.type : void 0;
      const annotated = annotation && ts2.isTypeReferenceNode(annotation) ? checker.getSymbolAtLocation(annotation.typeName) : void 0;
      const declaration = annotated && annotated.flags & ts2.SymbolFlags.Alias ? checker.getAliasedSymbol(annotated) : annotated;
      const declarationsInOrder = /* @__PURE__ */ new Set([
        annotation,
        declaration?.declarations?.find(ts2.isTypeAliasDeclaration)?.type,
        type.aliasSymbol?.declarations?.find(ts2.isTypeAliasDeclaration)?.type
      ]);
      for (const ordered of declarationsInOrder) {
        if (!ordered || !ts2.isUnionTypeNode(ordered)) continue;
        const ranks = /* @__PURE__ */ new Map();
        const declarations = /* @__PURE__ */ new Map();
        for (const term of ordered.types) {
          const resolved = checker.getTypeFromTypeNode(term);
          for (const member of resolved.isUnion() ? resolved.types : [resolved]) {
            if (ranks.has(member)) continue;
            const rank = ranks.size;
            ranks.set(member, rank);
            for (const decl of member.getSymbol()?.declarations ?? []) if (!declarations.has(decl)) declarations.set(decl, rank);
          }
        }
        const ranked = members.map((member) => ({ member, rank: ranks.get(member) ?? member.getSymbol()?.declarations?.map((decl) => declarations.get(decl)).find((rank) => rank !== void 0) }));
        if (ranked.every((item) => item.rank !== void 0) && new Set(ranked.map((item) => item.rank)).size === members.length) {
          const byDeclaration = ranked.sort((a, b) => a.rank - b.rank).map((item) => item.member);
          return byDeclaration.flatMap((member) => variants.get(member) ?? []);
        }
      }
      const sites = members.map((member) => ({ member, site: member.getSymbol()?.declarations?.[0] }));
      if (sites.every(({ site }) => site && site.getSourceFile() === location.getSourceFile()) && new Set(sites.map(({ site }) => site?.pos)).size === members.length) {
        return sites.sort((a, b) => a.site.pos - b.site.pos).flatMap(({ member }) => variants.get(member) ?? []);
      }
    }
    return values.map((value2) => [valueKey(value2.text), value2]).sort(([a, left], [b, right]) => compareText(a, b) || compareText(left.text, right.text)).map(([, value2]) => value2);
  }
  if (type.isStringLiteral()) return [value(JSON.stringify(type.value))];
  if (type.isNumberLiteral()) return [value(String(type.value))];
  if (type.flags & ts2.TypeFlags.BooleanLiteral) return [value(checker.typeToString(type))];
  if (type.flags & ts2.TypeFlags.Boolean) return [value("true"), value("false")];
  if (type.flags & ts2.TypeFlags.String) return [value('""'), value('"xyzzy"')];
  if (type.flags & ts2.TypeFlags.Number) return [value("0"), value("1"), value("-1")];
  if (type.flags & ts2.TypeFlags.BigInt) return [value("0n"), value("1n")];
  if (type.flags & ts2.TypeFlags.Null) return [value("null")];
  if (type.flags & (ts2.TypeFlags.Unknown | ts2.TypeFlags.Any)) return [value("undefined")];
  if (type.flags & (ts2.TypeFlags.Undefined | ts2.TypeFlags.Void)) return [value("undefined")];
  if (checker.isTupleType(type)) {
    const elements = checker.getTypeArguments(type).map((t) => descend(t)[0]);
    return elements.every((v) => v !== void 0) ? [value(`[${elements.map((v) => v.text).join(", ")}]`)] : [];
  }
  if (checker.isArrayType(type) || checker.isArrayLikeType(type)) {
    const element = checker.getIndexTypeOfType(type, ts2.IndexKind.Number);
    const elements = element ? descend(element) : [];
    return [value("[]"), ...elements.map((v) => ({ text: `[${v.text}]`, synthetic: v.synthetic }))];
  }
  if ((type.flags & ts2.TypeFlags.Object || type.isIntersection()) && !type.getCallSignatures().length && !type.getConstructSignatures().length) {
    const fields = [];
    for (const prop of [...type.getProperties()].sort((a, b) => compareText(a.name, b.name))) {
      if (prop.flags & ts2.SymbolFlags.Optional) continue;
      if (!/^[$\w]+$/.test(prop.name)) return [];
      const values = descend(checker.getTypeOfSymbolAtLocation(prop, location));
      if (!values.length) return [];
      fields.push({ name: prop.name, values });
    }
    const literalFields = fields.filter((field) => {
      const prop = type.getProperty(field.name);
      if (!prop) return false;
      const t = checker.getTypeOfSymbolAtLocation(prop, location);
      return (t.isUnion() ? t.types : [t]).every((member) => member.isLiteral() || !!(member.flags & ts2.TypeFlags.BooleanLiteral));
    });
    const render = (changed, replacement) => {
      const parts = [];
      let bytes = 6;
      for (const field of fields) {
        const v = (field === changed ? replacement : field.values[0]).text;
        const part = `${JSON.stringify(field.name)}: ${literalFields.includes(field) ? `(${v} as const)` : v}`;
        bytes += new TextEncoder().encode(part).byteLength + (parts.length ? 2 : 0);
        if (bytes > 2048) {
          issues.add("synthesized value exceeds 2048 bytes");
          return void 0;
        }
        parts.push(part);
      }
      return value(`({ ${parts.join(", ")} })`);
    };
    const first = render();
    if (!first) return [];
    const anonymous = !type.aliasSymbol && (!type.getSymbol() || ["__type", "__object"].includes(type.getSymbol().name));
    return [first, ...anonymous ? literalFields.flatMap((field) => field.values.slice(1).map((v) => render(field, v))).filter((value2) => value2 !== void 0) : []];
  }
  return [];
}

// packages/engine/src/index.ts
var MutantSourceLive = Layer.effect(
  MutantSource,
  Effect2.sync(() => makeMutantSource(makeTypeScriptOracle()))
);
var mutationSite = ({ file, functionName: functionName2, genre, span }) => ({ file, functionName: functionName2, genre, line: span.start.line });
function makeMutantSource(oracle) {
  const discover = (config) => Effect2.try({
    try: () => {
      const discovered = oracle.discover(config);
      const notMutated = [...discovered.notMutated];
      const mutants = [];
      const byId = /* @__PURE__ */ new Map();
      const failed = /* @__PURE__ */ new Set();
      const generatedFunctions = discovered.functions.map((fn13) => {
        try {
          const iterator = generateFunction(fn13);
          const generated = [];
          let step = iterator.next();
          while (!step.done) {
            generated.push(step.value);
            step = iterator.next();
          }
          if (step.value) {
            failed.add(fn13);
            notMutated.push({ file: fn13.file, functionName: fn13.name, span: fn13.span, reason: step.value });
            return { fn: fn13, generated: [] };
          }
          return { fn: fn13, generated };
        } catch (error4) {
          failed.add(fn13);
          notMutated.push({
            file: fn13.file,
            functionName: fn13.name,
            span: fn13.span,
            reason: `analysis failed: ${error4 instanceof Error ? error4.message : String(error4)}`
          });
          return { fn: fn13, generated: [] };
        }
      });
      for (const { fn: fn13, generated } of generatedFunctions) {
        if (failed.has(fn13)) continue;
        {
          const reasons = [...fn13.notices ?? []];
          if (!generated.length && !reasons.length) reasons.push(fn13.skipReason ?? `return not synthesizable (type ${fn13.displayReturnType})`);
          const innerMutated = !generated.length && generatedFunctions.some(({ fn: inner, generated: generated2 }) => inner.file === fn13.file && inner.startOffset > fn13.startOffset && inner.endOffset < fn13.endOffset && generated2.length > 0);
          if (innerMutated && !generated.length) {
            for (let i = 0; i < reasons.length; i++) if (reasons[i].startsWith("return not synthesizable")) reasons[i] += "; inner functions mutated";
          }
          if (reasons.length) notMutated.push({ file: fn13.file, functionName: fn13.name, span: fn13.span, reason: [...new Set(reasons)].join("; ") });
        }
        for (const mutant of generated) {
          const previous = byId.get(mutant.id);
          if (previous) throw new DuplicateMutantId({ id: mutant.id, first: mutationSite(previous), second: mutationSite(mutant) });
          byId.set(mutant.id, mutant);
          mutants.push(mutant);
        }
      }
      return { mutants, notMutated: [...new Map(notMutated.map((item) => [JSON.stringify(item), item])).values()] };
    },
    catch: (error4) => {
      if (Schema4.is(ProgramLoadError)(error4) || Schema4.is(DuplicateMutantId)(error4)) return error4;
      throw error4;
    }
  });
  return {
    ...oracle.typescriptVersion === void 0 ? {} : { typescriptVersion: oracle.typescriptVersion },
    notMutated: (config) => discover(config).pipe(Effect2.map((result5) => result5.notMutated)),
    generate: (config) => Stream.unwrap(discover(config).pipe(Effect2.map((result5) => Stream.fromIterable(result5.mutants)))),
    checkViable: (mutant) => Effect2.sync(() => {
      try {
        return oracle.checkViable(mutant);
      } catch (error4) {
        return { viable: false, diagnostics: [], analysisFailed: {
          file: mutant.file,
          functionName: mutant.functionName,
          span: mutant.span,
          reason: `analysis failed: ${error4 instanceof Error ? error4.message : String(error4)}`
        } };
      }
    })
  };
}

// packages/runner/src/Scratch.ts
import * as Effect3 from "effect/Effect";
import * as Console from "effect/Console";
import * as FileSystem from "effect/FileSystem";
import * as Layer2 from "effect/Layer";
import * as Path3 from "effect/Path";
import * as ChildProcess from "effect/process/ChildProcess";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as Stream2 from "effect/Stream";
import * as Schema5 from "effect/Schema";

// packages/runner/src/Poison.ts
function prologueEnd(source) {
  let position = source.charCodeAt(0) === 65279 ? 1 : 0;
  if (source.startsWith("#!", position)) {
    const newline = source.indexOf("\n", position);
    position = newline < 0 ? source.length : newline + 1;
  }
  const trivia = (from) => {
    let at = from;
    while (at < source.length) {
      if (/\s/.test(source[at])) {
        at++;
        continue;
      }
      if (source.startsWith("//", at)) {
        const end = source.indexOf("\n", at);
        at = end < 0 ? source.length : end + 1;
        continue;
      }
      if (source.startsWith("/*", at)) {
        const end = source.indexOf("*/", at + 2);
        at = end < 0 ? source.length : end + 2;
        continue;
      }
      break;
    }
    return at;
  };
  while (position < source.length) {
    const start = trivia(position);
    const quote = source[start];
    if (quote !== '"' && quote !== "'") break;
    let end = start + 1;
    while (end < source.length && source[end] !== quote) end += source[end] === "\\" ? 2 : 1;
    if (end >= source.length) break;
    end++;
    const next = trivia(end);
    if (source[next] === ";") {
      position = next + 1;
      continue;
    }
    const continuation = /^(?:[([.`+*/%<>=!?:&,|^~\-]|in\b|instanceof\b)/.test(source.slice(next));
    if (next === source.length || !continuation && /[\r\n]/.test(source.slice(end, next))) {
      position = next;
      continue;
    }
    break;
  }
  return position;
}
function poisonInsertion(source, signal, token) {
  return { offset: prologueEnd(source), text: `
try { globalThis.process.getBuiltinModule("node:fs").writeFileSync(${JSON.stringify(signal)}, ${JSON.stringify(token)}); }
catch { console.error(${JSON.stringify(token)}); }
try { globalThis[globalThis.Symbol.for(${JSON.stringify(token)})] = true; } catch {}
throw new Error(${JSON.stringify(token)});
` };
}

// packages/runner/src/Scratch.ts
var ScratchLive = Layer2.effect(Scratch, Effect3.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path3.Path;
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const failure = (operation, location, error4) => new ScratchError({ operation, path: location, message: error4.message });
  const skipVanished = (from, to) => (effect5) => effect5.pipe(Effect3.catch((error4) => {
    if (error4._tag !== "PlatformError" || error4.reason._tag !== "NotFound") return Effect3.fail(error4);
    return Effect3.gen(function* () {
      const entry = yield* fs.lstat(from).pipe(Effect3.result);
      if (entry._tag === "Success") {
        if (entry.success.type !== "SymbolicLink") return yield* Effect3.fail(error4);
        const target = yield* fs.stat(from).pipe(Effect3.result);
        if (target._tag === "Success") return yield* Effect3.fail(error4);
        if (target.failure.reason._tag !== "NotFound") return yield* Effect3.fail(target.failure);
        yield* Console.warn(`Warning: scratch copy skipped a dangling symlink: ${from}`);
      } else if (entry.failure.reason._tag !== "NotFound") return yield* Effect3.fail(entry.failure);
      yield* fs.remove(to, { recursive: true, force: true });
      yield* Effect3.logDebug("Scratch copy skipped a vanished source", { source: from });
    });
  }));
  const discover = Effect3.fn("Scratch.discover")(function* (root) {
    let source = path.resolve(root);
    let copyRoot = source;
    let ancestor = source;
    while (true) {
      if ((yield* fs.exists(path.join(ancestor, "pnpm-workspace.yaml"))) || (yield* fs.exists(path.join(ancestor, ".git")))) {
        copyRoot = ancestor;
        break;
      }
      const parent = path.dirname(ancestor);
      if (parent === ancestor) break;
      ancestor = parent;
    }
    const git2 = (args, cwd = source) => Effect3.scoped(Effect3.gen(function* () {
      const env = { ...process.env };
      for (const key of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE"]) delete env[key];
      const child = yield* spawner.spawn(ChildProcess.make("git", ["-C", cwd, ...args], { stdin: "ignore", env, extendEnv: false }));
      const [code, output] = yield* Effect3.all([child.exitCode, child.stdout.pipe(Stream2.decodeText(), Stream2.mkString), child.stderr.pipe(Stream2.runDrain)], { concurrency: "unbounded" });
      return { code, output };
    }));
    let gitAncestor = source;
    let inRepository = false;
    while (true) {
      if (yield* fs.exists(path.join(gitAncestor, ".git"))) {
        inRepository = true;
        break;
      }
      const parent = path.dirname(gitAncestor);
      if (parent === gitAncestor) break;
      gitAncestor = parent;
    }
    let selected;
    let directories;
    const linked = /* @__PURE__ */ new Set();
    const unreadable = /* @__PURE__ */ new Set();
    const ignoredRoots = /* @__PURE__ */ new Set();
    const pruneUnreadable = (location) => Effect3.gen(function* () {
      unreadable.add(location);
      yield* Console.warn(`Warning: scratch copy skipped an unreadable ignored tree: ${location}`);
    });
    const originalSource = source;
    const originalCopyRoot = copyRoot;
    if (inRepository) yield* Effect3.gen(function* () {
      const repository = yield* git2(["rev-parse", "--show-toplevel"]);
      if (repository.code !== 0) return yield* new ScratchError({ operation: "git rev-parse", path: source, message: `Git exited ${repository.code}` });
      source = yield* fs.realPath(source);
      copyRoot = path.resolve(repository.output.trim());
      const files = yield* git2(["ls-files", "--cached", "--others", "--exclude-standard", "--full-name", "-z"], copyRoot).pipe(Effect3.mapError((error4) => failure("git", source, error4)));
      if (files.code !== 0) return yield* Effect3.fail(new ScratchError({ operation: "git ls-files", path: source, message: `Git exited ${files.code}` }));
      selected = new Set(files.output.split("\0").filter(Boolean).map((file) => path.resolve(copyRoot, file)));
      const ignored = yield* git2(["ls-files", "--others", "--ignored", "--exclude-standard", "--directory", "-z"], copyRoot);
      if (ignored.code !== 0) return yield* new ScratchError({ operation: "git ls-files", path: source, message: `Git exited ${ignored.code}` });
      const independent = (dir) => Effect3.gen(function* () {
        if ((yield* fs.exists(path.join(dir, ".git"))) || (yield* fs.exists(path.join(dir, "node_modules")))) return true;
        for (const name of yield* fs.readDirectory(dir)) {
          const child = path.join(dir, name);
          const info = yield* fs.lstat(child).pipe(Effect3.result);
          if (info._tag === "Failure") {
            if (info.failure.reason._tag === "PermissionDenied") {
              yield* pruneUnreadable(child);
              continue;
            }
            return yield* info.failure;
          }
          if (info.success.type === "Directory" && (yield* independent(child))) return true;
        }
        return false;
      }).pipe(Effect3.catch((error4) => error4.reason._tag === "PermissionDenied" ? pruneUnreadable(dir).pipe(Effect3.as(false)) : Effect3.fail(error4)));
      for (const file of ignored.output.split("\0").filter(Boolean)) {
        const target = path.resolve(copyRoot, file);
        if (path.relative(copyRoot, target).split(path.sep).some((part) => ["node_modules", ".git", "mutants.out", ".agent_sources", ".agent-sources", ".brain", ".pi", ".rift"].includes(part))) continue;
        ignoredRoots.add(target);
        const info = yield* fs.lstat(target).pipe(Effect3.result);
        if (info._tag === "Failure") {
          if (info.failure.reason._tag === "NotFound") continue;
          if (info.failure.reason._tag === "PermissionDenied") {
            yield* pruneUnreadable(target);
            continue;
          }
          return yield* info.failure;
        }
        if (info.success.type !== "Directory") {
          selected.add(target);
          continue;
        }
        if (yield* independent(target)) linked.add(target);
        else selected.add(target);
      }
      const PackageEntries = Schema5.fromJsonString(Schema5.Struct({
        exports: Schema5.optional(Schema5.Unknown),
        imports: Schema5.optional(Schema5.Unknown),
        main: Schema5.optional(Schema5.String),
        module: Schema5.optional(Schema5.String),
        types: Schema5.optional(Schema5.String)
      }));
      const targets = (entry) => typeof entry === "string" ? [entry] : Array.isArray(entry) ? entry.flatMap(targets) : entry !== null && typeof entry === "object" ? Object.values(entry).flatMap(targets) : [];
      for (const file of [...selected]) {
        if (path.basename(file) !== "package.json" || !(yield* fs.exists(file))) continue;
        const decoded = yield* Schema5.decodeEffect(PackageEntries)(yield* fs.readFileString(file)).pipe(Effect3.result);
        if (decoded._tag === "Failure") {
          yield* Console.warn(`Warning: cannot inspect package entry points for scratch copying: ${file}`);
          continue;
        }
        const pkg = decoded.success;
        const root2 = path.dirname(file);
        const entries = [...targets(pkg.exports), ...targets(pkg.imports)].filter((entry) => entry.startsWith("./"));
        entries.push(...[pkg.main, pkg.module, pkg.types].filter((entry) => entry !== void 0));
        for (const entry of entries) {
          const relative2 = path.relative(root2, path.resolve(root2, entry));
          if (!relative2 || relative2 === ".." || relative2.startsWith(`..${path.sep}`) || path.isAbsolute(relative2)) continue;
          const first = relative2.split(path.sep)[0];
          if (!["node_modules", ".git"].includes(first)) selected.add(path.join(root2, first));
        }
      }
      directories = /* @__PURE__ */ new Set([copyRoot]);
      for (const file of [...selected, ...linked]) {
        let parent = path.dirname(file);
        while (parent !== copyRoot && parent !== path.dirname(parent)) {
          directories.add(parent);
          parent = path.dirname(parent);
        }
      }
    }).pipe(Effect3.catch((error4) => Effect3.gen(function* () {
      yield* Console.warn(`Warning: Git scratch discovery failed; using recursive copy: ${error4.message}`);
      source = originalSource;
      copyRoot = originalCopyRoot;
      selected = void 0;
      directories = void 0;
      linked.clear();
      unreadable.clear();
      ignoredRoots.clear();
    })));
    const linkedRoots = () => [...linked].filter((root2) => !selected?.has(root2) && !unreadable.has(root2)).map((root2) => path.relative(source, root2)).filter((root2) => root2 !== ".." && !root2.startsWith(`..${path.sep}`) && !path.isAbsolute(root2));
    return { source, copyRoot, selected, directories, linked, unreadable, ignoredRoots, pruneUnreadable, linkedRoots };
  }, (effect5, root) => effect5.pipe(Effect3.mapError((error4) => failure("discover", root, error4))));
  return Scratch.of({
    inspect: Effect3.fn("Scratch.inspect")(function* (root) {
      return (yield* discover(root)).linkedRoots();
    }),
    acquire: Effect3.fn("Scratch.acquire")(function* (root) {
      const plan = yield* discover(root);
      const { source, copyRoot, selected, directories, linked, unreadable, ignoredRoots, pruneUnreadable } = plan;
      const skipUnreadable = (from, to, enabled) => (effect5) => effect5.pipe(Effect3.catch((error4) => enabled && error4._tag === "PlatformError" && error4.reason._tag === "PermissionDenied" && error4.reason.pathOrDescriptor === from && ["access", "realPath", "stat", "lstat", "readDirectory"].includes(error4.reason.method) ? pruneUnreadable(from).pipe(Effect3.andThen(fs.remove(to, { recursive: true, force: true }))) : Effect3.fail(error4)));
      const temp = yield* Effect3.acquireRelease(
        fs.makeTempDirectory({ prefix: "mutant-cafe-" }).pipe(
          Effect3.mapError((error4) => failure("create", source, error4))
        ),
        (dir2) => fs.remove(dir2, { recursive: true, force: true }).pipe(Effect3.interruptible, Effect3.timeout(3e4), Effect3.catch((error4) => Console.warn(`Warning: scratch removal did not complete within its cleanup budget: ${error4.message}`, { path: dir2 })))
      );
      const copy = (from, to, ancestors, filter = true, ignored = false) => Effect3.gen(function* () {
        if (unreadable.has(from)) return;
        if (linked.has(from) && !selected?.has(from)) {
          yield* fs.symlink(from, to);
          return;
        }
        const real = yield* fs.realPath(from);
        const info = yield* fs.stat(from);
        if (info.type === "Directory") {
          if (ancestors.includes(real)) {
            return yield* Effect3.fail(new ScratchError({ operation: "copy", path: from, message: "Cyclic directory symlink" }));
          }
          yield* fs.makeDirectory(to, { recursive: true });
          const entries = yield* fs.readDirectory(from);
          for (const entry of entries) {
            if ([".git", "mutants.out", ".agent_sources", ".agent-sources", ".brain", ".pi", ".rift"].includes(entry)) continue;
            const src = path.join(from, entry);
            const dest = path.join(to, entry);
            const filterChildren = filter && !selected?.has(from);
            if (filterChildren && selected && directories && !selected.has(src) && !directories.has(src) && !linked.has(src) && entry !== "node_modules") continue;
            if (entry === "node_modules") {
              const linkDependencies = (from2, to2, ignored2) => Effect3.gen(function* () {
                yield* fs.makeDirectory(to2, { recursive: true });
                for (const name of yield* fs.readDirectory(from2)) {
                  if ([".vite", ".vite-temp", ".vitest", ".cache"].includes(name)) continue;
                  const dependency = path.join(from2, name);
                  const destination = path.join(to2, name);
                  yield* Effect3.gen(function* () {
                    if (name.startsWith("@")) {
                      yield* linkDependencies(dependency, destination, ignored2);
                      return;
                    }
                    const realDependency = yield* fs.realPath(dependency);
                    const rel = path.relative(copyRoot, realDependency);
                    const inside = rel !== ".." && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel) && !rel.split(path.sep).includes("node_modules") && (!selected || selected.has(realDependency) || directories?.has(realDependency));
                    yield* fs.symlink(inside ? path.join(temp, rel) : realDependency, destination);
                  }).pipe(skipVanished(dependency, destination), skipUnreadable(dependency, destination, ignored2));
                }
              });
              yield* linkDependencies(src, dest, ignored || ignoredRoots.has(from)).pipe(skipVanished(src, dest), skipUnreadable(src, dest, ignored || ignoredRoots.has(from)));
            } else {
              yield* copy(src, dest, [...ancestors, real], filterChildren, ignored || ignoredRoots.has(from));
            }
          }
        } else if (info.type === "File") {
          if (ignored || ignoredRoots.has(from)) yield* fs.access(from, { readable: true });
          yield* fs.copyFile(from, to);
        }
      }).pipe(skipVanished(from, to), skipUnreadable(from, to, ignored || ignoredRoots.has(from)), Effect3.mapError((error4) => failure("copy", from, error4)));
      yield* copy(copyRoot, temp, []);
      const packageRoot = yield* fs.realPath(path.join(temp, path.relative(copyRoot, source))).pipe(
        Effect3.mapError((error4) => failure("resolve", source, error4))
      );
      const packageRelative = path.relative(yield* fs.realPath(temp), packageRoot);
      if (packageRelative === ".." || packageRelative.startsWith(`..${path.sep}`) || path.isAbsolute(packageRelative)) {
        return yield* new ScratchError({ operation: "resolve", path: source, message: "Requested package is inside a linked ignored tree; refusing to mutate the original checkout. Choose an editable source package outside that tree." });
      }
      const originals = /* @__PURE__ */ new Map();
      const target = (mutant) => Effect3.gen(function* () {
        const relative2 = path.isAbsolute(mutant.file) ? path.relative(source, mutant.file) : mutant.file;
        const location = path.resolve(packageRoot, relative2);
        const rel = path.relative(packageRoot, location);
        if (rel === "" || rel === ".." || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel) || rel.split(path.sep).includes("node_modules")) {
          return yield* Effect3.fail(new ScratchError({ operation: "resolve", path: mutant.file, message: "Mutant file must be inside the copied source tree" }));
        }
        const real = yield* fs.realPath(location).pipe(Effect3.mapError((error4) => failure("resolve", location, error4)));
        const realRelative = path.relative(packageRoot, real);
        if (realRelative === ".." || realRelative.startsWith(`..${path.sep}`) || path.isAbsolute(realRelative)) {
          return yield* Effect3.fail(new ScratchError({ operation: "resolve", path: mutant.file, message: "Mutant file resolves outside the scratch package" }));
        }
        return location;
      });
      const dir = {
        path: packageRoot,
        linkedRoots: plan.linkedRoots(),
        apply: Effect3.fn("Scratch.apply")(function* (mutant) {
          const location = yield* target(mutant);
          const bytes = yield* fs.readFile(location);
          originals.set(location, bytes);
          const original = new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);
          const { startOffset, endOffset, text } = mutant.replacement;
          if (startOffset < 0 || endOffset < startOffset || endOffset > original.length) {
            return yield* Effect3.fail(new ScratchError({ operation: "apply", path: location, message: "Replacement offsets are outside the file" }));
          }
          yield* fs.writeFileString(location, original.slice(0, startOffset) + text + original.slice(endOffset));
        }, (effect5, mutant) => effect5.pipe(Effect3.mapError((error4) => failure("apply", mutant.file, error4)))),
        poison: Effect3.fn("Scratch.poison")(function* (mutant, signal, token) {
          const location = yield* target(mutant);
          const bytes = yield* fs.readFile(location).pipe(Effect3.mapError((error4) => failure("probe", location, error4)));
          const original = new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);
          const insertion = poisonInsertion(original, signal, token);
          yield* dir.apply({ ...mutant, replacement: { startOffset: insertion.offset, endOffset: insertion.offset, text: insertion.text } });
        }),
        revert: Effect3.fn("Scratch.revert")(function* (mutant) {
          const location = yield* target(mutant);
          const bytes = originals.get(location);
          if (bytes !== void 0) {
            yield* fs.writeFile(location, bytes);
            originals.delete(location);
          }
        }, (effect5, mutant) => effect5.pipe(Effect3.mapError((error4) => failure("revert", mutant.file, error4))))
      };
      return dir;
    }, (effect5, root) => effect5.pipe(Effect3.mapError((error4) => error4._tag === "ScratchError" ? error4 : failure("acquire", root, error4))))
  });
}));

// packages/runner/src/TestRunner.ts
import * as Clock5 from "effect/Clock";
import * as Console5 from "effect/Console";

// packages/runner/src/Preflight.ts
import * as Effect5 from "effect/Effect";
import * as Clock2 from "effect/Clock";
import * as Schema7 from "effect/Schema";
import * as ChildProcess2 from "effect/process/ChildProcess";
import * as ChildProcessSpawner3 from "effect/process/ChildProcessSpawner";

// packages/runner/src/ProcessTree.ts
import { createEffectActor, createEffectLogic, join, send, setupEffect } from "@xstate/effect";
import { types } from "xstate";

// packages/runner/src/ProcessTrace.ts
var processTraceSource = String.raw`
import { appendFileSync as appendProcessTrace } from "node:fs";
const traceProcess = (stage, details = {}) => {
  const destination = process.env.MUTANT_CAFE_PROCESS_TRACE;
  if (destination) try {
    appendProcessTrace(destination, JSON.stringify({ at: Date.now(), pid: process.pid, ppid: process.ppid, stage, ...details }) + "\n");
  } catch { /* Diagnostics cannot determine a verdict or prevent cleanup. */ }
};
`;

// packages/runner/src/RuntimeArgs.ts
import { isAbsolute, resolve as resolve2 } from "node:path";
import { pathToFileURL } from "node:url";
var isPath = (value) => isAbsolute(value) || /^\.{1,2}([/\\]|$)/.test(value);
function runtimeArgs(argv, cwd, bun) {
  const args = [];
  const dropped = [];
  for (let index = 0; index < argv.length; index++) {
    const raw = argv[index];
    const attached = /^(-[Crep])(?:=)?(.+)$/.exec(raw);
    const equals = raw.indexOf("=");
    const key = attached?.[1] ?? (equals < 0 ? raw : raw.slice(0, equals));
    const inline = attached?.[2] ?? (equals < 0 ? void 0 : raw.slice(equals + 1));
    if (["-e", "--eval", "-p", "--print", "-i", "--interactive", "-c", "--check"].includes(key)) {
      dropped.push(key);
      break;
    }
    if (/^--(?:inspect|test|watch)(?:-|$)/.test(key)) {
      dropped.push(key);
      continue;
    }
    const condition = key === "--conditions" || key === "-C";
    const preload = key === "--require" || key === "-r" || key === "--import" || bun && key === "--preload";
    const loader = !bun && (key === "--loader" || key === "--experimental-loader");
    if (!bun && key === "--experimental-import-meta-resolve") {
      if (inline === void 0) args.push(key);
      continue;
    }
    if (!condition && !preload && !loader) continue;
    const value = inline ?? argv[index + 1];
    if (!value || inline === void 0 && value.startsWith("-")) continue;
    if (inline === void 0) index++;
    if (condition) {
      args.push(`--conditions=${value}`);
      continue;
    }
    const option = bun ? "--preload" : loader ? "--experimental-loader" : key === "--import" ? key : "--require";
    const location = !isPath(value) ? value : option === "--import" || loader ? pathToFileURL(resolve2(cwd, value)).href : resolve2(cwd, value);
    args.push(`${option}=${location}`);
  }
  return { args, dropped };
}

// packages/runner/src/ProcessTree.ts
import * as Console2 from "effect/Console";
import * as Clock from "effect/Clock";
import * as Context2 from "effect/Context";
import * as Effect4 from "effect/Effect";
import * as FileSystem3 from "effect/FileSystem";
import * as Result from "effect/Result";
import * as Schema6 from "effect/Schema";
import * as Semaphore from "effect/Semaphore";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { randomUUID } from "node:crypto";
import { pathToFileURL as pathToFileURL2 } from "node:url";
var execute = promisify(execFile);
var liveLedgers = /* @__PURE__ */ new Set();
var warnedRuntimeFlags = /* @__PURE__ */ new Set();
var ProcessInspector = Context2.Reference("mutant.cafe/ProcessInspector", { defaultValue: () => ({ inspect: (args) => Effect4.tryPromise({
  try: (signal) => execute("/bin/ps", [...args], { signal, encoding: "utf8", maxBuffer: 32 * 1024 * 1024, timeout: 2e3, env: { PATH: process.env.PATH, LC_ALL: "C", TZ: "UTC" } }),
  catch: () => new TestSpawnError({ command: ["ps"], message: "Cannot inspect owned test processes" })
}) }) });
var PartialCwd = Schema6.Struct({ code: Schema6.Literal(1), stdout: Schema6.String, signal: Schema6.optional(Schema6.Null), killed: Schema6.optional(Schema6.Literal(false)) });
var inspectScratchCwd = (pids, probe2 = {
  live: (pid) => {
    if (pid <= 0) return false;
    try {
      process.kill(pid, 0);
      return true;
    } catch {
      return false;
    }
  },
  read: (pids2, signal) => execute("/usr/sbin/lsof", ["-b", "-w", "-n", "-P", "-a", "-d", "cwd", "-p", pids2.join(","), "-Fpn"], { signal, encoding: "utf8", timeout: 2e3, maxBuffer: 32 * 1024 * 1024, env: { PATH: process.env.PATH, LC_ALL: "C" } })
}) => Effect4.tryPromise({
  // @effect-diagnostics-next-line asyncFunction:off -- Native execFile adapter preserves partial stdout while Effect supplies cancellation.
  try: async (signal) => {
    const live2 = pids.filter(probe2.live);
    if (!live2.length) return { stdout: "" };
    try {
      return await probe2.read(live2, signal);
    } catch (error4) {
      const partial = Schema6.decodeUnknownOption(PartialCwd)(error4);
      if (partial._tag === "Some") return { stdout: partial.value.stdout };
      throw error4;
    }
  },
  catch: () => new TestSpawnError({ command: ["lsof"], message: "Cannot inspect scratch working directories" })
});
var tokenKey = "MUTANT_CAFE_PROCESS_TOKEN";
var ledgerKey = "MUTANT_CAFE_PROCESS_LEDGER";
var preloadKey = "MUTANT_CAFE_PROCESS_PRELOAD";
var preloadSource = `import cp from "node:child_process";
${processTraceSource}
import { appendFileSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
const nativeExec = Symbol.for("mutant.cafe.nativeExecFile");
const inspect = cp[nativeExec] ?? (cp[nativeExec] = cp.execFile);
const ledger = process.env.${ledgerKey};
const token = process.env.${tokenKey};
const preload = process.env.${preloadKey};
traceProcess("preload-start");
// Async native inspection plus an independent timer: execFileSync's timeout
// still waits for a kernel-blocked helper to exit, freezing the Node thread.
const record = pid => new Promise(resolve => {
  if (!pid || !ledger) return resolve();
  const began = performance.now();
  const phase = process.env.MUTANT_CAFE_PROCESS_PHASE;
  let settled = false; let child;
  const done = (stage, started = "") => {
    if (settled) return;
    settled = true; clearTimeout(timer);
    if (started) try { appendFileSync(ledger, JSON.stringify({ pid, birth: started, phase }) + "\\n"); } catch {}
    traceProcess(stage, { targetPid: pid, elapsedMs: performance.now() - began });
    resolve();
  };
  const timer = setTimeout(() => {
    done("ps-record-timeout");
    try { child?.kill("SIGKILL"); } catch {}
    child?.stdout?.destroy(); child?.stderr?.destroy(); child?.unref();
  }, 1000);
  traceProcess("ps-record-start", { targetPid: pid });
  try {
    child = inspect("/bin/ps", ["-p", String(pid), "-o", "lstart="], { encoding: "utf8", timeout: 1000, killSignal: "SIGKILL", env: { LC_ALL: "C", TZ: "UTC" } }, (error, stdout) => done(error ? "ps-record-failed" : "ps-record-done", error ? "" : stdout.trim()));
  } catch { done("ps-record-failed"); }
});
if (ledger && token && preload) {
// Await only our own birth before user code can busy-loop. Child-spawn records
// are asynchronous; implicit Node children also record themselves here.
await record(process.pid);
traceProcess("preload-ready");
const environment = node => {
  const env = { ...process.env };
  const ownImport = "--import=" + preload;
  const original = (env.NODE_OPTIONS || "").replaceAll(ownImport, "").trim();
  if ((node || process.versions.bun !== undefined) && env.${ledgerKey} === ledger && env.${tokenKey} === token) env.NODE_OPTIONS = (original + " " + ownImport).trim();
  else if (original) env.NODE_OPTIONS = original;
  else delete env.NODE_OPTIONS;
  return env;
};
const options = (value, node) => value?.env !== undefined ? value : ({ ...value, env: environment(node) });
for (const name of ["spawn", "fork", "execFile", "exec"]) {
  const original = cp[name];
  const wrapped = function (...args) {
    const index = name === "exec" ? 1 : Array.isArray(args[1]) || (args[1] === undefined && args.length > 2) ? 2 : 1;
    const value = typeof args[index] === "object" && args[index] !== null ? args[index] : undefined;
    const node = name === "fork" ? (value?.execPath || process.execPath) === process.execPath : args[0] === process.execPath;
    if (typeof args[index] === "function") args.splice(index, 0, options(undefined, node));
    else args[index] = options(value, node);
    traceProcess("spawn-start", { method: name, node });
    const child = original.apply(this, args);
    traceProcess("spawn-return", { method: name, childPid: child.pid, node });
    child.once("spawn", () => traceProcess("spawn", { method: name, childPid: child.pid, node }));
    // Exact birth inspection cannot block spawn: a minimal-env child can be
    // orphaned before this async callback if its parent exits immediately.
    // Without a birth row, surviving PPID edge or label, it stays warning-only
    // (cwd/argv backstop). A PID plus approximate spawn time is not reuse proof.
    void record(child.pid);
    return child;
  };
  const custom = Symbol.for("nodejs.util.promisify.custom");
  const descriptors = Object.getOwnPropertyDescriptors(original);
  delete descriptors[custom];
  Object.defineProperties(wrapped, descriptors);
  if (name === "exec" || name === "execFile") Object.defineProperty(wrapped, custom, { value: (...args) => {
    let child;
    const promise = new Promise((resolve, reject) => {
      child = wrapped(...args, (error, stdout, stderr) => {
        if (error) { error.stdout = stdout; error.stderr = stderr; reject(error); }
        else resolve({ stdout, stderr });
      });
    });
    promise.child = child;
    return promise;
  } });
  cp[name] = wrapped;
}
syncBuiltinESMExports();
}
`;
var Record2 = Schema6.Struct({ pid: Schema6.Int, birth: Schema6.String });
var acquireProcessTree = Effect4.fn("ProcessTree.acquire")(function* (scratch, onBackstop, processesSince) {
  const fs = yield* FileSystem3.FileSystem;
  const bun = process.versions.bun !== void 0;
  const inherited = runtimeArgs(process.execArgv, process.cwd(), bun);
  const launchArgs = (script2) => [...bun ? ["--preload", script2] : [], ...inherited.args];
  const acquisitionError = (script2) => (error4) => new TestSpawnError({
    command: [process.execPath, ...launchArgs(script2)],
    message: `Cannot prepare process ownership: ${error4.message}`
  });
  const directory = yield* fs.makeTempDirectory({ prefix: "mutant-processes-" }).pipe(
    Effect4.mapError(acquisitionError("<unallocated ownership preload>"))
  );
  const ledger = `${directory}/pids.jsonl`;
  const script = `${directory}/register.mjs`;
  const token = yield* Effect4.sync(randomUUID);
  const url = pathToFileURL2(script).href;
  yield* fs.writeFileString(ledger, "").pipe(Effect4.mapError(acquisitionError(script)));
  yield* fs.writeFileString(script, preloadSource).pipe(Effect4.mapError(acquisitionError(script)));
  liveLedgers.add(ledger);
  const trace = (stage, details = {}) => {
    const destination = process.env.MUTANT_CAFE_PROCESS_TRACE;
    return destination ? Clock.currentTimeMillis.pipe(Effect4.flatMap((at) => fs.writeFileString(destination, JSON.stringify({ at, pid: process.pid, ppid: process.ppid, stage, ...details }) + "\n", { flag: "a" })), Effect4.timeout(100), Effect4.catch(() => Effect4.void)) : Effect4.void;
  };
  const roots = /* @__PURE__ */ new Set();
  const command = ["vitest", "process-cleanup"];
  const inspector = yield* ProcessInspector;
  let deadline = Infinity;
  let lastSnapshot;
  let ledgerRows = [];
  const verified = /* @__PURE__ */ new Map();
  let effectiveKeep = /* @__PURE__ */ new Set();
  const kill = inspector.signal ?? ((pid, signal2) => {
    process.kill(pid, signal2);
  });
  const bounded = (phase, effect5, limit = 7e3) => Effect4.suspend(() => {
    const remaining = Math.min(limit, deadline - performance.now());
    if (remaining <= 0) return Effect4.fail(new TestSpawnError({ command, message: `Cleanup deadline exceeded during ${phase}` }));
    return effect5.pipe(Effect4.interruptible, Effect4.timeout(remaining), Effect4.mapError(() => new TestSpawnError({ command, message: `Cleanup ${phase} failed or exceeded its ${Math.ceil(remaining)} ms budget` })));
  });
  const inspect = (args) => bounded("ps inspection", Effect4.gen(function* () {
    const began = performance.now();
    yield* trace("inspect-start", { operation: args[0] ?? "ps" });
    const result5 = yield* inspector.inspect(args);
    yield* trace("inspect-done", { elapsedMs: performance.now() - began });
    return result5;
  }), 2e3);
  const snapshot = Effect4.gen(function* () {
    const result5 = yield* inspect(["-A", "-ww", "-o", "pid=,ppid=,pgid=,stat=,lstart=,args="]);
    const found = /* @__PURE__ */ new Map();
    for (const line of result5.stdout.split("\n")) {
      const match2 = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+)\s+((?:Sun|Mon|Tue|Wed|Thu|Fri|Sat)\s+\w{3}\s+\d+\s+\d{2}:\d{2}:\d{2}\s+\d{4})(?:\s+(.*))?$/.exec(line);
      if (!match2) continue;
      const pid = Number(match2[1]);
      if (pid !== process.pid && !match2[4].startsWith("Z")) found.set(pid, { pid, ppid: Number(match2[2]), pgid: Number(match2[3]), state: match2[4], birth: match2[5].trim(), argv: match2[6] ?? "" });
    }
    for (const [pid, item] of verified) if (found.get(pid)?.birth !== item.birth) verified.delete(pid);
    lastSnapshot = found;
    return found;
  });
  const discover = (preserved, retained) => Effect4.gen(function* () {
    const registered = yield* fs.readFileString(ledger).pipe(Effect4.mapError(() => new TestSpawnError({ command, message: "Cannot read the test process ownership ledger" })));
    ledgerRows = registered.split("\n").flatMap((line) => {
      const parsed = Schema6.decodeOption(Schema6.fromJsonString(Record2))(line);
      return parsed._tag === "Some" ? [parsed.value] : [];
    });
    const table = yield* snapshot;
    const keep = new Set(preserved);
    const subtrees = new Set(retained.filter((item) => table.get(item.pid)?.birth === item.birth).map((item) => item.pid));
    let keepAdded;
    do {
      keepAdded = false;
      for (const item of table.values()) if (subtrees.has(item.ppid) && !subtrees.has(item.pid)) {
        subtrees.add(item.pid);
        keepAdded = true;
      }
    } while (keepAdded);
    for (const pid of subtrees) keep.add(pid);
    effectiveKeep = keep;
    const owned = /* @__PURE__ */ new Set();
    const claim = (pid) => {
      owned.add(pid);
      const item = table.get(pid);
      if (item && !keep.has(pid)) verified.set(pid, item);
    };
    const closeDescendants = () => {
      let added;
      do {
        added = false;
        for (const item of table.values()) if (owned.has(item.ppid) && !owned.has(item.pid)) {
          claim(item.pid);
          added = true;
        }
      } while (added);
    };
    const uncertain = /* @__PURE__ */ new Set();
    for (const item of ledgerRows) if (table.get(item.pid)?.birth === item.birth) claim(item.pid);
    closeDescendants();
    if (process.platform === "linux") {
      yield* Effect4.forEach([...table.keys()], (pid) => fs.readFileString(`/proc/${pid}/environ`).pipe(
        Effect4.catch(() => Effect4.succeed("")),
        Effect4.tap((environment) => Effect4.sync(() => {
          if (!owned.has(pid) && environment.split("\0").includes(`${tokenKey}=${token}`)) {
            claim(pid);
            closeDescendants();
          }
        }))
      ), { concurrency: 8, discard: true });
    } else {
      const labelled = yield* inspect(["axeww", "-o", "pid=,lstart=,command="]);
      const label = new RegExp("(?:^|\\s)" + tokenKey + "=" + token + "(?:\\s|$)");
      const rows = [...labelled.stdout.matchAll(/^\s*(\d+)\s+((?:Sun|Mon|Tue|Wed|Thu|Fri|Sat)\s+\w{3}\s+\d+\s+\d{2}:\d{2}:\d{2}\s+\d{4})\s/gm)];
      for (const [index, row] of rows.entries()) {
        const pid = Number(row[1]);
        const record = labelled.stdout.slice(row.index, rows[index + 1]?.index);
        if (owned.has(pid) || table.get(pid)?.birth !== row[2]?.trim() || !label.test(record)) continue;
        const argv = yield* inspect(["ww", "-p", String(pid), "-o", "command="]).pipe(Effect4.result);
        const environment = yield* inspect(["eww", "-p", String(pid), "-o", "command="]).pipe(Effect4.result);
        const after = yield* inspect(["ww", "-p", String(pid), "-o", "command="]).pipe(Effect4.result);
        if (Result.isFailure(argv) || Result.isFailure(environment) || Result.isFailure(after)) continue;
        const prefix = argv.success.stdout.trimEnd();
        if (prefix && prefix === after.success.stdout.trimEnd() && environment.success.stdout.startsWith(prefix + " ") && label.test(environment.success.stdout.slice(prefix.length))) uncertain.add(pid);
      }
    }
    closeDescendants();
    const unverified = [...uncertain].filter((pid) => !owned.has(pid));
    if (unverified.length && ![...owned].some((pid) => !keep.has(pid))) return yield* new TestSpawnError({ command, message: `Cannot verify test process ownership for PIDs: ${unverified.join(", ")}; not signalled` });
    if (unverified.length) yield* Console2.warn(`Warning: unverified process PIDs ${unverified.join(", ")}; not signalled. Cleaning verified descendants first.`);
    return [...owned].flatMap((pid) => table.has(pid) && !keep.has(pid) ? [table.get(pid)] : []);
  });
  const signal = (pending, value) => Effect4.gen(function* () {
    const current = yield* snapshot;
    for (const item of pending) {
      if (current.get(item.pid)?.birth !== item.birth) continue;
      yield* Effect4.sync(() => {
        try {
          if (roots.has(item.pid) && current.get(item.pid)?.pgid === item.pid) kill(-item.pid, value);
        } catch {
        }
        try {
          kill(item.pid, value);
        } catch {
        }
      });
    }
  });
  const inspectUnowned = Effect4.gen(function* () {
    if (!scratch) return;
    const table = lastSnapshot ?? (yield* snapshot);
    const registered = yield* Effect4.forEach([...liveLedgers], (path) => fs.readFileString(path).pipe(Effect4.catch(() => Effect4.succeed(""))));
    const known = new Set(registered.join("\n").split("\n").flatMap((line) => {
      const parsed = Schema6.decodeOption(Schema6.fromJsonString(Record2))(line);
      return parsed._tag === "Some" && table.get(parsed.value.pid)?.birth === parsed.value.birth ? [parsed.value.pid] : [];
    }));
    const candidates = /* @__PURE__ */ new Set();
    const since = processesSince === void 0 ? -Infinity : Math.floor(processesSince / 1e3) * 1e3;
    const possible = [...table.values()].filter((item) => !known.has(item.pid) && (processesSince === void 0 || Date.parse(item.birth + " UTC") >= since));
    for (const item of possible) if (item.argv.includes(scratch)) candidates.add(item.pid);
    if (process.platform === "linux") yield* Effect4.forEach(possible.map((item) => item.pid), (pid) => fs.readLink(`/proc/${pid}/cwd`).pipe(
      Effect4.catch(() => Effect4.succeed("")),
      Effect4.tap((cwd) => Effect4.sync(() => {
        if (cwd === scratch || cwd.startsWith(scratch + "/")) candidates.add(pid);
      }))
    ), { concurrency: 8, discard: true });
    else if (process.platform === "darwin" && possible.length) {
      const cwdStarted = performance.now();
      yield* trace("cwd-start", { candidates: possible.length });
      const cwd = yield* inspectScratchCwd(possible.map((item) => item.pid)).pipe(Effect4.catch(() => Console2.warn("Warning: cannot inspect scratch working directories; argv backstop remains active").pipe(Effect4.as({ stdout: "" }))));
      yield* trace("cwd-done", { elapsedMs: performance.now() - cwdStarted });
      let pid = 0;
      for (const row of cwd.stdout.split("\n")) {
        if (row.startsWith("p")) pid = Number(row.slice(1));
        if (row.startsWith("n") && (row.slice(1) === scratch || row.slice(1).startsWith(scratch + "/"))) candidates.add(pid);
      }
    }
    const survivors = [...candidates].filter((pid) => table.has(pid) && !known.has(pid));
    if (survivors.length) yield* Console2.warn(`Warning: unowned scratch-related process PIDs ${survivors.join(", ")} survived; not signalled because ownership is unproven`);
  }).pipe(Effect4.catch(() => Console2.warn("Warning: cannot inspect unowned scratch-related survivors; no unverified PID was signalled")));
  const warnUnowned = Effect4.gen(function* () {
    if (!scratch) return;
    const started = yield* Clock.currentTimeMillis;
    if (!lastSnapshot) return yield* Console2.warn("Warning: scratch backstop unavailable without a process snapshot; no unverified PID was signalled");
    yield* bounded("scratch backstop", inspectUnowned, 2e3).pipe(Effect4.catch((error4) => Console2.warn(`Warning: ${error4.message}; unowned PIDs were not signalled`)));
    const elapsed = Math.max(0, (yield* Clock.currentTimeMillis) - started);
    yield* Effect4.sync(() => onBackstop?.(elapsed));
  });
  const semaphore = yield* Semaphore.make(1);
  let closed;
  const sweep = (preserved, retained = []) => Effect4.scoped(Effect4.gen(function* () {
    deadline = performance.now() + 1e4;
    lastSnapshot = void 0;
    ledgerRows = [];
    verified.clear();
    const keep = new Set(preserved);
    effectiveKeep = keep;
    const discovering = createEffectLogic(() => bounded("discovery", discover(keep, retained)).pipe(Effect4.result));
    const stopping = createEffectLogic(({ input }) => bounded("stop", signal(input, "SIGSTOP"), 3e3).pipe(Effect4.result));
    const killing = createEffectLogic(({ input }) => bounded("kill", signal(input, "SIGKILL"), 3e3).pipe(Effect4.result));
    const machine = setupEffect({
      schemas: { context: types(), events: { CLOSE: Schema6.Struct({}) } },
      actors: { discovering, stopping, killing }
    }).createMachine({
      context: { pending: [], round: 0, failure: void 0 },
      output: ({ context }) => context,
      initial: "tracking",
      states: {
        tracking: { on: { CLOSE: { target: "discovering" } } },
        discovering: { invoke: { src: "discovering", onDone: ({ context, event }) => Result.isFailure(event.output) ? { target: "failed", context: { ...context, failure: event.output.failure.message } } : { target: event.output.success.length ? "stopping" : "closed", context: { ...context, pending: event.output.success } } } },
        stopping: { invoke: { src: "stopping", input: ({ context }) => context.pending, onDone: ({ context, event }) => Result.isFailure(event.output) ? { target: "failed", context: { ...context, failure: event.output.failure.message } } : { target: "killing" } } },
        killing: { invoke: { src: "killing", input: ({ context }) => context.pending, onDone: ({ context, event }) => Result.isFailure(event.output) ? { target: "failed", context: { ...context, failure: event.output.failure.message } } : { target: "verifying" } } },
        verifying: { invoke: { src: "discovering", onDone: ({ context, event }) => {
          if (Result.isFailure(event.output)) return { target: "failed", context: { ...context, failure: event.output.failure.message } };
          const remaining = event.output.success;
          if (!remaining.length) return { target: "closed", context: { ...context, pending: [] } };
          return context.round < 3 ? { target: "stopping", context: { ...context, pending: remaining, round: context.round + 1 } } : { target: "failed", context: { ...context, pending: remaining, failure: `Cannot kill owned test PIDs: ${remaining.map((item) => item.pid).join(", ")}` } };
        } } },
        closed: { type: "final" },
        failed: { type: "final" }
      }
    });
    const actor = yield* createEffectActor(machine);
    yield* send(actor, { type: "CLOSE" });
    const joined = yield* bounded("state machine", join(actor), 8e3).pipe(Effect4.result);
    const result5 = joined._tag === "Success" ? joined.success : { ...actor.getSnapshot().context, failure: joined.failure.message };
    if (result5.failure) {
      yield* Effect4.sync(() => {
        actor.stop();
        for (const item of verified.values()) {
          try {
            kill(item.pid, "SIGKILL");
          } catch {
          }
        }
      });
      const unverified = [...new Set(ledgerRows.filter((item) => !verified.has(item.pid) && !effectiveKeep.has(item.pid)).map((item) => item.pid))];
      yield* Console2.warn(`Warning: cleanup degraded; SIGKILL attempted for birth-verified PIDs ${[...verified.keys()].join(", ") || "none"}; exit unconfirmed; unverified ledger PIDs ${unverified.join(", ") || "none"} were not signalled`);
    }
    yield* warnUnowned;
    if (result5.failure) yield* Console2.warn(`Warning: ${result5.failure} (tracked PIDs ${(result5.pending.length ? result5.pending.map((item) => item.pid) : [...roots]).join(", ")}); ownership ledger kept at ${ledger}; continuing without reusing the host`);
    return result5.failure ? "warning" : "clean";
  })).pipe(Effect4.uninterruptible);
  const reap = (preserved, retained = []) => semaphore.withPermit(Effect4.suspend(() => closed === void 0 ? sweep(preserved, retained) : Effect4.succeed(closed)));
  const cleanup = semaphore.withPermit(Effect4.gen(function* () {
    if (closed === void 0) closed = yield* sweep([]);
  }));
  yield* Effect4.addFinalizer(() => Effect4.gen(function* () {
    yield* cleanup;
    if (closed === "clean") yield* fs.remove(directory, { recursive: true }).pipe(
      Effect4.interruptible,
      Effect4.timeout(2e3),
      Effect4.catch((error4) => Console2.warn(`Warning: cannot remove process ledger directory: ${error4.message}`))
    );
  }).pipe(Effect4.ensuring(Effect4.sync(() => {
    liveLedgers.delete(ledger);
  }))));
  const existing = process.env.NODE_OPTIONS ?? "";
  const dropped = [...new Set(inherited.dropped)].filter((flag) => !warnedRuntimeFlags.has(flag));
  if (dropped.length) {
    for (const flag of dropped) warnedRuntimeFlags.add(flag);
    yield* Console2.warn(`Warning: not forwarding runtime flags to Vitest children: ${dropped.join(", ")}`);
  }
  return {
    env: {
      ...process.env,
      MUTANT_CAFE_PROCESS_PHASE: void 0,
      [tokenKey]: token,
      [ledgerKey]: ledger,
      [preloadKey]: url,
      NODE_OPTIONS: `${existing} --import=${url}`.trim(),
      ...bun ? { BUN_OPTIONS: `${process.env.BUN_OPTIONS ?? ""} --preload=${url}`.trim() } : {}
    },
    launchArgs: launchArgs(script),
    addRoot: (pid) => {
      roots.add(pid);
    },
    cleanup,
    reap,
    trace
  };
});

// packages/runner/src/Preflight.ts
var Issues = Schema7.Array(SelectionIssue);
var probe = String.raw`
import { readFile, readdir } from "node:fs/promises";
import { resolve, relative, dirname, isAbsolute, sep } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const root = process.cwd();
const issues = [];
const pkg = JSON.parse(await readFile("package.json", "utf8").catch(error => { if (error.code === "ENOENT") return "{}"; throw error; }));
const script = pkg.scripts?.test;
const vitestScript = !script || /(?:^|[\s/])vitest(?=\s|$|[;&|])/.test(script);
const bunTestScript = typeof script === "string" && /(?:^|[\s;&|])bun(?:\s+--?\S+(?:=\S+)?)*\s+test(?=\s|$|[;&|])/.test(script);
const delegated = script && /(?:\bturbo\s+(?:run\s+)?test\b|\bpnpm\s+(?:-r|--recursive|--filter\s+\S+)\s+(?:run\s+)?test\b)/.test(script);
const otherRunner = !bunTestScript && script && /(?:^|&&\s*|;\s*)(?:(?:pnpm\s+exec|npx)\s+)?(?:node\s+(?:\S+\s+)*--test(?=\s|$)|(?:jest|mocha|ava|tap)(?=\s|$))/.test(script);
if (bunTestScript) {
  // Handled by the first-class bun test runner; skip Vitest-specific preflight.
} else if (otherRunner) {
  issues.push({ kind: "runner", reason: 'package.json scripts.test = ' + JSON.stringify(script) + '; mutant.cafe only runs Vitest or bun test' });
} else {
  if (!vitestScript) issues.push({ kind: "warning", reason: 'package.json scripts.test = ' + JSON.stringify(script) + (delegated ? '; delegated test runner: Vitest selection is unverified' : '; unknown test wrapper: Vitest selection is unverified') });
  // Resolve from the adopter's package, not mutant.cafe's bundled dependencies.
  const require = createRequire(resolve(root, "package.json"));
  let version;
  try { version = JSON.parse(await readFile(require.resolve("vitest/package.json"), "utf8")).version; } catch {}
  if (typeof version === "string" && /^\d+\./.test(version) && Number(version.split(".")[0]) < 5) {
    console.log("mutant-cafe-vitest-version:" + JSON.stringify(version));
    process.exit(0);
  }
  let ctx;
  try {
    const { createVitest } = await import("vitest/node");
    ctx = await createVitest("test", { root, watch: false, cache: false, fsModuleCache: false });
    const selected = new Set((await ctx.globTestSpecifications()).map(spec => resolve(spec.moduleId)));
    const sources = new Map();
    async function walk(dir) {
      for (const entry of await readdir(dir, { withFileTypes: true })) {
        if (["node_modules", ".git", ".brain", ".pi", ".agent_sources", "mutants.out", "dist"].includes(entry.name)) continue;
        const file = resolve(dir, entry.name);
        if (entry.isDirectory()) await walk(file);
        else if (/\.[cm]?[jt]sx?$/.test(file)) sources.set(file, await readFile(file, "utf8"));
      }
    }
    await walk(root);
    // Read only explicit rootDir/outDir evidence, including JSONC and extends.
    // Do not depend on a compiler API in the tested package or infer build layout.
    async function configOptions(file, seen = new Set()) {
      if (seen.has(file)) throw new Error('cyclic tsconfig extends');
      const text = await readFile(file, 'utf8');
      const json = text.replace(/"(?:\\.|[^"\\])*"|\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, token => token.startsWith('"') ? token : token.replace(/[^\r\n]/g, ' '))
        .replace(/("(?:\\.|[^"\\])*")|,\s*(?=[}\]])/g, (token, string) => string ?? '');
      const config = JSON.parse(json);
      let options = {};
      for (const base of Array.isArray(config.extends) ? config.extends : typeof config.extends === 'string' ? [config.extends] : []) {
        const path = base.startsWith('.') || isAbsolute(base) ? resolve(dirname(file), base) : createRequire(file).resolve(base);
        const candidate = await readFile(path).then(() => path, () => path + '.json');
        options = { ...options, ...await configOptions(candidate, new Set([...seen, file])) };
      }
      for (const key of ['rootDir', 'outDir']) if (typeof config.compilerOptions?.[key] === 'string') options[key] = resolve(dirname(file), config.compilerOptions[key]);
      return options;
    }
    let options = {};
    try { options = await configOptions(resolve(root, process.argv[1])); }
    catch { /* No proven mapping: restrict by importing tests only. */ }
    function sourceFile(path) {
      return [path, path.replace(/\.[cm]?js$/, '.ts'), path.replace(/\.[cm]?js$/, '.mts'), path.replace(/\.[cm]?js$/, '.cts'), path + '.ts', path + '.tsx', path + '.mts', path + '.cts', resolve(path, 'index.ts')].find(p => sources.has(p) && !/\.d\.[cm]?ts$/.test(p));
    }
    function exportTypes(specifier) {
      const key = specifier === pkg.name ? '.' : './' + specifier.slice(pkg.name.length + 1);
      let entry = pkg.exports;
      let wildcard;
      if (entry && typeof entry === 'object' && Object.keys(entry).some(key => key.startsWith('.'))) {
        if (key in entry) entry = entry[key];
        else {
          const pattern = Object.keys(entry).find(pattern => pattern.includes('*') && key.startsWith(pattern.split('*')[0]) && key.endsWith(pattern.split('*')[1]));
          if (!pattern) return;
          const [before, after] = pattern.split('*');
          wildcard = key.slice(before.length, after.length ? -after.length : undefined);
          entry = entry[pattern];
        }
      } else if (key !== '.') return;
      function types(value) {
        if (!value || typeof value !== 'object') return;
        if (typeof value.types === 'string') return value.types;
        return types(value.types) ?? types(value.import) ?? types(value.default);
      }
      const path = types(entry) ?? (key === '.' ? pkg.types : undefined);
      return typeof path === 'string' ? resolve(root, wildcard === undefined ? path : path.replaceAll('*', wildcard)) : undefined;
    }
    function mappedSource(entry, types) {
      for (const path of [types, entry]) {
        if (!path) continue;
        if (/\.[cm]?tsx?$/.test(path) && !/\.d\.[cm]?ts$/.test(path)) {
          const direct = sourceFile(path);
          if (direct) return direct;
        }
        if (!options.rootDir || !options.outDir) continue;
        const inside = relative(options.outDir, path);
        if (inside === '..' || inside.startsWith('..' + sep) || isAbsolute(inside)) continue;
        const stem = inside.replace(/(?:\.d)?\.[cm]?[jt]sx?$/, '');
        const mapped = sourceFile(resolve(options.rootDir, stem));
        if (mapped) return mapped;
      }
    }
    const edges = new Map();
    const built = [];
    for (const [file, text] of sources) {
      const dependencies = new Set();
      edges.set(file, dependencies);
      for (const match of text.matchAll(/(?:from\s*|import\s*\(?\s*|require\s*\(\s*)["']([^"']+)["']/g)) {
        let target;
        let source;
        const specifier = match[1];
        if (specifier.startsWith('.')) target = resolve(dirname(file), specifier);
        else {
          try {
            const self = pkg.name && (specifier === pkg.name || specifier.startsWith(pkg.name + '/'));
            target = self ? fileURLToPath(import.meta.resolve(specifier)) : createRequire(file).resolve(specifier);
            if (self && (!/\.[cm]?tsx?$/.test(target) || /\.d\.[cm]?ts$/.test(target))) {
              source = mappedSource(target, exportTypes(specifier));
              built.push({ importer: file, source, reason: relative(root, file) + ' imports ' + specifier + '; self entry resolves to built output ' + relative(root, target) + ', not mutated TypeScript source' + (source ? '; mapped source ' + relative(root, source) : '; source mapping unavailable') });
            }
          } catch { continue; }
        }
        const candidate = source ?? sourceFile(target);
        if (candidate) dependencies.add(candidate);
      }
    }
    function dependencies(file, seen = new Set()) {
      if (seen.has(file)) return seen;
      seen.add(file);
      for (const dependency of edges.get(file) ?? []) dependencies(dependency, seen);
      return seen;
    }
    const closures = new Map([...selected].map(file => [file, dependencies(file)]));
    for (const entry of built) {
      const testFiles = [...selected].filter(file => closures.get(file).has(entry.importer)).map(file => relative(root, file));
      if (testFiles.length) issues.push({ kind: 'built', ...(entry.source ? { files: [...dependencies(entry.source)].map(file => relative(root, file)) } : {}), testFiles, reason: entry.reason });
    }
    const reached = new Set([...closures.values()].flatMap(files => [...files]));
    for (const [file, text] of sources) {
      const testFile = /\.(?:test|spec)\.[cm]?[jt]sx?$/.test(file)
        || (/["'](?:node:test|vitest|@effect\/vitest)["']/.test(text) && /\b(?:it|test|describe)\s*(?:\.|\()/.test(text));
      if (reached.has(file) || !testFile) continue;
      for (const target of dependencies(file)) {
        if (target !== file) issues.push({ kind: 'target', file: relative(root, target), reason: relative(root, file) + ' imports this target but is absent from Vitest resolved test files' });
      }
    }
  } catch (error) {
    issues.push({ kind: 'warning', reason: 'Cannot verify Vitest resolved selection: ' + String(error) });
  } finally { await ctx?.close(); }
}
console.log('mutant-cafe-preflight:' + JSON.stringify([...new Map(issues.map(issue => [JSON.stringify(issue), issue])).values()]));
`;
var preflight = Effect5.fn("TestRunner.preflight")(function* (root, tsconfig = "tsconfig.json", timeoutMs = DEFAULT_BASELINE_TIMEOUT_MS, options = {}) {
  const spawner = yield* ChildProcessSpawner3.ChildProcessSpawner;
  const since = options.processesSince ?? (yield* Clock2.currentTimeMillis);
  const owned = yield* acquireProcessTree(root, options.onBackstop, since);
  yield* owned.trace("preflight-start", { budgetMs: timeoutMs });
  const output = yield* spawner.string(ChildProcess2.make(process.execPath, [...owned.launchArgs, "--input-type=module", "--eval", probe, tsconfig], { cwd: root, env: owned.env, detached: true, killSignal: "SIGKILL", forceKillAfter: "100 millis", stdin: "ignore" })).pipe(Effect5.onInterrupt(() => owned.cleanup));
  yield* owned.trace("preflight-done");
  const version = output.split("\n").find((line) => line.startsWith("mutant-cafe-vitest-version:"))?.slice("mutant-cafe-vitest-version:".length);
  if (version !== void 0) {
    const found = yield* Schema7.decodeEffect(Schema7.fromJsonString(Schema7.String))(version);
    return yield* new TestSpawnError({ kind: "vitest-version", command: ["vitest"], message: `mutant.cafe needs vitest >= 5.0, found ${found}` });
  }
  const encoded = output.split("\n").find((line) => line.startsWith("mutant-cafe-preflight:"))?.slice("mutant-cafe-preflight:".length);
  const issues = encoded === void 0 ? [{ kind: "warning", reason: "Vitest selection probe returned no evidence" }] : yield* Schema7.decodeEffect(Schema7.fromJsonString(Issues))(encoded);
  return issues;
}, (effect5, _root, _tsconfig = "tsconfig.json", timeoutMs = DEFAULT_BASELINE_TIMEOUT_MS, _options = {}) => effect5.pipe(Effect5.timeout(timeoutMs), Effect5.scoped));
function unreliableFor(baseline, file, testFiles) {
  return baseline.unreliable?.filter((issue) => {
    switch (issue.kind) {
      case "runner":
        return true;
      case "warning":
        return false;
      case "target":
        return issue.file === file;
      case "built":
        return (issue.files === void 0 || issue.files.includes(file)) && (testFiles?.some((test) => issue.testFiles.includes(test)) ?? false);
    }
  }) ?? [];
}

// packages/runner/src/TestRunner.ts
import * as Effect8 from "effect/Effect";
import * as Layer3 from "effect/Layer";
import * as FileSystem9 from "effect/FileSystem";
import * as Path7 from "effect/Path";
import * as Stream4 from "effect/Stream";
import * as Schema9 from "effect/Schema";
import * as Scope3 from "effect/Scope";
import { createRequire } from "node:module";
import { pathToFileURL as pathToFileURL3 } from "node:url";
import * as ChildProcess4 from "effect/process/ChildProcess";
import * as ChildProcessSpawner7 from "effect/process/ChildProcessSpawner";

// packages/runner/src/WarmRunner.ts
import { createEffectActor as createEffectActor2, send as send2, setupEffect as setupEffect2 } from "@xstate/effect";
import { spawn } from "node:child_process";
import * as Clock3 from "effect/Clock";
import * as Effect6 from "effect/Effect";
import * as Console3 from "effect/Console";
import * as FileSystem5 from "effect/FileSystem";
import * as Schema8 from "effect/Schema";
import * as Scope from "effect/Scope";
import * as Exit from "effect/Exit";

// packages/runner/src/WarmPolicy.ts
var warmPolicySource = String.raw`
function warmRefusal(version, ctx, selectionOnly = false) {
  if (!/^5\./.test(version)) return "unverified Vitest major: " + version + " (verified: 5)";
  if (!ctx) return null;
  const writable = (object, key) => {
    while (object) {
      const field = Object.getOwnPropertyDescriptor(object, key);
      if (field) return field.writable === true;
      object = Object.getPrototypeOf(object);
    }
    return false;
  };
  for (const key of ["pool", "cancelPromise", "runningPromise", "configOverride", "reporters", "initializeGlobalSetup"])
    if (!(key in ctx) || !writable(ctx, key)) return "unsupported private field: " + key;
  if (!Object.isExtensible(ctx) || !Object.isExtensible(ctx.configOverride) || typeof ctx.watcher?.invalidates?.add !== "function" || typeof ctx.vite?.transformRequest !== "function")
    return "unsupported transform/invalidation boundary";
  if (!Object.isExtensible(ctx.config) || ctx.projects.some(project => !project.vite?.environments || Object.values(project.vite.environments).some(environment => typeof environment.moduleGraph?.getModulesByFile !== "function")))
    return "unsupported private module graph";
  if (selectionOnly) return null;
  for (const config of [ctx.config, ...ctx.projects.flatMap(project => [project.config, project.vite.config.test ?? {}])]) {
    if (config.globalSetup && (!Array.isArray(config.globalSetup) || config.globalSetup.length)) return "globalSetup requires cold execution for per-mutant parity";
    if (config.browser?.enabled || (config.pool !== undefined && !["forks", "threads"].includes(config.pool))) return "unsupported warm pool: " + (config.browser?.enabled ? "browser" : (typeof config.pool === "string" ? config.pool : "custom"));
  }
  return null;
}
`;
var workerDeathSource = String.raw`
function workerDied(error, seen = new Set()) {
  if (!error || typeof error !== "object" || seen.has(error)) return false;
  seen.add(error);
  const description = String(error.name ?? "") + " " + String(error.message ?? "");
  const diagnostic = error.name !== "AssertionError";
  return (diagnostic && (description.includes("Worker exited unexpectedly") || description.includes("[vitest-pool]:")
    || (typeof error.code === "string" && error.code.startsWith("ERR_WORKER_"))))
    || workerDied(error.cause, seen) || workerDied(error.error, seen) || workerDied(error.result, seen)
    || (Array.isArray(error.errors) && error.errors.some(item => workerDied(item, seen)))
    || (Array.isArray(error.tasks) && error.tasks.some(item => workerDied(item, seen)));
}
`;

// packages/runner/src/VitestHost.ts
var vitestLauncherSource = `
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
${processTraceSource}
traceProcess("vitest-resolve-start");
const require = createRequire(pathToFileURL(process.cwd() + "/package.json"));
const pkgFile = require.resolve("vitest/package.json");
const pkg = require(pkgFile);
const bin = typeof pkg.bin === "string" ? pkg.bin : pkg.bin?.vitest;
if (typeof bin !== "string") throw new Error("Installed Vitest has no CLI bin");
const cli = resolve(dirname(pkgFile), bin);
process.argv = [process.execPath, cli, ...process.argv.slice(2)];
traceProcess("vitest-resolved");
await import(pathToFileURL(cli).href);
`;
var reporterSource = (marker, probe2) => `
import { relative, dirname } from "node:path";
${processTraceSource}
${workerDeathSource}
export default class {
  files = []; collected = false; failed = false; durations = {}; timeouts = {}; workers = 0; concurrency = 0; fileDurations = {}; firstTestStart = 0; verdict = null; crashed = false;
  constructor(token = ${JSON.stringify(probe2?.token ?? null)}, setupFile = ${JSON.stringify(probe2?.setupFile ?? null)}) { this.token = token; this.setupFile = setupFile; this.loaded = false; this.originals = []; this.timeoutDetails = {}; this.activeModules = new Set(); this.hooks = new Map(); this.allowances = []; this.telemetryWarnings = []; }
  onInit(ctx) {
    traceProcess("vitest-start");
    this.ctx = ctx;
    if (!this.setupFile) return;
    for (const vite of new Set(ctx.projects.map(project => project.vite.config))) {
      const fs = vite.server?.fs;
      if (fs) { this.allowances.push([fs, fs.allow]); fs.allow = [...fs.allow, dirname(this.setupFile)]; }
    }
    for (const config of new Set(ctx.projects.map(project => project.config))) {
      this.originals.push([config, config.setupFiles]);
      config.setupFiles = [this.setupFile, ...config.setupFiles];
    }
  }
  restore() {
    for (const [config, setupFiles] of this.originals) config.setupFiles = setupFiles;
    for (const [fs, allow] of this.allowances) fs.allow = allow;
    this.originals = []; this.allowances = [];
  }
  onHookStart(hook) { this.hooks.set(hook.entity.id + hook.name, performance.now()); }
  onHookEnd(hook) {
    const module = hook.entity.module ?? hook.entity;
    const started = this.hooks.get(hook.entity.id + hook.name);
    if (module.moduleId && started !== undefined) {
      const file = relative(process.cwd(), module.moduleId);
      this.durations[file] = Math.max(this.durations[file] ?? 0, performance.now() - started);
      console.log(${JSON.stringify(marker + "duration:")} + JSON.stringify({ file, duration: this.durations[file], timeout: 0, key: file + "::hook::" + hook.entity.id + hook.name, start: this.firstTestStart }));
    }
  }
  onUserConsoleLog(log) {
    if (this.token && log.content.includes(this.token)) { this.loaded = true; process.send?.({ type: "probeLoaded" }); console.log(${JSON.stringify(marker + "probeLoaded")}); }
  }
  onTestRunStart(specifications) {
    traceProcess("test-run-start", { files: specifications.length });
    this.probeSupported = specifications.every(spec => ["forks", "threads", "vmForks", "vmThreads"].includes(spec.pool) && spec.project.config.environment === "node");
    console.log(${JSON.stringify(marker + "probeSupported:")} + JSON.stringify(this.probeSupported));
    const workers = this.ctx.config.maxWorkers;
    this.workers = Number.isSafeInteger(workers) && workers > 0 ? workers : undefined;
    if (this.workers !== undefined) console.log(${JSON.stringify(marker + "workers:")} + this.workers);
    else {
      const warning = "Internal reporter telemetry error: testWorkers=" + String(workers) + "; resolved worker budget unavailable, omitted";
      this.telemetryWarnings.push(warning);
      console.log(${JSON.stringify(marker + "telemetryWarning:")} + JSON.stringify(warning));
    }
    this.files = specifications.map(spec => relative(process.cwd(), spec.moduleId));
    process.send?.({ type: "selected", files: this.files });
    console.log(${JSON.stringify(marker + "selected:")} + JSON.stringify(this.files));
  }
  onTestModuleStart(module) {
    traceProcess("test-module-start");
    this.activeModules.add(module.moduleId);
    this.concurrency = Math.max(this.concurrency, this.activeModules.size);
    console.log(${JSON.stringify(marker + "concurrency:")} + this.concurrency);
  }
  onTestModuleCollected() {
    this.collected = true;
    process.send?.({ type: "collected" });
    console.log(${JSON.stringify(marker + "collected")});
  }
  onTestModuleEnd(module) {
    const file = relative(process.cwd(), module.moduleId);
    this.crashed ||= (module.errors?.() ?? []).some(error => workerDied(error));
    const timing = module.diagnostic();
    this.fileDurations[file] = timing.duration + timing.collectDuration + timing.prepareDuration + timing.setupDuration + timing.environmentSetupDuration;
    console.log(${JSON.stringify(marker + "fileDuration:")} + JSON.stringify({ file, duration: this.fileDurations[file] }));
    this.activeModules.delete(module.moduleId);
  }
  onTestCaseResult(test) {
    const result = test.result();
    this.crashed ||= (result.errors ?? []).some(error => workerDied(error));
    const state = result.state;
    if (state === "failed") { this.failed = true; process.send?.({ type: "failed" }); console.log(${JSON.stringify(marker + "failed")}); }
    if (state === "passed") {
      const start = test.diagnostic()?.startTime ?? 0;
      if (start > 0) this.firstTestStart = this.firstTestStart ? Math.min(this.firstTestStart, start) : start;
      const file = relative(process.cwd(), test.module.moduleId);
      this.durations[file] = Math.max(this.durations[file] ?? 0, test.diagnostic()?.duration ?? 0);
      this.timeouts[file] = Math.max(this.timeouts[file] ?? 0, test.options.timeout ?? 0);
      this.timeoutDetails[file + "::" + test.id] = test.options.timeout ?? 0;
      console.log(${JSON.stringify(marker + "duration:")} + JSON.stringify({ file, duration: this.durations[file], timeout: this.timeouts[file], key: file + "::" + test.id, start: this.firstTestStart }));
    }
  }
  onTestRunEnd(modules, errors = [], state) {
    this.verdict = state ?? null;
    this.crashed ||= errors.some(error => workerDied(error)) || modules.some(module => workerDied(module.task) || (module.errors?.() ?? []).some(error => workerDied(error)));
    // Vitest's official run verdict also covers cancelled or pending modules.
    // Parallel bail can omit case-result hooks and module-end results.
    if ((state != null && state !== "passed") || (!this.ctx?.config.dangerouslyIgnoreUnhandledErrors && errors.length)) { this.failed = true; process.send?.({ type: "failed" }); console.log(${JSON.stringify(marker + "failed")}); }
    if (!this.files.length) console.log(${JSON.stringify(marker + "empty")});
    this.restore();
  }
}`;
var vitestHostSource = String.raw`
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { readFileSync } from "node:fs";
const require = createRequire(resolve("package.json"));
const { default: Reporter } = await import(pathToFileURL(process.argv[2]).href);
${warmPolicySource}
${workerDeathSource}
let ctx;
let reporter;
const retained = () => {
  try { return readFileSync(process.env.MUTANT_CAFE_PROCESS_LEDGER, "utf8").split("\n").filter(Boolean).flatMap(line => { try { const item = JSON.parse(line); return item.phase === "setup" ? [{ pid: item.pid, birth: item.birth }] : []; } catch { return []; } }); }
  catch { return []; }
};
const setup = async fn => {
  const previous = process.env.MUTANT_CAFE_PROCESS_PHASE;
  process.env.MUTANT_CAFE_PROCESS_PHASE = "setup";
  try { return await fn(); } finally { if (previous === undefined) delete process.env.MUTANT_CAFE_PROCESS_PHASE; else process.env.MUTANT_CAFE_PROCESS_PHASE = previous; }
};
try {
  const version = JSON.parse(readFileSync(require.resolve("vitest/package.json"), "utf8")).version;
  const versionRefusal = warmRefusal(version, null);
  if (versionRefusal) throw new Error(versionRefusal);
  const { createVitest } = await import(pathToFileURL(require.resolve("vitest/node")).href);
  if (typeof createVitest !== "function") throw new Error("createVitest is unavailable");
  ctx = await setup(() => createVitest({ root: process.cwd(), run: true, watch: false, cache: false, fsModuleCache: false,
    bail: 1, passWithNoTests: true, reporters: ["default", new Reporter()] }, { plugins: [{ name: "mutant-cafe-health", resolveId(id) { if (id === "virtual:mutant-cafe-health") return "\0mutant-cafe-health"; }, load(id) { if (id === "\0mutant-cafe-health") return "export default 1"; } }] }));
  if (typeof ctx.runTestSpecifications !== "function" || typeof ctx.invalidateFile !== "function"
    || typeof ctx.cancelCurrentRun !== "function" || typeof ctx.getRelevantTestSpecifications !== "function" || typeof ctx.initializeGlobalSetup !== "function") {
    throw new Error("installed Vitest does not expose the supported warm API");
  }
  const refusal = warmRefusal(version, ctx, process.argv[3] === "select");
  if (refusal) throw new Error(refusal);
  const isolated = config => config.isolate !== false &&
    !Object.values(config.poolOptions ?? {}).some(pool => pool?.isolate === false);
  const script = JSON.parse(readFileSync(resolve("package.json"), "utf8")).scripts?.test ?? "";
  if (process.argv[3] !== "select" && (/(?:^|\s)--no-isolate(?:\s|$)|--isolate(?:=|\s+)false/.test(script) || !isolated(ctx.config) || !isolated(ctx.vite.config.test ?? {}) ||
    ctx.projects.some(project => !isolated(project.config) || !isolated(project.vite.config.test ?? {})))) {
    throw new Error("isolate: false (including poolOptions or --no-isolate) cannot reset module state");
  }
  const initialize = ctx.initializeGlobalSetup.bind(ctx);
  ctx.initializeGlobalSetup = (...args) => setup(async () => {
    const result = await initialize(...args);
    process.send({ type: "retained", pids: retained() });
    return result;
  });
  await setup(() => ctx.standalone());
  process.send({ type: "retained", pids: retained() });
  process.send({ type: "ready" });
} catch (error) {
  process.send({ type: "fallback", message: String(error) });
  await ctx?.close();
  process.exit(0);
}
// invalidateFile clears Vitest's transform cache. Walk importers explicitly as
// well, and queue every path for the pool's module runner invalidation boundary.
function invalidate(file) {
  const paths = new Set([resolve(file)]);
  for (const project of ctx.projects) {
    for (const environment of Object.values(project.vite.environments)) {
      const seen = new Set();
      const visit = module => {
        if (seen.has(module)) return;
        seen.add(module);
        if (module.file) paths.add(module.file);
        for (const importer of module.importers) visit(importer);
      };
      for (const module of environment.moduleGraph.getModulesByFile(resolve(file)) ?? []) visit(module);
    }
  }
  for (const path of paths) { ctx.invalidateFile(path); ctx.watcher.invalidates.add(path); }
}
const defaultReporters = ctx.reporters.filter(reporter => !(reporter instanceof Reporter));
process.on("message", async request => {
  try {
    if (request.type === "close") { await ctx.close(); process.exit(0); }
    if (request.type === "cancel") { await ctx.cancelCurrentRun("keyboard-input"); return; }
    if (request.type === "invalidate") { invalidate(request.file); process.send({ type: "invalidated" }); return; }
    if (request.type === "ping") {
      if (!ctx.runningPromise) ctx.cancelPromise = undefined;
      const module = ctx.vite.moduleGraph?.getModuleById("\0mutant-cafe-health");
      if (module) ctx.vite.moduleGraph.invalidateModule(module);
      const transformed = await ctx.vite.transformRequest("virtual:mutant-cafe-health");
      if (!transformed?.code) throw new Error("health transform failed");
      process.send({ type: "healthy" });
      return;
    }
    if (request.type === "quiesce") {
      const pool = ctx.pool;
      ctx.pool = undefined;
      let closing;
      try { closing = pool?.close?.(); } catch { /* Disposable pool is already dead. */ }
      process.send({ type: "quiescing" });
      try { await closing; } catch { /* Parent verifies and reaps its children. */ }
      process.send({ type: "quiesced" });
      return;
    }
    if (request.type === "select") {
      ctx.config.related = [resolve(request.file)];
      const specs = await ctx.getRelevantTestSpecifications();
      process.send({ type: "selection", files: specs.map(spec => spec.moduleId) });
      return;
    }
    if (request.type !== "run") return;
    if (process.argv[3] === "select") {
      process.send({ type: "protocolError", message: "Selection-only host cannot execute tests" });
      return;
    }
    reporter = new Reporter(request.probe?.token ?? null, request.probe?.setupFile ?? null);
    reporter.onInit(ctx);
    ctx.reporters = [...defaultReporters, reporter];
    ctx.config.related = request.file ? [resolve(request.file)] : undefined;
    if (request.testTimeout === undefined) { delete ctx.configOverride.testTimeout; delete ctx.configOverride.hookTimeout; }
    else { ctx.configOverride.testTimeout = request.testTimeout; ctx.configOverride.hookTimeout = request.testTimeout; }
    const specs = await ctx.getRelevantTestSpecifications();
    // The shared adapter handles the full-suite fallback and remaining budget.
    const empty = specs.length === 0;
    let result;
    try { result = await ctx.runTestSpecifications(specs, !request.file); }
    catch (error) {
      // A thrown run error (for example a mutant breaking global setup) is a
      // failure, not evidence that the host or a worker died.
      console.error(error?.stack ?? String(error));
      reporter.failed = true;
      reporter.verdict = "failed";
      result = { unhandledErrors: [error] };
    }
    if (!["passed", "failed", "interrupted"].includes(reporter.verdict)) throw new Error("installed Vitest does not expose the supported current-run verdict");
    // Use the official current-run verdict, not retained module state. In a
    // parallel bail, child failures can exist while the module stays pending.
    process.send({ type: "retained", pids: retained() });
    const failed = reporter.failed || (!ctx.config.dangerouslyIgnoreUnhandledErrors && result.unhandledErrors.length > 0);
    process.send({ type: "result", status: failed ? "failed" : empty ? "untested" : "passed",
      testFiles: reporter.files, testsCollected: reporter.collected, testDurations: reporter.durations, testTimeouts: reporter.timeouts, testWorkers: reporter.workers, testConcurrency: reporter.concurrency, testFileDurations: reporter.fileDurations, firstTestStart: reporter.firstTestStart, probeSupported: reporter.probeSupported, probeLoaded: reporter.loaded, testTimeoutDetails: reporter.timeoutDetails,
      telemetryWarnings: reporter.telemetryWarnings, crashed: reporter.crashed || result.unhandledErrors.some(error => workerDied(error)) });
    process.exitCode = 0;
  } catch (error) { reporter?.restore(); process.send({ type: "crash", message: String(error) }); }
});
`;

// packages/runner/src/WarmRunner.ts
var Message = Schema8.Union([
  Schema8.Struct({ type: Schema8.Literal("ready") }),
  Schema8.Struct({ type: Schema8.Literal("retained"), pids: Schema8.Array(Schema8.Struct({ pid: Schema8.Int, birth: Schema8.String })) }),
  Schema8.Struct({ type: Schema8.Literal("invalidated") }),
  Schema8.Struct({ type: Schema8.Literal("collected") }),
  Schema8.Struct({ type: Schema8.Literal("failed") }),
  Schema8.Struct({ type: Schema8.Literal("selected"), files: Schema8.Array(Schema8.String) }),
  Schema8.Struct({ type: Schema8.Literal("selection"), files: Schema8.Array(Schema8.String) }),
  Schema8.Struct({ type: Schema8.Literal("probeLoaded") }),
  Schema8.Struct({ type: Schema8.Literal("quiescing") }),
  Schema8.Struct({ type: Schema8.Literal("quiesced") }),
  Schema8.Struct({ type: Schema8.Literal("healthy") }),
  Schema8.Struct({ type: Schema8.Literal("fallback"), message: Schema8.String }),
  Schema8.Struct({ type: Schema8.Literal("crash"), message: Schema8.String }),
  Schema8.Struct({
    type: Schema8.Literal("result"),
    status: Schema8.Literals(["passed", "failed", "untested"]),
    testFiles: Schema8.Array(Schema8.String),
    testsCollected: Schema8.Boolean,
    testDurations: Schema8.Record(Schema8.String, Schema8.Finite),
    testTimeouts: Schema8.Record(Schema8.String, Schema8.Finite),
    testWorkers: Schema8.optional(Schema8.Int),
    testConcurrency: Schema8.optional(Schema8.Int),
    telemetryWarnings: Schema8.optional(Schema8.Array(Schema8.String)),
    testFileDurations: Schema8.Record(Schema8.String, Schema8.Finite),
    firstTestStart: Schema8.Finite,
    probeSupported: Schema8.Boolean,
    probeLoaded: Schema8.Boolean,
    testTimeoutDetails: Schema8.Record(Schema8.String, Schema8.Finite),
    crashed: Schema8.Boolean
  })
]);
var ReporterMessageError = class extends Error {
  kind = "reporter";
};
function decodeWarmMessage(value) {
  try {
    const raw = Schema8.decodeUnknownSync(Schema8.Record(Schema8.String, Schema8.Unknown))(value);
    const cleaned = cleanTelemetry(raw, "warm message");
    if (raw.type === "result") {
      for (const [key, fallback] of Object.entries({ testDurations: {}, testTimeouts: {}, testFileDurations: {}, testTimeoutDetails: {}, firstTestStart: 0 }))
        if (cleaned.value[key] === void 0) Reflect.set(cleaned.value, key, fallback);
      const previous = cleaned.value.telemetryWarnings;
      Reflect.set(cleaned.value, "telemetryWarnings", [...Array.isArray(previous) ? previous : [], ...cleaned.warnings]);
    }
    return Schema8.decodeUnknownSync(Message)(cleaned.value);
  } catch (error4) {
    const actual = (() => {
      try {
        return JSON.stringify(value)?.slice(0, 4096) ?? String(value);
      } catch {
        return "[unserializable frame]";
      }
    })();
    throw new ReporterMessageError(`Internal warm reporter protocol error: ${String(error4)}; received ${actual}`);
  }
}
var Host = class {
  child;
  exited;
  tree;
  scope;
  output = "";
  collected = false;
  failed = false;
  testFiles = [];
  runPending;
  retained = [];
  pending;
  startup;
  quiescing;
  quiesced;
  constructor(root, script, reporter, tree, scope, selectionOnly = false, decode = decodeWarmMessage) {
    this.tree = tree;
    this.scope = scope;
    this.child = spawn(process.execPath, [...tree.launchArgs, script, reporter, selectionOnly ? "select" : "run"], {
      cwd: root,
      env: tree.env,
      detached: true,
      stdio: ["ignore", "pipe", "pipe", "ipc"]
    });
    if (this.child.pid) tree.addRoot(this.child.pid);
    this.startup = this.wait();
    this.child.stdout?.on("data", (chunk) => {
      this.output += String(chunk);
    });
    this.child.stderr?.on("data", (chunk) => {
      this.output += String(chunk);
    });
    this.child.on("message", (value) => {
      try {
        const message = decode(value);
        if (message.type === "retained") {
          this.retained = message.pids;
          return;
        }
        if (message.type === "quiescing") {
          this.quiescing?.();
          return;
        }
        if (message.type === "quiesced") {
          this.quiesced?.();
          return;
        }
        if (message.type === "collected") {
          this.collected = true;
          return;
        }
        if (message.type === "failed") {
          this.failed = true;
          return;
        }
        if (message.type === "probeLoaded") return;
        if (message.type === "selected") {
          this.testFiles = message.files;
          return;
        }
        const pending = this.pending;
        this.pending = void 0;
        pending?.resolve(message);
      } catch (error4) {
        this.pending?.reject(error4 instanceof ReporterMessageError ? error4 : new ReporterMessageError(String(error4)));
      }
    });
    this.exited = new Promise((resolve3) => this.child.once("close", () => {
      this.pending?.reject(new Error(`Vitest host exited: ${this.output.slice(-4e3)}`));
      this.pending = void 0;
      resolve3();
    }));
    this.child.on("error", (error4) => {
      this.pending?.reject(error4);
      this.pending = void 0;
    });
  }
  wait() {
    return new Promise((resolve3, reject) => {
      this.pending = { resolve: resolve3, reject };
    });
  }
  quiesce() {
    const started = new Promise((resolve3) => {
      this.quiescing = resolve3;
    });
    const done = new Promise((resolve3) => {
      this.quiesced = resolve3;
    });
    this.post({ type: "quiesce" });
    return { started, done };
  }
  ready() {
    return this.startup;
  }
  request(message) {
    const response = this.wait();
    this.post(message);
    return response;
  }
  post(message) {
    if (this.child.connected) this.child.send(message, (error4) => {
      if (error4) this.pending?.reject(error4);
    });
    else this.pending?.reject(new Error("Vitest host disconnected"));
  }
  close() {
    return Scope.close(this.scope, Exit.succeed(void 0));
  }
  grace() {
    const self = this;
    return Effect6.gen(function* () {
      self.post({ type: "close" });
      const exited = Effect6.promise(() => self.exited);
      const result5 = yield* exited.pipe(Effect6.interruptible, Effect6.timeout(500), Effect6.result);
      if (result5._tag === "Failure") yield* Effect6.sync(() => {
        self.child.kill("SIGKILL");
      });
    });
  }
};
var lifecycle = setupEffect2({ schemas: { events: {
  RUN: Schema8.Struct({}),
  DONE: Schema8.Struct({}),
  CANCEL: Schema8.Struct({}),
  RESTART: Schema8.Struct({}),
  READY: Schema8.Struct({}),
  FAIL: Schema8.Struct({}),
  FALLBACK: Schema8.Struct({})
} } }).createMachine({
  initial: "idle",
  on: { FAIL: { target: ".failed" }, FALLBACK: { target: ".cold" } },
  states: {
    idle: { on: { RUN: { target: "running" }, RESTART: { target: "restarting" } } },
    running: { on: { DONE: { target: "idle" }, CANCEL: { target: "cancelling" }, RESTART: { target: "restarting" } } },
    cancelling: { on: { DONE: { target: "idle" }, RESTART: { target: "restarting" } } },
    restarting: { on: { READY: { target: "idle" } } },
    failed: { on: { FALLBACK: { target: "cold" } } },
    cold: { type: "final" }
  }
});
var openWarmRunner = Effect6.fn("TestRunner.openWarm")(function* (dir, onFallback, options = {}) {
  const fs = yield* FileSystem5.FileSystem;
  const parentScope = yield* Scope.Scope;
  const temp = yield* fs.makeTempDirectoryScoped({ prefix: "mutant-warm-" });
  const script = `${temp}/host.mjs`;
  const reporter = `${temp}/reporter.mjs`;
  yield* fs.writeFileString(script, vitestHostSource);
  yield* fs.writeFileString(reporter, reporterSource("mutant-warm:"));
  const actor = yield* createEffectActor2(lifecycle);
  let host;
  const attempt = (fn13) => Effect6.tryPromise({
    try: fn13,
    catch: (error4) => new TestSpawnError({ command: ["vitest", "warm"], message: String(error4), ...error4 instanceof ReporterMessageError ? { kind: "reporter" } : {} })
  }).pipe(Effect6.interruptible);
  const close2 = () => host === void 0 ? Effect6.void : host.close();
  const abortHost = (error4) => Effect6.gen(function* () {
    yield* send2(actor, { type: "FAIL" });
    yield* close2();
    return yield* error4;
  });
  yield* Effect6.addFinalizer(() => close2().pipe(Effect6.orDie));
  const start = Effect6.gen(function* () {
    const scope = yield* Scope.make();
    yield* Effect6.addFinalizer(() => Scope.close(scope, Exit.succeed(void 0))).pipe(Effect6.provideService(Scope.Scope, parentScope));
    const tree = yield* acquireProcessTree(dir.path, options.onBackstop, options.processesSince).pipe(
      Effect6.provideService(Scope.Scope, scope),
      Effect6.provideService(FileSystem5.FileSystem, fs),
      Effect6.mapError((error4) => new TestSpawnError({ command: ["vitest", "warm"], message: String(error4) }))
    );
    const active = new Host(dir.path, script, reporter, tree, scope, options.selectionOnly === true, options.decodeMessage);
    host = active;
    yield* Effect6.addFinalizer(() => active.grace()).pipe(Effect6.provideService(Scope.Scope, scope));
    const initialized = yield* attempt(() => host.ready()).pipe(
      Effect6.timeout(3e4),
      Effect6.mapError((error4) => error4._tag === "TestSpawnError" ? error4 : new TestSpawnError({ command: ["vitest", "warm"], message: String(error4) })),
      Effect6.result
    );
    if (initialized._tag === "Failure") return yield* abortHost(initialized.failure);
    const ready = initialized.success;
    if (ready.type !== "ready") {
      if (!options.quiet) yield* (options.warn ?? Console3.warn)(`Warning: warm Vitest unavailable; using cold mode: ${"message" in ready ? ready.message : ready.type}`);
      yield* Effect6.sync(() => onFallback("message" in ready ? ready.message : `Unexpected startup frame: ${ready.type}`));
      yield* send2(actor, { type: "FALLBACK" });
      yield* close2();
    }
  });
  const retire = Effect6.gen(function* () {
    yield* send2(actor, { type: "RESTART" });
    yield* close2();
  });
  const restart = Effect6.gen(function* () {
    yield* retire;
    yield* start;
    yield* Effect6.sync(() => options.onRestart?.());
    if (actor.getSnapshot().value !== "cold") yield* send2(actor, { type: "READY" });
  });
  yield* start;
  const isCold = () => actor.getSnapshot().value === "cold";
  const invalidate = Effect6.fn("Warm.invalidate")(function* (file) {
    if (isCold() || actor.getSnapshot().value === "failed") return;
    if (actor.getSnapshot().value === "restarting") {
      yield* start;
      yield* Effect6.sync(() => options.onRestart?.());
      if (!isCold()) yield* send2(actor, { type: "READY" });
      return;
    }
    const result5 = yield* attempt(() => host.request({ type: "invalidate", file })).pipe(Effect6.timeout(1e3), Effect6.result);
    if (result5._tag === "Failure" && result5.failure._tag === "TestSpawnError" && result5.failure.kind === "reporter") return yield* abortHost(result5.failure);
    if (result5._tag === "Failure") yield* restart;
  });
  const finish = Effect6.fn("Warm.finish")(function* (active, pending) {
    const pool = active.quiesce();
    const started = yield* attempt(() => pool.started).pipe(Effect6.timeout(500), Effect6.result);
    const clean = yield* active.tree.reap(active.child.pid === void 0 ? [] : [active.child.pid], active.retained);
    if (clean !== "clean" || started._tag === "Failure") return false;
    yield* attempt(() => pool.done).pipe(Effect6.timeout(100), Effect6.result);
    const settled = yield* attempt(() => pending).pipe(Effect6.timeout(500), Effect6.result);
    const health = settled._tag === "Success" ? yield* attempt(() => active.request({ type: "ping" })).pipe(Effect6.timeout(500), Effect6.result) : settled;
    return clean === "clean" && started._tag === "Success" && health._tag === "Success" && health.success.type === "healthy";
  });
  const run2 = Effect6.fn("Warm.run")(function* (file, timeoutMs, testTimeout, probe2) {
    if (isCold()) return void 0;
    if (options.selectionOnly) return yield* abortHost(new TestSpawnError({ command: ["vitest", "select"], kind: "reporter", message: "Selection-only host cannot execute tests" }));
    const command = ["vitest", ...file ? ["related", file, "--run"] : ["run"], "--reporter=default"];
    for (let crash = 0; crash < 2; crash++) {
      const active = host;
      active.output = "";
      active.collected = false;
      active.failed = false;
      active.testFiles = [];
      const started = yield* Clock3.currentTimeMillis;
      active.runPending = void 0;
      const budgetMs = timeoutMs ?? DEFAULT_BASELINE_TIMEOUT_MS;
      const operation = Effect6.gen(function* () {
        yield* active.tree.trace("warm-attempt-start", { budgetMs });
        yield* send2(actor, { type: "RUN" });
        const pending2 = active.request({ type: "run", file, testTimeout, probe: probe2 });
        active.runPending = pending2;
        return yield* attempt(() => pending2);
      });
      const result5 = yield* operation.pipe(Effect6.interruptible, Effect6.timeout(budgetMs), Effect6.result);
      const pending = active.runPending;
      if (result5._tag === "Success" && result5.success.type === "result" && !result5.success.crashed) {
        if (pending && (yield* finish(active, pending))) yield* send2(actor, { type: "DONE" });
        else yield* retire;
        return {
          ...result5.success,
          startupMs: result5.success.firstTestStart > 0 ? Math.max(0, Math.ceil(result5.success.firstTestStart - started)) : 0,
          ...active.child.pid === void 0 ? {} : { hostPid: active.child.pid },
          command,
          output: active.output,
          durationMs: (yield* Clock3.currentTimeMillis) - started
        };
      }
      if (result5._tag === "Failure" && result5.failure._tag === "TimeoutError") {
        yield* Effect6.sync(() => options.onPoolReset?.());
        yield* active.tree.trace("warm-deadline", { budgetMs });
        const failedAtDeadline = active.failed;
        yield* send2(actor, { type: "CANCEL" });
        active.post({ type: "cancel" });
        if (pending && (yield* finish(active, pending))) yield* send2(actor, { type: "DONE" });
        else yield* retire;
        return {
          status: failedAtDeadline ? "failed" : "timedOut",
          command,
          output: active.output,
          durationMs: (yield* Clock3.currentTimeMillis) - started,
          ...active.child.pid === void 0 ? {} : { hostPid: active.child.pid },
          testsCollected: active.collected,
          testFiles: active.testFiles
        };
      }
      if (result5._tag === "Failure" && result5.failure._tag === "TestSpawnError" && result5.failure.kind === "reporter") return yield* abortHost(result5.failure);
      yield* Effect6.sync(() => options.onPoolReset?.());
      if (crash === 0) {
        yield* Console3.warn(`Warning: Vitest pool crashed; restarting once: ${result5._tag === "Failure" ? String(result5.failure) : "message" in result5.success ? result5.success.message : result5.success.type}`);
        if (pending && (yield* finish(active, pending))) yield* send2(actor, { type: "DONE" });
        else yield* restart;
      } else {
        yield* send2(actor, { type: "FAIL" });
        yield* close2();
        yield* Console3.warn("Warning: Vitest pool crashed twice for one mutant; using cold mode for the rest of this run");
        yield* Effect6.sync(() => onFallback("Vitest pool crashed twice for one mutant"));
        yield* send2(actor, { type: "FALLBACK" });
      }
      if (isCold()) return void 0;
    }
    return void 0;
  }, (effect5) => effect5.pipe(Effect6.onInterrupt(() => Effect6.gen(function* () {
    yield* send2(actor, { type: "CANCEL" });
    const active = host;
    yield* Effect6.sync(() => options.onPoolReset?.());
    active?.post({ type: "cancel" });
    if (active?.runPending && (yield* finish(active, active.runPending).pipe(Effect6.orDie))) yield* send2(actor, { type: "DONE" });
    else {
      yield* retire.pipe(Effect6.orDie);
      yield* Effect6.sync(() => onFallback("Interrupted run retired its unhealthy host"));
      yield* send2(actor, { type: "FALLBACK" });
    }
  }))));
  const disable = Effect6.gen(function* () {
    if (isCold()) return;
    yield* close2();
    yield* send2(actor, { type: "FALLBACK" });
  });
  const select = Effect6.fn("Warm.select")(function* (file) {
    if (isCold()) return void 0;
    const result5 = yield* attempt(() => host.request({ type: "select", file })).pipe(Effect6.timeout(3e4), Effect6.result);
    if (result5._tag === "Success" && result5.success.type === "selection") return result5.success.files;
    if (result5._tag === "Failure" && result5.failure._tag === "TestSpawnError" && result5.failure.kind === "reporter") return yield* abortHost(result5.failure);
    yield* restart;
    return void 0;
  });
  return { run: run2, invalidate, disable, select };
});

// packages/runner/src/Mode.ts
function startupCost(observed, copies) {
  return Math.max(0, copies - observed.length) * Math.max(0, ...observed);
}
function chooseMode(sample) {
  const fixedSaving = (sample.coldStartupMs ?? 0) - (sample.warmRunStartupMs ?? 0);
  const savingPerFile = (sample.coldMs - sample.warmMs - fixedSaving) / Math.max(1, sample.testFiles);
  const savingPerMutant = fixedSaving + savingPerFile;
  return sample.warmMs * 10 <= sample.coldMs * 9 && savingPerMutant * sample.mutants > sample.warmStartupMs ? "warm" : "cold";
}

// packages/runner/src/BunTest.ts
import * as Clock4 from "effect/Clock";
import * as Console4 from "effect/Console";
import * as Effect7 from "effect/Effect";
import * as FileSystem7 from "effect/FileSystem";
import * as Path5 from "effect/Path";
import * as Stream3 from "effect/Stream";
import * as ChildProcess3 from "effect/process/ChildProcess";
import * as ChildProcessSpawner5 from "effect/process/ChildProcessSpawner";
var BUN_TEST_PATTERN = /(?:^|[\s;&|])bun(?:\s+--?\S+(?:=\S+)?)*\s+test(?=\s|$|[;&|])/;
var TEST_FILE_PATTERN = /(?:\.(?:test|spec)|_(?:test|spec)_?)\.[cm]?[jt]sx?$/;
var SOURCE_FILE_PATTERN = /\.[cm]?[jt]sx?$/;
var SKIP_DIRS = /* @__PURE__ */ new Set([
  "node_modules",
  ".git",
  ".brain",
  ".pi",
  ".agent_sources",
  "mutants.out",
  "dist",
  ".next",
  ".turbo",
  "coverage"
]);
var CONTROLLED_FLAGS_NO_VALUE = /* @__PURE__ */ new Set([
  "--pass-with-no-tests",
  "--bail"
]);
var CONTROLLED_FLAGS_WITH_VALUE = /* @__PURE__ */ new Set([
  "--bail",
  "--timeout",
  "--reporter",
  "--reporter-outfile"
]);
var FLAGS_WITH_VALUE = /* @__PURE__ */ new Set([
  "--preload",
  "-r",
  "--env-file",
  "--cwd",
  "--config",
  "-c",
  "--rerun-each",
  "--retry",
  "--seed",
  "--coverage-reporter",
  "--coverage-dir",
  "-t",
  "--test-name-pattern",
  "--max-concurrency",
  "--path-ignore-patterns",
  "--changed",
  "--parallel",
  "--parallel-delay",
  "--shard",
  "--timings"
]);
function isBunTestScript(script) {
  return typeof script === "string" && BUN_TEST_PATTERN.test(script);
}
function tokenize(input) {
  const tokens = [];
  let current = "";
  let quote = null;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quote !== null) {
      if (ch === quote) quote = null;
      else if (ch === "\\" && quote === '"' && i + 1 < input.length) current += input[++i];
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
function parseBunTestScript(script) {
  if (!script || !isBunTestScript(script)) return { env: {}, preArgs: [], extraArgs: [], patterns: [] };
  const segments = script.split(/&&|\|\||;/);
  const segment = segments.find((part) => isBunTestScript(part));
  if (!segment) return { env: {}, preArgs: [], extraArgs: [], patterns: [] };
  const tokens = tokenize(segment);
  let i = 0;
  const env = {};
  while (i < tokens.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[i])) {
    const token = tokens[i];
    const eq = token.indexOf("=");
    env[token.slice(0, eq)] = token.slice(eq + 1);
    i++;
  }
  if (tokens[i] === "bun") i++;
  const preArgs = [];
  while (i < tokens.length && tokens[i] !== "test") {
    preArgs.push(tokens[i]);
    i++;
  }
  if (tokens[i] === "test") i++;
  const extraArgs = [];
  const patterns = [];
  while (i < tokens.length) {
    const token = tokens[i];
    const eqIndex = token.indexOf("=");
    const flagName = eqIndex === -1 ? token : token.slice(0, eqIndex);
    if (CONTROLLED_FLAGS_WITH_VALUE.has(flagName)) {
      if (eqIndex === -1 && i + 1 < tokens.length && !tokens[i + 1].startsWith("-")) {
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
        extraArgs.push(tokens[++i]);
      }
      i += 1;
      continue;
    }
    patterns.push(token);
    i += 1;
  }
  return { env, preArgs, extraArgs, patterns };
}
function parseJsonSafe(raw) {
  try {
    const value = JSON.parse(raw);
    return value !== null && typeof value === "object" ? value : void 0;
  } catch {
    return void 0;
  }
}
var detectRunnerKind = Effect7.fn("BunTest.detectRunnerKind")(function* (root) {
  const fs = yield* FileSystem7.FileSystem;
  const path = yield* Path5.Path;
  const manifestPath = path.join(root, "package.json");
  const raw = yield* fs.readFileString(manifestPath).pipe(Effect7.orElseSucceed(() => "{}"));
  const pkg = parseJsonSafe(raw);
  const scripts = pkg?.scripts !== null && typeof pkg?.scripts === "object" ? pkg.scripts : void 0;
  const script = typeof scripts?.test === "string" ? scripts.test : void 0;
  const kind = isBunTestScript(script) ? "bun" : "vitest";
  return { kind, script, parsed: parseBunTestScript(script) };
});
var resolveBunExecutable = Effect7.fn("BunTest.resolveBunExecutable")(function* () {
  if (process.versions.bun !== void 0) return process.execPath;
  const fs = yield* FileSystem7.FileSystem;
  const path = yield* Path5.Path;
  const delimiter = process.platform === "win32" ? ";" : ":";
  const candidates = [];
  for (const dir of (process.env.PATH ?? "").split(delimiter)) {
    if (dir) candidates.push(path.join(dir, "bun"));
  }
  if (process.env.BUN_INSTALL) candidates.push(path.join(process.env.BUN_INSTALL, "bin", "bun"));
  if (process.env.HOME) candidates.push(path.join(process.env.HOME, ".bun", "bin", "bun"));
  for (const candidate of candidates) {
    const exists = yield* fs.exists(candidate).pipe(Effect7.orElseSucceed(() => false));
    if (exists) return candidate;
  }
  return "bun";
});
function readAttr(tag, name) {
  const match2 = new RegExp(`\\b${name}="([^"]*)"`).exec(tag);
  return match2?.[1];
}
function parseBunJunit(xml) {
  const rootMatch = /<testsuites\b([^>]*)>/.exec(xml);
  const rootAttrs = rootMatch?.[1] ?? "";
  const tests = Number(readAttr(rootAttrs, "tests") ?? 0) || 0;
  const failures = Number(readAttr(rootAttrs, "failures") ?? 0) || 0;
  const errors = Number(readAttr(rootAttrs, "errors") ?? 0) || 0;
  const testFilesSet = /* @__PURE__ */ new Set();
  const testFileDurations = {};
  const testDurations = {};
  for (const match2 of xml.matchAll(/<testsuite\b([^>]*)>/g)) {
    const attrs = match2[1];
    const file = readAttr(attrs, "file");
    if (!file) continue;
    testFilesSet.add(file);
    if (readAttr(attrs, "line") === void 0) {
      const time = Number(readAttr(attrs, "time") ?? 0);
      if (Number.isFinite(time) && time >= 0) {
        testFileDurations[file] = Math.max(testFileDurations[file] ?? 0, Math.round(time * 1e3));
      }
    }
  }
  for (const match2 of xml.matchAll(/<testcase\b([^>]*)\/?>/g)) {
    const attrs = match2[1];
    const file = readAttr(attrs, "file");
    if (!file) continue;
    testFilesSet.add(file);
    const time = Number(readAttr(attrs, "time") ?? 0);
    if (Number.isFinite(time) && time >= 0) {
      testDurations[file] = Math.max(testDurations[file] ?? 0, Math.round(time * 1e3));
    }
  }
  return {
    tests,
    failures,
    errors,
    testFiles: [...testFilesSet],
    testDurations,
    testFileDurations
  };
}
function outputShowsCollectedTests(output) {
  return /(?:^|\n)\s*(?:✓|✗|\(pass\)|\(fail\))/.test(output) || /\bRan \d+ tests? across \d+ files?\b/.test(output);
}
var selectBunRelatedTests = Effect7.fn("BunTest.selectBunRelatedTests")(function* (root, targetFile) {
  const fs = yield* FileSystem7.FileSystem;
  const path = yield* Path5.Path;
  const resolvedRoot = path.resolve(root);
  const resolvedTarget = path.resolve(resolvedRoot, targetFile);
  const sources = /* @__PURE__ */ new Map();
  const walk = (dir) => Effect7.gen(function* () {
    const entries = yield* fs.readDirectory(dir).pipe(Effect7.catch(() => Effect7.succeed([])));
    for (const name of entries) {
      if (SKIP_DIRS.has(name)) continue;
      const full = path.join(dir, name);
      const stat = yield* fs.stat(full).pipe(Effect7.catch(() => Effect7.succeed(void 0)));
      if (!stat) continue;
      if (stat.type === "Directory") {
        yield* walk(full);
      } else if (stat.type === "File" && SOURCE_FILE_PATTERN.test(name) && !/\.d\.[cm]?ts$/.test(name)) {
        const text = yield* fs.readFileString(full).pipe(Effect7.catch(() => Effect7.succeed("")));
        sources.set(full, text);
      }
    }
  });
  yield* walk(resolvedRoot);
  const manifestRaw = yield* fs.readFileString(path.join(resolvedRoot, "package.json")).pipe(Effect7.orElseSucceed(() => "{}"));
  const pkg = parseJsonSafe(manifestRaw);
  const pkgName = typeof pkg?.name === "string" ? pkg.name : void 0;
  const pkgExports = pkg?.exports !== null && typeof pkg?.exports === "object" ? pkg.exports : void 0;
  const resolveSourceFile = (candidate) => {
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
      path.join(candidate, "index.mts")
    ];
    return variants.find((v) => sources.has(v));
  };
  const resolveSelfExport = (specifier) => {
    if (!pkgName || !pkgExports) return void 0;
    const key = specifier === pkgName ? "." : `./${specifier.slice(pkgName.length + 1)}`;
    const entry = pkgExports[key];
    if (typeof entry === "string") return resolveSourceFile(path.resolve(resolvedRoot, entry));
    if (entry && typeof entry === "object") {
      const obj = entry;
      for (const field of ["bun", "source", "import", "default"]) {
        if (typeof obj[field] === "string") {
          const found = resolveSourceFile(path.resolve(resolvedRoot, obj[field]));
          if (found) return found;
        }
      }
    }
    return void 0;
  };
  const edges = /* @__PURE__ */ new Map();
  for (const [file, text] of sources) {
    const deps = /* @__PURE__ */ new Set();
    edges.set(file, deps);
    const dir = path.dirname(file);
    for (const match2 of text.matchAll(/(?:from\s+|import\s*\(?\s*|require\s*\(\s*)["']([^"']+)["']/g)) {
      const specifier = match2[1];
      let resolved;
      if (specifier.startsWith(".")) {
        resolved = resolveSourceFile(path.resolve(dir, specifier));
      } else if (pkgName && (specifier === pkgName || specifier.startsWith(`${pkgName}/`))) {
        resolved = resolveSelfExport(specifier);
      }
      if (resolved) deps.add(resolved);
    }
  }
  const reachesTarget = (start) => {
    const visited = /* @__PURE__ */ new Set();
    const stack = [start];
    while (stack.length > 0) {
      const current = stack.pop();
      if (current === resolvedTarget) return true;
      if (visited.has(current)) continue;
      visited.add(current);
      for (const dep of edges.get(current) ?? []) {
        if (!visited.has(dep)) stack.push(dep);
      }
    }
    return false;
  };
  const related = [];
  for (const file of sources.keys()) {
    if (!TEST_FILE_PATTERN.test(file)) continue;
    if (reachesTarget(file)) {
      const rel = path.relative(resolvedRoot, file);
      related.push(rel.startsWith(".") ? rel : `./${rel}`);
    }
  }
  related.sort();
  return related;
});
var executeBunTest = Effect7.fn("BunTest.execute")(function* (options) {
  const spawner = yield* ChildProcessSpawner5.ChildProcessSpawner;
  const fs = yield* FileSystem7.FileSystem;
  const path = yield* Path5.Path;
  const bunBin = yield* resolveBunExecutable();
  const reportDir = yield* fs.makeTempDirectoryScoped({ prefix: "mutant-bun-" }).pipe(
    Effect7.mapError((error4) => new TestSpawnError({ command: [bunBin, "test"], message: String(error4) }))
  );
  const junitPath = path.join(reportDir, "junit.xml");
  const bunArgs = [
    ...options.parsedScript.preArgs,
    "test",
    "--pass-with-no-tests",
    "--bail=1",
    "--reporter=junit",
    `--reporter-outfile=${junitPath}`,
    ...options.testTimeoutMs === void 0 ? [] : [`--timeout=${options.testTimeoutMs}`],
    ...options.parsedScript.extraArgs,
    ...options.targets.length > 0 ? options.targets : options.parsedScript.patterns
  ];
  const started = yield* Clock4.currentTimeMillis;
  let backstopTotal = 0;
  const owned = yield* acquireProcessTree(
    options.dirPath,
    (ms) => {
      backstopTotal += ms;
      options.onBackstop?.(ms);
    },
    options.processesSince
  ).pipe(
    Effect7.provideService(FileSystem7.FileSystem, fs),
    Effect7.mapError((error4) => new TestSpawnError({ command: [bunBin, ...bunArgs], message: error4.message }))
  );
  const command = [bunBin, ...bunArgs];
  const chunks = [];
  let exitCode = 1;
  const child = Effect7.scoped(Effect7.gen(function* () {
    if (options.isBaseline) {
      yield* Console4.error(`Baseline command: ${command.join(" ")} (cwd: ${options.dirPath})`);
    }
    options.onCommand?.(command);
    yield* owned.trace("cold-spawn-start", { budgetMs: options.overallMs });
    const handle = yield* spawner.spawn(ChildProcess3.make(command[0], command.slice(1), {
      cwd: options.dirPath,
      env: { ...owned.env, ...options.parsedScript.env },
      detached: true,
      killSignal: "SIGKILL",
      forceKillAfter: "100 millis",
      stdin: "ignore"
    }));
    yield* Effect7.sync(() => owned.addRoot(handle.pid));
    yield* owned.trace("cold-spawn", { childPid: handle.pid });
    const collect = handle.all.pipe(
      Stream3.decodeText(),
      Stream3.runForEach((chunk) => Effect7.sync(() => {
        chunks.push(chunk);
      }))
    );
    const [code] = yield* Effect7.all(
      [handle.exitCode.pipe(Effect7.tap(() => owned.cleanup)), collect],
      { concurrency: "unbounded" }
    );
    exitCode = code;
    return code === 0 ? "passed" : "failed";
  }).pipe(Effect7.onInterrupt(() => owned.cleanup)));
  const rawStatus = yield* child.pipe(
    Effect7.timeout(options.overallMs),
    Effect7.catchTag("TimeoutError", () => Effect7.sync(() => {
      exitCode = 124;
      chunks.push(`
Bun test timed out after ${options.overallMs}ms overall, including startup.
`);
      return "timedOut";
    }))
  ).pipe(Effect7.mapError((error4) => new TestSpawnError({ command, message: error4.message })));
  yield* owned.cleanup;
  const ended = yield* Clock4.currentTimeMillis;
  const output = chunks.join("");
  const junitExists = yield* fs.exists(junitPath).pipe(Effect7.catch(() => Effect7.succeed(false)));
  const junitXml = junitExists ? yield* fs.readFileString(junitPath).pipe(Effect7.catch(() => Effect7.succeed(""))) : "";
  const parsed = junitXml ? parseBunJunit(junitXml) : void 0;
  const testsCollected = parsed !== void 0 ? parsed.tests > 0 : outputShowsCollectedTests(output);
  const status = rawStatus === "timedOut" ? "timedOut" : rawStatus === "failed" || parsed !== void 0 && (parsed.failures > 0 || parsed.errors > 0) ? "failed" : !testsCollected ? "untested" : "passed";
  const run2 = {
    status,
    durationMs: ended - started,
    command,
    output,
    testsCollected,
    ...parsed === void 0 ? {} : {
      testFiles: parsed.testFiles,
      testDurations: parsed.testDurations,
      testFileDurations: parsed.testFileDurations
    }
  };
  const cleaned = cleanTelemetry(run2, "bun test run");
  return {
    ...cleaned.value,
    backstopMs: backstopTotal,
    telemetryWarnings: cleaned.warnings,
    exitCode
  };
}, Effect7.scoped);

// packages/runner/src/TestRunner.ts
var baselineTimedOut = (timeoutMs, command) => new BaselineTimedOut({
  timeoutMs,
  command,
  message: `Baseline exceeded ${timeoutMs / 1e3} seconds overall, including selection and startup. Increase --baseline-timeout (seconds), or baselineTimeoutMs in mutants.config.json, for a longer suite.`
});
var TestRunnerLive = Layer3.effect(TestRunner, Effect8.gen(function* () {
  const spawner = yield* ChildProcessSpawner7.ChildProcessSpawner;
  const fs = yield* FileSystem9.FileSystem;
  const path = yield* Path7.Path;
  let warmDisabled = false;
  let modeReason;
  const sessions = /* @__PURE__ */ new Map();
  const auto = /* @__PURE__ */ new Map();
  const primers = /* @__PURE__ */ new Map();
  const backstopTotals = /* @__PURE__ */ new Map();
  let baselineBudgetMs = DEFAULT_BASELINE_TIMEOUT_MS;
  const lastCommands = /* @__PURE__ */ new Map();
  const onBackstop = (dir) => (ms) => {
    backstopTotals.set(dir, (backstopTotals.get(dir) ?? 0) + ms);
  };
  const scopes = /* @__PURE__ */ new Map();
  const openedAt = /* @__PURE__ */ new Map();
  const selectors = /* @__PURE__ */ new Map();
  const packageInfos = /* @__PURE__ */ new Map();
  const getPackageInfo = (dirPath) => Effect8.gen(function* () {
    const cached = packageInfos.get(dirPath);
    if (cached !== void 0) return cached;
    const info = yield* detectRunnerKind(dirPath).pipe(
      Effect8.provideService(FileSystem9.FileSystem, fs),
      Effect8.provideService(Path7.Path, path)
    );
    packageInfos.set(dirPath, info);
    return info;
  });
  let automaticMode = "pending";
  let hostRestarts = 0;
  let poolResets = 0;
  let warned = false;
  const warn7 = (message) => Effect8.suspend(() => {
    if (warned) return Effect8.void;
    warned = true;
    return Console5.warn(message);
  });
  const sessionOptions = { onRestart: () => {
    hostRestarts++;
  }, onPoolReset: () => {
    poolResets++;
  } };
  const execute2 = Effect8.fn("TestRunner.execute")(function* (dir, args, timeoutMs, testTimeoutMs, forceCold = false, probe2) {
    const overallMs = timeoutMs ?? baselineBudgetMs;
    const beforeBackstop = backstopTotals.get(dir.path) ?? 0;
    const backstopMs = () => Math.max(0, (backstopTotals.get(dir.path) ?? 0) - beforeBackstop);
    const session = sessions.get(dir.path);
    if (session !== void 0 && !warmDisabled && !auto.has(dir.path) && !forceCold) {
      if (timeoutMs === void 0) yield* Console5.error(`Baseline command: vitest run --reporter=default (warm Node API, cwd: ${dir.path})`);
      const run3 = yield* session.run(args[0] === "related" ? args[1] : void 0, overallMs, testTimeoutMs ?? (timeoutMs === void 0 ? void 0 : Math.max(1, Math.floor(timeoutMs / 2))), probe2);
      if (run3 !== void 0) return { ...run3, backstopMs: backstopMs(), exitCode: run3.status === "passed" || run3.status === "untested" ? 0 : 1 };
    }
    const reporterDir = yield* fs.makeTempDirectoryScoped({ prefix: "mutant-vitest-" }).pipe(
      Effect8.mapError((error4) => new TestSpawnError({ command: ["vitest"], message: String(error4) }))
    );
    const reporter = path.join(reporterDir, "reporter.mjs");
    const launcher = path.join(reporterDir, "launch.mjs");
    yield* fs.writeFileString(launcher, vitestLauncherSource).pipe(Effect8.mapError((error4) => new TestSpawnError({ command: ["vitest"], message: String(error4) })));
    const marker = `mutant-cafe:${path.basename(reporterDir)}:`;
    yield* fs.writeFileString(reporter, reporterSource(marker, probe2)).pipe(Effect8.mapError((error4) => new TestSpawnError({ command: ["vitest"], message: String(error4) })));
    const vitestArgs = [
      launcher,
      ...args,
      "--reporter=default",
      `--reporter=${reporter}`,
      "--bail",
      "1",
      ...timeoutMs === void 0 ? [] : ["--testTimeout", String(testTimeoutMs ?? Math.max(1, Math.floor(timeoutMs / 2))), "--hookTimeout", String(testTimeoutMs ?? Math.max(1, Math.floor(timeoutMs / 2)))],
      "--no-cache",
      "--no-fsModuleCache"
    ];
    const started = yield* Clock5.currentTimeMillis;
    const owned = yield* acquireProcessTree(dir.path, onBackstop(dir.path), openedAt.get(dir.path)).pipe(
      Effect8.provideService(FileSystem9.FileSystem, fs),
      Effect8.mapError((error4) => new TestSpawnError({ command: [...error4.command, ...vitestArgs], message: error4.message }))
    );
    const command = [process.execPath, ...owned.launchArgs, ...vitestArgs];
    const chunks = [];
    let exitCode = 1;
    const child = Effect8.scoped(Effect8.gen(function* () {
      if (timeoutMs === void 0) yield* Console5.error(`Baseline command: ${formatTestCommand(command)} (cwd: ${dir.path})`);
      lastCommands.set(dir.path, command);
      yield* owned.trace("cold-spawn-start", { budgetMs: overallMs });
      const handle = yield* spawner.spawn(ChildProcess4.make(command[0], command.slice(1), {
        cwd: dir.path,
        env: owned.env,
        // Node's scoped spawner kills the detached process group, not just pnpm.
        detached: true,
        killSignal: "SIGKILL",
        forceKillAfter: "100 millis",
        stdin: "ignore"
      }));
      yield* Effect8.sync(() => owned.addRoot(handle.pid));
      yield* owned.trace("cold-spawn", { childPid: handle.pid });
      const collect = handle.all.pipe(Stream4.decodeText(), Stream4.runForEach((chunk) => Effect8.sync(() => {
        chunks.push(chunk);
      })));
      const [code] = yield* Effect8.all([handle.exitCode.pipe(Effect8.tap(() => owned.cleanup)), collect], { concurrency: "unbounded" });
      exitCode = code;
      return code === 0 ? "passed" : "failed";
    }).pipe(Effect8.onInterrupt(() => owned.cleanup)));
    const status = yield* child.pipe(
      Effect8.timeout(overallMs),
      Effect8.catchTag("TimeoutError", () => Effect8.sync(() => {
        exitCode = 124;
        chunks.push(`
Vitest timed out after ${overallMs}ms overall, including startup.
`);
        return "timedOut";
      }))
    ).pipe(Effect8.mapError((error4) => new TestSpawnError({ command, message: error4.message })));
    yield* owned.cleanup;
    const ended = yield* Clock5.currentTimeMillis;
    const output = chunks.join("");
    const failed = output.includes(marker + "failed");
    const selection = output.split("\n").find((line) => line.includes(marker + "selected:"))?.split(marker + "selected:")[1];
    const selected = selection === void 0 ? [] : yield* Schema9.decodeEffect(Schema9.fromJsonString(Schema9.Array(Schema9.String)))(selection).pipe(
      Effect8.mapError((error4) => new TestSpawnError({ command, kind: "reporter", message: `Internal cold reporter protocol error in selected files: ${String(error4)}` }))
    );
    const telemetryWarnings = [];
    for (const part of output.split(marker + "telemetryWarning:").slice(1)) {
      const warning = Schema9.decodeOption(Schema9.fromJsonString(Schema9.String))(part.split("\n")[0]);
      if (warning._tag === "Some") telemetryWarnings.push(warning.value);
    }
    const testDurations = {};
    const testFileDurations = {};
    let firstTestStart = 0;
    const testTimeouts = {};
    const testTimeoutDetails = {};
    for (const line of output.split("\n")) {
      const entry = line.split(marker + "duration:")[1];
      if (entry === void 0) continue;
      const decoded = Schema9.decodeOption(Schema9.fromJsonString(Schema9.Struct({ file: Schema9.String, duration: Schema9.Finite, timeout: Schema9.Finite, key: Schema9.String, start: Schema9.Finite })))(entry);
      if (decoded._tag === "None") {
        telemetryWarnings.push("Internal reporter telemetry error: invalid cold timing marker; omitted");
        continue;
      }
      const timing = decoded.value;
      if (timing.start > 0) firstTestStart = firstTestStart ? Math.min(firstTestStart, timing.start) : timing.start;
      testDurations[timing.file] = Math.max(testDurations[timing.file] ?? 0, timing.duration);
      testTimeoutDetails[timing.key] = timing.timeout;
      testTimeouts[timing.file] = Math.max(testTimeouts[timing.file] ?? 0, timing.timeout);
    }
    for (const part of output.split(marker + "fileDuration:").slice(1)) {
      const decoded = Schema9.decodeOption(Schema9.fromJsonString(Schema9.Struct({ file: Schema9.String, duration: Schema9.Finite })))(part.split("\n")[0]);
      if (decoded._tag === "None") {
        telemetryWarnings.push("Internal reporter telemetry error: invalid cold file timing marker; omitted");
        continue;
      }
      const timing = decoded.value;
      testFileDurations[timing.file] = timing.duration;
    }
    const run2 = {
      status: failed ? "failed" : status === "passed" && output.includes(marker + "empty") ? "untested" : status,
      durationMs: ended - started,
      command,
      output,
      testsCollected: output.includes(marker + "collected"),
      testFiles: selected,
      testDurations,
      testTimeouts,
      testTimeoutDetails,
      testFileDurations,
      startupMs: firstTestStart ? Math.max(0, Math.ceil(firstTestStart - started)) : 0,
      probeSupported: output.includes(marker + "probeSupported:true"),
      probeLoaded: output.includes(marker + "probeLoaded"),
      testWorkers: output.includes(marker + "workers:") ? Number(output.split(marker + "workers:")[1]?.split("\n")[0]) : void 0,
      testConcurrency: Math.max(0, ...output.split(marker + "concurrency:").slice(1).map((part) => Number(part.split("\n")[0])))
    };
    const cleaned = cleanTelemetry(run2, "cold run");
    return { ...cleaned.value, backstopMs: backstopMs(), telemetryWarnings: [...telemetryWarnings, ...cleaned.warnings], exitCode };
  }, Effect8.scoped);
  return TestRunner.of({
    stats: Effect8.sync(() => ({ hostRestarts, poolResets })),
    open: Effect8.fn("TestRunner.open")(function* (dir, cold, warm = false, mutants = 1) {
      scopes.set(dir.path, yield* Scope3.Scope);
      openedAt.set(dir.path, yield* Clock5.currentTimeMillis);
      yield* Effect8.addFinalizer(() => Effect8.sync(() => {
        sessions.delete(dir.path);
        selectors.delete(dir.path);
        auto.delete(dir.path);
        primers.delete(dir.path);
        scopes.delete(dir.path);
        backstopTotals.delete(dir.path);
        openedAt.delete(dir.path);
        lastCommands.delete(dir.path);
        packageInfos.delete(dir.path);
        if (scopes.size === 0) {
          baselineBudgetMs = DEFAULT_BASELINE_TIMEOUT_MS;
          warmDisabled = false;
          automaticMode = "pending";
          hostRestarts = 0;
          poolResets = 0;
          warned = false;
          modeReason = void 0;
        }
      }));
      const pkgInfo = yield* getPackageInfo(dir.path);
      if (pkgInfo.kind === "bun") {
        warmDisabled = true;
        modeReason = "Bun test runner (cold)";
        return;
      }
      if (cold) modeReason = "Explicit --cold";
      if (cold || warmDisabled || !warm && automaticMode === "cold") return;
      const started = yield* Clock5.currentTimeMillis;
      const session = yield* openWarmRunner(dir, (reason) => {
        warmDisabled = true;
        modeReason = reason;
      }, { ...sessionOptions, quiet: !warm, warn: warn7, onBackstop: onBackstop(dir.path), processesSince: openedAt.get(dir.path) }).pipe(Effect8.provideService(FileSystem9.FileSystem, fs), Effect8.mapError((error4) => error4._tag === "TestSpawnError" ? error4 : new TestSpawnError({ command: ["vitest", "warm"], message: String(error4) })));
      sessions.set(dir.path, session);
      if (warmDisabled || !warm && automaticMode === "cold") {
        yield* session.disable;
        return;
      }
      if (warm) modeReason = "Explicit --warm; supported configuration";
      if (!warm && automaticMode === "pending") auto.set(dir.path, { startupMs: (yield* Clock5.currentTimeMillis) - started, mutants });
    }),
    invalidate: (dir, file) => sessions.get(dir.path)?.invalidate(file) ?? Effect8.void,
    selectRelated: Effect8.fn("TestRunner.selectRelated")(function* (dir, file) {
      const pkgInfo = yield* getPackageInfo(dir.path);
      if (pkgInfo.kind === "bun") {
        return yield* selectBunRelatedTests(dir.path, file).pipe(
          Effect8.provideService(FileSystem9.FileSystem, fs),
          Effect8.provideService(Path7.Path, path)
        );
      }
      const session = sessions.get(dir.path);
      if (session !== void 0 && !warmDisabled) return yield* session.select(file);
      let selector = selectors.get(dir.path) ?? selectors.values().next().value;
      if (!selector) {
        const scope = scopes.get(dir.path);
        if (!scope) return void 0;
        selector = yield* openWarmRunner(dir, () => {
        }, { quiet: true, selectionOnly: true, onBackstop: onBackstop(dir.path), processesSince: openedAt.get(dir.path) }).pipe(
          Effect8.provideService(FileSystem9.FileSystem, fs),
          Effect8.provideService(Scope3.Scope, scope),
          Effect8.mapError((error4) => error4._tag === "TestSpawnError" ? error4 : new TestSpawnError({ command: ["vitest", "select"], message: String(error4) }))
        );
        selectors.set(dir.path, selector);
      }
      return yield* selector.select(file);
    }),
    probeReachability: Effect8.fn("TestRunner.probeReachability")(function* (dir, mutant, timeoutMs) {
      if (!dir.poison) return { file: mutant.file, status: "unsupported", durationMs: 0, testCommand: [], output: "Scratch adapter cannot poison modules" };
      const temporary = yield* fs.makeTempDirectoryScoped({ prefix: "mutant-probe-" });
      const signal = path.join(temporary, "loaded");
      const control = path.join(temporary, "control");
      const token = `mutant-cafe-probe:${path.basename(temporary)}`;
      const setupFile = path.join(temporary, "setup.mjs");
      const vitest = yield* Effect8.try({
        try: () => pathToFileURL3(path.join(path.dirname(createRequire(path.join(dir.path, "package.json")).resolve("vitest/package.json")), "dist/index.js")).href,
        catch: (error4) => new TestSpawnError({ command: ["vitest", "probe"], message: String(error4) })
      });
      yield* fs.writeFileString(setupFile, `import { beforeAll, afterAll } from ${JSON.stringify(vitest)};
        beforeAll(() => globalThis.process.getBuiltinModule("node:fs").writeFileSync(${JSON.stringify(control)}, "ready"));
        afterAll(() => { if (globalThis[Symbol.for(${JSON.stringify(token)})]) throw new Error(${JSON.stringify(token)}); });`);
      const started = yield* Clock5.currentTimeMillis;
      const invalidate = () => sessions.get(dir.path)?.invalidate(mutant.file) ?? Effect8.void;
      const run2 = yield* Effect8.acquireUseRelease(
        dir.poison(mutant, signal, token),
        () => Effect8.gen(function* () {
          yield* invalidate();
          return yield* execute2(dir, ["run", "--passWithNoTests"], timeoutMs, void 0, false, { token, setupFile });
        }),
        () => dir.revert(mutant).pipe(Effect8.andThen(invalidate), Effect8.orDie)
      );
      const supported = yield* fs.exists(control);
      const loaded = (yield* fs.exists(signal)) || run2.probeLoaded === true;
      return {
        file: mutant.file,
        status: !supported ? "unsupported" : run2.status === "passed" && !loaded ? "unreachable" : "reachable",
        durationMs: (yield* Clock5.currentTimeMillis) - started,
        testCommand: run2.command,
        output: run2.output
      };
    }, (effect5) => effect5.pipe(Effect8.scoped, Effect8.mapError((error4) => error4._tag === "ScratchError" || error4._tag === "TestSpawnError" ? error4 : new TestSpawnError({ command: ["vitest", "probe"], message: String(error4) })))),
    baseline: Effect8.fn("TestRunner.baseline")(function* (dir, tsconfig, timeoutMs = DEFAULT_BASELINE_TIMEOUT_MS) {
      baselineBudgetMs = timeoutMs;
      lastCommands.delete(dir.path);
      const pkgInfo = yield* getPackageInfo(dir.path);
      if (pkgInfo.kind === "bun") {
        const run3 = yield* executeBunTest({
          dirPath: dir.path,
          targets: [],
          parsedScript: pkgInfo.parsed,
          overallMs: timeoutMs,
          isBaseline: true,
          processesSince: openedAt.get(dir.path),
          onBackstop: onBackstop(dir.path),
          onCommand: (command) => {
            lastCommands.set(dir.path, command);
          }
        }).pipe(
          Effect8.provideService(FileSystem9.FileSystem, fs),
          Effect8.provideService(Path7.Path, path),
          Effect8.provideService(ChildProcessSpawner7.ChildProcessSpawner, spawner)
        );
        if (run3.status === "timedOut") return yield* baselineTimedOut(timeoutMs, run3.command);
        if (run3.status !== "passed" && run3.status !== "untested") {
          return yield* Effect8.fail(new BaselineFailed({ exitCode: run3.exitCode, output: run3.output, command: run3.command }));
        }
        return {
          durationMs: run3.durationMs,
          testCommand: run3.command,
          unreliable: [],
          telemetryWarnings: run3.telemetryWarnings,
          testDurations: run3.testDurations,
          testFileDurations: run3.testFileDurations,
          runnerModeReason: "Bun test runner (cold)",
          runnerMode: "cold"
        };
      }
      const unreliable = yield* preflight(dir.path, tsconfig, timeoutMs, { processesSince: openedAt.get(dir.path), onBackstop: onBackstop(dir.path) }).pipe(Effect8.provideService(FileSystem9.FileSystem, fs), Effect8.provideService(ChildProcessSpawner7.ChildProcessSpawner, spawner), Effect8.catch((error4) => error4._tag === "TestSpawnError" && error4.kind === "vitest-version" ? Effect8.fail(error4) : Effect8.succeed([{ kind: "warning", reason: `Cannot verify runner selection: ${String(error4)}` }])));
      for (const issue of unreliable) yield* Console5.warn(`Warning (${issue.kind}): ${issue.reason}`);
      if (unreliable.some((issue) => issue.kind === "runner")) {
        const command = ["npx", "--no", "vitest", "run", "--passWithNoTests"];
        yield* Console5.warn(`Baseline command (not executed: unsupported runner): ${command.join(" ")}`);
        return { durationMs: 0, testCommand: command, unreliable, runnerMode: "cold", runnerModeReason: "Unsupported test runner" };
      }
      const run2 = yield* execute2(dir, ["run", "--passWithNoTests"], void 0, void 0, auto.has(dir.path));
      if (run2.status === "timedOut") return yield* baselineTimedOut(timeoutMs, run2.command);
      if (run2.status !== "passed" && run2.status !== "untested") {
        return yield* Effect8.fail(new BaselineFailed({ exitCode: run2.exitCode, output: run2.output, command: run2.command }));
      }
      if (sessions.has(dir.path)) yield* sessions.get(dir.path).invalidate(run2.testFiles?.[0] ?? "package.json");
      if (auto.has(dir.path)) primers.set(dir.path, run2);
      return {
        durationMs: run2.durationMs,
        testCommand: run2.command,
        unreliable,
        hostPid: run2.hostPid,
        telemetryWarnings: run2.telemetryWarnings,
        testTimeoutDetails: run2.testTimeoutDetails,
        testDurations: run2.testDurations,
        testTimeouts: run2.testTimeouts,
        testWorkers: run2.testWorkers,
        testConcurrency: run2.testConcurrency,
        testFileDurations: run2.testFileDurations,
        startupMs: run2.startupMs,
        probeSupported: run2.probeSupported,
        runnerModeReason: modeReason ?? (auto.has(dir.path) ? "Auto calibration pending" : "Cold execution; no warm session"),
        runnerMode: sessions.has(dir.path) && !warmDisabled && !auto.has(dir.path) ? "warm" : "cold"
      };
    }, (effect5, dir, _tsconfig, timeoutMs = DEFAULT_BASELINE_TIMEOUT_MS) => effect5.pipe(
      Effect8.timeout(timeoutMs),
      Effect8.catchTag("TimeoutError", () => Effect8.fail(baselineTimedOut(timeoutMs, lastCommands.get(dir.path) ?? [])))
    )),
    calibrate: Effect8.fn("TestRunner.calibrate")(function* (dir, mutants, copies) {
      const primer = primers.get(dir.path) ?? primers.values().next().value;
      if (!primer || automaticMode !== "pending" || auto.size === 0 || warmDisabled) return {};
      const disable = Effect8.gen(function* () {
        automaticMode = "cold";
        warmDisabled = true;
        auto.clear();
        for (const session of sessions.values()) yield* session.disable;
      });
      if (mutants <= (primer.testFiles?.length ?? 0)) {
        modeReason = `Auto: small selection (${mutants} testable mutants across ${primer.testFiles?.length ?? 0} files)`;
        yield* disable;
        return { runnerMode: "cold", runnerModeReason: modeReason, testableMutants: mutants };
      }
      const startups = [...auto.values()].map((entry) => entry.startupMs);
      auto.clear();
      const cold = yield* execute2(dir, ["run", "--passWithNoTests"], void 0, void 0, true);
      if (cold.status === "timedOut") return yield* baselineTimedOut(baselineBudgetMs, cold.command);
      if (cold.status !== "passed" && cold.status !== "untested") return yield* new BaselineFailed({ exitCode: cold.exitCode, output: cold.output, command: cold.command });
      const warm = yield* execute2(dir, ["run", "--passWithNoTests"]);
      if (warm.status === "timedOut") return yield* baselineTimedOut(baselineBudgetMs, warm.command);
      if (warm.status !== "passed" && warm.status !== "untested") return yield* new BaselineFailed({ exitCode: warm.exitCode, output: warm.output, command: warm.command });
      const calibration2 = {
        coldMs: cold.durationMs,
        warmMs: warm.durationMs,
        warmStartupMs: startupCost(startups, copies),
        overheadMs: warm.durationMs + cold.durationMs,
        coldStartupMs: cold.startupMs ?? 0,
        warmRunStartupMs: warm.startupMs ?? 0,
        testFiles: cold.testFiles?.length ?? 0,
        mutants
      };
      const sameSelection = JSON.stringify([...warm.testFiles ?? []].sort()) === JSON.stringify([...cold.testFiles ?? []].sort());
      const choice = !warmDisabled && warm.status === cold.status && sameSelection ? chooseMode(calibration2) : "cold";
      modeReason = warmDisabled ? modeReason ?? "Warm execution failed during calibration" : !sameSelection || warm.status !== cold.status ? "Auto: cold/warm selection or status mismatch" : `Auto: paired measurements favor ${choice}`;
      automaticMode = choice;
      auto.clear();
      if (choice === "cold") yield* disable;
      else if (sessions.has(dir.path)) yield* sessions.get(dir.path).invalidate(warm.testFiles?.[0] ?? "package.json");
      const run2 = choice === "cold" ? cold : warm;
      return { runnerMode: choice, runnerModeReason: modeReason, calibration: calibration2, testableMutants: mutants, hostPid: run2.hostPid };
    }),
    runRelated: Effect8.fn("TestRunner.runRelated")(function* (dir, file, timeoutMs, testTimeoutMs) {
      const pkgInfo = yield* getPackageInfo(dir.path);
      if (pkgInfo.kind === "bun") {
        const relatedFiles = yield* selectBunRelatedTests(dir.path, file).pipe(
          Effect8.provideService(FileSystem9.FileSystem, fs),
          Effect8.provideService(Path7.Path, path)
        );
        const run2 = yield* executeBunTest({
          dirPath: dir.path,
          targets: relatedFiles,
          parsedScript: pkgInfo.parsed,
          overallMs: timeoutMs,
          testTimeoutMs,
          isBaseline: false,
          processesSince: openedAt.get(dir.path),
          onBackstop: onBackstop(dir.path),
          onCommand: (command) => {
            lastCommands.set(dir.path, command);
          }
        }).pipe(
          Effect8.provideService(FileSystem9.FileSystem, fs),
          Effect8.provideService(Path7.Path, path),
          Effect8.provideService(ChildProcessSpawner7.ChildProcessSpawner, spawner)
        );
        if (relatedFiles.length === 0 && run2.status === "passed") {
          return { ...run2, status: "untested" };
        }
        return run2;
      }
      const related = yield* execute2(dir, ["related", file, "--run", "--passWithNoTests"], timeoutMs, testTimeoutMs);
      if (related.status !== "untested") return related;
      const remaining = Math.max(1, timeoutMs - related.durationMs);
      const full = yield* execute2(dir, ["run", "--passWithNoTests"], remaining, testTimeoutMs);
      return {
        ...full,
        status: full.status === "passed" ? "untested" : full.status,
        durationMs: related.durationMs + full.durationMs,
        backstopMs: (related.backstopMs ?? 0) + (full.backstopMs ?? 0),
        output: related.output + "\nFull-suite fallback:\n" + full.output
      };
    })
  });
}));

// packages/runner/src/Run.ts
import { createEffectActor as createEffectActor3, createEffectLogic as createEffectLogic2, join as join2, send as send3, setupEffect as setupEffect3 } from "@xstate/effect";
import { types as types2 } from "xstate";
import * as Effect9 from "effect/Effect";
import * as Console6 from "effect/Console";
import * as Pool from "effect/Pool";
import * as Path9 from "effect/Path";
import * as Result2 from "effect/Result";
import * as Schema10 from "effect/Schema";
import * as Scope5 from "effect/Scope";
import * as Stream5 from "effect/Stream";
var ScratchPool = class {
  value;
  constructor(value) {
    this.value = value;
  }
};
var runMutants = Effect9.fn("Runner.runMutants")(function* (config, mutants) {
  const scratch = yield* Scratch;
  const tests = yield* TestRunner;
  const source = yield* MutantSource;
  const reporter = yield* Reporter;
  const scope = yield* Scope5.Scope;
  const path = yield* Path9.Path;
  const jobs = Math.max(1, Math.floor(config.jobs));
  const metadata = reportMetadata(source.typescriptVersion);
  const report = (state2) => sanitizeReportTelemetry({
    ...metadata,
    schemaVersion: 2,
    tool: "mutant.cafe",
    root: config.root,
    baseline: state2.baseline,
    timeoutMs: state2.timeoutMs,
    results: state2.results,
    notMutated: state2.notMutated,
    reachabilityProbes: state2.probes,
    hostRestarts: state2.hostRestarts,
    poolResets: state2.poolResets,
    ...state2.failure === void 0 ? {} : { failure: state2.failure._tag === "BaselineTimedOut" ? `BaselineTimedOut: ${state2.failure.message}` : state2.failure._tag === "BaselineFailed" ? `${state2.failure._tag}: ${formatTestCommand(state2.failure.command)}
${state2.failure.output.slice(-8e3)}` : String(state2.failure) }
  }).report;
  const capture = (effect5) => Effect9.result(effect5);
  const copying = createEffectLogic2(({ input }) => capture(Effect9.gen(function* () {
    const acquire = Effect9.gen(function* () {
      const dir = yield* scratch.acquire(config.root);
      if (tests.open) yield* tests.open(dir, config.cold ?? false, config.warm ?? false, input);
      return dir;
    }).pipe(Effect9.mapError((error4) => error4._tag === "ScratchError" ? error4 : new ScratchError({ operation: "warm runner", path: config.root, message: String(error4) })));
    const pool = yield* Pool.make({ acquire, size: jobs }).pipe(
      Effect9.provideService(Scope5.Scope, scope)
    );
    yield* Effect9.scoped(Pool.get(pool));
    return new ScratchPool(pool);
  })));
  const baselining = createEffectLogic2(({ input }) => capture(Effect9.gen(function* () {
    if (input === void 0) return yield* Effect9.die("Missing scratch pool");
    const baseline = yield* Effect9.scoped(Effect9.gen(function* () {
      const dir = yield* Pool.get(input.value);
      return yield* tests.baseline(dir, path.isAbsolute(config.tsconfig) ? path.relative(config.root, config.tsconfig) : config.tsconfig, config.baselineTimeoutMs);
    }));
    return { baseline, timeoutMs: config.timeoutMs ?? Math.max(config.minimumTimeoutMs, Math.ceil(config.timeoutMultiplier * baseline.durationMs)) };
  })));
  const generating = createEffectLogic2(() => capture(Stream5.runCollect(mutants ?? source.generate(config))));
  const testing = createEffectLogic2(({ input }) => capture(Effect9.gen(function* () {
    const dirs = input.state.pool?.value;
    if (dirs === void 0) return yield* Effect9.die("Missing scratch pool");
    const linkedRoots = yield* Effect9.scoped(Pool.get(dirs).pipe(Effect9.map((dir) => dir.linkedRoots ?? [])));
    const eligible = yield* excludeLinkedCandidates(config.root, input.state.pending, linkedRoots);
    for (const entry of eligible.notMutated) yield* input.skip(entry);
    const pending = eligible.mutants;
    let baseline = input.state.baseline;
    const viabilityById = /* @__PURE__ */ new Map();
    const preReported = /* @__PURE__ */ new Set();
    if (!config.cold && !config.warm && tests.calibrate) yield* Effect9.forEach(pending, (mutant) => Effect9.gen(function* () {
      const viability = yield* source.checkViable(mutant);
      viabilityById.set(mutant.id, viability);
      if (viability.analysisFailed) {
        preReported.add(mutant.id);
        yield* input.skip(viability.analysisFailed);
      } else if (!viability.viable) {
        preReported.add(mutant.id);
        const result5 = { mutant, outcome: "unviable", durationMs: 0, testCommand: [], diagnostics: viability.diagnostics };
        yield* input.record(result5);
        yield* reporter.progress(result5);
      }
    }), { concurrency: jobs, discard: true });
    const unreachable = /* @__PURE__ */ new Map();
    const selectRelated = tests.selectRelated;
    const probeReachability = tests.probeReachability;
    if (input.state.baseline.probeSupported && selectRelated && probeReachability) {
      const seen = /* @__PURE__ */ new Set();
      const builtTests = input.state.baseline.unreliable?.flatMap((issue) => issue.kind === "built" ? issue.testFiles : []) ?? [];
      for (const mutant of pending) {
        if (viabilityById.has(mutant.id) && !viabilityById.get(mutant.id)?.viable) continue;
        const file = path.isAbsolute(mutant.file) ? path.relative(config.root, mutant.file) : mutant.file;
        if (seen.has(file)) continue;
        seen.add(file);
        if (unreliableFor(input.state.baseline, file, builtTests).length) continue;
        const probe2 = yield* Effect9.scoped(Effect9.gen(function* () {
          const dir = yield* Pool.get(dirs);
          if (!dir.poison) return void 0;
          const files = yield* selectRelated(dir, file);
          if (files === void 0 || files.length) return void 0;
          return yield* probeReachability(dir, { ...mutant, file }, input.state.timeoutMs);
        }));
        if (probe2) {
          yield* input.probe(probe2);
          if (probe2.status === "unreachable") unreachable.set(file, probe2);
        }
      }
    }
    const calibrate = tests.calibrate;
    if (calibrate) {
      const testable = pending.filter((mutant) => {
        const file = path.isAbsolute(mutant.file) ? path.relative(config.root, mutant.file) : mutant.file;
        return viabilityById.get(mutant.id)?.viable && !unreachable.has(file) && !unreliableFor(baseline, file).length;
      }).length;
      const selected = yield* Effect9.scoped(Effect9.gen(function* () {
        const dir = yield* Pool.get(dirs);
        return yield* calibrate(dir, testable, config.jobs);
      }));
      baseline = { ...baseline, ...selected };
      yield* input.updateBaseline(baseline);
    }
    if (!config.cold && !config.warm) yield* Console6.warn(`Vitest auto mode: ${baseline.runnerMode ?? "cold"}; ${baseline.runnerModeReason ?? "Cold execution; no warm session"}`);
    const neverBudgets = /* @__PURE__ */ new Map();
    const neverLimits = /* @__PURE__ */ new Map();
    const neverBases = /* @__PURE__ */ new Map();
    const neverAllowances = /* @__PURE__ */ new Map();
    for (const mutant of pending) {
      if (viabilityById.has(mutant.id) && !viabilityById.get(mutant.id)?.viable) continue;
      if (unreachable.has(path.isAbsolute(mutant.file) ? path.relative(config.root, mutant.file) : mutant.file)) continue;
      if (mutant.genre !== "EffectNever" || neverBudgets.has(mutant.file) || unreliableFor(input.state.baseline, path.isAbsolute(mutant.file) ? path.relative(config.root, mutant.file) : mutant.file).length > 0) continue;
      let probeTimeout = Math.max(1, Math.floor(input.state.timeoutMs / 2));
      const originalTimeouts = new Set(Object.values(baseline.testTimeoutDetails ?? {}));
      while (originalTimeouts.has(probeTimeout)) probeTimeout++;
      const measured = yield* Effect9.scoped(Effect9.gen(function* () {
        const dir = yield* Pool.get(dirs);
        return yield* tests.runRelated(dir, path.isAbsolute(mutant.file) ? path.relative(config.root, mutant.file) : mutant.file, input.state.timeoutMs, probeTimeout);
      }));
      if (measured.status === "timedOut") return yield* new BaselineTimedOut({
        timeoutMs: input.state.timeoutMs,
        command: measured.command,
        message: `Clean related probe exceeded ${input.state.timeoutMs / 1e3} seconds. Increase --timeout for a longer probe.`
      });
      if (measured.status === "failed") {
        return yield* new BaselineFailed({ exitCode: 1, output: measured.output, command: measured.command });
      }
      const files = measured.testFiles ?? Object.keys(measured.testDurations ?? baseline.testDurations ?? {});
      const slowest = Math.max(0, ...files.map((file) => baseline.testDurations?.[file] ?? measured.testDurations?.[file] ?? 0));
      const relatedDuration = baseline.testFileDurations === void 0 ? baseline.durationMs : files.reduce((sum, file) => sum + (baseline.testFileDurations?.[file] ?? 0), 0);
      neverAllowances.set(mutant.file, Math.ceil(relatedDuration) + (baseline.startupMs ?? 0));
      neverBases.set(mutant.file, slowest);
      neverBudgets.set(mutant.file, Math.max(2e3, config.neverTimeoutMs, Math.ceil(slowest * config.timeoutMultiplier)));
      const explicit = Object.entries(baseline.testTimeoutDetails ?? {}).filter(([key, value]) => value > 0 && measured.testTimeoutDetails?.[key] === value).map(([, value]) => value);
      neverLimits.set(mutant.file, Math.max(0, ...explicit));
    }
    yield* Stream5.fromIterable(pending).pipe(
      Stream5.mapEffect((mutant) => Effect9.scoped(Effect9.gen(function* () {
        if (preReported.has(mutant.id)) return;
        const viability = viabilityById.get(mutant.id) ?? (yield* source.checkViable(mutant));
        if (viability.analysisFailed) {
          yield* input.skip(viability.analysisFailed);
          return;
        }
        if (!viability.viable) {
          const result6 = { mutant, outcome: "unviable", durationMs: 0, testCommand: [], diagnostics: viability.diagnostics };
          yield* input.record(result6);
          yield* reporter.progress(result6);
          return;
        }
        const localFile = path.isAbsolute(mutant.file) ? path.relative(config.root, mutant.file) : mutant.file;
        const unreliable = unreliableFor(input.state.baseline, localFile);
        if (unreliable.length) {
          const result6 = { mutant, outcome: "unreliable", durationMs: 0, testCommand: input.state.baseline.testCommand, diagnostics: unreliable.map((issue) => issue.reason) };
          yield* input.record(result6);
          yield* reporter.progress(result6);
          return;
        }
        const cached = unreachable.get(localFile);
        if (cached) {
          const result6 = {
            mutant,
            outcome: "untested",
            durationMs: 0,
            testCommand: [],
            diagnostics: ["The full-suite module-load probe passed without loading this file"]
          };
          yield* input.record(result6);
          yield* reporter.progress(result6);
          return;
        }
        const dir = yield* Pool.get(dirs);
        const testTimeoutMs = mutant.genre === "EffectNever" ? neverBudgets.get(mutant.file) : void 0;
        const timeoutMs = testTimeoutMs === void 0 ? input.state.timeoutMs : Math.max(testTimeoutMs, neverLimits.get(mutant.file) ?? 0) + (neverAllowances.get(mutant.file) ?? 0);
        const run2 = yield* Effect9.acquireUseRelease(
          dir.apply(mutant),
          () => Effect9.gen(function* () {
            if (tests.invalidate) yield* tests.invalidate(dir, localFile);
            return yield* tests.runRelated(dir, localFile, timeoutMs, testTimeoutMs);
          }),
          // Restore and re-invalidate even on interruption before leasing again.
          () => Effect9.gen(function* () {
            yield* dir.revert(mutant);
            if (tests.invalidate) yield* tests.invalidate(dir, localFile);
          }).pipe(Effect9.orDie)
        );
        const selectedIssues = unreliableFor(input.state.baseline, localFile, run2.testFiles);
        const result5 = {
          mutant,
          // A kill before collection proves nothing about whether tests noticed.
          outcome: selectedIssues.length ? "unreliable" : run2.status === "timedOut" ? mutant.genre === "EffectNever" && run2.testsCollected ? "caught" : "timeout" : run2.status === "failed" ? "caught" : run2.status === "untested" ? "untested" : "missed",
          durationMs: run2.durationMs,
          timeoutMs: testTimeoutMs ?? timeoutMs,
          outerTimeoutMs: timeoutMs,
          ...testTimeoutMs === void 0 ? {} : { hangBudgetBaseMs: neverBases.get(mutant.file) },
          backstopMs: run2.backstopMs,
          telemetryWarnings: run2.telemetryWarnings,
          testWorkers: run2.testWorkers,
          testConcurrency: run2.testConcurrency,
          testCommand: run2.command,
          diagnostics: selectedIssues.map((issue) => issue.reason),
          ...run2.output === "" ? {} : { output: run2.output }
        };
        yield* input.record(result5);
        yield* reporter.progress(result5);
      })), { concurrency: jobs }),
      Stream5.runDrain
    );
  })));
  const reporting = createEffectLogic2(({ input }) => capture(Effect9.gen(function* () {
    const stats = yield* tests.stats ?? Effect9.succeed({ hostRestarts: 0, poolResets: 0 });
    if (!input.reported) yield* reporter.write({ ...report(input), ...stats });
    return stats;
  })));
  const machine = setupEffect3({
    schemas: {
      context: types2(),
      events: { CANCEL: Schema10.Struct({}), RESULT: Schema10.Struct({ result: MutantResult }), SKIP: Schema10.Struct({ entry: NotMutated }), PROBE: Schema10.Struct({ entry: ReachabilityProbe }), BASELINE: Schema10.Struct({ entry: Baseline }) }
    },
    actors: { copying, baselining, generating, testing, reporting }
  }).createMachine({
    context: {
      baseline: { durationMs: 0, testCommand: [] },
      timeoutMs: config.timeoutMs ?? config.minimumTimeoutMs,
      failure: void 0,
      pool: void 0,
      pending: [],
      results: [],
      reported: false,
      notMutated: [],
      probes: [],
      hostRestarts: 0,
      poolResets: 0
    },
    output: ({ context }) => context,
    initial: "generating",
    on: {
      CANCEL: { target: ".interrupted" },
      BASELINE: ({ context, event }) => ({ context: { ...context, baseline: event.entry } }),
      PROBE: ({ context, event }) => ({ context: { ...context, probes: [...context.probes, event.entry] } }),
      SKIP: ({ context, event }) => ({ context: { ...context, notMutated: [...new Map([...context.notMutated, event.entry].map((entry) => [JSON.stringify(entry), entry])).values()] } }),
      RESULT: ({ context, event }) => ({ context: { ...context, results: [...context.results, event.result] } })
    },
    states: {
      copying: { invoke: { src: "copying", input: ({ context }) => context.pending.length, onDone: ({ context, event }) => Result2.isSuccess(event.output) ? { target: "baseline", context: { ...context, pool: event.output.success } } : { target: "failed", context: { ...context, failure: event.output.failure } } } },
      baseline: { invoke: {
        src: "baselining",
        input: ({ context }) => context.pool,
        onDone: ({ context, event }) => Result2.isSuccess(event.output) ? { target: "testing", context: { ...context, ...event.output.success } } : { target: "reporting", context: {
          ...context,
          failure: event.output.failure,
          baseline: event.output.failure._tag === "BaselineFailed" || event.output.failure._tag === "BaselineTimedOut" ? { durationMs: 0, testCommand: event.output.failure.command } : context.baseline
        } }
      } },
      generating: { invoke: { src: "generating", onDone: ({ context, event }) => Result2.isSuccess(event.output) ? { target: event.output.success.length ? "copying" : "reporting", context: { ...context, pending: event.output.success } } : { target: "reporting", context: { ...context, failure: event.output.failure } } } },
      testing: { invoke: {
        src: "testing",
        input: ({ context, self }) => ({
          state: context,
          // Queue completion before progress can trigger CANCEL. The parent's
          // FIFO mailbox commits this result before handling that cancellation.
          record: (result5) => send3(self, { type: "RESULT", result: result5 }),
          skip: (entry) => send3(self, { type: "SKIP", entry }),
          probe: (entry) => send3(self, { type: "PROBE", entry }),
          updateBaseline: (entry) => send3(self, { type: "BASELINE", entry })
        }),
        onDone: ({ context, event }) => ({ target: "reporting", context: {
          ...context,
          failure: Result2.isFailure(event.output) ? event.output.failure : context.failure
        } })
      } },
      reporting: { invoke: {
        src: "reporting",
        input: ({ context }) => context,
        onDone: ({ context, event }) => ({ target: "done", context: {
          ...context,
          ...Result2.isSuccess(event.output) ? event.output.success : {},
          reported: Result2.isSuccess(event.output),
          failure: Result2.isFailure(event.output) ? event.output.failure : context.failure
        } })
      } },
      interrupted: { invoke: {
        src: "reporting",
        input: ({ context }) => context,
        onDone: ({ context, event }) => ({ target: "done", context: {
          ...context,
          ...Result2.isSuccess(event.output) ? event.output.success : {},
          reported: Result2.isSuccess(event.output),
          failure: Result2.isFailure(event.output) ? event.output.failure : context.failure
        } })
      } },
      failed: { type: "final" },
      done: { type: "final" }
    }
  });
  const state = yield* Effect9.scoped(Effect9.gen(function* () {
    const actor = yield* createEffectActor3(machine);
    return yield* join2(actor).pipe(Effect9.orDie, Effect9.onInterrupt(() => Effect9.gen(function* () {
      yield* send3(actor, { type: "CANCEL" });
      yield* join2(actor).pipe(Effect9.orDie);
    })));
  }));
  if (state.failure !== void 0) return yield* state.failure;
  return report(state);
}, Effect9.scoped);

// packages/cli/src/bin.ts
import * as Effect14 from "effect/Effect";
import * as Layer5 from "effect/Layer";
import * as Stream9 from "effect/Stream";

// packages/cli/src/Command.ts
import * as Console8 from "effect/Console";
import * as Effect13 from "effect/Effect";
import * as FileSystem17 from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Path17 from "effect/Path";
import * as Ref from "effect/Ref";
import * as Schema14 from "effect/Schema";
import * as Stream8 from "effect/Stream";
import * as Command from "effect/cli/Command";
import * as Flag from "effect/cli/Flag";

// packages/cli/src/Diff.ts
import * as Effect10 from "effect/Effect";
import * as FileSystem11 from "effect/FileSystem";
import * as Path11 from "effect/Path";
import * as Schema11 from "effect/Schema";
import * as Stream6 from "effect/Stream";
import * as ChildProcess5 from "effect/process/ChildProcess";
var DiffMismatch = class extends Schema11.TaggedError()("DiffMismatch", {
  path: Schema11.String,
  message: Schema11.String
}) {
};
var parseDiff = (text, path) => Effect10.try({
  try: () => {
    const fail4 = (message) => {
      throw new DiffParseError({ path, message });
    };
    if (text === "") return [];
    const input = text.split("\n");
    if (input.at(-1) === "") input.pop();
    const patches = [];
    let i = 0;
    let sawFile = false;
    while (i < input.length) {
      const line = input[i++];
      if (line.startsWith("diff --git ") || /^(index |new file mode |deleted file mode |old mode |new mode |similarity index |rename from |rename to )/.test(line)) continue;
      if (!line.startsWith("--- ")) fail4("Expected a unified diff file header");
      const next = input[i++];
      if (!next?.startsWith("+++ ")) fail4("Missing new-side file header");
      const raw = next.slice(4).split("	")[0];
      const decoded = raw.startsWith('"') ? JSON.parse(raw) : raw;
      if (typeof decoded !== "string") fail4("Invalid file path");
      const file = String(decoded).replace(/^b\//, "");
      const lines2 = [];
      let hunks = 0;
      let previousEnd = 0;
      let previousOldEnd = 0;
      while (input[i]?.startsWith("@@")) {
        const match2 = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(?:.*)$/.exec(input[i++]);
        if (!match2) fail4("Invalid hunk header");
        let oldRemaining = Number(match2[2] ?? 1);
        let newRemaining = Number(match2[4] ?? 1);
        let newLine = Number(match2[3]);
        const oldStart = Number(match2[1]);
        const oldCount = oldRemaining;
        if (![oldStart, oldRemaining, newLine, newRemaining].every(Number.isSafeInteger)) fail4("Hunk range is not a safe integer");
        if (oldRemaining > 0 && oldStart === 0 || newRemaining > 0 && newLine === 0) fail4("Nonempty hunk cannot start at zero");
        if (newLine < previousEnd || oldStart < previousOldEnd) fail4("Overlapping or unordered hunks");
        let previousPrefix = "";
        const markNoNewline = () => {
          if (previousPrefix === "+" || previousPrefix === " ") {
            const last = lines2.at(-1);
            if (last === void 0 || last.noNewline) fail4("Unexpected no-newline marker");
            lines2[lines2.length - 1] = { ...last, noNewline: true };
          } else if (previousPrefix !== "-") fail4("Unexpected no-newline marker");
          previousPrefix = "";
        };
        hunks++;
        while (oldRemaining > 0 || newRemaining > 0) {
          const body = input[i++];
          if (body === "\\ No newline at end of file") {
            markNoNewline();
            continue;
          }
          if (body === void 0) fail4("Truncated hunk");
          const prefix = body[0];
          if (prefix === " " || prefix === "-") oldRemaining--;
          if (prefix === " " || prefix === "+") {
            newRemaining--;
            lines2.push({ number: newLine++, text: body.slice(1), added: prefix === "+", noNewline: false });
          } else if (prefix !== "-") fail4("Invalid hunk line");
          previousPrefix = prefix;
          if (oldRemaining < 0 || newRemaining < 0) fail4("Hunk count does not match its body");
        }
        if (input[i] === "\\ No newline at end of file") {
          markNoNewline();
          i++;
        }
        previousEnd = newLine;
        previousOldEnd = oldStart + oldCount;
      }
      if (hunks === 0) fail4("File has no hunks");
      sawFile = true;
      if (file !== "/dev/null") patches.push({ file, lines: lines2 });
    }
    if (!sawFile) fail4("No unified diff found");
    return patches;
  },
  catch: (error4) => Schema11.is(DiffParseError)(error4) ? error4 : new DiffParseError({ path, message: String(error4) })
});
var selectDiffScope = Effect10.fn("selectDiffScope")(function* (options) {
  const fs = yield* FileSystem11.FileSystem;
  const path = yield* Path11.Path;
  const diffPath = path.resolve(options.root, options.diffPath);
  const text = options.diffText ?? (yield* fs.readFileString(diffPath).pipe(Effect10.mapError((error4) => new DiffParseError({ path: diffPath, message: String(error4) }))));
  const patches = yield* parseDiff(text, diffPath);
  const gitRoot = yield* Effect10.scoped(Effect10.gen(function* () {
    const handle = yield* ChildProcess5.make("git", ["rev-parse", "--show-toplevel"], { cwd: options.root, stderr: "ignore" });
    const [output, code] = yield* Effect10.all([Stream6.mkString(Stream6.decodeText(handle.stdout)), handle.exitCode], { concurrency: "unbounded" });
    if (Number(code) !== 0 || !output.trim()) return options.root;
    const physicalRoot = yield* fs.realPath(options.root);
    return path.resolve(options.root, path.relative(physicalRoot, output.trim()));
  })).pipe(Effect10.catch(() => Effect10.succeed(options.root)));
  const changed = /* @__PURE__ */ new Map();
  for (const patch of patches) {
    const repositoryPath = path.resolve(gitRoot, patch.file);
    const candidates = [.../* @__PURE__ */ new Set([repositoryPath, path.resolve(options.root, patch.file)])];
    let absolute;
    for (const candidate of candidates) {
      const relative2 = path.relative(gitRoot, candidate);
      if (relative2 === ".." || relative2.startsWith(`..${path.sep}`) || path.isAbsolute(relative2)) {
        return yield* new DiffParseError({ path: diffPath, message: "Diff path escapes repository root" });
      }
      if (!(yield* fs.exists(candidate))) continue;
      const current = yield* fs.readFileString(candidate).pipe(Effect10.mapError((error4) => new DiffMismatch({ path: patch.file, message: String(error4) })));
      const lines2 = current.split("\n");
      const finalLine = current.endsWith("\n") ? lines2.length - 1 : lines2.length;
      if (patch.lines.every((line) => {
        const newlineMismatch = line.noNewline ? line.number !== finalLine || current.endsWith("\n") : line.number === finalLine && !current.endsWith("\n");
        return lines2[line.number - 1] === line.text && !newlineMismatch;
      })) {
        absolute = candidate;
        break;
      }
    }
    if (absolute === void 0) return yield* new DiffMismatch({ path: patch.file, message: "New-side lines do not match the tree at the Git toplevel or working directory" });
    const added = changed.get(absolute) ?? /* @__PURE__ */ new Set();
    for (const line of patch.lines) if (line.added) added.add(line.number);
    changed.set(absolute, added);
  }
  return {
    mutants: options.mutants.filter((mutant) => {
      const added = changed.get(path.resolve(options.root, mutant.file));
      const end = mutant.span.end.line - (mutant.span.end.column === 1 ? 1 : 0);
      return added !== void 0 && [...added].some((line) => line >= mutant.span.start.line && line <= end);
    }),
    notMutated: options.notMutated.filter((item) => changed.has(path.resolve(options.root, item.file)))
  };
});

// packages/cli/src/ExitCode.ts
var reportExitCode = (report) => report.results.some((result5) => result5.outcome === "missed") ? 2 : report.results.some((result5) => result5.outcome === "unreliable") ? 7 : report.results.some((result5) => result5.outcome === "untested") ? 2 : report.results.some((result5) => result5.outcome === "timeout") || report.failure?.startsWith("BaselineTimedOut:") ? 3 : 0;
var errorExitCode = (error4) => {
  switch (error4._tag) {
    case "BaselineFailed":
      return 4;
    case "BaselineTimedOut":
      return 3;
    case "TestSpawnError":
      return error4.kind === "vitest-version" ? 8 : 70;
    case "DiffMismatch":
      return 5;
    case "DiffParseError":
      return 6;
    case "DuplicateMutantId":
      return 9;
    case "ProgramLoadError":
    case "UsageError":
    case "ShowHelp":
    case "InvalidValue":
    case "MissingFlag":
    case "UnrecognizedArgument":
      return 1;
    default:
      return 70;
  }
};

// packages/cli/src/Reporter.ts
import * as Clock6 from "effect/Clock";
import * as Console7 from "effect/Console";
import * as Effect11 from "effect/Effect";
import * as FileSystem13 from "effect/FileSystem";
import * as Layer4 from "effect/Layer";
import * as Path13 from "effect/Path";
import * as Schema12 from "effect/Schema";
import * as Semaphore2 from "effect/Semaphore";

// packages/cli/src/UnifiedDiff.ts
var shortestEdits = (before, after) => {
  const frontier = /* @__PURE__ */ new Map([[1, 0]]);
  const trace = [];
  for (let distance = 0; distance <= before.length + after.length; distance++) {
    trace.push(new Map(frontier));
    for (let diagonal = -distance; diagonal <= distance; diagonal += 2) {
      const down = diagonal === -distance || diagonal !== distance && (frontier.get(diagonal - 1) ?? -Infinity) < (frontier.get(diagonal + 1) ?? -Infinity);
      let x = down ? frontier.get(diagonal + 1) ?? 0 : (frontier.get(diagonal - 1) ?? 0) + 1;
      let y = x - diagonal;
      while (x < before.length && y < after.length && before[x] === after[y]) {
        x++;
        y++;
      }
      frontier.set(diagonal, x);
      if (x < before.length || y < after.length) continue;
      const result5 = [];
      x = before.length;
      y = after.length;
      for (let depth = trace.length - 1; depth >= 0; depth--) {
        const previous = trace[depth];
        const k = x - y;
        const down2 = k === -depth || k !== depth && (previous.get(k - 1) ?? -Infinity) < (previous.get(k + 1) ?? -Infinity);
        const previousK = down2 ? k + 1 : k - 1;
        const previousX = previous.get(previousK) ?? 0;
        const previousY = previousX - previousK;
        while (x > previousX && y > previousY) {
          result5.push({ sign: " ", text: before[--x] });
          y--;
        }
        if (depth === 0) break;
        if (x === previousX) result5.push({ sign: "+", text: after[--y] });
        else result5.push({ sign: "-", text: before[--x] });
      }
      return result5.reverse();
    }
  }
  return [];
};
var edits = (before, after) => {
  let prefix = 0;
  while (prefix < before.length && prefix < after.length && before[prefix] === after[prefix]) prefix++;
  let suffix = 0;
  while (suffix < before.length - prefix && suffix < after.length - prefix && before[before.length - suffix - 1] === after[after.length - suffix - 1]) suffix++;
  const left = before.slice(prefix, before.length - suffix);
  const right = after.slice(prefix, after.length - suffix);
  const shared = new Set(left);
  const middle = right.some((text) => shared.has(text)) ? shortestEdits(left, right) : [...left.map((text) => ({ sign: "-", text })), ...right.map((text) => ({ sign: "+", text }))];
  return [
    ...before.slice(0, prefix).map((text) => ({ sign: " ", text })),
    ...middle,
    ...before.slice(before.length - suffix).map((text) => ({ sign: " ", text }))
  ];
};
var lines = (text) => {
  if (!text) return [];
  const result5 = text.split("\n");
  if (text.endsWith("\n")) result5.pop();
  else result5[result5.length - 1] += "\n\\ No newline at end of file";
  return result5;
};
var unifiedDiff = (original, modified, file) => {
  if (original === modified) return "";
  const changes = edits(lines(original), lines(modified));
  const positions = [];
  let old = 1;
  let next = 1;
  for (const edit of changes) {
    positions.push({ old, next });
    if (edit.sign !== "+") old++;
    if (edit.sign !== "-") next++;
  }
  const changed = changes.flatMap((edit, index) => edit.sign === " " ? [] : [index]);
  const quotePath = (path) => /[\s"\\]/.test(path) ? JSON.stringify(path) : path;
  const output = [`--- ${quotePath(`a/${file}`)}`, `+++ ${quotePath(`b/${file}`)}`];
  for (let i = 0; i < changed.length; i++) {
    const start = Math.max(0, changed[i] - 3);
    let last = changed[i];
    while (i + 1 < changed.length && changed[i + 1] - last <= 7) last = changed[++i];
    const hunk = changes.slice(start, last + 4);
    const oldCount = hunk.filter((edit) => edit.sign !== "+").length;
    const newCount = hunk.filter((edit) => edit.sign !== "-").length;
    const position = positions[start];
    output.push(`@@ -${oldCount ? position.old : position.old - 1},${oldCount} +${newCount ? position.next : position.next - 1},${newCount} @@`, ...hunk.map((edit) => edit.sign + edit.text));
  }
  return [...output, ""].join("\n");
};

// packages/cli/src/Summary.ts
var outcomeNames = ["caught", "missed", "timeout", "unviable", "untested", "unreliable"];
var backstopCosts = (report) => {
  const samples = report.results.flatMap((result5) => result5.backstopMs !== void 0 && Number.isFinite(result5.backstopMs) ? [result5.backstopMs] : []).sort((a, b) => a - b);
  if (!samples.length) return "";
  const percentile = (p) => samples[Math.max(0, Math.ceil(samples.length * p) - 1)].toFixed(1);
  return `; backstop per mutant p50 ${percentile(0.5)} ms, p90 ${percentile(0.9)} ms (${samples.length} measured)`;
};
var countsLine = (report, notMutated) => `${report.selected ?? report.results.length} selected, ${report.run ?? report.results.length} run, ${report.budgetSkipped ?? 0} budget-skipped; ` + outcomeNames.map((outcome) => `${report.results.filter((result5) => result5.outcome === outcome).length} ${outcome}`).join(", ") + `; ${notMutated} not mutated` + (report.hostRestarts === void 0 ? "" : `; ${report.hostRestarts} host restarts, ${report.poolResets ?? 0} pool resets`) + backstopCosts(report);
var cell = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("\\", "\\\\").replaceAll("|", "\\|").replaceAll("`", "&#96;").replace(/[\r\n]+/g, " ");
var markdownSummary = (options) => {
  const { report, path } = options;
  const rows = report.results.filter((result5) => result5.outcome === "missed" || result5.outcome === "timeout" || result5.outcome === "untested" || result5.outcome === "unreliable");
  const exit = report.failure?.startsWith("BaselineFailed") ? 4 : reportExitCode(report);
  return [
    options.marker,
    countsLine(report, options.notMutated),
    "",
    ...report.failure === void 0 ? [] : [`Failure: ${cell(report.failure)}`, ""],
    options.advisory ? `Advisory: would exit ${exit} without --advisory.` : `Exit code: ${exit}.`,
    "",
    ...rows.length ? ["| File:line | Function | Description | Outcome |", "| --- | --- | --- | --- |"] : report.failure === void 0 ? ["No actionable mutants."] : [],
    ...rows.slice(0, 50).map(({ mutant, outcome }) => `| ${cell(path.relative(options.gitRoot, path.resolve(options.root, mutant.file)).replaceAll("\\", "/"))}:${mutant.span.start.line} | ${cell(mutant.functionName)} | ${cell(mutant.description)} | ${outcome} |`),
    ...rows.length > 50 ? ["", `and ${rows.length - 50} more`] : [],
    ""
  ].join("\n");
};

// packages/cli/src/Reporter.ts
var mutantLine = (mutant, root, path) => `${path.relative(root, path.resolve(root, mutant.file))}:${mutant.span.start.line}:${mutant.span.start.column}: ${mutant.description.replace(mutant.returnType, shortType(mutant.displayReturnType ?? mutant.returnType))} [${mutant.id}]`;
var shortType = (text) => {
  const line = text.replace(/\s+/g, " ");
  return line.length > 80 ? line.slice(0, 79) + "\u2026" : line;
};
var outcomes = ["caught", "missed", "timeout", "unviable", "untested", "unreliable"];
var jsonReport = Schema12.encodeEffect(Schema12.fromJsonString(RunReport));
var logText = (result5) => [
  ..."output" in result5 && typeof result5.output === "string" ? [result5.output] : [],
  ...result5.diagnostics
].join("\n");
var makeReporter = Effect11.fn("makeReporter")(function* (options) {
  const fs = yield* FileSystem13.FileSystem;
  const path = yield* Path13.Path;
  const dir = path.resolve(options.root, options.outDir);
  const started = yield* Clock6.currentTimeMillis;
  const semaphore = yield* Semaphore2.make(1);
  const results = [];
  let pendingError;
  let summarized = false;
  const telemetryWarned = /* @__PURE__ */ new Set();
  const writeError = (error4) => new ReportWriteError({ path: dir, message: String(error4) });
  const ids = /* @__PURE__ */ new Set();
  for (const mutant of options.mutants) {
    if (!/^[A-Za-z0-9_-]+$/.test(mutant.id) || ids.has(mutant.id)) return yield* writeError("Mutant ids must be unique safe filenames");
    ids.add(mutant.id);
  }
  yield* Effect11.gen(function* () {
    const relative2 = path.relative(dir, path.resolve(options.root));
    if (relative2 === "" || relative2 !== ".." && !relative2.startsWith(`..${path.sep}`) && !path.isAbsolute(relative2)) {
      return yield* new ReportWriteError({ path: dir, message: "Output cannot be the project root or an ancestor" });
    }
    if (yield* fs.exists(dir)) {
      if (!(yield* fs.exists(path.join(dir, "mutants.json")))) return yield* writeError("Existing output is not a mutant report; choose another --output");
      if (yield* fs.exists(`${dir}.old`)) {
        if (!(yield* fs.exists(path.join(`${dir}.old`, "mutants.json")))) return yield* writeError("Previous output is not a mutant report; choose another --output");
        yield* fs.remove(`${dir}.old`, { recursive: true });
      }
      yield* fs.rename(dir, `${dir}.old`);
    }
    yield* fs.makeDirectory(path.join(dir, "diff"), { recursive: true });
    yield* fs.makeDirectory(path.join(dir, "logs"), { recursive: true });
  }).pipe(Effect11.mapError(writeError));
  const encodedMutants = yield* Schema12.encodeEffect(Schema12.fromJsonString(Schema12.Array(Mutant)))(options.mutants).pipe(Effect11.mapError(writeError));
  yield* fs.writeFileString(path.join(dir, "mutants.json"), encodedMutants).pipe(Effect11.mapError(writeError));
  yield* fs.writeFileString(path.join(dir, "not-mutated.txt"), (options.notMutated ?? []).map((item) => `${path.relative(options.root, item.file)}:${item.span?.start.line ?? "?"}:${item.span?.start.column ?? "?"}: ${item.functionName}: ${item.reason}
`).join("")).pipe(Effect11.mapError(writeError));
  yield* Effect11.forEach(outcomes, (outcome) => fs.writeFileString(path.join(dir, `${outcome}.txt`), ""), { discard: true }).pipe(Effect11.mapError(writeError));
  for (const mutant of options.mutants) {
    const original = yield* fs.readFileString(path.resolve(options.root, mutant.file)).pipe(Effect11.mapError(writeError));
    yield* fs.writeFileString(path.join(dir, "diff", `${mutant.id}.diff`), unifiedDiff(original, original.slice(0, mutant.replacement.startOffset) + mutant.replacement.text + original.slice(mutant.replacement.endOffset), path.relative(options.root, path.resolve(options.root, mutant.file)).replaceAll("\\", "/"))).pipe(Effect11.mapError(writeError));
  }
  const writeLists = (items) => Effect11.forEach(outcomes, (outcome) => {
    const lines2 = items.filter((result5) => result5.outcome === outcome).map((result5) => mutantLine(result5.mutant, options.root, path));
    return fs.writeFileString(path.join(dir, `${outcome}.txt`), lines2.length === 0 ? "" : lines2.join("\n") + "\n");
  }, { discard: true });
  const service = Reporter.of({
    progress: (result5) => semaphore.withPermit(Effect11.gen(function* () {
      results.push(result5);
      if (!options.markdown?.stdout) yield* Console7.log(`${result5.outcome} ${mutantLine(result5.mutant, options.root, path)} (${result5.durationMs}ms)`);
      yield* Effect11.gen(function* () {
        if (!ids.has(result5.mutant.id)) return yield* writeError("Progress result does not belong to this report");
        yield* writeLists(results);
        yield* fs.writeFileString(path.join(dir, "logs", `${result5.mutant.id}.log`), logText(result5));
      }).pipe(Effect11.catch((error4) => Effect11.gen(function* () {
        if (pendingError === void 0) {
          pendingError = writeError(error4);
          yield* Console7.warn(`Report write failed: ${pendingError.message}`);
        }
      })));
    })),
    write: (report) => semaphore.withPermit(Effect11.gen(function* () {
      if (pendingError !== void 0) return yield* pendingError;
      const notMutated = [...new Map([...options.notMutated ?? [], ...report.notMutated ?? []].map((item) => [JSON.stringify(item), item])).values()];
      yield* fs.writeFileString(path.join(dir, "not-mutated.txt"), notMutated.map((item) => `${path.relative(options.root, item.file)}:${item.span?.start.line ?? "?"}:${item.span?.start.column ?? "?"}: ${item.functionName}: ${item.reason}
`).join("")).pipe(Effect11.mapError(writeError));
      const telemetry = sanitizeReportTelemetry(report);
      const counted = {
        ...telemetry.report,
        notMutated,
        selected: options.selected ?? options.mutants.length,
        run: report.results.length,
        budgetSkipped: options.budgetSkipped ?? 0
      };
      const encoded = yield* jsonReport(counted).pipe(Effect11.mapError(writeError));
      yield* fs.writeFileString(path.join(dir, "outcomes.json.tmp"), encoded).pipe(Effect11.mapError(writeError));
      yield* fs.rename(path.join(dir, "outcomes.json.tmp"), path.join(dir, "outcomes.json")).pipe(Effect11.mapError(writeError));
      yield* writeLists(report.results).pipe(Effect11.mapError(writeError));
      for (const result5 of report.results) {
        if (!ids.has(result5.mutant.id)) return yield* writeError("Final result does not belong to this report");
        yield* fs.writeFileString(path.join(dir, "logs", `${result5.mutant.id}.log`), logText(result5)).pipe(Effect11.mapError(writeError));
      }
      for (const warning of telemetry.warnings) if (!telemetryWarned.has(warning)) {
        telemetryWarned.add(warning);
        yield* Console7.warn(warning);
      }
      if (options.markdown !== void 0) {
        const markdown = markdownSummary({ ...options.markdown, root: options.root, path, report: counted, notMutated: notMutated.length });
        for (const file of new Set(options.markdown.files)) {
          yield* fs.writeFileString(file, markdown).pipe(Effect11.mapError((error4) => new ReportWriteError({ path: file, message: String(error4) })));
        }
        if (!summarized && options.markdown.stdout) yield* Console7.log(markdown);
      }
      if (summarized) return;
      summarized = true;
      if (report.results.some((result5) => result5.outcome === "unreliable")) yield* Console7.warn("Unreliable: the configured Vitest run cannot see all tests. See unreliable.txt and per-mutant diagnostics; these are not missed mutants.");
      const elapsed = (yield* Clock6.currentTimeMillis) - started;
      if (!options.markdown?.stdout) yield* Console7.log(countsLine(counted, notMutated.length) + `; ${(elapsed / 1e3).toFixed(2)}s`);
      if (options.markdown === void 0 && report.failure !== void 0) yield* Console7.warn(report.failure);
    }))
  });
  return service;
});

// packages/cli/src/Git.ts
import * as Effect12 from "effect/Effect";
import * as FileSystem15 from "effect/FileSystem";
import * as Path15 from "effect/Path";
import * as Schema13 from "effect/Schema";
import * as Stream7 from "effect/Stream";
import * as ChildProcess6 from "effect/process/ChildProcess";
var UsageError = class extends Schema13.TaggedError()("UsageError", { message: Schema13.String }) {
};
var git = Effect12.fn("git")(function* (root, args) {
  const command = `git ${args.join(" ")}`;
  return yield* Effect12.scoped(Effect12.gen(function* () {
    const handle = yield* ChildProcess6.make("git", args, { cwd: root });
    const [stdout, stderr, code] = yield* Effect12.all([
      Stream7.mkString(Stream7.decodeText(handle.stdout)),
      Stream7.mkString(Stream7.decodeText(handle.stderr)),
      handle.exitCode
    ], { concurrency: "unbounded" });
    if (Number(code) !== 0) return yield* new UsageError({ message: `${command}:
${stderr}` });
    return stdout;
  })).pipe(Effect12.mapError((error4) => error4._tag === "UsageError" ? error4 : new UsageError({ message: `${command}: ${String(error4)}` })));
});
var repositoryRoot = Effect12.fn("repositoryRoot")(function* (root) {
  const path = yield* Path15.Path;
  const fs = yield* FileSystem15.FileSystem;
  const top = (yield* git(root, ["rev-parse", "--show-toplevel"])).trim();
  const physical = yield* fs.realPath(root).pipe(Effect12.mapError((error4) => new UsageError({ message: String(error4) })));
  return path.resolve(root, path.relative(physical, top));
});

// packages/cli/src/Command.ts
var flags = {
  list: Flag.Boolean("list").pipe(Flag.withDefault(false), Flag.withDescription("List mutants and skipped function count without running tests")),
  inDiff: Flag.String("in-diff").pipe(Flag.optional, Flag.withDescription("Only mutate bodies overlapping this unified diff")),
  inDiffRange: Flag.String("in-diff-range").pipe(Flag.optional, Flag.withDescription("Only mutate bodies overlapping git diff A...B or A..B; exclusive with --in-diff")),
  maxMutants: Flag.Int("max-mutants").pipe(Flag.optional, Flag.withDescription("Keep first N selected mutants ordered by repository path, line, column, id; N >= 0")),
  format: Flag.String("format").pipe(Flag.withDefault("text"), Flag.withDescription("Output format: text (default), json (--list only), or github (Markdown and GITHUB_STEP_SUMMARY)")),
  summaryMd: Flag.String("summary-md").pipe(Flag.optional, Flag.withDescription("Write Markdown summary to this file")),
  summaryMarker: Flag.String("summary-marker").pipe(Flag.withDefault("<!-- mutant.cafe -->"), Flag.withDescription("Override the first-line sticky-comment marker")),
  advisory: Flag.Boolean("advisory").pipe(Flag.withDefault(false), Flag.withDescription("Exit 0 for outcomes and baseline failure; keep usage/internal errors")),
  include: Flag.String("file").pipe(Flag.atLeast(0), Flag.withDescription("Include source glob relative to package root; repeatable")),
  exclude: Flag.String("exclude").pipe(Flag.atLeast(0), Flag.withDescription("Exclude source glob; repeatable")),
  exportedOnly: Flag.Boolean("exported-only").pipe(Flag.withDefault(false), Flag.withDescription("Only exported binding paths, returned curried functions and Layer service methods; exclude local helpers")),
  warm: Flag.Boolean("warm").pipe(Flag.withDefault(false), Flag.withDescription("Force a persistent Vitest instance instead of automatic selection")),
  cold: Flag.Boolean("cold").pipe(Flag.withDefault(false), Flag.withDescription("Start a fresh Vitest process for each test execution")),
  jobs: Flag.Int("jobs").pipe(Flag.optional, Flag.withDescription("Concurrent scratch/test workers; default 1")),
  timeout: Flag.Finite("timeout").pipe(Flag.optional, Flag.withDescription("Absolute test timeout in seconds, including startup")),
  baselineTimeout: Flag.Finite("baseline-timeout").pipe(Flag.optional, Flag.withDescription("Overall baseline deadline in seconds, including selection and startup; default 1800 (30 minutes)")),
  timeoutMultiplier: Flag.Finite("timeout-multiplier").pipe(Flag.optional, Flag.withDescription("Baseline duration multiplier; default 5")),
  minimumTimeout: Flag.Finite("minimum-test-timeout").pipe(Flag.optional, Flag.withDescription("Minimum test timeout in seconds")),
  output: Flag.String("output").pipe(Flag.withDefault("mutants.out"), Flag.withDescription("Report directory; default mutants.out")),
  tsconfig: Flag.String("tsconfig").pipe(Flag.withDefault("tsconfig.json"), Flag.withDescription("TypeScript project path; default tsconfig.json"))
};
var makeCommand = (options) => Command.make("mutant-cafe", flags, (input) => Effect13.gen(function* () {
  const fs = yield* FileSystem17.FileSystem;
  const path = yield* Path17.Path;
  const root = path.resolve(options.root);
  if (input.cold && input.warm) return yield* new UsageError({ message: "--warm and --cold are mutually exclusive" });
  const range = Option.getOrUndefined(input.inDiffRange);
  const inDiff = Option.getOrUndefined(input.inDiff);
  const maxMutants = Option.getOrUndefined(input.maxMutants);
  const summaryMd = Option.getOrUndefined(input.summaryMd);
  if (range !== void 0 && inDiff !== void 0) return yield* new UsageError({ message: "--in-diff-range and --in-diff are mutually exclusive" });
  if (range !== void 0 && (!/^[^\s.][^\s]*\.{2,3}[^\s.][^\s]*$/.test(range) || range.startsWith("-") || range.includes("...."))) {
    return yield* new UsageError({ message: "--in-diff-range expects A...B or A..B" });
  }
  if (maxMutants !== void 0 && (!Number.isSafeInteger(maxMutants) || maxMutants < 0)) return yield* new UsageError({ message: "--max-mutants must be a nonnegative safe integer" });
  if (!["text", "json", "github"].includes(input.format) || input.format === "json" && !input.list) return yield* new UsageError({ message: "--format expects text, github, or json with --list" });
  if (/[\r\n]/.test(input.summaryMarker)) return yield* new UsageError({ message: "--summary-marker must be one line" });
  const gitRoot = range !== void 0 ? yield* repositoryRoot(root) : yield* repositoryRoot(root).pipe(Effect13.catch(() => Effect13.succeed(root)));
  const diffText = range === void 0 ? void 0 : yield* git(gitRoot, ["diff", "--no-ext-diff", "--no-color", range, "--"]);
  const configPath = path.join(root, "mutants.config.json");
  const fileConfig = (yield* fs.exists(configPath)) ? yield* fs.readFileString(configPath).pipe(
    Effect13.flatMap(Schema14.decodeEffect(Schema14.fromJsonString(ConfigFile))),
    Effect13.mapError((error4) => new UsageError({ message: `Invalid mutants.config.json: ${String(error4)}` }))
  ) : {};
  const timeoutMs = Option.map(input.timeout, (seconds) => Math.ceil(seconds * 1e3));
  const config = yield* Schema14.decodeEffect(RunConfig)({
    root,
    tsconfig: input.tsconfig,
    exportedOnly: input.exportedOnly,
    include: input.include.length > 0 ? input.include : fileConfig.include ?? ["**/*.{ts,tsx}"],
    explicitIncludes: input.include.length > 0 || fileConfig.include !== void 0,
    exclude: input.exclude.length > 0 ? input.exclude : fileConfig.exclude ?? [],
    functionFilter: fileConfig.functionFilter ?? [],
    ...inDiff === void 0 ? {} : { inDiff },
    cold: input.cold,
    warm: input.warm,
    jobs: Option.getOrElse(input.jobs, () => fileConfig.jobs ?? 1),
    ...Option.isSome(timeoutMs) ? { timeoutMs: timeoutMs.value } : {},
    baselineTimeoutMs: Option.match(input.baselineTimeout, { onNone: () => fileConfig.baselineTimeoutMs ?? DEFAULT_BASELINE_TIMEOUT_MS, onSome: (seconds) => Math.ceil(seconds * 1e3) }),
    timeoutMultiplier: Option.getOrElse(input.timeoutMultiplier, () => fileConfig.timeoutMultiplier ?? 5),
    minimumTimeoutMs: Option.match(input.minimumTimeout, { onNone: () => fileConfig.minimumTimeoutMs ?? 2e4, onSome: (seconds) => Math.ceil(seconds * 1e3) }),
    neverTimeoutMs: 1e3,
    outDir: input.output
  }).pipe(Effect13.mapError((error4) => new UsageError({ message: String(error4) })));
  if (config.jobs < 1 || config.timeoutMultiplier <= 0 || config.minimumTimeoutMs <= 0 || config.timeoutMs !== void 0 && config.timeoutMs <= 0 || config.baselineTimeoutMs !== void 0 && config.baselineTimeoutMs <= 0) {
    return yield* new UsageError({ message: "Jobs and timeout values must be positive" });
  }
  const source = yield* MutantSource;
  const metadata = reportMetadata(source.typescriptVersion);
  const generated = yield* Stream8.runCollect(source.generate(config)).pipe(
    Effect13.mapError((error4) => error4._tag === "ProgramLoadError" && error4.reason === "selection" ? new UsageError({ message: error4.diagnostics.join("\n") }) : error4)
  );
  const skipped2 = yield* source.notMutated(config);
  const selected = inDiff === void 0 && diffText === void 0 ? { mutants: generated, notMutated: skipped2 } : yield* selectDiffScope({ root, diffPath: inDiff ?? `git diff ${range}`, ...diffText === void 0 ? {} : { diffText }, mutants: generated, notMutated: skipped2 });
  const scratch = yield* Scratch;
  const roots = selected.mutants.length && scratch.inspect ? yield* scratch.inspect(root) : [];
  const eligible = yield* excludeLinkedCandidates(root, selected.mutants, roots);
  const relative2 = (mutant) => path.relative(gitRoot, path.resolve(root, mutant.file)).replaceAll("\\", "/");
  const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  const ordered = [...eligible.mutants].sort((a, b) => compare(relative2(a), relative2(b)) || a.span.start.line - b.span.start.line || a.span.start.column - b.span.start.column || compare(a.id, b.id));
  const mutants = ordered.slice(0, maxMutants);
  const notMutated = [...new Map([...selected.notMutated, ...eligible.notMutated].map((entry) => [JSON.stringify(entry), entry])).values()];
  const counts = { selected: ordered.length, run: 0, budgetSkipped: ordered.length - mutants.length };
  if (mutants.length === 0) {
    const cause = ordered.length > 0 ? "budget" : eligible.notMutated.length > 0 ? "linked ignored trees" : range !== void 0 ? "range" : inDiff !== void 0 || diffText !== void 0 ? "diff" : config.functionFilter.length || config.exportedOnly ? "filter" : "file selection";
    yield* Console8.error(`0 mutants selected (${counts.selected} before budget); cause: ${cause}. Baseline skipped.`);
  }
  const markdown = input.format === "github" || summaryMd !== void 0 ? {
    gitRoot,
    marker: input.summaryMarker,
    advisory: input.advisory,
    stdout: input.format === "github",
    files: [
      ...summaryMd === void 0 ? [] : [path.resolve(root, summaryMd)],
      ...input.format === "github" && process.env.GITHUB_STEP_SUMMARY ? [process.env.GITHUB_STEP_SUMMARY] : []
    ]
  } : void 0;
  if (input.list && markdown !== void 0) {
    const text = markdownSummary({
      ...markdown,
      root,
      path,
      notMutated: notMutated.length,
      report: { ...metadata, schemaVersion: 2, tool: "mutant.cafe", root, baseline: { durationMs: 0, testCommand: [] }, timeoutMs: 0, results: [], ...counts }
    });
    for (const file of new Set(markdown.files)) yield* fs.writeFileString(file, text).pipe(
      Effect13.mapError((error4) => new ReportWriteError({ path: file, message: String(error4) }))
    );
    if (markdown.stdout) {
      yield* Console8.log(text);
      if (options.onExit !== void 0) yield* options.onExit(0);
      return;
    }
  }
  if (input.list && input.format === "json") {
    yield* Console8.log(yield* Schema14.encodeEffect(Schema14.fromJsonString(MutantList))({ ...metadata, schemaVersion: 2, tool: "mutant.cafe", mutants, notMutated, counts }));
    if (options.onExit !== void 0) yield* options.onExit(0);
    return;
  }
  if (input.list) {
    for (const mutant of mutants) yield* Console8.log(mutantLine(mutant, config.root, path));
    const perFile = /* @__PURE__ */ new Map();
    for (const mutant of mutants) {
      const file = path.relative(root, path.resolve(root, mutant.file));
      perFile.set(file, (perFile.get(file) ?? 0) + 1);
    }
    for (const [file, count] of [...perFile].sort(([a], [b]) => a.localeCompare(b))) yield* Console8.log(`${file}: ${count} mutants`);
    yield* Console8.log(`${mutants.length} mutants total; ${notMutated.length} not mutated; ${counts.selected} selected, 0 run, ${counts.budgetSkipped} budget-skipped`);
    if (options.onExit !== void 0) yield* options.onExit(0);
    return;
  }
  const reporter = yield* makeReporter({ root, outDir: config.outDir, mutants, notMutated, selected: counts.selected, budgetSkipped: counts.budgetSkipped, ...markdown === void 0 ? {} : { markdown } });
  const report = yield* (mutants.length === 0 ? Effect13.succeed({
    ...metadata,
    schemaVersion: 2,
    tool: "mutant.cafe",
    root,
    baseline: { durationMs: 0, testCommand: [] },
    timeoutMs: 0,
    results: []
  }) : options.run(config, mutants)).pipe(
    Effect13.provideService(Reporter, reporter),
    Effect13.catchTag("BaselineFailed", (error4) => Effect13.gen(function* () {
      const failed = {
        ...metadata,
        schemaVersion: 2,
        tool: "mutant.cafe",
        root,
        baseline: { durationMs: 0, testCommand: error4.command },
        timeoutMs: config.timeoutMs ?? config.minimumTimeoutMs,
        results: [],
        failure: `BaselineFailed: ${formatTestCommand(error4.command)}
${error4.output.slice(-8e3)}`
      };
      yield* reporter.write(failed);
      if (!input.advisory) return yield* error4;
      if (markdown === void 0) yield* Console8.log("Advisory: baseline failed; would exit 4 without --advisory.");
      return failed;
    })),
    Effect13.catchTag("BaselineTimedOut", (error4) => Effect13.gen(function* () {
      const timedOut = {
        ...metadata,
        schemaVersion: 2,
        tool: "mutant.cafe",
        root,
        baseline: { durationMs: 0, testCommand: error4.command },
        timeoutMs: config.timeoutMs ?? config.minimumTimeoutMs,
        results: [],
        failure: `BaselineTimedOut: ${error4.message}`
      };
      yield* reporter.write(timedOut);
      if (!input.advisory) return yield* error4;
      return timedOut;
    }))
  );
  if (input.advisory && reportExitCode(report) !== 0 && markdown === void 0) yield* Console8.log(`Advisory: would exit ${reportExitCode(report)} without --advisory.`);
  yield* reporter.write(report);
  if (options.onExit !== void 0) yield* options.onExit(input.advisory ? 0 : reportExitCode(report));
}));
var runCli = Effect13.fn("runCli")(function* (options) {
  const code = yield* Ref.make(0);
  const command = makeCommand({ ...options, onExit: (value) => Ref.set(code, value) });
  yield* Command.runWith(command, { version: reportIdentity.toolVersion })(options.args).pipe(
    Effect13.catch((error4) => Effect13.gen(function* () {
      yield* Console8.error(error4._tag === "ProgramLoadError" ? `${error4.tsconfig}:
${error4.diagnostics.join("\n")}` : error4._tag === "TestSpawnError" && error4.kind === "vitest-version" ? error4.message : error4._tag === "BaselineTimedOut" || error4._tag === "DuplicateMutantId" ? error4.message : error4._tag === "BaselineFailed" ? `Baseline failed (${error4.exitCode}): ${formatTestCommand(error4.command)}
${error4.output.slice(-8e3)}` : String(error4));
      yield* Ref.set(code, errorExitCode(error4));
    })),
    Effect13.catchDefect((defect) => Effect13.gen(function* () {
      yield* Console8.error(`Internal error: ${String(defect)}`);
      yield* Ref.set(code, 70);
    }))
  );
  return yield* Ref.get(code);
});

// packages/cli/src/bin.ts
var run = (config, mutants) => runMutants(config, Stream9.fromIterable(mutants));
var live = Layer5.mergeAll(MutantSourceLive, ScratchLive, TestRunnerLive).pipe(
  Layer5.provideMerge(NodeServices.layer)
);
var main = Effect14.gen(function* () {
  const code = yield* runCli({ root: process.cwd(), args: process.argv.slice(2), run });
  yield* Effect14.sync(() => {
    process.exitCode = code;
  });
}).pipe(Effect14.provide(live));
NodeRuntime.runMain(main);
//# sourceMappingURL=bin.js.map
