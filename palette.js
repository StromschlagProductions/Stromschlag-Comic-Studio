// One palette per comic. Only the recent choices are session-local.
const studioColors = [
  "#121212",
  "#ffffff",
  "#e32b36",
  "#ff8426",
  "#ffd337",
  "#45aa56",
  "#57372b",
  "#f1b58c",
  "#df4684",
  "#884bc2",
  "#2854c5",
  "#16b4c6",
];
const recentColors = [];
function validPalette(values) {
  return (
    Array.isArray(values) &&
    values.length === 12 &&
    values.every((c) => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c))
  );
}
function rememberInk(color) {
  const i = recentColors.indexOf(color);
  if (i >= 0) recentColors.splice(i, 1);
  recentColors.unshift(color);
  recentColors.splice(6);
}
function swatches(colors, current, action) {
  return (
    '<div class="swatches">' +
    colors
      .map((c, i) => {
        const label =
          [
            "Schwarz",
            "Weiß",
            "Rot",
            "Orange",
            "Gelb",
            "Grün",
            "Braun",
            "Pfirsich",
            "Pink",
            "Violett",
            "Blau",
            "Türkis",
          ][studioColors.indexOf(c)] || c;
        return `<button data-act="${action}:${i}" style="--swatch:${c}" aria-label="${label}" title="${label} · ${c}" aria-pressed="${c === current}"></button>`;
      })
      .join("") +
    "</div>"
  );
}
function paletteUI() {
  return (
    '<div class="row">' +
    color("Farbe", "color", pen.color) +
    btn("pick", "pipette", "Pipette", "border") +
    btn(
      "palette",
      "palette",
      "",
      "border paletteButton",
      "Projektpalette bearbeiten",
    ) +
    '</div><div id="inkColors">' +
    swatches(doc.palette || studioColors, pen.color, "inkColor") +
    "</div>"
  );
}
function refreshPalette() {
  if (!$("#inkColors")) return;
  $('aside [data-key="color"]').value = pen.color;
  $("#inkColors").innerHTML = swatches(
    doc.palette || studioColors,
    pen.color,
    "inkColor",
  );
}
function paletteDialog() {
  let draft = [...(doc.palette || studioColors)];
  dialog(
    "Projektpalette",
    `
    <div id="paletteEditor">
      <p>Wähle ein Farbfeld, um es zu ändern. Die zwölf Farben gehören zu diesem Comic.</p>
      <div id="paletteSlots" class="swatches"></div>
      <label id="assignColor">Aktuelle oder zuletzt benutzte Farbe einsetzen</label>
      <div id="paletteSources"></div>
      <p id="paletteTip" role="status"></p>
      <div class="row"><button id="loadColors" class="border">Laden</button><button id="saveColors" class="border">Als Datei sichern</button></div>
      <input id="colorFile" type="file" accept=".json,application/json" hidden>
      <div class="row"><button id="resetColors">Standardfarben</button><button id="applyColors" class="yellow">Übernehmen</button></div>
    </div>`,
  );
  const slots = $("#paletteSlots"),
    hint = $("#paletteTip"),
    sources = $("#paletteSources");
  const recent = [...new Set([pen.color, ...recentColors])].slice(0, 6);
  sources.innerHTML = swatches(recent, null, "source");
  let source = null;
  sources.onclick = (e) => {
    const button = e.target.closest("button");
    if (!button) return;
    e.stopPropagation();
    source = recent[+button.dataset.act.split(":")[1]];
    sources.innerHTML = swatches(recent, source, "source");
    hint.textContent = "Tippe oben auf die Farbe, die du ersetzen möchtest.";
  };
  function render() {
    slots.innerHTML = draft
      .map(
        (c, i) =>
          `<input type="color" value="${c}" aria-label="Farbe ${i + 1}" title="${c}">`,
      )
      .join("");
    source = null;
    sources.innerHTML = swatches(recent, null, "source");
    hint.textContent = "";
  }
  slots.onclick = (e) => {
    if (!source || e.target.type !== "color") return;
    e.preventDefault();
    draft[[...slots.children].indexOf(e.target)] = source;
    render();
  };
  slots.oninput = (e) => {
    draft[[...slots.children].indexOf(e.target)] = e.target.value;
    e.target.title = e.target.value;
  };
  $("#resetColors").onclick = () => {
    draft = [...studioColors];
    render();
  };
  $("#loadColors").onclick = () => $("#colorFile").click();
  $("#colorFile").onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!validPalette(data.colors)) throw Error();
      draft = data.colors.map((c) => c.toLowerCase());
      render();
    } catch {
      hint.textContent =
        "Bitte eine Comic-Studio-Palette mit zwölf Farben wählen.";
    }
  };
  $("#saveColors").onclick = () => {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify({ colors: draft })], {
        type: "application/json",
      }),
    );
    download(url, doc.name + "-Palette.json");
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
  $("#applyColors").onclick = () => {
    save();
    doc.palette = draft;
    refreshPalette();
    modal.close();
  };
  render();
}
