import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  ISOTOPES,
  calculateRemaining,
  calculateWaiting,
  decayChart,
  formatNumber,
  formatTime,
  parsePolishNumber,
} from "../public/sklodowska/calc.js";

const near = (actual, expected, tolerance = 1e-9) => {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${actual} nie jest równe ${expected} z dokładnością ${tolerance}`,
  );
};

const radInput = {
  initialAmount: "100",
  initialUnit: "g",
  halfLife: "1600",
  halfLifeUnit: "y",
  elapsed: "3200",
  elapsedUnit: "y",
};

describe("Skłodowska: obliczenia rozpadu", () => {
  it("AC1: po dwóch okresach zostaje 25 z 100, a 75 ulega rozpadowi", () => {
    const result = calculateRemaining(radInput);
    near(result.remaining, 25);
    near(result.remainingPercent, 25);
    near(result.halfLives, 2);
    near(result.decayedAmount, 75);
  });

  it("AC1: dokładnie jeden okres polonu-210 daje dokładnie 50 procent", () => {
    const result = calculateRemaining({
      initialAmount: 80,
      initialUnit: "g",
      halfLife: 138.376,
      halfLifeUnit: "d",
      elapsed: 138.376,
      elapsedUnit: "d",
    });
    assert.equal(result.remainingPercent, 50);
    assert.equal(result.remaining, 40);
  });

  it("AC2: od 12,5 procent do 17 190 lat dla węgla-14", () => {
    const result = calculateWaiting({
      halfLife: 5730,
      halfLifeUnit: "y",
      targetPercent: 12.5,
    });
    near(result.halfLives, 3);
    near(result.timeInHalfLifeUnit, 17190);
    near(result.readableValue, 17190);
    assert.equal(result.readableUnit, "y");
  });

  it("AC3: przelicza dni, lata i krótsze jednostki czasu", () => {
    const result = calculateRemaining({
      initialAmount: 100,
      initialUnit: "mCi",
      halfLife: 138.376,
      halfLifeUnit: "d",
      elapsed: 1,
      elapsedUnit: "y",
    });
    near(result.elapsedSeconds, 365.25 * 86400);
    near(result.halfLives, 365.25 / 138.376);
    near(result.remainingPercent, 100 * 2 ** (-365.25 / 138.376));

    near(calculateRemaining({ ...radInput, elapsed: 48, elapsedUnit: "h", halfLife: 1, halfLifeUnit: "d" }).halfLives, 2);
    near(calculateRemaining({ ...radInput, elapsed: 120, elapsedUnit: "s", halfLife: 2, halfLifeUnit: "min" }).halfLives, 1);
  });

  it("przyjmuje polski przecinek, kropkę i spacje grupujące", () => {
    assert.equal(parsePolishNumber(" 17 190,5 "), 17190.5);
    assert.equal(parsePolishNumber("138.376"), 138.376);
    assert.equal(parsePolishNumber(",5"), 0.5);
    const result = calculateRemaining({ ...radInput, initialAmount: "100,0", halfLife: "16,0", elapsed: "32.0" });
    near(result.remaining, 25);
  });

  it("gotowe izotopy mają wartości z ustaleń", () => {
    assert.deepEqual(
      ISOTOPES.map(({ id, halfLife, halfLifeUnit }) => [id, halfLife, halfLifeUnit]),
      [
        ["rad-226", 1600, "y"],
        ["polon-210", 138.376, "d"],
        ["radon-222", 3.8235, "d"],
        ["wegiel-14", 5730, "y"],
      ],
    );
  });

  it("formatuje liczby po polsku bez notacji wykładniczej", () => {
    assert.equal(formatNumber(17190), "17 190");
    assert.equal(formatNumber(3.2), "3,2");
    assert.doesNotMatch(formatNumber(0.000000123456), /[eE]/);
  });
});

describe("Skłodowska: odmiana jednostek czasu", () => {
  const cases = [
    [3.2, "y", "3,2 roku"],
    [2, "y", "2 lata"],
    [5, "y", "5 lat"],
    [1, "y", "1 rok"],
    [22, "y", "22 lata"],
    [12, "y", "12 lat"],
    [2, "d", "2 dni"],
    [5, "d", "5 dni"],
    [1.5, "d", "1,5 dnia"],
    [0.5, "h", "0,5 godziny"],
    [2.5, "min", "2,5 minuty"],
    [1.5, "s", "1,5 sekundy"],
    [2.0004, "d", "2 dni"],
  ];

  for (const [value, unit, expected] of cases) {
    it(`odmienia ${value} ${unit} jako ${expected}`, () => {
      assert.equal(formatTime(value, unit), expected);
    });
  }
});

describe("Skłodowska: błędne dane", () => {
  for (const field of ["initialAmount", "halfLife", "elapsed"]) {
    for (const value of ["", "0", "-2", "tekst"]) {
      it(`AC4: odrzuca ${JSON.stringify(value)} w polu ${field}`, () => {
        assert.throws(
          () => calculateRemaining({ ...radInput, [field]: value }),
          (error) => error instanceof TypeError && error.field === field && error.message.length > 0,
        );
      });
    }
  }

  for (const value of ["", "0", "-1", "100", "101", "tekst"]) {
    it(`AC4: odrzuca docelowy procent ${JSON.stringify(value)}`, () => {
      assert.throws(
        () => calculateWaiting({ halfLife: 5730, halfLifeUnit: "y", targetPercent: value }),
        (error) => error instanceof TypeError && error.field === "targetPercent",
      );
    });
  }

  it("AC4: wymaga jednostki ilości i znanych jednostek czasu", () => {
    assert.throws(() => calculateRemaining({ ...radInput, initialUnit: " " }), /jednostk/i);
    assert.throws(() => calculateRemaining({ ...radInput, halfLifeUnit: "miesiac" }), /jednostk/i);
    assert.throws(() => calculateRemaining({ ...radInput, elapsedUnit: "miesiac" }), /jednostk/i);
  });
});

describe("Skłodowska: geometria wykresu", () => {
  it("AC5: punkt dla czasu leży na krzywej, a wykres obejmuje 0 do 5 okresów", () => {
    const chart = decayChart(2);
    assert.equal(chart.xMax, 5);
    assert.equal(chart.points[0].halfLives, 0);
    assert.equal(chart.points.at(-1).halfLives, 5);
    near(chart.point.x, chart.points.find((point) => point.halfLives === 2).x);
    near(chart.point.y, chart.points.find((point) => point.halfLives === 2).y);
    near(chart.point.remainingPercent, 25);
    assert.ok(chart.points.some((point) => point.x === chart.point.x && point.y === chart.point.y));
    assert.deepEqual(chart.guides.map((guide) => guide.percent), [50, 25, 12.5]);
    assert.ok(chart.guides.every((guide) => guide.y > chart.points[0].y));
  });

  it("AC5: punkt trybu odwrotnego i czas dłuższy niż 5 okresów też mają poprawną geometrię", () => {
    for (const halfLives of [3, 6.5]) {
      const chart = decayChart(halfLives);
      near(chart.point.remainingPercent, 100 * 2 ** -halfLives);
      assert.ok(chart.points.some((point) => point.halfLives === halfLives));
      assert.ok(chart.points.every((point) => point.x >= 0 && point.x <= 640));
      assert.equal(chart.xMax, Math.max(5, halfLives));
    }
  });
});
