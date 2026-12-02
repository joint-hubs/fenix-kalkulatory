import {
  ISOTOPES,
  calculateRemaining,
  calculateWaiting,
  decayChart,
  formatNumber,
  formatTime,
} from "./calc.js";

const ERROR_FIELDS = {
  initialAmount: "ilosc",
  initialUnit: "jednostka-ilosci",
  halfLife: "okres",
  halfLifeUnit: "okres-jednostka",
  elapsed: "czas",
  elapsedUnit: "czas-jednostka",
  targetPercent: "procent",
};

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function svgNumber(value) {
  return String(Number(value.toFixed(3)));
}

function formatHalfLives(value) {
  const rounded = Math.round(value);
  let word = "okresów";
  if (Number.isInteger(value) && rounded === 1) word = "okres";
  else if (!Number.isInteger(value)) word = "okresu";
  else if (rounded % 10 >= 2 && rounded % 10 <= 4 && (rounded % 100 < 12 || rounded % 100 > 14)) word = "okresy";
  return `${formatNumber(value)} ${word}`;
}

function renderChart(halfLives) {
  const chart = decayChart(halfLives);
  const path = chart.points.map((point, index) => `${index === 0 ? "M" : "L"} ${svgNumber(point.x)} ${svgNumber(point.y)}`).join(" ");
  const guides = chart.guides.map((guide) => `
        <line class="linia-odniesienia" data-procent="${formatNumber(guide.percent)}" x1="48" y1="${svgNumber(guide.y)}" x2="624" y2="${svgNumber(guide.y)}"></line>
        <text class="napis-os" x="42" y="${svgNumber(guide.y + 4)}" text-anchor="end">${formatNumber(guide.percent)}%</text>`).join("");
  const ticks = Array.from({ length: 6 }, (_, index) => {
    const periods = (index / 5) * chart.xMax;
    const x = 48 + (index / 5) * 576;
    return `<text class="napis-os" x="${svgNumber(x)}" y="280" text-anchor="middle">${formatNumber(periods)}</text>`;
  }).join("");
  const tablePeriods = [0, 1, 2, 3, 4, 5];
  if (!tablePeriods.includes(halfLives)) tablePeriods.push(halfLives);
  tablePeriods.sort((a, b) => a - b);
  const rows = tablePeriods.map((periods) => `<tr><td>${formatNumber(periods)}</td><td>${formatNumber(100 * 2 ** -periods)}%</td></tr>`).join("");
  const caption = chart.xMax > 5
    ? `Wykres wydłużony do ${formatNumber(chart.xMax)} okresów, żeby pokazać podany czas.`
    : "Wykres od 0 do 5 okresów połowicznego rozpadu.";

  return `
      <figure class="obraz">
        <svg viewBox="0 0 640 300" role="img" aria-labelledby="wykres-tytul wykres-opis">
          <title id="wykres-tytul">Krzywa rozpadu promieniotwórczego</title>
          <desc id="wykres-opis">Linia pokazuje procent próbki pozostały po kolejnych okresach połowicznego rozpadu. Punkt oznacza wynik dla podanych danych. Poziome linie pokazują 50%, 25% i 12,5%.</desc>
          <line class="os" x1="48" y1="258" x2="624" y2="258"></line>
          <text class="napis-os" x="42" y="20" text-anchor="end">100%</text>
          <text class="napis-os" x="42" y="262" text-anchor="end">0%</text>
          ${guides}
          <path id="krzywa-rozpadu" class="krzywa" d="${path}"></path>
          <circle id="punkt-rozpadu" class="punkt" cx="${svgNumber(chart.point.x)}" cy="${svgNumber(chart.point.y)}" r="6" tabindex="0">
            <title>${formatNumber(chart.point.remainingPercent)}% po ${formatHalfLives(halfLives)}</title>
          </circle>
          ${ticks}
          <text class="napis-os" x="336" y="297" text-anchor="middle">Okresy połowicznego rozpadu</text>
        </svg>
        <figcaption class="legenda">${caption} Zaznaczony punkt pokazuje ${formatNumber(chart.point.remainingPercent)}% próbki po ${formatHalfLives(halfLives)}.</figcaption>
        <details class="tabela">
          <summary>Tabela krzywej</summary>
          <table><thead><tr><th>Okresy</th><th>Zostało</th></tr></thead><tbody>${rows}</tbody></table>
        </details>
      </figure>`;
}

function renderRemaining(result) {
  const unit = escapeHtml(result.initialUnit);
  return `
    <p class="sentencja">Zostanie <strong>${formatNumber(result.remaining)} ${unit}</strong>, czyli <strong>${formatNumber(result.remainingPercent)}%</strong> próbki.</p>
    <dl>
      <dt>Ilość pozostała</dt><dd>${formatNumber(result.remaining)} ${unit}</dd>
      <dt>Procent pozostały</dt><dd>${formatNumber(result.remainingPercent)}%</dd>
      <dt>Liczba okresów</dt><dd>${formatHalfLives(result.halfLives)}</dd>
      <dt>Ilość rozpadła</dt><dd>${formatNumber(result.decayedAmount)} ${unit}</dd>
    </dl>
    ${renderChart(result.halfLives)}`;
}

function renderWaiting(result) {
  return `
    <p class="sentencja">Musisz czekać <strong>${formatTime(result.readableValue, result.readableUnit)}</strong>.</p>
    <dl>
      <dt>W jednostce okresu</dt><dd>${formatTime(result.timeInHalfLifeUnit, result.halfLifeUnit)}</dd>
      <dt>Najczytelniej</dt><dd>${formatTime(result.readableValue, result.readableUnit)}</dd>
      <dt>Liczba okresów</dt><dd>${formatHalfLives(result.halfLives)}</dd>
      <dt>Procent, który zostanie</dt><dd>${formatNumber(result.targetPercent)}%</dd>
    </dl>
    ${renderChart(result.halfLives)}`;
}

export function initSklodowska(elements) {
  if (!elements["okres-jednostka"].value) elements["okres-jednostka"].value = "y";
  if (!elements["czas-jednostka"].value) elements["czas-jednostka"].value = "y";

  const clearErrors = () => {
    for (const inputId of Object.values(ERROR_FIELDS)) {
      elements[inputId].removeAttribute("aria-invalid");
      elements[inputId].removeAttribute("aria-describedby");
      const error = elements[`blad-${inputId}`];
      error.hidden = true;
      error.textContent = "";
    }
  };

  const calculate = () => {
    clearErrors();
    const waiting = elements.trybCzekac.checked;
    elements["czas-pola"].hidden = waiting;
    elements["procent-pole"].hidden = !waiting;
    try {
      if (waiting) {
        elements.wynik.innerHTML = renderWaiting(calculateWaiting({
          halfLife: elements.okres.value,
          halfLifeUnit: elements["okres-jednostka"].value,
          targetPercent: elements.procent.value,
        }));
      } else {
        elements.wynik.innerHTML = renderRemaining(calculateRemaining({
          initialAmount: elements.ilosc.value,
          initialUnit: elements["jednostka-ilosci"].value,
          halfLife: elements.okres.value,
          halfLifeUnit: elements["okres-jednostka"].value,
          elapsed: elements.czas.value,
          elapsedUnit: elements["czas-jednostka"].value,
        }));
      }
    } catch (error) {
      elements.wynik.innerHTML = "";
      if (!(error instanceof TypeError) || !ERROR_FIELDS[error.field]) throw error;
      const inputId = ERROR_FIELDS[error.field];
      const errorId = `blad-${inputId}`;
      elements[inputId].setAttribute("aria-invalid", "true");
      elements[inputId].setAttribute("aria-describedby", errorId);
      elements[errorId].textContent = error.message;
      elements[errorId].hidden = false;
    }
  };

  for (const id of ["ilosc", "jednostka-ilosci", "okres", "okres-jednostka", "czas", "czas-jednostka", "procent"]) {
    elements[id].addEventListener("input", calculate);
    elements[id].addEventListener("change", calculate);
  }
  for (const id of ["trybZostanie", "trybCzekac"]) {
    elements[id].addEventListener("change", calculate);
  }
  elements.izotop.addEventListener("change", () => {
    const isotope = ISOTOPES.find((item) => item.id === elements.izotop.value);
    if (isotope) {
      elements.okres.value = String(isotope.halfLife);
      elements["okres-jednostka"].value = isotope.halfLifeUnit;
    }
    calculate();
  });
  elements.parametry.addEventListener("submit", (event) => {
    event.preventDefault();
    calculate();
  });
  calculate();
}

if (typeof document !== "undefined") {
  initSklodowska({
    parametry: document.getElementById("parametry"),
    trybZostanie: document.getElementById("trybZostanie"),
    trybCzekac: document.getElementById("trybCzekac"),
    ilosc: document.getElementById("ilosc"),
    "jednostka-ilosci": document.getElementById("jednostka-ilosci"),
    izotop: document.getElementById("izotop"),
    okres: document.getElementById("okres"),
    "okres-jednostka": document.getElementById("okres-jednostka"),
    czas: document.getElementById("czas"),
    "czas-jednostka": document.getElementById("czas-jednostka"),
    procent: document.getElementById("procent"),
    "czas-pola": document.getElementById("czas-pola"),
    "procent-pole": document.getElementById("procent-pole"),
    wynik: document.getElementById("wynik"),
    "blad-ilosc": document.getElementById("blad-ilosc"),
    "blad-jednostka-ilosci": document.getElementById("blad-jednostka-ilosci"),
    "blad-okres": document.getElementById("blad-okres"),
    "blad-okres-jednostka": document.getElementById("blad-okres-jednostka"),
    "blad-czas": document.getElementById("blad-czas"),
    "blad-czas-jednostka": document.getElementById("blad-czas-jednostka"),
    "blad-procent": document.getElementById("blad-procent"),
  });
}
