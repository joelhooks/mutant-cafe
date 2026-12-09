import { Copy01Icon, GithubIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import * as Markdown from "@foldkit/markdown";
import type { Document, Html, HtmlBuilder } from "foldkit/html";

import { Message } from "../client/page/message.js";
import type { PageMessage } from "../client/page/message.js";
import { CopyStatus, isInstallSnippet } from "../client/page/model.js";
import type { PageModel } from "../client/page/model.js";
import { site } from "../site.js";
import { icon } from "./icon.js";

type Block = PageModel["document"]["blocks"][number];
type CodeBlock = Extract<Block, { _tag: "CodeBlock" }>;

const isBanner = (block: Block | undefined): boolean =>
  block?._tag === "Paragraph" &&
  block.content.some(
    (inline) => inline._tag === "Image" && inline.url === site.readmeImage,
  );

const firstScreen = (
  blocks: ReadonlyArray<Block>,
): ReadonlyArray<Block> => {
  const [heading, banner, pitch, ...rest] = blocks;
  if (!heading || !pitch || !banner || !isBanner(banner)) return blocks;
  const install = rest.find(isInstallSnippet);
  return install
    ? [heading, pitch, install, banner, ...rest.filter((block) => block !== install)]
    : [heading, pitch, banner, ...rest];
};

const copyLabel = (status: typeof CopyStatus.Type): string =>
  CopyStatus.match(status, {
    Idle: () => "Copy",
    Copying: () => "Copy",
    Copied: () => "Copied",
    Failed: () => "Copy failed",
  });

const copyButton = (model: PageModel, h: HtmlBuilder<PageMessage>): Html =>
  h.button(
    [
      h.Type("button"),
      h.Class("copy"),
      h.OnClick(Message.ClickedCopyInstall()),
      h.AriaLabel(
        CopyStatus.guards.Idle(model.copyInstall)
          ? "Copy install commands"
          : copyLabel(model.copyInstall),
      ),
    ],
    [
      icon(
        h,
        CopyStatus.guards.Copied(model.copyInstall) ? Tick02Icon : Copy01Icon,
        "icon",
      ),
      h.span([h.AriaHidden(true)], [copyLabel(model.copyInstall)]),
    ],
  );

const codeBlock = (
  model: PageModel,
  h: HtmlBuilder<PageMessage>,
  block: CodeBlock,
): Html => {
  const pre = h.pre([h.Translate("no")], [h.code([], [block.value])]);
  return isInstallSnippet(block)
    ? h.div(
        [h.Class("snippet")],
        [
          pre,
          copyButton(model, h),
          h.span(
            [h.Class("visually-hidden"), h.AriaLive("polite")],
            [CopyStatus.guards.Copied(model.copyInstall) ? "Copied to clipboard" : ""],
          ),
        ],
      )
    : pre;
};

export const view = (
  model: PageModel,
  h: HtmlBuilder<PageMessage>,
): Document => ({
  title: `${site.title}: ${site.pitch}`,
  lang: "en",
  canonical: site.origin,
  body: h.div([], [
    h.a([h.Class("skip"), h.Href("#content")], ["Skip to content"]),
    h.header(
      [h.Class("site-bar")],
      [
        h.a(
          [h.Class("repo-button"), h.Href(site.repo), h.AriaLabel("GitHub repository")],
          [icon(h, GithubIcon, "icon"), h.span([h.AriaHidden(true)], ["GitHub"])],
        ),
      ],
    ),
    h.main(
      [h.Id("content")],
      Markdown.viewBlocks(
        { ...model.document, blocks: firstScreen(model.document.blocks) },
        {
          views: {
            Paragraph: (paragraph, content) =>
              isBanner(paragraph)
                ? h.p([h.Class("poster")], content)
                : Markdown.defaultViews.Paragraph(paragraph, content),
            Image: (image) =>
              image.url === site.readmeImage
                ? h.img([
                    h.Src(site.image),
                    h.Alt(image.alt),
                    h.Width("1200"),
                    h.Height("630"),
                    h.Attribute("fetchpriority", "high"),
                  ])
                : Markdown.defaultViews.Image(image),
            CodeBlock: (block) => codeBlock(model, h, block),
          },
        },
      ),
    ),
    h.footer(
      [h.Class("site-bar")],
      [
        h.a(
          [h.Class("footer-link"), h.Href(site.repo)],
          [icon(h, GithubIcon, "icon"), "Source on GitHub"],
        ),
      ],
    ),
  ]),
});
