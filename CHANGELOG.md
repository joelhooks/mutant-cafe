# Changelog

## 0.3.1

- Tests can import their package's own JSON and other static exports without making the TypeScript mutants they cover unreliable. Imports that resolve to built JavaScript still make affected mutants unreliable. The diagnostic names the export and file and tells you how to fix it.
- True and false mutations of type guards keep the predicate on the original function signature. Explicit and inferred predicates keep narrowing at their call sites, so the mutants compile and can be scored.
- Run `mutant-cafe --project-root packages/my-package` from a monorepo root to use that package's Vitest config and working directory. Without the flag, the current directory still applies.

## 0.3.0

- **Upgrade note:** if a baseline now fails on a missing ignored file, add its glob to `copy.include` in `mutants.config.json`.
- **Scratch copies only what the run needs.** Each job used to copy ignored files too, so one 12 GB `.alchemy` state tree became 60 GB across four jobs in a RAM-backed `/tmp`. A copy now holds Git's tracked and untracked non-ignored files, ignored package entry trees, ignored `.env*` files and the mutated files. Tests that import an undeclared ignored generated file now fail the baseline, and the failure names the fix: add its glob to `copy.include` in `mutants.config.json`, or pass `--copy-include <glob>`. Ignored `.env*` files are found even inside an ignored directory. A package entry under `.alchemy` keeps only that entry path. Outside Git, scratch also skips `.alchemy`, `dist`, `.turbo` and `coverage`, except for mutated files and `copy.include` matches inside them. Each run prints one copy's file count and bytes at the start.

## 0.2.0

- **New ID epoch.** Reset ID-keyed comparisons for this release. IDs change once. The same site and representative keep their ID across file filters, file order, trivia, and type-only edits to the target and its surroundings. Some type-only edits inside a wrapped body, such as method overloads or abstract members, can still change wrapper IDs. JSON lists and reports include `idEpoch`, `toolVersion`, and the diagnostic `typescriptVersion`. Old reports remain readable; don't join their IDs to this epoch. Thanks [@dallenpyrah](https://github.com/dallenpyrah) ([#7](https://github.com/joelhooks/mutant-cafe/pull/7)).
- **Broad includes now select test helpers.** If your config already has `include: ["**/*.ts"]`, upgrading will mutate matching support files under `test/`, `tests/`, `__tests__/` and `__mocks__/`, including nested folders. Even `include: ["src/**/*.ts"]` reaches `src/__mocks__/` and `src/__tests__/`. To keep these folders out, remove your explicit include or set `exclude: ["**/{test,tests,__tests__,__mocks__}/**"]`. The default scan still skips them, and declaration files, dependencies and test assertions stay excluded. Thanks [@dallenpyrah](https://github.com/dallenpyrah) ([#6](https://github.com/joelhooks/mutant-cafe/pull/6)).
- Synthesized object fields and short non-scalar union representatives now sort consistently across filters. This changes some mutant descriptions on upgrade from 0.1.8. Reset description-keyed baselines once, including drovr’s survivor comparison. The new ordering and IDs can change which mutants `--max-mutants` selects. Capped tagged unions still try the original discriminant first, then the others in declaration order where available. Thanks [@dallenpyrah](https://github.com/dallenpyrah) ([#9](https://github.com/joelhooks/mutant-cafe/pull/9)).

## 0.1.8

- Preserve supported resolution flags across cold and warm Vitest launches and preflight. Resolve relative runtime preloads from the original working directory, not the scratch copy. Skip entry, debugger, test and watch modes. Reports retain the exact cold command, including any preload arguments. Thanks [@dallenpyrah](https://github.com/dallenpyrah) ([#4](https://github.com/joelhooks/mutant-cafe/pull/4)).
- Register owned Vitest processes with Bun's native preload when mutant.cafe is launched via Bun. The Bun CI job checks process ownership and verifies that the CLI diagnostic identifies the launcher after the preload. Thanks [@dallenpyrah](https://github.com/dallenpyrah) ([#5](https://github.com/joelhooks/mutant-cafe/pull/5), [#8](https://github.com/joelhooks/mutant-cafe/issues/8)). This still runs Vitest, not `bun test`.
- Runtime conditions now reach Vitest processes. For example, `--conditions` can change which branch Node or Bun selects when `vitest.config` resolves a conditional package import at runtime. This does not set Vite's `resolve.conditions` for modules Vite transforms.
- User preloads such as `--import tsx` now also run in the preflight probe, the warm host, and every cold Vitest child. A preload with side effects can therefore run more than once per mutation run.
- `testCommand` records the argv actually passed to the runtime, including absolute preload paths and temporary launcher, reporter and Bun ownership script paths. Those paths explain what ran from scratch; the command is diagnostic, not a stable key or a replay command. Review paths before sharing reports.
- Mutant IDs are unchanged from 0.1.7.
