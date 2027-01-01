// Findings are suggestions. There is no automatic edit or export veto.
function fontFindings(b) {
  const result = new Set();
  const pinned = new Set();
  for (const g of b.glyphs || []) {
    if (g.font == null) continue;
    if (!pinnedGlyph(b, g))
      result.add("Fixierte Glyphe fehlt · " + fonts[g.font] + " · " + g.char);
    else {
      // The pinned outline replaces this entire grapheme, not the underlying text.
      for (let i = 0; i < g.char.length; i++) pinned.add(g.at + i);
    }
  }
  for (const run of styledRuns(b, 0, b.text.length)) {
    const chars = new Set();
    let at = run.start;
    for (const ch of b.text.slice(run.start, run.end)) {
      if (!pinned.has(at) && !/[\s\u200b-\u200f\ufe0e\ufe0f]/u.test(ch))
        chars.add(ch);
      at += ch.length;
    }
    if (!chars.size) continue;
    const style = mixFace({ ...b, ...run }, run.row),
      name = fonts[style.font];
    if (style.font >= 3 && style.font < 6) {
      result.add(
        name +
          " ist eine Systemschrift. Verfügbarkeit und Glyphen auf dem Zielgerät prüfen.",
      );
      continue;
    }
    const font = outlineFont(style);
    if (!font) {
      if (
        style.font >= 6 &&
        !facesOf(customFonts[style.font - 6]).some(
          (f) => f.slot === cutIndex(style),
        )
      )
        result.add(name + " · Schnitt " + cutNames[cutIndex(style)] + " fehlt");
      else result.add(name + " · Zeichenvorrat manuell prüfen");
      continue;
    }
    const missed = [...chars].filter((ch) => !hasMappedGlyph(font, ch));
    if (missed.length)
      result.add(
        name +
          " · möglicherweise fehlende Zeichen " +
          missed.slice(0, 12).join(" "),
      );
  }
  return [...result];
}
function tailSegments(b, r) {
  if (b.shape >= 4 || b.tailMode === 2 || linked(b)) return [];
  const { ax, ay, control } = curve(b, r);
  const steps = b.shape === 2 || b.tailMode === 1 ? 1 : 16;
  const segments = [];
  let last = [ax, ay];
  for (let k = 1; k <= steps; k++) {
    const t = k / steps,
      s = 1 - t;
    const next = [
      s * s * ax + 2 * t * s * control[0] + t * t * b.tx,
      s * s * ay + 2 * t * s * control[1] + t * t * b.ty,
    ];
    if (b.tailMode === 4) {
      const [u, v] = curveControls(b, r);
      next[0] =
        s ** 3 * ax +
        3 * s * s * t * u[0] +
        3 * s * t * t * v[0] +
        t ** 3 * b.tx;
      next[1] =
        s ** 3 * ay +
        3 * s * s * t * u[1] +
        3 * s * t * t * v[1] +
        t ** 3 * b.ty;
    }
    const dx = (next[0] + last[0]) / 2 - b.x,
      dy = (next[1] + last[1]) / 2 - b.y;
    if (steps === 1 || Math.hypot(dx / (r.w / 2), dy / (r.h / 2)) >= 0.98)
      segments.push([last, next]);
    last = next;
  }
  return segments;
}
function tailCrosses(a, b) {
  return a.some(([p, q]) =>
    b.some(([u, v]) => {
      const side = (a, b, c) =>
        (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      return (
        side(p, q, u) * side(p, q, v) <= 0 &&
        side(u, v, p) * side(u, v, q) <= 0 &&
        Math.abs(side(p, q, v) - side(p, q, u)) > 1e-6
      );
    }),
  );
}
// Support distances for ellipses and boxes. Spikes and clouds are approximate.
function support(a, x, y) {
  return (
    a.b.outline / 2 +
    (a.b.shape === 1
      ? Math.abs((x * a.r.w) / 2) + Math.abs((y * a.r.h) / 2)
      : Math.hypot((x * a.r.w) / 2, (y * a.r.h) / 2))
  );
}
function balloonGap(a, b) {
  let gap = -Infinity;
  for (let k = 0; k < 48; k++) {
    const x = Math.cos((k * Math.PI) / 48),
      y = Math.sin((k * Math.PI) / 48);
    gap = Math.max(
      gap,
      Math.abs((b.b.x - a.b.x) * x + (b.b.y - a.b.y) * y) -
        support(a, x, y) -
        support(b, x, y),
    );
  }
  return gap;
}
function touchesFrame(obj, frame, width) {
  const pts = vertices(frame);
  return pts.some(([x, y], j) => {
    const [u, v] = pts[(j + 1) % pts.length],
      dx = u - x,
      dy = v - y,
      len = Math.hypot(dx, dy);
    if (!len) return false;
    const a = obj.b.x - x,
      b = obj.b.y - y;
    const along = (a * dx + b * dy) / len;
    const gap =
      Math.abs(a * dy - b * dx) / len -
      support(obj, dy / len, -dx / len) -
      width / 2;
    return along >= 0 && along <= len && Math.abs(gap) < 5;
  });
}
function reviewSheet(i, notes, o) {
  onSheet(i, () => {
    const frames = printFrames(pg(), o),
      balloons = [];
    const add = (j, message) => notes.push([i, message, j]);
    frames.forEach((r, k) => {
      const p = pg().panels[k];
      if (
        !p.img &&
        !p.ink.some(
          (s) => !p.layers?.some((l) => l.id === s.layer && !l.visible),
        ) &&
        !(p.tone && !p.tone.hidden) &&
        !(p.lines && !p.lines.hidden) &&
        !pg().items.some((b) => !b.hidden && inPanel(r, b.x, b.y))
      )
        add(null, "Panel " + (k + 1) + " ist leer");
    });
    const shift = pressGeometry(o, i).shift / mmUnit;
    pg().items.forEach((b, j) => {
      if (b.hidden) return;
      const label = "Objekt " + (j + 1) + " · ";
      if (!b.text.trim()) add(j, label + "ohne Text");
      for (const text of fontFindings(b)) add(j, label + text);
      const r = measure(b);
      for (const hint of letteringAdvice(b, r)) add(j, label + hint);
      const [dx, dy] = guideBounds(r, b.angle);
      if (
        b.x + shift - dx < 0 ||
        b.x + shift + dx > 1000 ||
        b.y - dy < 0 ||
        b.y + dy > H ||
        (r.lines &&
          r.lines.join("").replace(/\s/g, "") !== b.text.replace(/\s/g, ""))
      )
        add(j, label + "möglicher Textbeschnitt");
      if (b.shape >= 4) return;
      const obj = { b, j, r, segments: tailSegments(b, r) };
      if (Number.isFinite(b.tx2))
        obj.segments.push(...tailSegments(secondTail(b), r));
      const frame = frames.find((r) => inPanel(r, b.x, b.y));
      if (
        frame &&
        !b.dock &&
        pg().frameWidth !== 0 &&
        touchesFrame(obj, frame, pg().frameWidth ?? 6)
      )
        add(j, label + "Blase berührt beinahe den Panelrahmen");
      for (const other of balloons) {
        if (linked(other.b) === b || linked(b) === other.b) continue;
        const pair = "Blasen " + (other.j + 1) + " und " + (j + 1);
        if (tailCrosses(obj.segments, other.segments))
          add(j, pair + " · Schweife kreuzen sich");
        if (Math.abs(b.x - other.b.x) > (r.w + other.r.w) / 2 + 20) continue;
        const gap = balloonGap(other, obj);
        if (gap < 5)
          add(
            j,
            pair +
              (gap < -1
                ? " · mögliche Überlappung"
                : " · fast berührende Konturen"),
          );
      }
      balloons.push(obj);
    });
  });
}
async function comicReview() {
  dialog(
    "Comic prüfen",
    '<p id="reviewStatus" role="status">Prüfung läuft …</p><div id="reviewList"></div>',
  );
  const list = $("#reviewList"),
    status = $("#reviewStatus");
  const notes = [],
    o = pressOptions();
  await document.fonts.ready;
  for (let i = 0; i < doc.pages.length; i++) {
    if (!modal.open || !list.isConnected) return;
    notes.push(...pressCheck(o, [i]).notes);
    reviewSheet(i, notes, o);
    if (i % 5 === 4) {
      status.textContent = `Seite ${i + 1} von ${doc.pages.length}`;
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
  }
  status.textContent =
    doc.pages.length +
    " Seiten · " +
    notes.length +
    " Hinweise. Antippen, um zur Seite zu springen. Konturen, Schweife und Schriftzeichen werden näherungsweise geprüft.";
  list.innerHTML =
    notes
      .map(
        ([i, msg], n) =>
          `<button data-issue="${n}"><b>S. ${i + 1}</b><span>${esc(msg)}</span></button>`,
      )
      .join("") || "<p>Keine Auffälligkeiten gefunden.</p>";
  list.onclick = (e) => {
    const hit = e.target.closest("[data-issue]");
    if (!hit) return;
    const [i, , j] = notes[+hit.dataset.issue];
    modal.close();
    switchPage(i);
    if (j != null && editableObject(pg().items[j]))
      setObjectSelection(withGroups([j]));
    ui();
  };
}
function projectArchive() {
  const used = new Set(doc.pages.flatMap((p) => p.items.flatMap(objectFonts)));
  const custom = [...used].filter((i) => i >= 6);
  const system = [...used].filter((i) => i >= 3 && i < 6);
  const counts = doc.pages.flatMap((p) => p.panels);
  dialog(
    "Projektarchiv",
    `<p>${esc(doc.name)} · ${doc.pages.length} Seiten · ${counts.filter((p) => p.img).length} Bilder · ${counts.reduce((sum, p) => sum + p.ink.length, 0)} Zeichenstriche</p>
 <p>Die .comic-Datei enthält Bilder, Zeichnungen, Ebenen, Texte, Gruppen, Skript, Projektpalette, Effekte und Druckeinstellungen. Die verwendeten Schriftprofile werden im Zielprojekt separat geführt.</p>
 ${
   custom.length
     ? "<h3>Enthaltene Schriftdateien</h3>" +
       custom
         .map(
           (i) =>
             "<p>" +
             esc(fonts[i]) +
             " · " +
             facesOf(customFonts[i - 6])
               .map((f) => cutNames[f.slot ?? 0])
               .join(", ") +
             "</p>",
         )
         .join("") +
       "<p>Nur auf lizenzierten Geräten verwenden. Vor Weitergabe die Einbettungsrechte aller Schriften prüfen.</p>"
     : ""
 }
 ${system.length ? "<p>Diese Systemschriften müssen auf dem Zielgerät vorhanden sein: " + system.map((i) => esc(fonts[i])).join(", ") + "</p>" : ""}
 <p>Lokale Sicherungen, unbenutzte Schriften und das Druckereiprofil bleiben auf diesem Gerät.</p>
 ${wide("archiveDownload", "save", "Archiv herunterladen", "yellow")}`,
  );
}
