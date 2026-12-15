// @effect-diagnostics-next-line nodeBuiltinImport:off -- copy.include outside Git needs glob matching; Effect Path has no matchesGlob.
import { matchesGlob } from "node:path";
import { Scratch, ScratchError, type Mutant, type ScratchDir, type ScratchKeep } from "@mutant-cafe/core";
import * as Effect from "effect/Effect";
import * as Console from "effect/Console";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import type * as PlatformError from "effect/PlatformError";
import * as ChildProcess from "effect/process/ChildProcess";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as Stream from "effect/Stream";
import * as Schema from "effect/Schema";
import { poisonInsertion } from "./Poison.ts";

export const ScratchLive = Layer.effect(Scratch, Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const failure = (operation: string, location: string, error: { readonly message: string }) =>
    new ScratchError({ operation, path: location, message: error.message });

  const skipVanished = (from: string, to: string) => <E extends PlatformError.PlatformError | ScratchError>(effect: Effect.Effect<void, E>) => effect.pipe(Effect.catch(error => {
    if (error._tag !== "PlatformError" || error.reason._tag !== "NotFound") return Effect.fail(error);
    return Effect.gen(function* () {
      const entry = yield* fs.lstat(from).pipe(Effect.result);
      if (entry._tag === "Success") {
        if (entry.success.type !== "SymbolicLink") return yield* Effect.fail(error);
        const target = yield* fs.stat(from).pipe(Effect.result);
        if (target._tag === "Success") return yield* Effect.fail(error);
        if (target.failure.reason._tag !== "NotFound") return yield* Effect.fail(target.failure);
        yield* Console.warn(`Warning: scratch copy skipped a dangling symlink: ${from}`);
      } else if (entry.failure.reason._tag !== "NotFound") return yield* Effect.fail(entry.failure);
      // Only our partial destination is removed, never a source entry.
      yield* fs.remove(to, { recursive: true, force: true });
      yield* Effect.logDebug("Scratch copy skipped a vanished source", { source: from });
    });
  }));

  // Package-relative paths named by a package's entry fields: the top-level
  // tree for ordinary output, but only the entry's own path inside .alchemy
  // state. Undefined when package.json cannot be decoded; empty when it is
  // not a regular file.
  const PackageEntries = Schema.fromJsonString(Schema.Struct({
    exports: Schema.optional(Schema.Unknown), imports: Schema.optional(Schema.Unknown),
    main: Schema.optional(Schema.String), module: Schema.optional(Schema.String), types: Schema.optional(Schema.String)
  }));
  const targets = (entry: unknown): ReadonlyArray<string> => typeof entry === "string" ? [entry]
    : Array.isArray(entry) ? entry.flatMap(targets)
    : entry !== null && typeof entry === "object" ? Object.values(entry).flatMap(targets) : [];
  const isFile = (file: string) => fs.stat(file).pipe(Effect.map(info => info.type === "File"), Effect.catch(() => Effect.succeed(false)));
  const entryPaths = (file: string) => Effect.gen(function* () {
    if (!(yield* isFile(file))) return [];
    const decoded = yield* Schema.decodeEffect(PackageEntries)(yield* fs.readFileString(file)).pipe(Effect.result);
    if (decoded._tag === "Failure") return undefined;
    const pkg = decoded.success;
    const root = path.dirname(file);
    const entries = [...targets(pkg.exports), ...targets(pkg.imports)].filter(entry => entry.startsWith("./"));
    entries.push(...[pkg.main, pkg.module, pkg.types].filter((entry): entry is string => entry !== undefined));
    const kept = new Set<string>();
    for (const entry of entries) {
      const relative = path.relative(root, path.resolve(root, entry));
      if (!relative || relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) continue;
      const parts = relative.split(path.sep);
      const first = parts[0]!;
      if (["node_modules", ".git"].includes(first)) continue;
      if (first !== ".alchemy") { kept.add(first); continue; }
      // Never keep .alchemy wholesale: only the entry's own path, or the
      // files its wildcard pattern matches (see entryFiles).
      if (parts.length > 1) kept.add(relative);
    }
    return [...kept];
  });
  // Package exports `*` matches any substring, including "/".
  const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const entryPattern = (entry: string) => new RegExp("^" + entry.split("*").map(escapeRegExp).join(".*") + "$");
  const isDirectory = (file: string) => fs.stat(file).pipe(Effect.map(info => info.type === "Directory"), Effect.catch(() => Effect.succeed(false)));
  // Regular files below dir, or dir itself when it is a file. Never descends
  // into node_modules or the hard-skipped agent/VCS directories.
  const walkFiles = (dir: string): Effect.Effect<ReadonlyArray<string>> => Effect.gen(function* () {
    if (!(yield* isDirectory(dir))) return (yield* isFile(dir)) ? [dir] : [];
    const found: Array<string> = [];
    const names = yield* fs.readDirectory(dir).pipe(Effect.catch(() => Effect.succeed<Array<string>>([])));
    for (const name of names) {
      if (excludedParts.includes(name)) continue;
      found.push(...(yield* walkFiles(path.join(dir, name))));
    }
    return found;
  });
  // Files an entry names: a wildcard entry is matched against the files under
  // its fixed prefix; any other entry is its own path.
  const entryFiles = (packageDir: string, entry: string) => Effect.gen(function* () {
    if (!entry.includes("*")) return [path.join(packageDir, entry)];
    const parts = entry.split(path.sep);
    const prefix = path.join(packageDir, ...parts.slice(0, parts.findIndex(part => part.includes("*"))));
    const pattern = entryPattern(entry);
    return (yield* walkFiles(prefix)).filter(file => pattern.test(path.relative(packageDir, file)));
  });
  const inside = (root: string, target: string) => {
    const relative = path.relative(root, target);
    return relative !== "" && relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
  };
  const excludedParts = ["node_modules", ".git", "mutants.out", ".agent_sources", ".agent-sources", ".brain", ".pi", ".rift"];

  const discover = Effect.fn("Scratch.discover")(function* (root: string, keep: Required<ScratchKeep>) {
      let source = path.resolve(root);
      // Preserve workspace-relative tsconfig extends and local package imports.
      // Vitest still runs in the requested package, not at the workspace root.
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
      const git = (args: ReadonlyArray<string>, cwd = source) => Effect.scoped(Effect.gen(function* () {
        const env = { ...process.env };
        for (const key of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE"]) delete env[key];
        const child = yield* spawner.spawn(ChildProcess.make("git", ["-C", cwd, ...args], { stdin: "ignore", env, extendEnv: false }));
        const [code, output] = yield* Effect.all([child.exitCode, child.stdout.pipe(Stream.decodeText(), Stream.mkString), child.stderr.pipe(Stream.runDrain)], { concurrency: "unbounded" });
        return { code, output };
      }));
      // Git is optional outside repositories. Do not make a non-Git project
      // depend on a Git executable merely to retain the recursive fallback.
      let gitAncestor = source;
      let inRepository = false;
      while (true) {
        if (yield* fs.exists(path.join(gitAncestor, ".git"))) { inRepository = true; break; }
        const parent = path.dirname(gitAncestor);
        if (parent === gitAncestor) break;
        gitAncestor = parent;
      }
      let selected: Set<string> | undefined;
      let directories: Set<string> | undefined;
      const linked = new Set<string>();
      const unreadable = new Set<string>();
      const ignoredRoots = new Set<string>();
      const pruneUnreadable = (location: string) => Effect.gen(function* () {
        unreadable.add(location);
        yield* Console.warn(`Warning: scratch copy skipped an unreadable ignored tree: ${location}`);
      });
      const originalSource = source;
      const originalCopyRoot = copyRoot;
      if (inRepository) yield* Effect.gen(function* () {
        const repository = yield* git(["rev-parse", "--show-toplevel"]);
        if (repository.code !== 0) return yield* new ScratchError({ operation: "git rev-parse", path: source, message: `Git exited ${repository.code}` });
        // Git returns physical paths (not /tmp aliases); use the same basis
        // before deriving the scratch package path or remapping self-links.
        source = yield* fs.realPath(source);
        copyRoot = path.resolve(repository.output.trim());
        const files = yield* git(["ls-files", "--cached", "--others", "--exclude-standard", "--full-name", "-z"], copyRoot).pipe(Effect.mapError(error => failure("git", source, error)));
        if (files.code !== 0) return yield* Effect.fail(new ScratchError({ operation: "git ls-files", path: source, message: `Git exited ${files.code}` }));
        selected = new Set(files.output.split("\0").filter(Boolean).map(file => path.resolve(copyRoot, file)));
        const ignored = yield* git(["ls-files", "--others", "--ignored", "--exclude-standard", "--directory", "-z"], copyRoot);
        if (ignored.code !== 0) return yield* new ScratchError({ operation: "git ls-files", path: source, message: `Git exited ${ignored.code}` });
        // Ignored paths are not copied: one ignored state tree (for example
        // .alchemy) can be gigabytes, and every job holds its own copy in the
        // RAM-backed tmpdir. Independent ignored checkouts/dependency trees
        // are linked back without traversal; ignored .env* files are kept
        // because Vite and Vitest load them; package entry trees and the
        // mutated files are added below.
        const independent = (dir: string): Effect.Effect<boolean, PlatformError.PlatformError> => Effect.gen(function* () {
          if ((yield* fs.exists(path.join(dir, ".git"))) || (yield* fs.exists(path.join(dir, "node_modules")))) return true;
          for (const name of yield* fs.readDirectory(dir)) {
            const child = path.join(dir, name);
            const info = yield* fs.lstat(child).pipe(Effect.result);
            if (info._tag === "Failure") {
              if (info.failure.reason._tag === "PermissionDenied") { yield* pruneUnreadable(child); continue; }
              return yield* info.failure;
            }
            if (info.success.type === "Directory" && (yield* independent(child))) return true;
          }
          return false;
        }).pipe(Effect.catch(error => error.reason._tag === "PermissionDenied"
          ? pruneUnreadable(dir).pipe(Effect.as(false)) : Effect.fail(error)));
        for (const file of ignored.output.split("\0").filter(Boolean)) {
          const target = path.resolve(copyRoot, file);
          if (path.relative(copyRoot, target).split(path.sep).some(part => ["node_modules", ".git", "mutants.out", ".agent_sources", ".agent-sources", ".brain", ".pi", ".rift"].includes(part))) continue;
          ignoredRoots.add(target);
          const info = yield* fs.lstat(target).pipe(Effect.result);
          if (info._tag === "Failure") {
            if (info.failure.reason._tag === "NotFound") continue;
            if (info.failure.reason._tag === "PermissionDenied") { yield* pruneUnreadable(target); continue; }
            return yield* info.failure;
          }
          if (info.success.type === "Directory" && (yield* independent(target))) linked.add(target);
        }
        // Ignored files that are still runtime inputs, listed by Git itself so
        // a wholly ignored directory does not hide them: .env* files anywhere
        // (Vite and Vitest load them) and the user's copy.include globs.
        const listIgnored = (pathspecs: ReadonlyArray<string>, cwd: string) => Effect.gen(function* () {
          if (pathspecs.length === 0) return;
          const listed = yield* git(["ls-files", "--others", "--ignored", "--exclude-standard", "--full-name", "-z", "--", ...pathspecs], cwd);
          if (listed.code !== 0) return yield* new ScratchError({ operation: "git ls-files", path: source, message: `Git exited ${listed.code}` });
          for (const file of listed.output.split("\0").filter(Boolean)) {
            const target = path.resolve(copyRoot, file);
            if (!path.relative(copyRoot, target).split(path.sep).some(part => excludedParts.includes(part))) selected!.add(target);
          }
        });
        yield* listIgnored([":(glob)**/.env*"], copyRoot);
        yield* listIgnored(keep.include.map(glob => `:(glob)${glob}`), source);
        // The files under mutation must exist in scratch even when ignored.
        for (const file of keep.files) {
          const target = path.resolve(source, file);
          if (inside(copyRoot, target) && !path.relative(copyRoot, target).split(path.sep).some(part => excludedParts.includes(part))
            && (yield* fs.exists(target))) selected.add(target);
        }
        // Ignored does not mean unused: a workspace dependency may export
        // prebuilt output. Preserve each declared entry's top-level tree so
        // relative imports and wildcard/conditional exports stay loadable.
        for (const file of [...selected]) {
          if (path.basename(file) !== "package.json" || !(yield* fs.exists(file))) continue;
          const kept = yield* entryPaths(file);
          if (kept === undefined) {
            yield* Console.warn(`Warning: cannot inspect package entry points for scratch copying: ${file}`);
            continue;
          }
          for (const entry of kept) for (const target of yield* entryFiles(path.dirname(file), entry)) selected.add(target);
        }
        directories = new Set([copyRoot]);
        for (const file of [...selected, ...linked]) {
          let parent = path.dirname(file);
          while (parent !== copyRoot && parent !== path.dirname(parent)) { directories.add(parent); parent = path.dirname(parent); }
        }
      }).pipe(Effect.catch(error => Effect.gen(function* () {
        yield* Console.warn(`Warning: Git scratch discovery failed; using recursive copy: ${error.message}`);
        source = originalSource;
        copyRoot = originalCopyRoot;
        selected = undefined;
        directories = undefined;
        linked.clear();
        unreadable.clear();
        ignoredRoots.clear();
      })));
      const linkedRoots = () => [...linked].filter(root => !selected?.has(root) && !unreadable.has(root)).map(root => path.relative(source, root))
        .filter(root => root !== ".." && !root.startsWith(`..${path.sep}`) && !path.isAbsolute(root));
      return { source, copyRoot, selected, directories, linked, unreadable, ignoredRoots, pruneUnreadable, linkedRoots };
  }, (effect, root, _keep) => effect.pipe(Effect.mapError(error => failure("discover", root, error))));

  return Scratch.of({
    inspect: Effect.fn("Scratch.inspect")(function* (root: string) { return (yield* discover(root, { files: [], include: [] })).linkedRoots(); }),
    acquire: Effect.fn("Scratch.acquire")(function* (root: string, keep?: ScratchKeep) {
      const wanted = { files: keep?.files ?? [], include: keep?.include ?? [] };
      const plan = yield* discover(root, wanted);
      const { source, copyRoot, selected, directories, linked, unreadable, ignoredRoots, pruneUnreadable } = plan;
      // Only failures of source-side reads may be skipped. Node's adapter uses
      // the first argument as the error path even for copyFile/symlink writes.
      const skipUnreadable = (from: string, to: string, enabled: boolean) => <E extends PlatformError.PlatformError | ScratchError>(effect: Effect.Effect<void, E>): Effect.Effect<void, E | PlatformError.PlatformError> => effect.pipe(Effect.catch((error): Effect.Effect<void, E | PlatformError.PlatformError> =>
        enabled && error._tag === "PlatformError" && error.reason._tag === "PermissionDenied" && error.reason.pathOrDescriptor === from
          && ["access", "realPath", "stat", "lstat", "readDirectory"].includes(error.reason.method)
          ? pruneUnreadable(from).pipe(Effect.andThen(fs.remove(to, { recursive: true, force: true }))) : Effect.fail(error)));
      const temp = yield* Effect.acquireRelease(
        fs.makeTempDirectory({ prefix: "mutant-cafe-" }).pipe(
          Effect.mapError((error) => failure("create", source, error))),
        (dir) => fs.remove(dir, { recursive: true, force: true }).pipe(Effect.interruptible, Effect.timeout(30_000), Effect.catch(error => Console.warn(`Warning: scratch removal did not complete within its cleanup budget: ${error.message}`, { path: dir })))
      );
      const copied = { files: 0, bytes: 0 };
      const skipped = [".git", "mutants.out", ".agent_sources", ".agent-sources", ".brain", ".pi", ".rift"];
      // Outside Git there is no ignore list; skip common build and state
      // trees. A tree the sibling package.json names as an entry is copied
      // (only the entry path inside .alchemy), and kept files and
      // copy.include matches inside a skipped tree are still copied.
      const buildTrees = [".alchemy", "dist", ".turbo", "coverage"];
      const keptFiles = wanted.files.map(file => path.resolve(source, file));
      const copyKept = (tree: string, dest: string, entries: ReadonlyArray<string>) => Effect.gen(function* () {
        const packageDir = path.dirname(tree);
        const declared = new Set<string>();
        for (const entry of entries) for (const file of yield* entryFiles(packageDir, entry)) declared.add(file);
        for (const file of yield* walkFiles(tree)) {
          const relative = path.relative(source, file).split(path.sep).join("/");
          const wantedFile = keptFiles.includes(file) || path.basename(file).startsWith(".env")
            || wanted.include.some(glob => matchesGlob(relative, glob))
            || [...declared].some(entry => file === entry || inside(entry, file));
          if (!wantedFile) continue;
          const target = path.join(dest, path.relative(tree, file));
          yield* fs.makeDirectory(path.dirname(target), { recursive: true });
          yield* copy(file, target, [], false);
        }
      });
      // Materialize editable source symlinks. Dependencies and pruned trees
      // remain linked; target() rejects writes through links out of scratch.
      const copy = (from: string, to: string, ancestors: ReadonlyArray<string>, filter = true, ignored = false): Effect.Effect<void, ScratchError> =>
        Effect.gen(function* () {
          if (unreadable.has(from)) return;
          // Declared package entry trees must be copied, even when they hold
          // their own node_modules (for example preserveModules output).
          if (linked.has(from) && !selected?.has(from)) { yield* fs.symlink(from, to); return; }
          const real = yield* fs.realPath(from);
          const info = yield* fs.stat(from);
          if (info.type === "Directory") {
            if (ancestors.includes(real)) {
              return yield* Effect.fail(new ScratchError({ operation: "copy", path: from, message: "Cyclic directory symlink" }));
            }
            yield* fs.makeDirectory(to, { recursive: true });
            const entries = yield* fs.readDirectory(from);
            for (const entry of entries) {
              if (skipped.includes(entry)) continue;
              if (selected === undefined && buildTrees.includes(entry)) {
                const declared = ((yield* entryPaths(path.join(from, "package.json"))) ?? [])
                  .filter(kept => kept === entry || kept.startsWith(`${entry}${path.sep}`));
                if (entry === ".alchemy" || !declared.includes(entry)) {
                  yield* copyKept(path.join(from, entry), path.join(to, entry), declared);
                  continue;
                }
              }
              const src = path.join(from, entry);
              const dest = path.join(to, entry);
              // Never descend into ignored trees just to discover dependency folders.
              // Dependency links are needed only at the selected package ancestors.
              const filterChildren = filter && !selected?.has(from);
              if (filterChildren && selected && directories && !selected.has(src) && !directories.has(src) && !linked.has(src) && entry !== "node_modules") continue;
              if (entry === "node_modules") {
                // Own the directory so workspace/self links can point at the
                // copied package. Linking node_modules wholesale sends tests
                // importing their package name back to the original checkout.
                const linkDependencies = (from: string, to: string, ignored: boolean): Effect.Effect<void, PlatformError.PlatformError> => Effect.gen(function* () {
                  yield* fs.makeDirectory(to, { recursive: true });
                  for (const name of yield* fs.readDirectory(from)) {
                    if ([".vite", ".vite-temp", ".vitest", ".cache"].includes(name)) continue;
                    const dependency = path.join(from, name);
                    const destination = path.join(to, name);
                    yield* Effect.gen(function* () {
                      if (name.startsWith("@")) {
                        yield* linkDependencies(dependency, destination, ignored);
                        return;
                      }
                      const realDependency = yield* fs.realPath(dependency);
                      const rel = path.relative(copyRoot, realDependency);
                      const inside = rel !== ".." && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel) && !rel.split(path.sep).includes("node_modules")
                        && (!selected || selected.has(realDependency) || directories?.has(realDependency));
                      yield* fs.symlink(inside ? path.join(temp, rel) : realDependency, destination);
                    }).pipe(skipVanished(dependency, destination), skipUnreadable(dependency, destination, ignored));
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
            copied.files++;
            copied.bytes += Number(info.size);
          }
        }).pipe(skipVanished(from, to), skipUnreadable(from, to, ignored || ignoredRoots.has(from)), Effect.mapError((error) => failure("copy", from, error)));
      yield* copy(copyRoot, temp, []);
      const packageRoot = yield* fs.realPath(path.join(temp, path.relative(copyRoot, source))).pipe(
        Effect.mapError((error) => failure("resolve", source, error)));

      const packageRelative = path.relative(yield* fs.realPath(temp), packageRoot);
      if (packageRelative === ".." || packageRelative.startsWith(`..${path.sep}`) || path.isAbsolute(packageRelative)) {
        return yield* new ScratchError({ operation: "resolve", path: source, message: "Requested package is inside a linked ignored tree; refusing to mutate the original checkout. Choose an editable source package outside that tree." });
      }

      const originals = new Map<string, Uint8Array>();
      const target = (mutant: Mutant) => Effect.gen(function* () {
        const relative = path.isAbsolute(mutant.file) ? path.relative(source, mutant.file) : mutant.file;
        const location = path.resolve(packageRoot, relative);
        const rel = path.relative(packageRoot, location);
        if (rel === "" || rel === ".." || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel) || rel.split(path.sep).includes("node_modules")) {
          return yield* Effect.fail(new ScratchError({ operation: "resolve", path: mutant.file, message: "Mutant file must be inside the copied source tree" }));
        }
        const real = yield* fs.realPath(location).pipe(Effect.mapError((error) => failure("resolve", location, error)));
        const realRelative = path.relative(packageRoot, real);
        if (realRelative === ".." || realRelative.startsWith(`..${path.sep}`) || path.isAbsolute(realRelative)) {
          return yield* Effect.fail(new ScratchError({ operation: "resolve", path: mutant.file, message: "Mutant file resolves outside the scratch package" }));
        }
        return location;
      });
      const dir: ScratchDir = {
        path: packageRoot,
        linkedRoots: plan.linkedRoots(),
        copied,
        apply: Effect.fn("Scratch.apply")(function* (mutant: Mutant) {
          const location = yield* target(mutant);
          const bytes = yield* fs.readFile(location);
          originals.set(location, bytes);
          const original = new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);
          const { startOffset, endOffset, text } = mutant.replacement;
          if (startOffset < 0 || endOffset < startOffset || endOffset > original.length) {
            return yield* Effect.fail(new ScratchError({ operation: "apply", path: location, message: "Replacement offsets are outside the file" }));
          }
          yield* fs.writeFileString(location, original.slice(0, startOffset) + text + original.slice(endOffset));
        }, (effect, mutant) => effect.pipe(Effect.mapError((error) => failure("apply", mutant.file, error)))),
        poison: Effect.fn("Scratch.poison")(function* (mutant: Mutant, signal: string, token: string) {
          const location = yield* target(mutant);
          const bytes = yield* fs.readFile(location).pipe(Effect.mapError(error => failure("probe", location, error)));
          const original = new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);
          const insertion = poisonInsertion(original, signal, token);
          yield* dir.apply({ ...mutant, replacement: { startOffset: insertion.offset, endOffset: insertion.offset, text: insertion.text } });
        }),
        revert: Effect.fn("Scratch.revert")(function* (mutant: Mutant) {
          const location = yield* target(mutant);
          const bytes = originals.get(location);
          if (bytes !== undefined) {
            yield* fs.writeFile(location, bytes);
            originals.delete(location);
          }
        }, (effect, mutant) => effect.pipe(Effect.mapError((error) => failure("revert", mutant.file, error))))
      };
      return dir;
    }, (effect, root, _keep) => effect.pipe(Effect.mapError((error) => error._tag === "ScratchError" ? error : failure("acquire", root, error))))
  });
}));
