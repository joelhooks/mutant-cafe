#!/usr/bin/env node
import { existsSync } from "node:fs";
import * as nodeModule from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const built = resolve(root, "packages/mutant-cafe/dist/bin.js");

if (existsSync(built)) {
  await import(pathToFileURL(built).href);
} else {
  const workspacePackages = new Map(
    ["core", "engine", "runner", "cli"].map((name) => [
      `@mutant-cafe/${name}`,
      resolve(root, `packages/${name}/src/index.ts`),
    ]),
  );

  if (typeof globalThis.Bun !== "undefined") {
    globalThis.Bun.plugin({
      name: "mutant-cafe-workspace",
      setup(build) {
        build.onResolve({ filter: /^@mutant-cafe\/(core|engine|runner|cli)$/ }, (args) => {
          const target = workspacePackages.get(args.path);
          return target ? { path: target } : undefined;
        });
      },
    });
  } else if (typeof nodeModule.registerHooks === "function") {
    nodeModule.registerHooks({
      resolve(specifier, context, nextResolve) {
        const target = workspacePackages.get(specifier);
        if (target) {
          return { url: pathToFileURL(target).href, shortCircuit: true };
        }
        return nextResolve(specifier, context);
      },
    });
  }

  await import(pathToFileURL(resolve(root, "packages/cli/src/bin.ts")).href);
}
