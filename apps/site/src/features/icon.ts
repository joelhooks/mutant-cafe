import type { Html, HtmlBuilder } from "foldkit/html";

/** Hugeicons' icon data: a list of [tag, attributes] pairs on a 24×24 grid. */
export type IconData = ReadonlyArray<
  readonly [string, Readonly<Record<string, string | number>>]
>;

const kebab = (name: string): string =>
  name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/**
 * Renders icon data as an inline, decorative SVG. The prerendered page carries
 * the markup; there is no icon runtime. The link or button around the icon
 * owns the accessible name, so the SVG itself is hidden from assistive tech.
 */
export const icon = <Message>(
  h: HtmlBuilder<Message>,
  data: IconData,
  className: string,
): Html =>
  h.svg(
    [
      h.Class(className),
      h.Xmlns("http://www.w3.org/2000/svg"),
      h.ViewBox("0 0 24 24"),
      h.Width("24"),
      h.Height("24"),
      h.Fill("none"),
      h.AriaHidden(true),
      h.Attribute("focusable", "false"),
    ],
    data.map(([tag, attributes]) => {
      const element = shapes(h)[tag];
      if (element === undefined) {
        throw new Error(`icon: unsupported SVG element <${tag}>`);
      }
      return element(
        Object.entries(attributes)
          .filter(([name]) => name !== "key")
          .map(([name, value]) => h.Attribute(kebab(name), String(value))),
        [],
      );
    }),
  );

const shapes = <Message>(h: HtmlBuilder<Message>) =>
  ({ path: h.path, circle: h.circle, rect: h.rect, line: h.line }) as Readonly<
    Record<string, typeof h.path | undefined>
  >;
