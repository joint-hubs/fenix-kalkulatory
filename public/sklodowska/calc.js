export const TIME_UNITS = Object.freeze({
  s: 1,
  min: 60,
  h: 60 * 60,
  d: 24 * 60 * 60,
  y: 365.25 * 24 * 60 * 60,
});

export const ISOTOPES = Object.freeze([
  Object.freeze({ id: "rad-226", name: "Rad-226", halfLife: 1600, halfLifeUnit: "y" }),
  Object.freeze({ id: "polon-210", name: "Polon-210", halfLife: 138.376, halfLifeUnit: "d" }),
  Object.freeze({ id: "radon-222", name: "Radon-222", halfLife: 3.8235, halfLifeUnit: "d" }),
  Object.freeze({ id: "wegiel-14", name: "Węgiel-14", halfLife: 5730, halfLifeUnit: "y" }),
]);

const numberFormatter = new Intl.NumberFormat("pl-PL", {
  maximumSignificantDigits: 8,
  useGrouping: true,
});

const TIME_NAMES = {
  s: ["sekunda", "sekundy", "sekund", "sekundy"],
  min: ["minuta", "minuty", "minut", "minuty"],
  h: ["godzina", "godziny", "godzin", "godziny"],
  d: ["dzień", "dni", "dni", "dnia"],
  y: ["rok", "lata", "lat", "roku"],
};

function invalid(field, message) {
  const error = new TypeError(message);
  error.field = field;
  return error;
}

export function parsePolishNumber(value) {
  if (typeof value === "number") return Number.isFinite(value) ? value : NaN;
  if (typeof value !== "string") return NaN;
  const compact = value.trim().replace(/[\s  ]/g, "");
  if (!/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(compact)) return NaN;
  const parsed = Number(compact.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : NaN;
}

function positiveNumber(value, field, message) {
  const parsed = parsePolishNumber(value);
  if (!Number.isFinite(parsed) || parsed <= 0) throw invalid(field, message);
  return parsed;
}

function timeInSeconds(value, unit, field, message) {
  const amount = positiveNumber(value, field, message);
  const factor = TIME_UNITS[unit];
  if (!factor) throw invalid(field, "Wybierz jednostkę czasu z listy.");
  return { amount, seconds: amount * factor, unit };
}

export function calculateRemaining({
  initialAmount,
  initialUnit,
  halfLife,
  halfLifeUnit,
  elapsed,
  elapsedUnit,
}) {
  const initial = positiveNumber(
    initialAmount,
    "initialAmount",
    "Ilość początkowa musi być większa od zera.",
  );
  const unit = typeof initialUnit === "string" ? initialUnit.trim() : "";
  if (!unit) throw invalid("initialUnit", "Podaj jednostkę ilości, na przykład g lub mCi.");
  const half = timeInSeconds(
    halfLife,
    halfLifeUnit,
    "halfLife",
    "Okres połowicznego rozpadu musi być większy od zera.",
  );
  const passed = timeInSeconds(
    elapsed,
    elapsedUnit,
    "elapsed",
    "Czas, który minął, musi być większy od zera.",
  );
  const halfLives = passed.seconds / half.seconds;
  const remaining = initial * 2 ** -halfLives;

  return {
    initialAmount: initial,
    initialUnit: unit,
    halfLifeSeconds: half.seconds,
    elapsedSeconds: passed.seconds,
    halfLives,
    remaining,
    remainingPercent: 100 * 2 ** -halfLives,
    decayedAmount: initial - remaining,
  };
}

function readableDuration(seconds) {
  for (const unit of ["y", "d", "h", "min"]) {
    const value = seconds / TIME_UNITS[unit];
    if (value >= 1) return { value, unit };
  }
  return { value: seconds, unit: "s" };
}

export function calculateWaiting({ halfLife, halfLifeUnit, targetPercent }) {
  const half = timeInSeconds(
    halfLife,
    halfLifeUnit,
    "halfLife",
    "Okres połowicznego rozpadu musi być większy od zera.",
  );
  const percent = positiveNumber(
    targetPercent,
    "targetPercent",
    "Docelowy procent musi być większy od zera i mniejszy od 100.",
  );
  if (percent >= 100) {
    throw invalid("targetPercent", "Docelowy procent musi być większy od zera i mniejszy od 100.");
  }
  const halfLives = Math.log2(100 / percent);
  const timeSeconds = half.seconds * halfLives;
  const readable = readableDuration(timeSeconds);

  return {
    halfLifeSeconds: half.seconds,
    halfLifeUnit: half.unit,
    targetPercent: percent,
    halfLives,
    timeSeconds,
    timeInHalfLifeUnit: timeSeconds / TIME_UNITS[half.unit],
    readableValue: readable.value,
    readableUnit: readable.unit,
  };
}

export function formatNumber(value) {
  if (!Number.isFinite(value)) return String(value);
  return numberFormatter.format(Object.is(value, -0) ? 0 : value).replace(/[  ]/g, " ");
}

export function formatWithUnit(value, names) {
  const rounded = Number(value.toFixed(3));
  // Keep a tiny nonzero duration visible instead of displaying zero.
  const displayed = rounded === 0 && value !== 0 ? value : rounded;
  const absolute = Math.abs(displayed);
  let form = 3;
  if (Number.isInteger(absolute)) {
    const integer = Math.round(absolute);
    if (integer === 1) form = 0;
    else if (integer % 10 >= 2 && integer % 10 <= 4 && (integer % 100 < 12 || integer % 100 > 14)) form = 1;
    else form = 2;
  }
  return `${formatNumber(displayed)} ${names[form]}`;
}

export function formatTime(value, unit) {
  const names = TIME_NAMES[unit];
  if (!names) throw invalid("unit", "Nieznana jednostka czasu.");
  return formatWithUnit(value, names);
}

const CHART = Object.freeze({
  width: 640,
  height: 300,
  left: 48,
  top: 16,
  plotWidth: 576,
  plotHeight: 242,
});

export function decayChart(halfLives) {
  if (!Number.isFinite(halfLives) || halfLives < 0) {
    throw invalid("halfLives", "Liczba okresów na wykresie nie może być ujemna.");
  }
  const xMax = Math.max(5, halfLives);
  const pointFor = (periods) => {
    const remainingPercent = 100 * 2 ** -periods;
    return {
      halfLives: periods,
      remainingPercent,
      x: CHART.left + (periods / xMax) * CHART.plotWidth,
      y: CHART.top + (1 - remainingPercent / 100) * CHART.plotHeight,
    };
  };
  const samples = Array.from({ length: 121 }, (_, index) => (index / 120) * xMax);
  samples.push(halfLives);
  samples.sort((a, b) => a - b);

  return {
    width: CHART.width,
    height: CHART.height,
    xMax,
    point: pointFor(halfLives),
    points: samples.map(pointFor),
    guides: [50, 25, 12.5].map((percent) => ({
      percent,
      y: CHART.top + (1 - percent / 100) * CHART.plotHeight,
    })),
  };
}
