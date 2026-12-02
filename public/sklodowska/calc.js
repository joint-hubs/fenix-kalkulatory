// Logika obliczeń rozpadu promieniotwórczego. Czysty modul, bez DOM:
// strona (app.js) podaje liczby, tu nic nie dotyka dokumentu.

export const SECONDS_PER_YEAR = 365.25 * 86400;

// Klucze jednostek: "s", "min", "h", "d" (dni), "y" (lata).
export const TIME_UNITS = {
  s: 1,
  min: 60,
  h: 3600,
  d: 86400,
  y: SECONDS_PER_YEAR,
};

export const ISOTOPES = [
  { id: "rad-226", label: "rad-226", halfLife: 1600, unit: "y" },
  { id: "polon-210", label: "polon-210", halfLife: 138.376, unit: "d" },
  { id: "radon-222", label: "radon-222", halfLife: 3.8235, unit: "d" },
  { id: "wegiel-14", label: "węgiel-14", halfLife: 5730, unit: "y" },
];

export const MESSAGES = {
  AMOUNT: "Ilość początkowa musi być liczbą większą od zera.",
  HALF_LIFE: "Okres połowicznego rozpadu musi być większy od zera.",
  TIME: "Czas, który minął, musi być liczbą nieujemną.",
  PERCENT: "Procent pozostały musi być większy od zera i mniejszy od 100.",
};

export function toSeconds(value, unit) {
  return value * TIME_UNITS[unit];
}

export function fromSeconds(seconds, unit) {
  return seconds / TIME_UNITS[unit];
}

// Przy wpisywaniu dopuszczamy i przecinek, i kropkę, oraz spacje w liczbach.
export function parseNumber(text) {
  const cleaned = String(text ?? "").trim().replace(/\s+/g, "").replace(",", ".");
  if (cleaned === "") return NaN;
  return Number(cleaned);
}

export function validateAmount(value) {
  return Number.isFinite(value) && value > 0 ? null : MESSAGES.AMOUNT;
}

export function validateHalfLife(value) {
  return Number.isFinite(value) && value > 0 ? null : MESSAGES.HALF_LIFE;
}

export function validateElapsed(value) {
  return Number.isFinite(value) && value >= 0 ? null : MESSAGES.TIME;
}

export function validatePercent(value) {
  return Number.isFinite(value) && value > 0 && value < 100
    ? null
    : MESSAGES.PERCENT;
}

// N = N0 * (1/2)^(t/T). Wszystkie trzy wielkosci w sekundach (lub w tej
// samej jednostce: stosunek t/T i tak wyjdzie ten sam).
export function remaining(initialAmount, halfLife, elapsed) {
  if (validateAmount(initialAmount)) throw new TypeError(MESSAGES.AMOUNT);
  if (validateHalfLife(halfLife)) throw new TypeError(MESSAGES.HALF_LIFE);
  if (validateElapsed(elapsed)) throw new TypeError(MESSAGES.TIME);
  const halfLives = elapsed / halfLife;
  const amount = initialAmount * Math.pow(0.5, halfLives);
  return {
    amount,
    percent: (amount / initialAmount) * 100,
    halfLives,
    decayed: initialAmount - amount,
  };
}

// Czas do czasu, aż zostanie p procent: t = T * log2(100/p).
// Zwraca sekundy (ta sama jednostka, w ktorej podano okres).
export function waitTime(halfLife, percent) {
  if (validateHalfLife(halfLife)) throw new TypeError(MESSAGES.HALF_LIFE);
  if (validatePercent(percent)) throw new TypeError(MESSAGES.PERCENT);
  const halfLives = Math.log2(100 / percent);
  return { seconds: halfLife * halfLives, halfLives };
}

// Wyświetlanie: przecinek dziesiętny, spacja co trzy cyfry.
export function formatNumber(value, maxDigits = 6) {
  if (!Number.isFinite(value)) return "";
  const rounded = Number(value.toFixed(maxDigits));
  const text = String(rounded);
  const [integer, fraction] = text.split(".");
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return fraction === undefined ? grouped : `${grouped},${fraction}`;
}

// Najbardziej czytelna jednostka: największa, w której wartość >= 1.
export function readableTime(seconds) {
  for (const unit of ["y", "d", "h", "min"]) {
    const value = seconds / TIME_UNITS[unit];
    if (value >= 1) return { value, unit };
  }
  return { value: seconds, unit: "s" };
}

// Odmiana polska: 1 rok, 2 lata, 5 lat, ale 3,2 roku; 1 dzień, 5 dni, 2,5 dnia.
export function unitWord(unit, value) {
  const whole = Math.abs(value);
  const isInteger = Number.isInteger(value);
  if (!isInteger) {
    return { s: "s", min: "minuty", h: "godziny", d: "dnia", y: "roku" }[unit];
  }
  switch (unit) {
    case "s":
      return "s";
    case "min":
      if (whole === 1) return "minuta";
      return whole <= 4 ? "minuty" : "minut";
    case "h":
      if (whole === 1) return "godzina";
      return whole <= 4 ? "godziny" : "godzin";
    case "d":
      return whole === 1 ? "dzień" : "dni";
    case "y":
      if (whole === 1) return "rok";
      return whole <= 4 ? "lata" : "lat";
    default:
      return unit;
  }
}

// --- Wykres: krzywa rozpadu od 0 do 5 okresow, geometria w czystym module, ---
// --- rysowanie buduje app.js z tych samych wspolrzednych. ---
export const CHART = {
  width: 400,
  height: 260,
  padX: 42,
  padTop: 18,
  padBottom: 30,
  maxHalfLives: 5,
};

export function chartX(halfLives) {
  const clamped = Math.min(Math.max(halfLives, 0), CHART.maxHalfLives);
  return (
    CHART.padX +
    (clamped / CHART.maxHalfLives) * (CHART.width - 2 * CHART.padX)
  );
}

export function chartY(percent) {
  const clamped = Math.min(Math.max(percent, 0), 100);
  return (
    CHART.height -
    CHART.padBottom -
    (clamped / 100) * (CHART.height - CHART.padTop - CHART.padBottom)
  );
}

export function curvePoint(halfLives) {
  const percent = 100 * Math.pow(0.5, halfLives);
  return { halfLives, percent, x: chartX(halfLives), y: chartY(percent) };
}

export function curvePoints(steps = 100) {
  const points = [];
  for (let i = 0; i <= steps; i += 1) {
    points.push(curvePoint((i / steps) * CHART.maxHalfLives));
  }
  return points;
}

export function guidePercents() {
  return [50, 25, 12.5];
}
