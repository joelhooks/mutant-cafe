import assert from "node:assert/strict";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import test from "node:test";

test("the built page serves the README heading and cargo-mutants credit", async (t) => {
  const readme = await readFile(new URL("../../../README.md", import.meta.url), "utf8");
  const heading = /^# (.+)$/m.exec(readme)?.[1];
  const credit = /\[cargo-mutants\]\(([^)]+)\)/.exec(readme)?.[1];
  assert.ok(heading, "README must have a first heading");
  assert.ok(credit, "README must credit cargo-mutants");

  const page = await readFile(new URL("../dist/client/index.html", import.meta.url));
  const server = createServer((request, response) => {
    if (request.url !== "/") {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(page);
  });

  t.after(() => new Promise((resolve, reject) => {
    server.closeAllConnections();
    server.close((error) => error ? reject(error) : resolve());
  }));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");

  const response = await fetch(`http://127.0.0.1:${address.port}/`);
  assert.equal(response.status, 200);
  const html = await response.text();
  const escapeHtml = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  assert.ok(html.includes(`<h1>${escapeHtml(heading)}</h1>`));
  assert.ok(html.includes(`<a href="${escapeHtml(credit)}">cargo-mutants</a>`));
  assert.doesNotMatch(html, /<meta name="robots"[^>]*noindex/, "the launched site must be indexable");
  assert.ok(html.includes('<a href="https://ratstack.sh">rat-stack</a>'), "page must link rat-stack");
  const repo = "https://github.com/joelhooks/mutant-cafe";
  const header = /<header\b[^>]*>([\s\S]*?)<\/header>/.exec(html)?.[1];
  assert.ok(header, "page must have a header");
  const headerLink = /<a\b([^>]*)>([\s\S]*?)<\/a>/.exec(header);
  assert.ok(headerLink?.[1].includes(`href="${repo}"`), "header must link the GitHub repo");
  assert.match(headerLink[1], /aria-label="GitHub repository"/, "the header's icon link must have an accessible name");
  assert.match(headerLink[2], /^<svg\b[^>]*aria-hidden="true"[^>]*>[\s\S]*<path\b[^>]*\bd="M/, "the header's GitHub link must be an inline svg icon");
  assert.doesNotMatch(header, /<script\b|<img\b|<use\b/, "the header icon is inlined at build time, with no icon runtime or external sprite");
  assert.doesNotMatch(header.replace(/<[^>]*>/g, ""), /mutant/i, "the header must not repeat the name in any form");
  assert.ok(html.indexOf("<header") < html.indexOf("<main"), "header must come before the README content");
  assert.ok(!header.includes("mutant.cafe"), "the poster names the site; the header must not repeat it");
  assert.match(html, /<title>mutant\.cafe: mutation testing for Effect TypeScript<\/title>/);
  assert.ok(html.indexOf("Mutation testing for") < html.indexOf('src="/banner.jpg"'), "the pitch must sit above the poster");
  const snippet = /<div class="snippet"[^>]*>([\s\S]*?)<\/div>/.exec(html)?.[1];
  assert.ok(snippet?.includes("npm install -D mutant-cafe"), "the install snippet must render");
  assert.ok(html.indexOf('class="snippet"') < html.indexOf('src="/banner.jpg"'), "the install command must be on the first screen, above the poster");
  assert.match(headerLink[2], /<span aria-hidden="true">GitHub<\/span>/, "the header button must say GitHub next to the mark");
  assert.match(snippet, /<button aria-label="Copy install commands"[^>]*type="button"/, "the copy button must be a labelled button");
  assert.match(html, /<noscript><style>\.copy\{display:none\}/, "without JS the copy button must be hidden");
  assert.match(html, /<img(?=[^>]*\bsrc="\/banner\.jpg")(?=[^>]*\bwidth="1200")(?=[^>]*\bheight="630")[^>]*>/, "the poster keeps its dimensions so the layout does not shift");
  const footer = /<footer\b[^>]*>([\s\S]*?)<\/footer>/.exec(html)?.[1];
  assert.ok(footer?.includes(`href="${repo}"`), "footer must link the GitHub repo");
  assert.match(html, /<meta property="og:image" content="https:\/\/mutant\.cafe\/banner\.jpg">/);
  assert.match(html, /<meta name="twitter:image" content="https:\/\/mutant\.cafe\/banner\.jpg">/);
  const image = await readFile(new URL("../dist/client/banner.jpg", import.meta.url));
  const source = await readFile(new URL("../../../assets/banner.jpg", import.meta.url));
  assert.ok(image.equals(source), "social image must be the approved banner");

  const linked = [...html.matchAll(/<link rel="(?:icon|apple-touch-icon|manifest)" href="\/([^"]+)"/g)].map((match) => match[1]);
  assert.ok(linked.length >= 4, "page must link its icons and manifest");
  for (const file of linked) {
    await readFile(new URL(`../dist/client/${file}`, import.meta.url));
  }
  const manifest = JSON.parse(await readFile(new URL("../dist/client/site.webmanifest", import.meta.url), "utf8"));
  for (const icon of manifest.icons) {
    await readFile(new URL(`../dist/client${icon.src}`, import.meta.url));
  }
});
