import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");

test('the page has an element with id="top" at its start', () => {
  const h1 = html.match(/<h1[^>]*>/)?.[0];
  assert.ok(h1, "the page has a first heading");
  assert.match(h1, /\bid="top"/, 'the first heading carries id="top"');
  const topPos = html.indexOf('id="top"');
  const listaPos = html.indexOf('id="lista"');
  assert.ok(topPos !== -1 && topPos < listaPos, 'id="top" appears at the start, before the calculator list');
});

test('the main content ends with a link "Wróć na górę" to #top', () => {
  const main = html.match(/<main>([\s\S]*?)<\/main>/)?.[1];
  assert.ok(main, "the page has a <main> element");
  const tail = main.trimEnd();
  assert.match(
    tail,
    /<a href="#top">Wróć na górę<\/a>$/,
    'the last element of main is a link "Wróć na górę" pointing to #top',
  );
  const links = tail.match(/<a [^>]*href="#top"[^>]*>Wróć na górę<\/a>/g) ?? [];
  assert.equal(links.length, 1, 'exactly one "Wróć na górę" link to #top');
});

test('the footer carries the line "© 2026 Jointhubs · Kalkulatory"', () => {
  const footer = html.match(/<footer[^>]*>([\s\S]*?)<\/footer>/)?.[1];
  assert.ok(footer, "the page has a <footer> element");
  assert.ok(
    footer.includes("© 2026 Jointhubs · Kalkulatory"),
    'the footer contains the line "© 2026 Jointhubs · Kalkulatory"',
  );
});
