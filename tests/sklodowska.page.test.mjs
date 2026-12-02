import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { decayChart } from "../public/sklodowska/calc.js";

const htmlUrl = new URL("../public/sklodowska/index.html", import.meta.url);
const pageHtml = readFileSync(htmlUrl, "utf8");
const style = readFileSync(new URL("../public/sklodowska/style.css", import.meta.url), "utf8");
const indexHtml = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");

class StubElement {
  constructor(tag) {
    this.tagName = tag.toUpperCase();
    this.value = "";
    this.checked = false;
    this.hidden = false;
    this.innerHTML = "";
    this.textContent = "";
    this.attributes = {};
    this.listeners = {};
  }

  setAttribute(name, value) {
    this.attributes[name] = String(value);
  }

  getAttribute(name) {
    return this.attributes[name] ?? null;
  }

  removeAttribute(name) {
    delete this.attributes[name];
  }

  addEventListener(type, listener) {
    (this.listeners[type] ??= []).push(listener);
  }

  dispatch(type) {
    const event = { type, target: this, preventDefault() {} };
    for (const listener of this.listeners[type] ?? []) listener(event);
  }
}

const elements = {};
for (const match of pageHtml.matchAll(/<([a-z][a-z0-9-]*)\b([^>]*\bid="([^"]+)"[^>]*)>/g)) {
  const [, tag, attrs, id] = match;
  const element = new StubElement(tag);
  element.value = attrs.match(/\bvalue="([^"]*)"/)?.[1] ?? "";
  element.checked = /\bchecked(?:\s|=|$)/.test(attrs);
  element.hidden = /\bhidden(?:\s|=|$)/.test(attrs);
  elements[id] = element;
}

globalThis.document = {
  getElementById: (id) => elements[id] ?? null,
};
await import(new URL("../public/sklodowska/app.js", import.meta.url));

const submit = () => elements.parametry.dispatch("submit");
const reset = () => {
  elements.trybZostanie.checked = true;
  elements.trybCzekac.checked = false;
  elements.ilosc.value = "100";
  elements["jednostka-ilosci"].value = "g";
  elements.okres.value = "1600";
  elements["okres-jednostka"].value = "y";
  elements.czas.value = "3200";
  elements["czas-jednostka"].value = "y";
  elements.procent.value = "12,5";
  submit();
};

describe("Skłodowska: struktura strony i kryteria statyczne", () => {
  it("AC6: wpis na liście ma ustalony tytuł, a strona ma link powrotny", () => {
    assert.match(indexHtml, /<li><a href="sklodowska\/">Zgłoszenie Marii Skłodowskiej-Curie · Ile zostanie z próbki\?<\/a><\/li>/);
    assert.match(pageHtml, /<a[^>]+href="\.\.\/"[^>]*>← Wszystkie kalkulatory<\/a>/);
  });

  it("AC6: strona ma oba tryby i osobny moduł obliczeń oraz interfejsu", () => {
    assert.match(pageHtml, /id="trybZostanie"[^>]*value="remaining"/);
    assert.match(pageHtml, /id="trybCzekac"[^>]*value="waiting"/);
    assert.match(pageHtml, /Ile zostanie/);
    assert.match(pageHtml, /Ile czekać/);
    assert.match(pageHtml, /<script type="module" src="\.\/app\.js"><\/script>/);
  });

  it("AC7: pola mają etykiety, wynik jest ogłaszany, a style zabezpieczają 360 px", () => {
    for (const id of ["ilosc", "jednostka-ilosci", "izotop", "okres", "okres-jednostka", "czas", "czas-jednostka", "procent"]) {
      assert.match(pageHtml, new RegExp(`<label[^>]+for="${id}"`), `brak etykiety dla ${id}`);
    }
    assert.match(pageHtml, /<section id="wynik"[^>]*aria-live="polite"/);
    assert.match(pageHtml, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
    assert.match(style, /@media \(max-width:\s*420px\)/);
    assert.match(style, /overflow-wrap:\s*anywhere/);
    assert.match(style, /svg\s*\{[^}]*max-width:\s*100%/s);
    assert.doesNotMatch(pageHtml + style, /[–—]/);
  });

  it("strona nie używa zewnętrznych zasobów", () => {
    assert.doesNotMatch(pageHtml + style, /https?:\/\/|@import/);
  });
});

describe("Skłodowska: działanie strony", () => {
  it("AC1: poprawne dane pokazują wszystkie wyniki i wykres", () => {
    reset();
    assert.match(elements.wynik.innerHTML, />25 g</);
    assert.match(elements.wynik.innerHTML, /25%/);
    assert.match(elements.wynik.innerHTML, /2 okresy/);
    assert.match(elements.wynik.innerHTML, /75 g/);
    assert.match(elements.wynik.innerHTML, /<svg[^>]*role="img"/);
    assert.match(elements.wynik.innerHTML, /data-procent="50"/);
    assert.match(elements.wynik.innerHTML, /data-procent="25"/);
    assert.match(elements.wynik.innerHTML, /data-procent="12,5"/);
    assert.match(elements.wynik.innerHTML, /Tabela krzywej/);
  });

  it("AC2: tryb Ile czekać liczy czas i pokazuje obie jednostki wyniku", () => {
    reset();
    elements.trybZostanie.checked = false;
    elements.trybCzekac.checked = true;
    elements.trybCzekac.dispatch("change");
    elements.okres.value = "5730";
    elements.procent.value = "12,5";
    submit();
    assert.equal(elements["czas-pola"].hidden, true);
    assert.equal(elements["procent-pole"].hidden, false);
    assert.match(elements.wynik.innerHTML, /17 190 lat/);
    assert.match(elements.wynik.innerHTML, /3 okresy/);
    assert.doesNotMatch(elements.wynik.innerHTML, /Ilość rozpadła/);
  });

  it("gotowy izotop wypełnia okres, który można potem nadpisać", () => {
    reset();
    elements.izotop.value = "polon-210";
    elements.izotop.dispatch("change");
    assert.equal(elements.okres.value, "138.376");
    assert.equal(elements["okres-jednostka"].value, "d");
    elements.czas.value = "138,376";
    elements["czas-jednostka"].value = "d";
    submit();
    assert.match(elements.wynik.innerHTML, /50%/);
    elements.okres.value = "200";
    elements.okres.dispatch("input");
    assert.doesNotMatch(elements.wynik.innerHTML, /czyli <strong>50%<\/strong>/);
  });

  it("AC4: błąd pojawia się przy polu i usuwa cały wynik", () => {
    reset();
    assert.ok(elements.wynik.innerHTML.length > 0);
    elements.okres.value = "0";
    elements.okres.dispatch("input");
    assert.equal(elements.wynik.innerHTML, "");
    assert.equal(elements["blad-okres"].hidden, false);
    assert.match(elements["blad-okres"].textContent, /większy od zera/);
    assert.equal(elements.okres.getAttribute("aria-invalid"), "true");
    assert.equal(elements.okres.getAttribute("aria-describedby"), "blad-okres");
    elements.okres.value = "1600";
    elements.okres.dispatch("input");
    assert.equal(elements["blad-okres"].hidden, true);
    assert.equal(elements.okres.getAttribute("aria-invalid"), null);
    assert.ok(elements.wynik.innerHTML.length > 0);
  });

  it("AC4: pusty czas i procent 100 również nie zostawiają wyniku", () => {
    reset();
    elements.czas.value = "";
    submit();
    assert.equal(elements.wynik.innerHTML, "");
    assert.equal(elements["blad-czas"].hidden, false);
    elements.trybZostanie.checked = false;
    elements.trybCzekac.checked = true;
    elements.procent.value = "100";
    elements.trybCzekac.dispatch("change");
    assert.equal(elements.wynik.innerHTML, "");
    assert.equal(elements["blad-procent"].hidden, false);
  });

  it("AC5: współrzędne punktu SVG są wierzchołkiem właściwej krzywej", () => {
    for (const [halfLife, elapsed, expectedHalfLives] of [[1600, 3200, 2], [1600, 4800, 3], [100, 700, 7]]) {
      reset();
      elements.okres.value = String(halfLife);
      elements.czas.value = String(elapsed);
      submit();
      const circle = elements.wynik.innerHTML.match(/<circle id="punkt-rozpadu"[^>]*cx="([0-9.]+)"[^>]*cy="([0-9.]+)"/);
      assert.ok(circle, "wykres ma punkt dla poprawnego czasu");
      const chart = decayChart(expectedHalfLives);
      assert.ok(Math.abs(Number(circle[1]) - chart.point.x) < 0.001);
      assert.ok(Math.abs(Number(circle[2]) - chart.point.y) < 0.001);
      const path = elements.wynik.innerHTML.match(/<path id="krzywa-rozpadu"[^>]*d="([^"]+)"/)[1];
      assert.ok(path.includes(`${circle[1]} ${circle[2]}`), "punkt jest wierzchołkiem krzywej");
    }
  });

  it("jednostka wpisana przez użytkownika nie jest wstawiana jako HTML", () => {
    reset();
    elements["jednostka-ilosci"].value = '<img src=x onerror="alert(1)">';
    submit();
    assert.doesNotMatch(elements.wynik.innerHTML, /<img/);
    assert.match(elements.wynik.innerHTML, /&lt;img/);
  });
});
