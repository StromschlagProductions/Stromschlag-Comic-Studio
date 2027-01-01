// Fixed, original studies. No document image, network or generative model is involved.
const styleStudies = [
  {
    key: "clear",
    name: "Ligne claire",
    title: "Wo fährt das Boot hin?",
    note: "Gleichmäßige Linien trennen die Farbflächen. Selbst die kleinen Fenster am Horizont bleiben lesbar.",
    tryIt:
      "Schalte den Stiftdruck für einen gleichmäßigen Strich aus. Zieh auf einer neuen Ebene die Außenkontur eines Gegenstands nach. Lass die Flächen dazwischen frei.",
    lettering:
      "Leg eine runde Blase in den freien Himmel. Lass zwischen Blase und Turm eine deutlich sichtbare Lücke.",
    brush: 0,
    colors: ["#172839", "#fff5d6", "#ed5540", "#81cde0", "#287f9b", "#bb9263"],
  },
  {
    key: "motion",
    name: "Marcinelle",
    title: "Eine Welle zu viel",
    note: "Das Boot kippt nach hinten. Schwunglinien und die gekrümmte Welle erzählen schon vor dem Text, dass es gleich kracht.",
    tryIt:
      "Folge der Bewegung mit zwei schnellen Bögen auf einer eigenen Ebene. Lass den zweiten kürzer auslaufen. Blende die Ebene aus und wieder ein. Wo spürst du mehr Tempo?",
    lettering:
      "Dreh ein kurzes „HOPP!“ in die Richtung des Bugs. Lass die Buchstaben mit der Bewegung ansteigen.",
    brush: 4,
    colors: ["#232036", "#fff9db", "#ff7333", "#ffda72", "#228ca5", "#a76959"],
  },
  {
    key: "adventure",
    name: "Tuscheabenteuer",
    title: "Wind über dem Kap",
    note: "Die Schraffuren folgen dem Fels. Weit hinten reichen ein paar Striche. So entsteht Tiefe wie in vielen italienischen Abenteuercomics.",
    tryIt:
      "Setz kurze parallele Striche auf die Schattenseite eines Objekts im Vordergrund. Verdichte sie direkt unter einer Kante. Lass den Hintergrund fast weiß.",
    lettering:
      "Eine knappe Caption wie „Kurz vor dem Kap.“ gibt dem Bild Zeit. Probier aus, ob du den Dialog überhaupt brauchst.",
    brush: 7,
    colors: ["#27231e", "#fffae9", "#844833", "#eee0c7", "#aea492", "#76644b"],
  },
  {
    key: "noir",
    name: "Noir",
    title: "Wer wartet im Licht?",
    note: "Schräge Regenlinien und ein einzelner Lichtkegel lenken den Blick. Der größte Teil des Turms darf im Dunkeln verschwinden.",
    tryIt:
      "Zeichne den Regen auf eine neue Ebene. Lass die Tropfen im Licht dicht zusammenrücken. Senke anschließend die Deckkraft der Ebene, bis der Blick wieder zum Boot geht.",
    lettering:
      "Setz eine kurze, helle Caption in eine dunkle Fläche. Prüfe im Lesemodus, ob sie den Lichtkegel frei lässt.",
    brush: 0,
    ink: 1,
    colors: ["#101923", "#f8efd5", "#d66b4b", "#425568", "#233847", "#819198"],
  },
  {
    key: "horror",
    name: "Grafischer Horror",
    title: "Das zweite Licht",
    note: "Der Fels und der Turm verschmelzen zu einer schwarzen Silhouette. Zwei kleine Lichtpunkte im Wasser verändern die Geschichte.",
    tryIt:
      "Male die Schatten zweier benachbarter Formen auf einer neuen Ebene zusammen. Setz einen winzigen hellen Akzent an eine unerwartete Stelle.",
    lettering:
      "Lass das erste Panel stumm. Zeig im nächsten nur das Detail, das die Figur bemerkt hat. Verschiebe ihren ersten Satz um ein Panel.",
    brush: 2,
    colors: ["#171521", "#ffdf97", "#eb5833", "#a33731", "#392434", "#706054"],
  },
];

// The same cape and fishing boat, with different staging, strokes and lighting.
function capeStudy(s) {
  const [ink, paper, accent, sky, sea, stone] = s.colors;
  const motion = s.key === "motion",
    etch = s.key === "adventure",
    horror = s.key === "horror",
    noir = s.key === "noir",
    dark = horror || noir;
  const wall = dark ? ink : paper,
    roof = dark || etch ? ink : accent;
  const strokes = (count, path) =>
    Array.from({ length: count }, (_, i) => path(i)).join("");
  const rain = strokes(
    130,
    (i) => `M${(i * 137) % 640} ${((i * 91) % 370) - 30}l-24 38`,
  );
  const waves = strokes(
    48,
    (i) =>
      `M${((i * 73) % 542) - 16} ${222 + ((i * 29) % 109)}l${7 + ((i * 19) % 45)} ${motion ? -4 : 0}`,
  );
  const hatch = strokes(
    28,
    (i) => `M${352 + i * 7} ${235 - i * 2}l${10 + i / 2} -${14 + i * 0.9}`,
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 330" role="img"
    aria-label="${s.name} · Fischerboot und Leuchtturm am Kap" fill="${ink}" stroke="${ink}"
    stroke-width="${motion ? 3 : etch ? 1.5 : 2.2}" stroke-linejoin="round" stroke-linecap="round">
    <rect width="540" height="330" fill="${sky}" stroke="none"/>
    <g transform="${motion ? "rotate(-7 270 155)" : "translate(0 0)"}">
    <circle cx="${horror ? 374 : 124}" cy="${horror ? 119 : 91}" r="${horror ? 105 : 49}" stroke="none" fill="${horror ? accent : paper}"/>
    ${!horror ? `<path fill="${dark ? sea : paper}" d="M-50 69H43q9-22 35-12q33-62 78-14q27-2 42 21l80 8H-50ZM251 105l27-7q13-20 35-10q23-47 65-19l47 25l67-5l81 18Z" stroke-width="1.3"/>` : ""}
    <path d="M-40 207L30 184l43 5l43-16l41 18l15-3l47 17l45-17l19 2l66-20l36 30l180-43v82H-40Z" fill="${dark ? sea : etch ? paper : stone}" stroke-width="1.4"/>
    <path d="M-55 213H590V400H-55Z" fill="${etch ? paper : sea}"/>
    <path d="${waves}" stroke="${etch ? ink : paper}" stroke-width="${dark ? 1 : 1.9}" opacity="${dark ? 0.52 : 1}"/>
    <path fill="${wall}" d="M427 171v-38l33-20l32 21v40ZM359 175l14-96h31l13 96Z"/>
    <path fill="${roof}" d="M420 136l39-28l40 28l-8 2l-32-21l-33 21ZM368 71l3-17l17-12l18 13l4 16ZM370 105h38l3 22h-45Z"/>
    <path fill="${dark ? paper : accent}" d="M372 56h33v16h-33Z"/>
    <path fill="none" d="M388 42V31M387 56v15m10-15v15M362 78h53v-9h-53ZM368 69v9m8-9v9m8-9v9m8-9v9m8-9v9m8-9v9"/>
    <path d="M383 88h6v10h-6ZM382 146h10v25h-10ZM437 142h10v10h-10ZM466 141h12v24h-12Z" stroke="none" fill="${dark ? accent : ink}"/>
    ${
      dark
        ? `<path d="M389 61L-30 123v88L389 67Z" fill="${paper}" stroke="none" opacity="${noir ? 0.76 : 0.27}"/>`
        : `<path d="M366 171l12-90h-4l-15 90M408 123l7 49h-5" fill="${etch ? ink : stone}" stroke="none"/>
    <path d="M250 34q12-1 16 8q3-9 13-9M216 53q8 0 11 7q2-6 10-7M282 58q6-1 8 4q2-4 9-5" fill="none"/>`
    }
    <path d="M268 232l28-28l18-6l12-23l21-4l6-10l69 2l22-8l37 4l46-25l54-5v125l-65-5l-20 7l-59-7l-14-17l-39-5l-42 12Z" fill="${dark ? ink : etch ? paper : stone}"/>
    <path d="M296 215l40-38l28-3l-20 14l-2 20l39-34l-23 41l-66 16ZM420 169l50-5l-20 20l-5 40l-13-24l8-21ZM466 238l49-75l-2 46l26-11l-11 38Z" stroke="none" fill="${dark ? sea : ink}"/>
    ${etch ? `<path fill="none" stroke-width="1.2" d="${hatch}"/><path d="${strokes(23, (i) => `M${396 + i * 0.65} ${82 + i * 3.5}l-7 6`)}" stroke-width=".9"/>` : ""}
    <path d="M255 235l47-1l6 7l58-1m60 12l18-2l28 8l47 1" stroke="${etch ? ink : paper}" fill="none"/>
    </g>
    <g transform="rotate(${motion ? -16 : noir ? 6 : -4} 160 252)">
    <path d="M100 249v-51h74l28 51Z" fill="${wall}"/>
    <path d="M110 225v-18h22v18Zm31-18h26l9 18h-35Z" fill="${dark ? paper : sea}"/>
    <path d="M91 199h94v-7H91Z" fill="${roof}"/>
    <path d="M64 242l86 11l117-24l-27 41l-47 13H92Z" fill="${roof}"/>
    <path d="M83 253l68 11l97-23" stroke="${paper}" stroke-width="4" fill="none"/>
    <path d="M152 192v-75M131 160h46M68 242l84-110l106 99" stroke-width="2" fill="none"/>
    <path d="M153 117l-44 9l44 8Z" fill="${accent}"/>
    <path d="M97 275h125l-16 13H110Z"/>
    </g>
    ${
      motion
        ? `<path d="M-10 252Q29 209 104 284Q51 187 8 232Q-10 195 37 191Q17 166 4 175L-10 179ZM62 145l-40-26M61 159l-51-9" fill="${paper}"/>
    <path d="M263 230q51-52 60-33q7 13-18 17q31-3 32 11q0 12-46 6" fill="${paper}"/>`
        : ""
    }
    <path d="M-10 297l35-10l48 6l36-15l29 6l26-6l16 4l55-16l39 6l12-8l52 9l-51 9l-51-3l-25 12l-69 4l-33 8l-57-6Z" fill="${etch ? ink : paper}" stroke="none"/>
    ${noir ? `<path stroke="${paper}" stroke-width="1.2" opacity=".51" d="${rain}"/>` : ""}
    ${horror ? `<path d="M313 315q83-61 203 0Z" stroke="none"/><path d="M382 298l17 1l4 6l-12-1ZM414 305l5-6l17-1l-9 6Z" fill="${paper}"/>` : ""}
    <rect x="2" y="2" width="536" height="326" stroke-width="4" fill="none"/>
  </svg>`;
}

function openInspiration() {
  if (!prefsUI.inspiration) return;
  let study =
    styleStudies.find((s) => s.key === prefsUI.lastStudy) || styleStudies[0];
  let color;
  dialog(
    "Stil &amp; Inspiration",
    `<div id="styleGuide">
    <div class="studyStyles" role="group" aria-label="Stilrichtung">${styleStudies.map((s) => `<button data-study="${s.key}">${s.name}</button>`).join("")}</div>
    <div class="studyLayout">
      <div>
        <div id="studyScene"></div>
        <div class="studyTools">
          <button class="border" id="studyPin">${icon("image")} Als Referenz öffnen</button>
          <button class="border" id="studySettings" data-act="desks:extensions" title="Erweiterung verwalten" aria-label="Erweiterung verwalten">${icon("settings-2")}</button>
        </div>
      </div>
      <div id="studyLesson" aria-live="polite"></div>
    </div>
  </div>`,
  );
  const root = $("#styleGuide");
  function paint() {
    for (const button of root.querySelectorAll("[data-study]"))
      button.setAttribute("aria-pressed", button.dataset.study === study.key);
    $("#studyScene").innerHTML = capeStudy(study);
    $("#studyLesson").innerHTML = `
      <h3>${study.title}</h3>
      <p>${study.note}</p>
      <h4>Probier es aus</h4>
      <p>${study.tryIt}</p>
      <h4>Lettering</h4>
      <p>${study.lettering}</p>
      <div class="studyInks" role="group" aria-label="Zeichenfarbe">${study.colors.map((c) => `<button data-pigment="${c}" title="${c}" aria-label="Zeichenfarbe ${c}" style="background:${c}"></button>`).join("")}</div>
      <button class="yellow" id="studyDraw">${icon("pencil")}${esc(brushes[study.brush].name)} wählen <span></span></button>
      <p class="studyHint">Wählt Stift und Farbe. Bild und Projektpalette bleiben unverändert.</p>`;
    choose(study.colors[study.ink || 0]);
  }
  function choose(c) {
    color = c;
    for (const swatch of root.querySelectorAll("[data-pigment]"))
      swatch.setAttribute("aria-pressed", swatch.dataset.pigment === c);
    $("#studyDraw span").textContent = c.toUpperCase();
  }
  root.onclick = (e) => {
    const button = e.target.closest("button");
    if (!button) return;
    if (button.dataset.study) {
      study = styleStudies.find((s) => s.key === button.dataset.study);
      prefsUI.lastStudy = study.key;
      saveComfort();
      paint();
    } else if (button.dataset.pigment) choose(button.dataset.pigment);
    else if (button.id === "studyPin") {
      const svg = $("#studyScene svg");
      modal.close();
      const example = { title: study.name, svg };
      if (reference) reference.setStudy(example);
      else toggleReference(example);
    } else if (button.id === "studyDraw") {
      modal.close();
      toggleProperties(true);
      dispatchShortcut("tool:Zeichnen");
      selectBrush(study.brush);
      pen.color = color;
      rememberInk(color);
      refreshPalette();
      persist();
    }
  };
  paint();
}
