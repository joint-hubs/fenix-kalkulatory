// Warstwa DOM dla kalkulatora rozpadu. Cała arytmetyka jest w calc.js;
// tu tylko odczyt pól, komunikaty przy polach i rysowanie wyniku z wykresem.

import {
  CHART,
  ISOTOPES,
  curvePoint,
  curvePoints,
  chartX,
  chartY,
  formatNumber,
  fromSeconds,
  guidePercents,
  parseNumber,
  readableTime,
  remaining,
  toSeconds,
  unitWord,
  validateAmount,
  validateElapsed,
  validateHalfLife,
  validatePercent,
  waitTime,
} from "./calc.js";

const elements = {};
for (const id of [
  "tryb-zostanie",
  "tryb-czekac",
  "blok-czasu",
  "ilosc",
  "jednostka",
  "procent",
  "izotop",
  "okres",
  "okres-jednostka",
  "czas",
  "czas-jednostka",
  "wynik",
]) {
  elements[id] = document.getElementById(id);
}

function showError(field, message) {
  const box = document.getElementById(`blad-${field}`);
  box.textContent = message;
  box.hidden = false;
  elements[field].setAttribute("aria-invalid", "true");
}

function clearError(field) {
  const box = document.getElementById(`blad-${field}`);
  box.hidden = true;
  box.textContent = "";
  elements[field].removeAttribute("aria-invalid");
}

function currentMode() {
  const checked = document.querySelector('input[name="tryb"]:checked');
  return checked ? checked.value : "zostanie";
}

function switchMode(mode) {
  elements["tryb-zostanie"].hidden = mode !== "zostanie";
  elements["tryb-czekac"].hidden = mode !== "czekac";
  elements["blok-czasu"].hidden = mode === "czekac";
  clearError("czas");
  update();
}

function halfLifeSeconds() {
  const value = parseNumber(elements.okres.value);
  const problem = validateHalfLife(value);
  if (problem) {
    showError("okres", problem);
    return null;
  }
  clearError("okres");
  return toSeconds(value, elements["okres-jednostka"].value);
}

function elapsedSeconds() {
  const value = parseNumber(elements.czas.value);
  const problem = validateElapsed(value);
  if (problem) {
    showError("czas", problem);
    return null;
  }
  clearError("czas");
  return toSeconds(value, elements["czas-jednostka"].value);
}

function dimResult(message) {
  elements.wynik.classList.add("blad", "przygaszony");
  const note = document.createElement("p");
  note.className = "sentencja";
  note.textContent = message;
  elements.wynik.replaceChildren(note);
}

// Wykres rysowany z tych samych wspolrzednych, ktore liczy calc.js,
// wiec punkt zaznaczony dla podanego czasu zawsze lezy na krzywej.
function chartFor(halfLives) {
  const line = curvePoints()
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");
  const guides = guidePercents()
    .map((percent) => {
      const y = chartY(percent).toFixed(1);
      const label = `${formatNumber(percent)}%`;
      return (
        `<line class="kreska" x1="${CHART.padX}" y1="${y}" x2="${CHART.width - CHART.padX}" y2="${y}"></line>` +
        `<text class="napis" x="${CHART.padX - 6}" y="${Number(y) + 4}" text-anchor="end">${label}</text>`
      );
    })
    .join("");
  const axis = [0, 1, 2, 3, 4, 5]
    .map(
      (h) =>
        `<text class="napis" x="${chartX(h).toFixed(1)}" y="${CHART.height - 10}" text-anchor="middle">${h}</text>`
    )
    .join("");
  const marker = curvePoint(halfLives);
  const visible = halfLives >= 0 && halfLives <= CHART.maxHalfLives;
  const marks = visible
    ? `<line class="linia-wzroku" x1="${marker.x.toFixed(1)}" y1="${marker.y.toFixed(1)}" x2="${marker.x.toFixed(1)}" y2="${CHART.height - CHART.padBottom}"></line>` +
      `<circle class="punkt" cx="${marker.x.toFixed(1)}" cy="${marker.y.toFixed(1)}" r="5"></circle>`
    : "";
  const svg =
    `<svg role="img" viewBox="0 0 ${CHART.width} ${CHART.height}" ` +
    `aria-label="Krzywa rozpadu od zera do pięciu okresów połowicznego rozpadu">` +
    `${guides}<polyline class="krzywa" points="${line}"></polyline>${marks}${axis}</svg>`;
  const holder = document.createElement("div");
  holder.innerHTML = svg;
  return holder.firstElementChild;
}

function renderResult(title, rows, chart) {
  elements.wynik.classList.remove("blad", "przygaszony");
  const heading = document.createElement("p");
  heading.className = "sentencja";
  heading.textContent = title;
  const dl = document.createElement("dl");
  for (const [term, value] of rows) {
    const dt = document.createElement("dt");
    const dd = document.createElement("dd");
    dt.textContent = term;
    dd.textContent = value;
    dl.append(dt, dd);
  }
  elements.wynik.replaceChildren(heading, dl, chart);
}

function renderRemaining() {
  const initial = parseNumber(elements.ilosc.value);
  const amountProblem = validateAmount(initial);
  if (amountProblem) {
    showError("ilosc", amountProblem);
    dimResult("Popraw dane, a wynik wróci.");
    return;
  }
  clearError("ilosc");

  const T = halfLifeSeconds();
  if (T === null) {
    dimResult("Popraw dane, a wynik wróci.");
    return;
  }
  const t = elapsedSeconds();
  if (t === null) {
    dimResult("Popraw dane, a wynik wróci.");
    return;
  }

  const r = remaining(initial, T, t);
  const unit = elements.jednostka.value.trim() || "j.";
  const shown = readableTime(t);
  const timeWord = `${formatNumber(shown.value)} ${unitWord(shown.unit, shown.value)}`;
  renderResult(
    `Po tym czasie zostaje ${formatNumber(r.amount)} ${unit} z ${formatNumber(initial)} ${unit}, czyli ${formatNumber(r.percent)}%.`,
    [
      ["Ilość początkowa", `${formatNumber(initial)} ${unit}`],
      ["Ilość pozostała", `${formatNumber(r.amount)} ${unit}`],
      ["Procent pozostały", `${formatNumber(r.percent)} %`],
      ["Liczba okresów połowicznego rozpadu", formatNumber(r.halfLives)],
      ["Ilość rozpadła", `${formatNumber(r.decayed)} ${unit}`],
      ["Czas, który minął", timeWord],
    ],
    chartFor(r.halfLives)
  );
}

function renderWait() {
  const percent = parseNumber(elements.procent.value);
  const problem = validatePercent(percent);
  if (problem) {
    showError("procent", problem);
    dimResult("Popraw dane, a wynik wróci.");
    return;
  }
  clearError("procent");

  const T = halfLifeSeconds();
  if (T === null) {
    dimResult("Popraw dane, a wynik wróci.");
    return;
  }

  const t = waitTime(T, percent);
  const unitKey = elements["okres-jednostka"].value;
  const inHalfLifeUnit = fromSeconds(t.seconds, unitKey);
  const unitWordHere = unitWord(unitKey, inHalfLifeUnit);
  const shown = readableTime(t.seconds);
  const timeWord = `${formatNumber(shown.value)} ${unitWord(shown.unit, shown.value)}`;
  renderResult(
    `Aż zostanie ${formatNumber(percent)}%, musisz czekać ${formatNumber(inHalfLifeUnit)} ${unitWordHere}.`,
    [
      ["Docelowy procent pozostały", `${formatNumber(percent)} %`],
      ["Czas potrzebny", `${formatNumber(inHalfLifeUnit)} ${unitWordHere}`],
      ["Czas w czytelnej jednostce", timeWord],
      ["Liczba okresów połowicznego rozpadu", formatNumber(t.halfLives)],
    ],
    chartFor(t.halfLives)
  );
}

function update() {
  if (currentMode() === "czekac") {
    renderWait();
  } else {
    renderRemaining();
  }
}

function fillIsotopes() {
  for (const iso of ISOTOPES) {
    const option = document.createElement("option");
    option.value = iso.id;
    option.textContent = `${iso.label} (${formatNumber(iso.halfLife)} ${unitWord(iso.unit, iso.halfLife)})`;
    elements.izotop.append(option);
  }
  elements.izotop.value = "rad-226";
}

function applyIsotope() {
  const iso = ISOTOPES.find((candidate) => candidate.id === elements.izotop.value);
  if (!iso) return;
  elements.okres.value = String(iso.halfLife).replace(".", ",");
  elements["okres-jednostka"].value = iso.unit;
  update();
}

function initSklodowska() {
  fillIsotopes();
  for (const radio of document.querySelectorAll('input[name="tryb"]')) {
    radio.addEventListener("change", () => switchMode(radio.value));
  }
  elements.izotop.addEventListener("change", applyIsotope);
  for (const input of document.querySelectorAll("#pytanie input, #pytanie select")) {
    if (input.name === "tryb" || input.id === "izotop") continue;
    input.addEventListener("input", update);
    input.addEventListener("change", update);
  }
  document.getElementById("pytanie").addEventListener("submit", (event) => {
    event.preventDefault();
    update();
  });
  update();
}

initSklodowska();
