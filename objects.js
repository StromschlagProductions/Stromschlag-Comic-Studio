// Artwork-only is an editor view. Per-object visibility, unlike the view,
// belongs to the project and controls the printed composite.
let artworkOnly = false;
const editableObject = (b) => !!b && !b.hidden && !b.locked && !artworkOnly;
function objectManager() {
  dialog(
    "Textobjekte · Seite " + (page + 1),
    `<p>Das Auge bestimmt auch, was im Export erscheint. Das Schloss schützt vor Bearbeitung. Beide gelten für die ganze Gruppe.</p>
 <div id="objectManager"></div><button class="wide yellow" data-act="close">Fertig</button>`,
  );
  const list = $("#objectManager");
  function refresh() {
    list.innerHTML =
      pg()
        .items.map(
          (b, i) => `<div class="manageRow">
 <span><small>${i + 1} · ${b.fx ? "Effekt" : b.shape === 5 ? "Caption" : b.shape === 4 ? "Text" : "Sprechblase"}${b.groupId ? " · Gruppe" : ""}</small>${esc(b.text || "Ohne Text")}</span>
 <button data-flag="hidden" data-id="${i}" aria-pressed="${!!b.hidden}" title="${b.hidden ? "Einblenden" : "Ausblenden"}">${icon("eye")}${b.hidden ? "Aus" : "An"}</button>
 <button data-flag="locked" data-id="${i}" aria-pressed="${!!b.locked}" title="${b.locked ? "Entsperren" : "Sperren"}">${icon(b.locked ? "closedLock" : "openLock")}</button></div>`,
        )
        .join("") || "<p>Noch keine Textobjekte auf dieser Seite.</p>";
  }
  refresh();
  list.onclick = (e) => {
    const button = e.target.closest("[data-flag]");
    if (!button) return;
    changeObjectFlag(button.dataset.flag, [+button.dataset.id]);
    refresh();
  };
}
icons.closedLock = [
  ["rect", { x: 4, y: 10, width: 16, height: 12, rx: 2 }],
  ["path", { d: "M7 10V7a5 5 0 0 1 10 0v3M12 15v2" }],
];
icons.openLock = [
  icons.closedLock[0],
  ["path", { d: "M7 10V7a5 5 0 0 1 10 0M12 15v2" }],
];
function changeObjectFlag(flag, indices) {
  if (!indices.length) return;
  const members = withGroups(indices);
  const value = !pg().items[indices[0]][flag];
  save();
  for (const i of members) pg().items[i][flag] = value;
  clearObjectSelection();
  ui();
  persist();
}
function protectionToolbar() {
  if (artworkOnly)
    return wide("artwork", "eye", "Texte wieder anzeigen", "yellow");
  const actions = item()
    ? btn("objectLock", "closedLock", "", "border", "Auswahl sperren") +
      btn("objectHide", "eye", "", "border", "Auswahl ausblenden")
    : "";
  return (
    '<div class="manageTools">' +
    btn(
      "objectManager",
      "layers",
      "Objekte",
      "border",
      "Textobjekte verwalten",
    ) +
    actions +
    "</div>"
  );
}
function toggleArtwork() {
  artworkOnly = !artworkOnly;
  clearObjectSelection();
  if (artworkOnly && letterFocus) setLetterFocus(false);
  if (artworkOnly) mode = "Auswahl";
  ui();
  toast(
    artworkOnly
      ? "Nur Artwork · A zeigt die Texte wieder"
      : "Lettering sichtbar",
  );
}
function objectViewAction(a) {
  if (a === "objectManager") objectManager();
  else if (a === "artwork") toggleArtwork();
  else if (a === "objectLock" || a === "objectHide") {
    changeObjectFlag(
      a === "objectLock" ? "locked" : "hidden",
      selectionIndices(),
    );
    toast("Unter Ansicht → Textobjekte verwalten");
  } else return false;
  return true;
}
