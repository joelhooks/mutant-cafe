import { MarkdownDocument } from "@foldkit/markdown";
import * as Schema from "effect/Schema";
import { defineTaggedUnion } from "foldkit/schema";

export const Flags = Schema.Struct({ document: MarkdownDocument });
export type PageFlags = typeof Flags.Type;

export const CopyStatus = defineTaggedUnion({
  Idle: {},
  Copying: {},
  Copied: {},
  Failed: {},
});

export const Model = Schema.Struct({
  ...Flags.fields,
  copyInstall: CopyStatus,
});
export type PageModel = typeof Model.Type;

type Block = PageFlags["document"]["blocks"][number];

/** The first shell block in the README is the install snippet. */
export const isInstallSnippet = (block: Block): boolean =>
  block._tag === "CodeBlock" &&
  block.maybeLanguage._tag === "Some" &&
  block.maybeLanguage.value === "sh";

export const installSnippet = (model: PageFlags): string | undefined => {
  const block = model.document.blocks.find(isInstallSnippet);
  return block?._tag === "CodeBlock" ? block.value : undefined;
};

export const initialModel = (flags: PageFlags): PageModel => ({
  ...flags,
  copyInstall: CopyStatus.Idle(),
});
