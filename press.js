// Physical measurements are in millimetres. Project coordinates span the trimmed A4 page.
const mmUnit = 210 / 1000;
function pressOptions(p = doc.press) {
  const number = (v, max, fallback) =>
    Number.isFinite(v) ? clamp(v, 0, max) : fallback;
  return {
    ...productionOptions(p),
    dpi: p?.dpi === 600 ? 600 : 300,
    bleed: number(p?.bleed, 10, 0),
    safe: number(p?.safe, 30, 5),
    binding: number(p?.binding, 5, 0),
    marks: p?.marks === true,
    guides: p?.guides === true,
    left: p?.left === true,
  };
}
// Outside panels can extend beyond trim on a per-page basis. Work only on
// export rectangles. Keep internal gutters, type positions and page data fixed.
function printToEdge(p, o) {
  return (
    p.edgeBleed === true &&
    o?.bleed > 0 &&
    o.format !== "booklet" &&
    (p.layout !== 6 || !!p.cuts?.[0])
  );
}
function printFrames(p, o) {
  const frames = rects(p);
  if (!printToEdge(p, o)) return frames;
  const margin = p.layout === 6 ? 0 : 34;
  // Move the entire outer stroke past the bleed box, including ragged edges.
  const pad = (o.bleed + o.binding) / mmUnit + (p.frameWidth ?? 6) + 1;
  return frames.map((r) => {
    if (r.poly) return r;
    const [x, y, w, h] = r;
    const left = x <= margin + 0.001 ? -pad : x;
    const top = y <= margin + 0.001 ? -pad : y;
    const right = x + w >= 1000 - margin - 0.001 ? 1000 + pad : x + w;
    const bottom = y + h >= H - margin - 0.001 ? H + pad : y + h;
    const out = [left, top, right - left, bottom - top];
    out.source = r;
    out.magnify = Math.max(out[2] / w, out[3] / h);
    return out;
  });
}
function paintPrintPanel(ctx, r, j, scratch) {
  if (!r.source) return drawPanel(r, j, true, ctx, scratch);
  const [x, y, w, h] = r.source;
  ctx.save();
  clipPanel(ctx, r);
  ctx.translate(r[0] + r[2] / 2, r[1] + r[3] / 2);
  ctx.scale(r.magnify, r.magnify);
  ctx.translate(-x - w / 2, -y - h / 2);
  drawPanel(r.source, j, true, ctx, scratch);
  ctx.restore();
}
function coverZoom(i, o) {
  const sheet = doc.pages[i];
  if (printToEdge(sheet, o)) return 1 + (2 * (o.bleed + o.binding)) / 210;
  return sheet?.layout === 6 && !sheet.cuts?.[0] && !sheet.panels[0].mask
    ? 1 + (2 * o.bleed) / 210
    : 1;
}
function pressGeometry(o, i) {
  const extra = o.controlStrip ? 10 : o.marks ? 6 : 0,
    edge = o.bleed + extra;
  const right = (i % 2 === 0) !== o.left;
  const shift = doc.pages[i]?.layout === 6 ? 0 : right ? o.binding : -o.binding;
  const w = 210 + 2 * edge,
    h = 297 + 2 * edge,
    marks = [];
  if (o.marks)
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        const x = sx < 0 ? edge : w - edge,
          y = sy < 0 ? edge : h - edge;
        marks.push(
          [x + sx * (o.bleed + 1), y, x + sx * (o.bleed + 5), y],
          [x, y + sy * (o.bleed + 1), x, y + sy * (o.bleed + 5)],
        );
      }
  return { extra, edge, right, shift, w, h, marks };
}
function printGuides() {
  const o = pressOptions();
  if (!o.guides) return "";
  const { shift } = pressGeometry(o, page);
  const x = (o.safe - shift) / mmUnit,
    y = o.safe / mmUnit;
  return `<rect data-print-guide="" x="${x}" y="${y}" width="${1000 - 2 * y}" height="${H - 2 * y}" fill="none" stroke="#009ccb" stroke-dasharray="9 6" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`;
}
function pressCheck(o, indices) {
  const notes = [];
  let min = Infinity;
  for (const i of indices) {
    const sheet = doc.pages[i],
      { shift } = pressGeometry(o, i);
    printFrames(sheet, o).forEach((r, j) => {
      const p = sheet.panels[j];
      if (printToEdge(sheet, o)) {
        if (r.poly)
          notes.push([
            i,
            `Panel ${j + 1} · freie Kontur bleibt im ursprünglichen Rahmen`,
          ]);
        else if (r.magnify > 1.0001 && (!p.img || p.fit))
          notes.push([i, `Panel ${j + 1} · Bildfüllung am Rand prüfen`]);
      }
      if (!p.img) return;
      if (!assets[p.img]) {
        notes.push([i, `Panel ${j + 1} · Bild fehlt`]);
        return;
      }
      const z = transform(p, r.source || r)[2];
      const ppi = Math.floor(
        25.4 /
          (mmUnit *
            z *
            (r.magnify || (printToEdge(sheet, o) ? 1 : coverZoom(i, o)))) +
          1e-6,
      );
      min = Math.min(min, ppi);
      if (ppi < o.dpi) notes.push([i, `Panel ${j + 1} · ${ppi} ppi`]);
    });
    sheet.items.forEach((b, j) => {
      if (b.hidden) return;
      const { x, y, w, h } = measure(b),
        a = ((b.angle || 0) * Math.PI) / 180;
      const dx =
        ((Math.abs(Math.cos(a)) * w +
          Math.abs(Math.sin(a)) * h +
          (b.outline || 0)) *
          mmUnit) /
        2;
      const dy =
        ((Math.abs(Math.sin(a)) * w +
          Math.abs(Math.cos(a)) * h +
          (b.outline || 0)) *
          mmUnit) /
        2;
      const X = x * mmUnit + shift,
        Y = y * mmUnit;
      const gap = Math.min(X - dx, 210 - X - dx, Y - dy, 297 - Y - dy);
      if (gap < o.safe)
        notes.push([
          i,
          `Text ${j + 1} · ${gap < 0 ? "am Anschnitt" : "nahe am Rand"}`,
        ]);
    });
  }
  return { notes, min };
}
function pressDialog() {
  let o = pressOptions();
  const field = (k, label, max) =>
    `<label>${label}<input type="number" id="press-${k}" min="0" max="${max}" step="0.5" value="${o[k]}"></label>`;
  const toggle = (k, label) =>
    `<label><input id="press-${k}" type="checkbox" ${o[k] ? "checked" : ""}> ${label}</label>`;
  dialog(
    "Druckausgabe",
    `<div id="press">
    <div class="pressGrid">
    <label>Umfang<select id="pressRange"><option>Alle Seiten (${doc.pages.length})</option><option>Seite ${page + 1}</option>${doc.pages.length > 2 ? "<option>Innenteil ohne Umschlag</option>" : ""}</select></label>
    <label>PDF-Auflösung<select id="pressDpi"><option>300 ppi</option><option ${o.dpi === 600 ? "selected" : ""}>600 ppi</option></select></label>
    ${field("bleed", "Beschnitt (mm)", 10)}${field("safe", "Sicherheitsrand (mm)", 30)}
    ${field("binding", "Bundversatz (mm)", 5)}
    <label>Seite 1<select id="pressSide"><option>Rechts</option><option ${o.left ? "selected" : ""}>Links</option></select></label>
    ${toggle("marks", "Schnittmarken")}${toggle("guides", "Hilfslinien im Editor")}</div>
    <label class="artBehind"><input id="edgeBleed" type="checkbox" ${pg().edgeBleed ? "checked" : ""} ${pg().layout === 6 && !pg().cuts?.[0] ? "disabled" : ""}>Außenpanels bis in den Beschnitt · Seite ${page + 1}</label>
    <div id="pressInfo"></div>
    <details id="pressNotes"><summary></summary><div></div></details>
    <button class="wide border" data-act="review">Gesamten Comic prüfen</button>
    ${productionUI(o)}
    <details><summary>Druckkontrollstreifen · PDF</summary>
    <label class="artBehind"><input id="controlStrip" type="checkbox" ${o.controlStrip ? "checked" : ""}>Passermarken, Farbfelder und Seiteninfo</label>
    <p>Nur auf Wunsch der Druckerei. Reserviert 10 mm außerhalb des Beschnitts. Für vier Farbauszüge CMYK einschalten. Entfällt bei Broschüre und Browserdruck.</p></details>
    <button class="wide border" id="pressPreview">Doppelseiten ansehen</button>
    <button class="wide yellow" id="pressSave">PDF herunterladen</button>
    <button class="wide border" id="pressVector">PDF mit Vektorpfaden</button>
    <button class="wide border" id="pressPrint">Browserdruck · Vektorlettering</button>
    <p>Das erste PDF erhält die Schriftgestaltung als Bild. Für unterstützte Schriften gibt es Vektorpfade. Mit aktivem CMYK-Profil gelten die Druckfarben für beide PDFs. Browserdruck mit 100 % Maßstab und 300 ppi für Bilder.</p>
    </div><div id="spread" hidden></div>`,
  );
  const all = doc.pages.map((_, i) => i);
  const indices = () =>
    [all, [page], all.slice(1, -1)][$("#pressRange").selectedIndex];
  let lastCheck = "",
    findings;
  function update() {
    o = pressOptions({
      ...getProduction(),
      dpi: $("#pressDpi").selectedIndex ? 600 : 300,
      bleed: +$("#press-bleed").value,
      safe: +$("#press-safe").value,
      binding: +$("#press-binding").value,
      marks: $("#press-marks").checked,
      guides: $("#press-guides").checked,
      left: !!$("#pressSide").selectedIndex,
    });
    const { w, h, right, shift } = pressGeometry(o, page);
    const signature = [
      o.dpi,
      o.bleed,
      o.safe,
      o.binding,
      pg().edgeBleed,
      o.left,
      $("#pressRange").selectedIndex,
    ].join("/");
    if (signature !== lastCheck) {
      findings = pressCheck(o, indices());
      lastCheck = signature;
    }
    const { notes, min } = findings;
    $("#pressInfo").innerHTML =
      `<strong>A4 · 210 × 297 mm</strong> · PDF ${+w.toFixed(2)} × ${+h.toFixed(2)} mm<br>Seite ${page + 1} ${right ? "rechts" : "links"} · ${Math.abs(shift)} mm nach ${right ? "rechts" : "links"}${printToEdge(pg(), o) ? "<br>Rechteckige Außenpanels wachsen mit ihren Zeichnungen bis über die Schnittkante. Ausschnitt in der Doppelseite prüfen." : coverZoom(page, o) > 1 ? "<br>Das Coverbild füllt den Beschnitt automatisch." : o.bleed ? "<br>Der Beschnitt hat die Seitenfarbe." : pg().edgeBleed ? "<br>Für den Bildüberstand oben einen Beschnitt größer als 0 mm wählen." : ""}${min < Infinity ? "<br>Niedrigste Bildauflösung · " + min + " ppi" : ""}`;
    $("#pressNotes summary").textContent = notes.length
      ? `Druckprüfung · ${notes.length} Hinweise`
      : "Druckprüfung · keine Hinweise";
    $("#pressNotes div").innerHTML =
      notes
        .map(
          ([i, msg]) =>
            `<button data-jump="${i}">S. ${i + 1} · ${msg}</button>`,
        )
        .join("") || "Bildauflösung und Textabstände geprüft.";
    $("#pressSave").textContent = $("#useICC").checked
      ? "PDF/X-4 · CMYK herunterladen"
      : `PDF herunterladen · ${o.dpi} ppi`;
    jacketPreview(o);
  }
  function apply() {
    doc.press = o;
    persist();
    drawVectors();
  }
  setupProduction(o, () => {
    update();
    apply();
    return o;
  });
  $("#pressPreview").onclick = () => {
    update();
    apply();
    spreadPreview(o);
  };
  $("#edgeBleed").oninput = (e) => {
    pg().edgeBleed = e.target.checked;
  };
  $("#press").oninput = (e) => {
    if (
      [
        "pureK",
        "iccInput",
        "press-bleed",
        "edgeBleed",
        "press-binding",
        "pressSide",
      ].includes(e.target.id) ||
      e.target.id.startsWith("folio") ||
      e.target.id === "hideFolio"
    ) {
      const proof = $("#proofView");
      proof.dataset.revision = String(+(proof.dataset.revision || 0) + 1);
      proof.replaceChildren();
    }
    update();
  };
  $("#press").onchange = (e) => {
    if (e.target.type === "number") {
      const k =
        { spine: "spine", folioFrom: "from", folioStart: "number" }[
          e.target.id
        ] || e.target.id.replace(/^press-/, "");
      e.target.value = o[k];
    }
    apply();
  };
  $("#pressNotes").onclick = (e) => {
    if (e.target.dataset.jump != null) {
      apply();
      modal.close();
      switchPage(+e.target.dataset.jump);
      ui();
    }
  };
  for (const id of ["pressSave", "pressVector", "pressPrint"])
    $("#" + id).onclick = () => {
      update();
      apply();
      const pages = indices();
      modal.close();
      runPress(
        {
          ...o,
          controlStrip: id !== "pressPrint" && o.controlStrip,
          vector: id === "pressVector",
          icc: id !== "pressPrint" && $("#useICC").checked ? printICC : null,
        },
        pages,
        id !== "pressPrint",
      );
    };
  update();
}
async function runPress(o, pages, pdf) {
  const job = { cancelled: false };
  dialog(
    "Ausgabe vorbereiten",
    '<p id="pressProgress" role="status">Schriften laden …</p>',
  );
  const cancel = () => {
    if (!modal.open) job.cancelled = true;
  };
  modal.addEventListener("close", cancel);
  try {
    await document.fonts.ready;
    if (pdf) {
      const file = await buildPDF(o, pages, job);
      if (job.cancelled) return;
      const href = URL.createObjectURL(file);
      download(
        href,
        doc.name +
          (o.format === "booklet"
            ? "-Broschüre"
            : o.format === "jacket"
              ? "-Umschlag"
              : "") +
          (o.icc ? "-CMYK" : "") +
          (pages.length === 1 ? "-" + (pages[0] + 1) : "") +
          ".pdf",
      );
      setTimeout(() => URL.revokeObjectURL(href), 60000);
    } else await printPages(o, pages, job);
  } catch (error) {
    if (!job.cancelled) {
      if (o.vector) {
        toast(
          "Schrift nicht als Pfad verfügbar. Nutze das PDF ohne Vektorpfade.",
        );
        return;
      }
      if (o.format || o.icc)
        return toast("Ausgabe fehlgeschlagen · " + error.message);
      console.error(error);
      toast(
        "Ausgabe fehlgeschlagen. Einzelne Seite oder Browserdruck versuchen.",
      );
    }
  } finally {
    modal.removeEventListener("close", cancel);
    if (!job.cancelled) modal.close();
  }
}
function checkJob(job, i) {
  if (job?.cancelled) throw Error("Abgebrochen");
  if (job && $("#pressProgress"))
    $("#pressProgress").textContent = `Seite ${i + 1} wird vorbereitet …`;
}
// Temporary page selection is strictly synchronous so autosave sees the user's page.
function onSheet(i, fn) {
  const start = page,
    old = boxes;
  try {
    page = i;
    boxes = [];
    return fn();
  } finally {
    page = start;
    boxes = old;
  }
}
function sheetVector(i, items = doc.pages[i].items, options) {
  return onSheet(i, () => {
    const svg = $("#vector").cloneNode(false);
    svg.removeAttribute("id");
    const { bridges, letters } = letteringParts(items, true);
    svg.innerHTML =
      panelFrames(true, printFrames(pg(), options)) +
      bridges +
      letters.map((svg, j) => `<g data-letter="${j}">${svg}</g>`).join("");
    return svg;
  });
}
function paintStrip(i, target, scratch, width, height, y, options, zoom = 1) {
  const c = target.getContext("2d", { willReadFrequently: true });
  c.resetTransform();
  c.fillStyle = doc.pages[i].paperColor || "#fff";
  c.fillRect(0, 0, width, target.height);
  // Covers scale as a unit. Extended panels already have individual scales.
  const extended = printToEdge(doc.pages[i], options);
  const span = extended
    ? zoom
    : options?.trimPreview
      ? 1 / coverZoom(i, options)
      : 1;
  const top = (height * (1 - 1 / span)) / 2;
  const shift = options?.trimPreview
    ? (pressGeometry(options, i).shift * width) / 210
    : 0;
  c.setTransform(
    width / (1000 * span),
    0,
    0,
    height / (H * span),
    (width * (1 - 1 / span)) / 2 + shift,
    top - y,
  );
  onSheet(i, () =>
    printFrames(pg(), options).forEach((r, j) => {
      if (
        top + (r[1] * height) / (H * span) < y + target.height &&
        top + ((r[1] + r[3]) * height) / (H * span) > y
      )
        paintPrintPanel(c, r, j, scratch);
    }),
  );
  c.resetTransform();
  return c;
}
// Feed a single lossless image per page in strips to avoid a 35 MP canvas at 600 ppi.
async function imageStream(i, dpi, job, paths, zoom, o) {
  const { icc } = o;
  const width = Math.round((210 * zoom * dpi) / 25.4),
    height = Math.round((297 * zoom * dpi) / 25.4);
  const target = document.createElement("canvas"),
    scratch = document.createElement("canvas");
  const svg = sheetVector(i, undefined, o);
  if (!paths)
    await embedFonts(svg, new Set(doc.pages[i].items.flatMap(objectFonts)));
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("width", width);
  const mask = !paths && icc && o.pureK !== false ? blackMask(svg) : null;
  const zip = new CompressionStream("deflate"),
    writer = zip.writable.getWriter();
  const result = new Response(zip.readable).blob();
  target.width = scratch.width = width;
  try {
    for (let y = 0; y < height; y += 1024) {
      checkJob(job, i);
      const h = Math.min(1024, height - y);
      target.height = scratch.height = h;
      const c = paintStrip(i, target, scratch, width, height, y, o, zoom);
      svg.setAttribute("height", h);
      svg.setAttribute(
        "viewBox",
        `${-500 * (zoom - 1)} ${(y * H * zoom) / height - (H * (zoom - 1)) / 2} ${1000 * zoom} ${(h * H * zoom) / height}`,
      );
      if (!paths) {
        const vector = await decodeVector(svg);
        c.drawImage(vector, 0, 0);
      }
      const data = c.getImageData(0, 0, width, h).data;
      const coverage = mask && (await maskCoverage(mask, svg, scratch));
      await writer.write(printPixels(data, icc, coverage));
    }
  } finally {
    target.width = scratch.width = 0;
    await writer.close();
  }
  return { width, height, bytes: await result };
}
async function buildPDF(o, indices, job) {
  // PDF coordinates start at the lower left. All syntax is ASCII, image data is binary.
  const parts = [],
    offsets = [0],
    kids = [];
  let offset = 0;
  function append(chunk) {
    offset += typeof chunk === "string" ? chunk.length : chunk.size;
    parts.push(chunk);
  }
  function object(id, body, stream) {
    offsets[id] = offset;
    append(`${id} 0 obj\n<< ${body}`);
    if (stream != null) {
      append(` /Length ${stream.size ?? stream.length} >>\nstream\n`);
      append(stream);
      append("\nendstream");
    } else append(" >>");
    append("\nendobj\n");
  }
  const pt = (mm) => +((mm * 72) / 25.4).toFixed(5);
  append("%PDF-1.6\n%");
  append(new Blob([new Uint8Array([226, 227, 207, 211, 10])]));
  const trailer = o.icc ? pdfXHeader(o.icc, object) : "";
  if (!o.icc) object(1, "/Type /Catalog /Pages 2 0 R");
  for (const sheet of printSheets(o, indices)) {
    const { w, h, edge, extra, marks } = sheet;
    const id = Math.max(3, offsets.length);
    kids.push(id + " 0 R");
    const box = (n) => `[${pt(n)} ${pt(n)} ${pt(w - n)} ${pt(h - n)}]`;
    let next = id + 2,
      content = "",
      refs = "",
      resources = "";
    for (const [j, slot] of sheet.slots.entries()) {
      const { i, x, y, scale, shift, zoom } = slot;
      if (i == null) continue;
      checkJob(job, i);
      const paths = o.vector ? exportPaths(i, o) : null;
      const { width, height, bytes } = await imageStream(
        i,
        o.dpi,
        job,
        paths,
        zoom,
        o,
      );
      const im = next++;
      const name = "Art" + j;
      object(
        im,
        `/Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace ${o.icc ? "/DeviceCMYK" : "/DeviceRGB"} /BitsPerComponent 8 /Filter /FlateDecode`,
        bytes,
      );
      refs += ` /${name} ${im} 0 R`;
      if (paths) {
        resources = paths.resources;
        paths.forms.forEach((stream, k) => {
          const ref = next++;
          object(
            ref,
            `/Type /XObject /Subtype /Form /BBox [0 0 1000 ${H}] /Group << /S /Transparency /I true /CS /${o.icc ? "DeviceCMYK" : "DeviceRGB"} >> /Resources << ${paths.resources} >>`,
            stream,
          );
          refs += ` /Bubble${k} ${ref} 0 R`;
        });
      }
      const bleed = o.format === "booklet" ? 0 : o.bleed;
      const l = slot.right ? 0 : bleed,
        r = slot.left ? 0 : bleed;
      const inset = zoom > 1 ? bleed : 0;
      const rect = (a, b, c) =>
        `${pt(x - a)} ${pt(y - c)} ${pt(210 * scale + a + b)} ${pt(297 * scale + 2 * c)} re`;
      const paper = pdfColor(doc.pages[i].paperColor || "#ffffff", o.icc);
      content += `q ${paper} ${rect(l, r, bleed)} f
${rect(Math.min(l, inset), Math.min(r, inset), inset)} W n
q ${pt(210 * scale * zoom)} 0 0 ${pt(297 * scale * zoom)} ${pt(x + shift - 105 * (zoom - 1))} ${pt(y - 148.5 * (zoom - 1))} cm /${name} Do Q
${paths ? `${pt(0.21)} 0 0 -${pt(0.21)} ${pt(x + shift)} ${pt(y + 297)} cm\n${paths.content}` : ""} Q\n`;
    }
    content += pdfExtras(o, sheet, pt);
    if (o.controlStrip && o.format !== "booklet")
      content += controlMarks(o, sheet, pt);
    content +=
      (o.icc ? "0 0 0 1 K" : "0 G") +
      " 0.25 w\n" +
      marks
        .map(([x, y, u, v]) => `${pt(x)} ${pt(y)} m ${pt(u)} ${pt(v)} l S`)
        .join("\n");
    object(
      id,
      `/Type /Page /Parent 2 0 R /MediaBox ${box(0)} /TrimBox ${box(edge)} /BleedBox ${box(extra)} /Resources << ${resources} /XObject << ${refs} >> >> /Contents ${id + 1} 0 R`,
    );
    object(id + 1, "", content);
  }
  object(2, `/Type /Pages /Count ${kids.length} /Kids [${kids.join(" ")}]`);
  const start = offset;
  append(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (const n of offsets.slice(1))
    append(String(n).padStart(10, "0") + " 00000 n \n");
  append(
    `trailer\n<< /Size ${offsets.length} /Root 1 0 R${trailer} >>\nstartxref\n${start}\n%%EOF\n`,
  );
  return new Blob(parts, { type: "application/pdf" });
}
async function printPages(
  o = pressOptions(),
  indices = doc.pages.map((_, i) => i),
  job,
) {
  const root = document.createElement("div"),
    style = document.createElement("style");
  const { w, h } = pressGeometry(o, 0);
  root.id = "print";
  style.textContent = `@media print{@page{size:${w}mm ${h}mm;margin:0}#print>div{width:${w}mm;height:${h}mm;overflow:hidden;print-color-adjust:exact;-webkit-print-color-adjust:exact}}`;
  const target = document.createElement("canvas"),
    scratch = document.createElement("canvas");
  target.width = scratch.width = 2480;
  target.height = scratch.height = 3508;
  try {
    for (const i of indices) {
      checkJob(job, i);
      const { edge, extra, marks, shift } = pressGeometry(o, i);
      paintStrip(i, target, scratch, 2480, 3508, 0, o, coverZoom(i, o));
      const sheet = document.createElement("div"),
        img = new Image(),
        svg = sheetVector(i, undefined, o);
      img.src = target.toDataURL();
      const color = doc.pages[i].paperColor || "#fff";
      sheet.innerHTML = `<svg width="100%" height="100%" viewBox="0 0 ${w} ${h}" style="position:absolute;inset:0"><rect x="${extra}" y="${extra}" width="${w - 2 * extra}" height="${h - 2 * extra}" fill="${color}"/>${marks.map(([x, y, u, v]) => `<path d="M${x} ${y}L${u} ${v}" stroke="black" stroke-width=".09"/>`).join("")}</svg>`;
      const zoom = coverZoom(i, o),
        bleed = zoom > 1 ? o.bleed : 0;
      const trim = document.createElement("div");
      trim.style.cssText = `position:absolute;overflow:hidden;left:${edge - bleed}mm;top:${edge - bleed}mm;width:${210 + 2 * bleed}mm;height:${297 + 2 * bleed}mm`;
      for (const el of [img, svg])
        el.style.cssText = `position:absolute;top:${bleed}mm;left:${shift + bleed}mm;width:210mm;height:297mm`;
      if (printToEdge(doc.pages[i], o)) svg.style.overflow = "visible";
      img.style.transform = "scale(" + zoom + ")";
      trim.append(img, svg);
      sheet.append(trim);
      const number = folioSVG(o, i);
      if (number)
        sheet.insertAdjacentHTML(
          "beforeend",
          `<svg viewBox="0 0 210 297" style="position:absolute;left:${edge}mm;top:${edge}mm;width:210mm;height:297mm">${number}</svg>`,
        );
      root.append(sheet);
      await img.decode();
    }
    checkJob(job, indices[0]);
    document.head.append(style);
    document.body.append(root);
    window.print();
  } finally {
    target.width = scratch.width = 0;
    root.remove();
    style.remove();
  }
}
function spreadPreview(o) {
  const spread = $("#spread");
  $("#press").hidden = true;
  spread.hidden = false;
  spread.innerHTML = `<div id="spreadArt"></div>
  <div class="row"><button id="spreadPrev" class="border" aria-label="Zurück">${icon("chevron-left")}</button><strong id="spreadLabel"></strong>
  <button id="spreadNext" class="border" aria-label="Weiter">${icon("chevron-right")}</button></div>
  <button id="spreadBack" class="wide yellow">Zurück zur Druckausgabe</button>`;
  let left = page - Number(pressGeometry(o, page).right);
  function show() {
    const art = $("#spreadArt"),
      labels = [];
    art.replaceChildren();
    const scratch = document.createElement("canvas");
    scratch.width = 720;
    scratch.height = 1018;
    for (const i of [left, left + 1]) {
      const side = document.createElement("div");
      art.append(side);
      if (!doc.pages[i]) continue;
      const { shift, right } = pressGeometry(o, i);
      labels.push(`S. ${i + 1} ${right ? "rechts" : "links"}`);
      const canvas = document.createElement("canvas"),
        svg = sheetVector(i, undefined, o);
      canvas.width = scratch.width;
      canvas.height = scratch.height;
      paintStrip(
        i,
        canvas,
        scratch,
        canvas.width,
        canvas.height,
        0,
        o,
        coverZoom(i, o),
      );
      side.style.background = doc.pages[i].paperColor || "#fff";
      side.style.setProperty("--shift", (shift / 210) * 100 + "%");
      canvas.style.transform = "scale(" + coverZoom(i, o) + ")";
      const number = folioSVG(o, i);
      if (number)
        svg.insertAdjacentHTML(
          "beforeend",
          `<g transform="scale(${1 / mmUnit}) translate(${-shift} 0)">${number}</g>`,
        );
      side.append(canvas, svg);
    }
    scratch.width = 0;
    $("#spreadLabel").textContent = labels.join("  ·  ");
    $("#spreadPrev").disabled = left < 1;
    $("#spreadNext").disabled = left + 2 >= doc.pages.length;
  }
  $("#spreadPrev").onclick = () => {
    left -= 2;
    show();
  };
  $("#spreadNext").onclick = () => {
    left += 2;
    show();
  };
  $("#spreadBack").onclick = () => {
    spread.hidden = true;
    spread.replaceChildren();
    $("#press").hidden = false;
    $("#pressPreview").focus();
  };
  show();
}
