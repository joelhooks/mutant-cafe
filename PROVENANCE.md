# Provenance

- `apps/site/vite.config.ts`: `joelhooks/rat-stack/apps/web/vite.config.ts` at `81a12c4b86cd65bf86e4bdba98eda122d0133844`, MIT; single Foldkit SSR/prerender plugin configuration.
- `apps/site/src/entry.server.ts`: `joelhooks/rat-stack/apps/web/src/entry.server.ts` at `81a12c4b86cd65bf86e4bdba98eda122d0133844`, MIT; server rendering and exported prerender paths.
- `apps/site/src/client/entry.ts`: `joelhooks/rat-stack/apps/web/src/client/entry.ts` at `81a12c4b86cd65bf86e4bdba98eda122d0133844`, MIT; typed application hydration and client CSS.
- `apps/site/src/website.ts`: `joelhooks/rat-stack/apps/web/src/website.ts` at `81a12c4b86cd65bf86e4bdba98eda122d0133844`, MIT; class-form Cloudflare Foldkit Website resource.
- `apps/site/src/client/page/**` and `apps/site/src/features/page.ts`: `joelhooks/rat-stack/AGENTS.md#web-feature-blueprint` at `81a12c4b86cd65bf86e4bdba98eda122d0133844`, MIT; Model, Messages, pure update and thin feature boundaries.
- `apps/site/scripts/startup.mjs`: `joelhooks/rat-stack/apps/site/scripts/startup-budget.ts` at `81a12c4b86cd65bf86e4bdba98eda122d0133844`, MIT; measure actual Alchemy upload bytes.
- `apps/site/src/client/page/command.ts` and the copy states in `apps/site/src/client/page/{message,model,update}.ts`: `joelhooks/rat-stack/apps/web/src/client/reader/command.ts` at `5a59d8ca1cd7fd9154402fbac142435d93428078`, MIT; clipboard Command with tagged failure, Copying/Copied/Failed statuses and a timed reset.
- Icons in `apps/site/src/features/page.ts` (`GithubIcon`, `Copy01Icon`, `Tick02Icon`): npm `@hugeicons/core-free-icons@4.4.0`, MIT (Copyright (c) 2025 Hugeicons; the package's `LICENSE.md`). Only the free set is used. `apps/site/src/features/icon.ts` renders the path data as inline SVG in the prerendered HTML; no Hugeicons runtime ships.
- `apps/site/scripts/startup.mjs`: `joelhooks/rat-stack/apps/site/scripts/startup-set.ts` at `81a12c4b86cd65bf86e4bdba98eda122d0133844`, MIT; traverse static imports once, excluding dynamic-only chunks.
