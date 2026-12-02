import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  remaining,
  waitTime,
  parseNumber,
  toSeconds,
  fromSeconds,
  TIME_UNITS,
  SECONDS_PER_YEAR,
  formatNumber,
  readableTime,
  unitWord,
  chartX,
  chartY,
  curvePoint,
  curvePoints,
  guidePercents,
  validateAmount,
  validateHalfLife,
  validateElapsed,
  validatePercent,
  ISOTOPES,
  MESSAGES,
} from "../public/sklodowska/calc.js";

const pageHtml = readFileSync(
  new URL("../public/sklodowska/index.html", import.meta.url),
  "utf8"
);
const pageCss = readFileSync(
  new URL("../public/sklodowska/style.css", import.meta.url),
  "utf8"
);
const indexHtml = readFileSync(
  new URL("../public/index.html", import.meta.url),
  "utf8"
);

// --- Gotowe, gdy: AC1 N = N0 * (1/2)^(t/T). Dla 100, 1600 lat, 3200 lat: 25 (25%, 2 okresy, rozpadlo 75). Dla polonu-210 i t = 138,376 dnia: dokladnie 50%. ---
describe("AC1: ile zostanie", () => {
  it("rad-226: 100, T=1600 lat, t=3200 lat daje 25 (25%, 2 okresy, rozpadlo sie 75)", () => {
    const r = remaining(100, toSeconds(1600, "y"), toSeconds(3200, "y"));
    assert.equal(r.amount, 25);
    assert.equal(r.percent, 25);
    assert.equal(r.halfLives, 2);
    assert.equal(r.decayed, 75);
  });

  it("polon-210: t rowne okresowi daje dokladnie 50 procent", () => {
    const T = toSeconds(138.376, "d");
    const r = remaining(100, T, T);
    assert.equal(r.percent, 50);
    assert.equal(r.halfLives, 1);
  });

  it("t = 0 zostawia cala probke", () => {
    const r = remaining(100, toSeconds(1600, "y"), 0);
    assert.equal(r.amount, 100);
    assert.equal(r.percent, 100);
    assert.equal(r.decayed, 0);
  });
});

// --- Gotowe, gdy: AC2 t = T * log2(100/p). Dla p = 12,5% i T = 5730 lat: 17 190 lat. ---
describe("AC2: ile czekac", () => {
  it("p = 12,5%, T = 5730 lat daje 17 190 lat (3 okresy)", () => {
    const t = waitTime(toSeconds(5730, "y"), 12.5);
    assert.equal(t.halfLives, 3);
    assert.equal(t.seconds, toSeconds(17190, "y"));
  });

  it("p = 50% daje dokladnie jeden okres", () => {
    const t = waitTime(toSeconds(1600, "y"), 50);
    assert.equal(t.halfLives, 1);
  });

  it("wynik czyta sie w jednostce okresu: 17 190 lat", () => {
    const t = waitTime(toSeconds(5730, "y"), 12.5);
    const shown = readableTime(t.seconds);
    assert.equal(shown.unit, "y");
    assert.equal(formatNumber(shown.value), "17 190");
    assert.equal(unitWord(shown.unit, shown.value), "lat");
  });

  it("wynik czyta sie w czytelnej jednostce: 3,2 roku", () => {
    const shown = readableTime(toSeconds(3.2, "y"));
    assert.equal(shown.unit, "y");
    assert.equal(formatNumber(shown.value), "3,2");
    assert.equal(unitWord(shown.unit, shown.value), "roku");
  });
});

// --- Gotowe, gdy: AC3 jednostki czasu przeliczane poprawnie (1 rok = 365,25 dnia). ---
describe("AC3: jednostki czasu", () => {
  it("1 rok = 365,25 dnia = 31 557 600 s", () => {
    assert.equal(SECONDS_PER_YEAR, 365.25 * 86400);
    assert.equal(fromSeconds(SECONDS_PER_YEAR, "d"), 365.25);
  });

  it("2 h = 120 min, 1 h = 3600 s", () => {
    assert.equal(TIME_UNITS.h, 3600);
    assert.equal(fromSeconds(toSeconds(2, "h"), "min"), 120);
  });

  it("okres polonu zapisany w dniach przelicza sie tam i z powrotem", () => {
    const T = toSeconds(138.376, "d");
    assert.equal(fromSeconds(T, "d"), 138.376);
  });
});

// --- Gotowe, gdy: AC4 zle dane (puste, zero, ujemne, p >= 100 lub p <= 0, tekst) daja komunikat przy polu i brak wyniku. ---
describe("AC4: walidacja", () => {
  it("ilosc: zero, ujemna, pusta i tekst sa odrzucane", () => {
    assert.equal(validateAmount(0), MESSAGES.AMOUNT);
    assert.equal(validateAmount(-3), MESSAGES.AMOUNT);
    assert.equal(validateAmount(NaN), MESSAGES.AMOUNT);
    assert.equal(validateAmount(100), null);
  });

  it("okres polowicznego rozpadu: komunikat dokladnie jak w zadaniu", () => {
    assert.equal(validateHalfLife(0), "Okres połowicznego rozpadu musi być większy od zera.");
    assert.equal(validateHalfLife(-1), MESSAGES.HALF_LIFE);
    assert.equal(validateHalfLife(NaN), MESSAGES.HALF_LIFE);
    assert.equal(validateHalfLife(1600), null);
  });

  it("czas: ujemny odrzucony, zero dopuszczone", () => {
    assert.equal(validateElapsed(-0.5), MESSAGES.TIME);
    assert.equal(validateElapsed(0), null);
    assert.equal(validateElapsed(NaN), MESSAGES.TIME);
  });

  it("procent: 0, 100, ujemny, ponad 100 i tekst odrzucone, 12,5 dopuszczone", () => {
    assert.equal(validatePercent(0), MESSAGES.PERCENT);
    assert.equal(validatePercent(100), MESSAGES.PERCENT);
    assert.equal(validatePercent(-2), MESSAGES.PERCENT);
    assert.equal(validatePercent(150), MESSAGES.PERCENT);
    assert.equal(validatePercent(NaN), MESSAGES.PERCENT);
    assert.equal(validatePercent(12.5), null);
  });

  it("przecinek i kropka dziesietna, spacje i tekst przy wpisywaniu", () => {
    assert.equal(parseNumber("1,5"), 1.5);
    assert.equal(parseNumber("1.5"), 1.5);
    assert.equal(parseNumber("17 190"), 17190);
    assert.ok(Number.isNaN(parseNumber("")));
    assert.ok(Number.isNaN(parseNumber("abc")));
  });
});

// --- Gotowe, gdy: AC5 wykres rysuje sie dla kazdego poprawnego wejscia; punkt lezy na krzywej. ---
describe("AC5: wykres", () => {
  it("punkt dla podanego czasu lezy na krzywej (wspolrzedne zgadzaja sie z krzywa)", () => {
    const cases = [0, 0.5, 1, 2, 3.25, 5];
    for (const h of cases) {
      const point = curvePoint(h);
      const expectedY = chartY(100 * Math.pow(0.5, h));
      assert.equal(point.x, chartX(h));
      assert.equal(point.y, expectedY);
    }
  });

  it("dla AC1 (t = 2 okresy) punkt siedzi na 25 procentach", () => {
    const r = remaining(100, toSeconds(1600, "y"), toSeconds(3200, "y"));
    const point = curvePoint(r.halfLives);
    assert.equal(point.percent, 25);
    assert.equal(point.y, chartY(25));
  });

  it("dla trybu odwrotnego punkt lezy na t = 3 okresach przy 12,5 procentach", () => {
    const t = waitTime(toSeconds(5730, "y"), 12.5);
    const point = curvePoint(t.halfLives);
    assert.equal(point.percent, 12.5);
    assert.equal(point.y, chartY(12.5));
  });

  it("krzywa zaczyna sie w 100% i konczy w okolicach 3,125% na 5 okresach", () => {
    const pts = curvePoints();
    assert.equal(pts[0].percent, 100);
    assert.equal(pts.at(-1).halfLives, 5);
    assert.ok(Math.abs(pts.at(-1).percent - 3.125) < 1e-9);
  });

  it("poziome linie 50%, 25% i 12,5% maja swoje wysokosci", () => {
    assert.deepEqual(guidePercents(), [50, 25, 12.5]);
    for (const p of guidePercents()) {
      assert.ok(chartY(p) > 0 && chartY(p) < 260);
    }
  });
});

// --- Gotowe, gdy: AC6 logika w module bez DOM z testami; test strony sprawdza wpis na liscie, link powrotny i obie tryby; npm test przechodzi. ---
describe("AC6: strona i modul", () => {
  it("calc.js nie dotyka DOM", () => {
    const src = readFileSync(
      new URL("../public/sklodowska/calc.js", import.meta.url),
      "utf8"
    );
    assert.doesNotMatch(src, /document|window|getElementById/);
  });

  it("jest wpis na liscie kalkulatorow z tytulem z zadania", () => {
    assert.match(
      indexHtml,
      /<li><a href="sklodowska\/">Zgłoszenie Marii Skłodowskiej-Curie · Ile zostanie z próbki\?<\/a><\/li>/
    );
  });

  it("ma link powrotny do listy kalkulatorow", () => {
    assert.match(pageHtml, /<a class="powrot" href="\.\.\/">← Wszystkie kalkulatory<\/a>/);
  });

  it("ma oba tryby: Ile zostanie i Ile czekac", () => {
    assert.match(pageHtml, /Ile zostanie/);
    assert.match(pageHtml, /Ile czekać/);
  });

  it("ma gotowe izotopy z okresami z zadania", () => {
    const byId = Object.fromEntries(ISOTOPES.map((i) => [i.id, i]));
    assert.deepEqual(
      [byId["rad-226"], byId["wegiel-14"]].map((i) => [i.halfLife, i.unit]),
      [
        [1600, "y"],
        [5730, "y"],
      ]
    );
    assert.equal(byId["polon-210"].halfLife, 138.376);
    assert.equal(byId["polon-210"].unit, "d");
    assert.equal(byId["radon-222"].halfLife, 3.8235);
    assert.equal(byId["radon-222"].unit, "d");
  });
});

// --- Gotowe, gdy: AC7 strona dziala na 360 px bez poziomego przewijania; pola maja etykiety; wynik oglaszany przez aria-live. ---
describe("AC7: dostepnosc i telefon", () => {
  it("arkusz stylow gotowy na waski ekran", () => {
    assert.match(pageCss, /@media \(max-width/);
    assert.match(pageCss, /overflow-wrap: anywhere/);
  });

  it("pola maja etykiety", () => {
    for (const id of ["ilosc", "jednostka", "okres", "procent", "czas"]) {
      assert.match(pageHtml, new RegExp(`<label for="${id}"`));
      assert.match(pageHtml, new RegExp(`id="${id}"`));
    }
  });

  it("wynik jest ogłaszany czytnikom ekranu", () => {
    assert.match(pageHtml, /aria-live="polite"/);
  });

  it("mowi na ty i unika polpauz", () => {
    const copy = pageHtml.replace(/<[^>]+>/g, " ");
    assert.doesNotMatch(copy, /[–—]/);
    assert.match(copy, /Podaj/);
  });

  it("nie laduje zadnych zewnetrznych zasobow", () => {
    assert.doesNotMatch(pageHtml, /https?:\/\//);
    assert.doesNotMatch(pageCss, /https?:\/\//);
    assert.doesNotMatch(pageCss, /@import/);
  });
});
