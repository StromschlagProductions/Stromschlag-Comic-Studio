// Character ranges use the same UTF-16 offsets as DOM selections. Missing
// attributes inherit the style of the whole dialogue.
function validMarks(marks, text) {
  return (
    Array.isArray(marks) &&
    marks.every(
      (m, i) =>
        m &&
        Number.isInteger(m.start) &&
        Number.isInteger(m.end) &&
        m.start >= (i ? marks[i - 1].end : 0) &&
        m.start < m.end &&
        m.end <= text.length &&
        ["bold", "italic", "keep"].every(
          (key) => m[key] === undefined || typeof m[key] === "boolean",
        ) &&
        (m.color === undefined ||
          (typeof m.color === "string" && /^#[a-f0-9]{6}$/i.test(m.color))),
    )
  );
}
function textRuns(b, start, end) {
  const runs = [];
  let at = start;
  for (const m of b.marks || []) {
    if (m.start >= end) break;
    if (m.end <= start) continue;
    if (m.start > at) runs.push({ start: at, end: m.start });
    at = Math.min(end, m.end);
    runs.push({ ...m, start: Math.max(start, m.start), end: at });
  }
  if (at < end) runs.push({ start: at, end });
  return runs;
}
function setMarks(b, runs) {
  const result = [];
  for (const { start, end, bold, italic, color, keep } of runs) {
    if (
      start >= end ||
      [bold, italic, color, keep].every((x) => x === undefined)
    )
      continue;
    const prev = result.at(-1);
    if (
      prev &&
      prev.end === start &&
      prev.bold === bold &&
      prev.italic === italic &&
      prev.color === color &&
      prev.keep === keep
    )
      prev.end = end;
    else result.push({ start, end, bold, italic, color, keep });
  }
  if (result.length) b.marks = result;
  else delete b.marks;
}
function formatText(b, start, end, key, value) {
  const range = textRuns(b, start, end);
  if (key === "bold" || key === "italic")
    value = !range.every((m) => m[key] ?? b[key]);
  if (key === "keep") value = range.every((m) => m.keep) ? undefined : true;
  const edited = range.map((m) =>
    key === "clear"
      ? { start: m.start, end: m.end }
      : { ...m, [key]: value === b[key] ? undefined : value },
  );
  setMarks(b, [
    ...textRuns(b, 0, start),
    ...edited,
    ...textRuns(b, end, b.text.length),
  ]);
}
// Keep existing formatting attached to its words through typing, pasting and deletion.
function shiftMarks(b, text, selection) {
  if ((!b.marks && !b.glyphs) || text === b.text) return;
  const old = b.text;
  let start = 0,
    tail = 0;
  while (
    start < (selection?.[0] ?? old.length) &&
    start < text.length &&
    old[start] === text[start]
  )
    start++;
  while (
    tail < old.length - (selection?.[1] ?? start) &&
    tail < text.length - start &&
    old.at(-1 - tail) === text.at(-1 - tail)
  )
    tail++;
  const end = old.length - tail,
    delta = text.length - old.length;
  moveGlyphs(b, text, start, end, delta);
  if (!b.marks) return;
  const inside = b.marks.find(
    (m) =>
      m.start <= start &&
      m.end >= end &&
      (end > start || (m.start < start && m.end > start)),
  );
  setMarks(b, [
    ...textRuns(b, 0, start),
    ...(inside ? [{ ...inside, start, end: end + delta }] : []),
    ...textRuns(b, end, old.length).map((m) => ({
      ...m,
      start: m.start + delta,
      end: m.end + delta,
    })),
  ]);
}
function markedText(b, text, start, svg = false) {
  if (!svg && b.glyphs) return glyphEditorHTML(b, text, start);
  return ordinaryText(b, text, start, svg);
}
function ordinaryText(b, text, start, svg = false) {
  if (!b.mix && (!b.marks?.length || b.fx)) return esc(text);
  return styledRuns(b, start, start + text.length)
    .map((m) => {
      const content = esc(text.slice(m.start - start, m.end - start));
      const weight = (m.bold ?? b.bold) ? 700 : 400;
      const style = (m.italic ?? b.italic) ? "italic" : "normal";
      const color = m.color ?? b.color;
      const face = m.row ? typeStyle(mixFace(b, m.row)) : null;
      const extra = face ? esc(face.css) + ";" : "";
      const attr = face
        ? ` data-font="${m.row.font}" data-size="${face.size}" style="${extra}font-weight:${weight};font-style:${style}"`
        : "";
      return svg
        ? `<tspan${attr} font-weight="${weight}" font-style="${style}" fill="${color}">${content}</tspan>`
        : `<span style="${m.keep ? "white-space:pre;" : ""}${extra}font-weight:${weight};font-style:${style};color:${color}">${content}</span>`;
    })
    .join("");
}

function editorRange() {
  const selection = window.getSelection();
  if (!selection.rangeCount) return;
  const selected = selection.getRangeAt(0);
  if (!inline.contains(selected.commonAncestorContainer)) return;
  const before = document.createRange();
  before.selectNodeContents(inline);
  before.setEnd(selected.startContainer, selected.startOffset);
  const start = before.toString().length;
  return [start, start + selected.toString().length];
}

function selectCharacters(start, end) {
  const tree = document.createTreeWalker(inline, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  range.selectNodeContents(inline);
  let offset = 0,
    found = false;
  while (tree.nextNode()) {
    const n = tree.currentNode;
    if (!found && start <= offset + n.length) {
      range.setStart(n, Math.max(0, start - offset));
      found = true;
    }
    if (end <= offset + n.length) {
      range.setEnd(n, Math.max(0, end - offset));
      break;
    }
    offset += n.length;
  }
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
}
function displayEditor(b) {
  inline.innerHTML = markedText(b, b.text, 0);
}
// Scope keyboard undo to this edit session. Rebuilding the spans invalidates
// the browser's own text undo stack, so reuse the project's snapshots.
let textHistory = new WeakMap();
function saveTextChange(range) {
  save();
  textHistory.set(past.at(-1), range || [0, 0]);
}
function undoTextChange(redo) {
  const [from, to] = redo ? [future, past] : [past, future];
  const range = textHistory.get(from.at(-1));
  if (!range) return;
  const selection = editorRange();
  editing = null;
  restore(from, to);
  textHistory.set(to.at(-1), selection || [0, 0]);
  displayEditor(item());
  selectCharacters(...range);
  updateWordBar();
}
function hasWordSelection() {
  const range = editorRange();
  return !inline.hidden && !item()?.fx && range && range[0] !== range[1];
}
// The regular sidebar buttons also act on a selection without blurring the editor.
document.addEventListener("pointerdown", (e) => {
  if (
    e.target.closest('aside [data-act="bold"],aside [data-act="italic"]') &&
    hasWordSelection()
  )
    e.preventDefault();
});
function applyEmphasis(key, value) {
  const b = item(),
    range = editorRange();
  if (!b || b.fx || !range || range[0] === range[1]) return;
  saveTextChange(range);
  editing = null;
  formatText(b, ...range, key, value);
  displayEditor(b);
  selectCharacters(...range);
  drawVectors();
  updateWordBar();
}
const wordBar = document.createElement("div");
wordBar.id = "wordBar";
wordBar.hidden = true;
wordBar.setAttribute("role", "toolbar");
wordBar.setAttribute("aria-label", "Markierten Text gestalten");
document.body.append(wordBar);
wordBar.onpointerdown = (e) => e.preventDefault();
wordBar.onmousedown = (e) => e.preventDefault();
wordBar.onclick = (e) => {
  const button = e.target.closest("button");
  if (!button) return;
  e.stopPropagation();
  const [key, v] = button.dataset.act.split(":");
  if (key === "pickGlyph") return editGlyphs(editorRange()?.[0]);
  if (key === "wholeWord") {
    const range = editorRange();
    if (!range) return;
    const [start, end] = range;
    const text = item().text;
    let left = start,
      right = end;
    for (const word of text.matchAll(
      /[\p{L}\p{M}\p{N}]+(?:[’'‑-][\p{L}\p{M}\p{N}]+)*/gu,
    )) {
      if (word.index >= end) break;
      if (word.index + word[0].length <= start) continue;
      left = Math.min(left, word.index);
      right = Math.max(right, word.index + word[0].length);
    }
    selectCharacters(left, right);
    updateWordBar();
    return;
  }
  if (key === "wordColors") {
    const colors = wordBar.querySelector(".swatches");
    colors.hidden = !colors.hidden;
    positionWordBar();
    return;
  }
  applyEmphasis(key, (doc.palette || studioColors)[+v]);
};
function positionWordBar() {
  if (wordBar.hidden) return;
  const rect = inline.getBoundingClientRect();
  const w = wordBar.offsetWidth,
    h = wordBar.offsetHeight;
  const y = rect.top > h + 12 ? rect.top - h - 8 : rect.bottom + 8;
  wordBar.style.top = clamp(y, 4, innerHeight - h - 4) + "px";
  wordBar.style.left =
    clamp((rect.left + rect.right - w) / 2, 4, innerWidth - w - 4) + "px";
}
function updateWordBar() {
  const b = item(),
    range = editorRange();
  if (inline.hidden || !b || b.fx || !range || range[0] === range[1]) {
    wordBar.hidden = true;
    return;
  }
  const opened =
    !wordBar.hidden && wordBar.querySelector(".swatches")?.hidden === false;
  wordBar.hidden = false;
  const runs = textRuns(b, ...range);
  const active = (k) => (runs.every((m) => m[k] ?? b[k]) ? "on" : "");
  wordBar.innerHTML =
    row(
      btn("bold", "bold", "", active("bold"), "Fett (Strg+B)") +
        btn("italic", "italic", "", active("italic"), "Kursiv (Strg+I)") +
        btn("pickGlyph", null, "A⁺", "", "Glyphen und Kerning") +
        btn("wordColors", "palette", "", "", "Wortfarbe") +
        btn("clear", "rotate-ccw", "", "", "Hervorhebung entfernen"),
    ) +
    row(
      btn("wholeWord", null, "Wort", "", "Auswahl auf ganze Wörter erweitern") +
        (b.shape < 4 && /\S +\S/.test(b.text.slice(...range))
          ? btn(
              "keep",
              null,
              runs.every((m) => m.keep) ? "Umbruch erlauben" : "Zusammenhalten",
              active("keep"),
            )
          : ""),
    ) +
    swatches(doc.palette || studioColors, runs[0]?.color ?? b.color, "color");
  wordBar.querySelector(".swatches").hidden = !opened;
  positionWordBar();
}
document.addEventListener("selectionchange", updateWordBar);
window.addEventListener("resize", positionWordBar);
document.querySelector("#view").addEventListener("scroll", positionWordBar);

// Plaintext-only editing keeps pasted markup out. Render the validated marks
// ourselves and keep native caret movement, IME composition and text selection.
inline.contentEditable = "plaintext-only";
inline.setAttribute("role", "textbox");
inline.setAttribute("aria-multiline", "true");
Object.defineProperty(inline, "value", {
  get: () => inline.innerText.replaceAll("\u00a0", " "),
});
inline.setSelectionRange = selectCharacters;
inline.select = () => selectCharacters(0, item().text.length);
let beforeEdit;
inline.onbeforeinput = () => {
  beforeEdit = editorRange();
};
function updateEditorText(b) {
  const next = inline.value;
  shiftMarks(b, next, beforeEdit);
  b.text = next;
  beforeEdit = null;
}
function normalizeEditor() {
  if (inline.hidden || !item()) return;
  const selection = editorRange();
  displayEditor(item());
  if (selection) selectCharacters(...selection);
}
inline.addEventListener("compositionend", () =>
  queueMicrotask(normalizeEditor),
);
inline.addEventListener("keydown", (e) => {
  if (e.isComposing || !(e.ctrlKey || e.metaKey)) return;
  const key = e.key.toLowerCase(),
    range = editorRange();
  if (key === "z" || key === "y") {
    e.preventDefault();
    undoTextChange(e.shiftKey || key === "y");
    return;
  }
  if (["b", "i"].includes(key) && range && range[0] !== range[1]) {
    e.preventDefault();
    applyEmphasis(key === "b" ? "bold" : "italic");
  }
});
