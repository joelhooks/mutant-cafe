import * as Markdown from "@foldkit/markdown";
import type { Document, HtmlBuilder } from "foldkit/html";

import type { PageMessage } from "../client/page/message.js";
import type { PageModel } from "../client/page/model.js";
import { site } from "../site.js";

type Block = PageModel["document"]["blocks"][number];

const isBanner = (block: Block | undefined): boolean =>
  block?._tag === "Paragraph" &&
  block.content.some(
    (inline) => inline._tag === "Image" && inline.url === site.readmeImage,
  );

const pitchBeforeBanner = (
  blocks: ReadonlyArray<Block>,
): ReadonlyArray<Block> => {
  const [heading, banner, pitch, ...rest] = blocks;
  return heading && pitch && isBanner(banner) && banner
    ? [heading, pitch, banner, ...rest]
    : blocks;
};

export const view = (
  model: PageModel,
  h: HtmlBuilder<PageMessage>,
): Document => ({
  title: `${site.title}: ${site.pitch}`,
  lang: "en",
  canonical: site.origin,
  body: h.div([], [
    h.header(
      [h.Class("site-bar")],
      [h.a([h.Href(site.repo)], ["GitHub"])],
    ),
    h.main(
      [],
      Markdown.viewBlocks(
        { ...model.document, blocks: pitchBeforeBanner(model.document.blocks) },
        {
          views: {
            Image: (image) =>
              image.url === site.readmeImage
                ? h.img([
                    h.Src(site.image),
                    h.Alt(image.alt),
                    h.Width("1200"),
                    h.Height("630"),
                  ])
                : Markdown.defaultViews.Image(image),
          },
        },
      ),
    ),
    h.footer(
      [h.Class("site-bar")],
      [h.a([h.Href(site.repo)], ["Source on GitHub"])],
    ),
  ]),
});
