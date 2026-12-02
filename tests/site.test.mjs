import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("the list page exists and has the list element", () => {
  const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
  assert.match(html, /id="lista"/);
});

test("every calculator listed on the index has a back-link to the list", () => {
  const indexHtml = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
  const listMatch = indexHtml.match(/<ul id="lista">([\s\S]*?)<\/ul>/);
  assert.ok(listMatch, "the list page has an element with id=\"lista\"");

  const hrefs = [...listMatch[1].matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(hrefs.length > 0, "the list is not empty");

  for (const href of hrefs) {
    const slug = href.replace(/\/+$/, "");
    const pageHtml = readFileSync(
      new URL(`../public/${slug}/index.html`, import.meta.url),
      "utf8",
    );
    const backLinks = pageHtml.match(
      /<a\b[^>]*href="\.\.\/"[^>]*>\s*← Wszystkie kalkulatory\s*<\/a>/g,
    ) ?? [];
    assert.equal(
      backLinks.length,
      1,
      `public/${slug}/index.html has exactly one back-link with text "← Wszystkie kalkulatory" and href="../"`,
    );
  }
});
