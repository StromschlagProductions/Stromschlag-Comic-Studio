// The printer's output profile is local to this tab. The saved project only
// remembers layout settings. OutputIntent embeds the actual selected bytes.
let printICC = null;
async function loadPrinterProfile(file) {
  if (!file || file.size < 132 || file.size > 12 * 1024 * 1024)
    throw Error("Bitte ein CMYK-Druckprofil bis 12 MB auswählen.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const tag = (n) => String.fromCharCode(...bytes.slice(n, n + 4));
  if (
    tag(36) !== "acsp" ||
    tag(12) !== "prtr" ||
    tag(16) !== "CMYK" ||
    ![2, 4].includes(bytes[8]) ||
    new DataView(bytes.buffer).getUint32(0) !== bytes.length
  )
    throw Error("Ein CMYK-Ausgabeprofil (ICC v2 oder v4) wird benötigt.");
  const lib = await import("./assets/lcms.js");
  const cms = await lib.instantiate({ locateFile: () => "assets/lcms.wasm" });
  const rgb = cms.cmsCreate_sRGBProfile(),
    out = cms.cmsOpenProfileFromMem(bytes, bytes.length);
  if (!out) throw Error("Ungültiges Druckprofil.");
  let forward, reverse, name;
  try {
    name =
      cms.cmsGetProfileInfoASCII(out, lib.cmsInfoDescription, "en", "US") ||
      file.name;
    forward = cms.cmsCreateTransform(
      rgb,
      lib.TYPE_RGB_8,
      out,
      lib.TYPE_CMYK_8,
      1,
      lib.cmsFLAGS_BLACKPOINTCOMPENSATION,
    );
    reverse = cms.cmsCreateTransform(
      out,
      lib.TYPE_CMYK_8,
      rgb,
      lib.TYPE_RGB_8,
      1,
      lib.cmsFLAGS_BLACKPOINTCOMPENSATION,
    );
  } finally {
    cms.cmsCloseProfile(rgb);
    cms.cmsCloseProfile(out);
  }
  if (!forward || !reverse)
    throw Error("Profil unterstützt die Umrechnung nicht.");
  const convert = (data) => cms.cmsDoTransform(forward, data, data.length / 3);
  const simulate = (plates) =>
    cms.cmsDoTransform(reverse, plates, plates.length / 4);
  simulate(convert(new Uint8Array([0, 0, 0])));
  return { name, bytes, convert, simulate };
}
function productionOptions(p) {
  return {
    pureK: p?.pureK !== false,
    controlStrip: p?.controlStrip === true,
    folioFont: [0, 1, 2].includes(p?.folioFont) ? p.folioFont : 2,
    folioInk: ["white", "auto"].includes(p?.folioInk) ? p.folioInk : "black",
    folioTop: p?.folioTop === true,
    folioSize: Number.isFinite(p?.folioSize) ? clamp(p.folioSize, 6, 24) : 10,
    folioInset: Number.isFinite(p?.folioInset)
      ? clamp(p.folioInset, 5, 90)
      : 15,
    folioGap: Number.isFinite(p?.folioGap) ? clamp(p.folioGap, 5, 90) : 7,
    numbers: ["outside", "center"].includes(p?.numbers) ? p.numbers : "off",
    from: Number.isInteger(p?.from) ? clamp(p.from, 1, 9999) : 1,
    number: Number.isInteger(p?.number) ? clamp(p.number, 1, 9999) : 1,
    spine: Number.isFinite(p?.spine) ? clamp(p.spine, 0, 80) : 6,
    spineText:
      typeof p?.spineText === "string" ? p.spineText.slice(0, 100) : "",
    spineColor: /^#[0-9a-f]{6}$/i.test(p?.spineColor)
      ? p.spineColor
      : "#222831",
  };
}
function productionUI(o) {
  return `<details id="production"><summary>Seitenzahlen, Umschlag & Broschüre</summary>
 <div class="pressGrid"><label>Seitenzahlen<select id="folio"><option value="off">Aus</option><option value="outside">Außen</option><option value="center">Mittig</option></select></label>
 <label>Ab Seite<input type="number" id="folioFrom" min="1" max="9999" value="${o.from}"></label>
 <label>Erste Nummer<input type="number" id="folioStart" min="1" max="9999" value="${o.number}"></label>
 <label>Schrift<select id="folioFont"><option value="2">DM Sans</option><option value="0">Comic Neue</option><option value="1">Bangers</option></select></label>
 <label>Größe (pt)<input id="folioSize" type="number" min="6" max="24" value="${o.folioSize}"></label>
 <label>Farbe<select id="folioInk"><option value="black">Schwarz</option><option value="white">Weiß</option><option value="auto">Automatisch</option></select></label>
 <label>Abstand außen (mm)<input type="number" id="folioInset" min="5" max="90" value="${o.folioInset}"></label>
 <label>Abstand zum Rand (mm)<input type="number" id="folioGap" min="5" max="90" value="${o.folioGap}"></label>
 <label><input id="folioTop" type="checkbox" ${o.folioTop ? "checked" : ""}> Oben platzieren</label>
 <label><input id="hideFolio" type="checkbox" ${pg().hideFolio ? "checked" : ""}> Auf S. ${page + 1} ausblenden</label></div>
 <p>Cover und ausgeblendete Seiten zählen mit. Automatisch wählt Schwarz oder Weiß nach der Helligkeit des Bildes an der Zahl.</p>
 <button class="wide border" id="booklet">Broschüre · A4 quer als PDF</button>
 <p>Alle Seiten in Falzreihenfolge, ergänzt auf ein Vielfaches von vier. Beidseitig an der kurzen Kante wenden, mittig falten. Start rechts, 5 mm Druckrand, keine Marken.</p>
 <h3>Umschlag</h3><div class="pressGrid">
 <label>Rücken in mm<input type="number" id="spine" step="0.1" min="0" max="80" value="${o.spine}"></label>
 <label>Rückenfarbe<input type="color" id="spineColor" value="${o.spineColor}"></label></div>
 <label>Rückentitel<input id="spineText" maxlength="100" placeholder="Optional ab 4 mm" value="${esc(o.spineText)}"></label>
 <div id="jacketPreview"></div><p id="jacketSize"></p>
 <button id="jacket" class="wide border" ${doc.pages.length < 2 ? "disabled" : ""}>Umschlag als PDF</button>
 <p>Letzte Seite links, erste rechts. Rückenbreite von der Druckerei übernehmen. Für randabfallende Bilder das Coverlayout verwenden.</p></details>
 <details id="pressColor"><summary>CMYK & PDF/X-4</summary>
 <p>Druckprofil der Druckerei auswählen. Die Datei bleibt in diesem Tab und wird in die CMYK-Ausgabe eingebettet. Verwende nur vertrauenswürdige, dafür freigegebene Profile.</p>
 <input id="iccInput" type="file" accept=".icc,.icm"><p id="iccInfo" role="status"></p>
 <label class="artBehind"><input id="useICC" type="checkbox"> PDF/X-4 mit CMYK für PDF und Umschlag</label>
 <label class="artBehind"><input id="pureK" type="checkbox" ${o.pureK ? "checked" : ""}>Schwarzes Lettering nur auf der Schwarzplatte</label>
 <p>Gilt für reines Schwarz und das voreingestellte Studioschwarz in Text, Blasen und Rahmen. Bilder und Zeichnungen behalten die Profilumrechnung.</p>
 <button class="wide border" id="softProof">Farbvergleich &amp; Farbauszüge · S. ${page + 1}</button>
 <div id="proofView"></div>
 <p>Relativ farbmetrisch mit Tiefenkompensation. Simulation ohne Papierweiß. Vorschau der Seite als Raster, ohne Marken. PDF/X-4 vor der Abgabe extern prüfen. Broschüre und Browserdruck bleiben RGB.</p></details>`;
}
function getProduction() {
  return productionOptions({
    pureK: $("#pureK").checked,
    controlStrip: $("#controlStrip").checked,
    folioSize: +$("#folioSize").value,
    folioInset: +$("#folioInset").value,
    folioGap: +$("#folioGap").value,
    folioFont: +$("#folioFont").value,
    folioInk: $("#folioInk").value,
    folioTop: $("#folioTop").checked,
    numbers: $("#folio").value,
    from: +$("#folioFrom").value,
    number: +$("#folioStart").value,
    spine: +$("#spine").value,
    spineText: $("#spineText").value,
    spineColor: $("#spineColor").value,
  });
}
function jacketPreview(o) {
  const el = $("#jacketPreview");
  if (!$("#production").open) return;
  $("#jacketSize").textContent =
    doc.pages.length < 2
      ? "Für den Umschlag sind mindestens zwei Seiten nötig."
      : `Endformat ${+(420 + o.spine).toFixed(1)} × 297 mm · plus ${o.bleed} mm Beschnitt`;
  if (doc.pages.length < 2) return;
  const key = [
    o.spine,
    o.spineText,
    o.spineColor,
    o.bleed,
    o.binding,
    pg().edgeBleed,
  ].join("|");
  if (el.dataset.key === key) return;
  el.dataset.key = key;
  el.replaceChildren();
  for (const i of [doc.pages.length - 1, 0]) {
    if (i === 0) {
      const spine = document.createElement("div");
      spine.style.cssText =
        "position:relative;overflow:hidden;background:" +
        o.spineColor +
        ";width:" +
        (100 * o.spine) / (420 + o.spine) +
        "%";
      if (o.spine >= 4) {
        const label = document.createElement("span");
        label.textContent = o.spineText;
        label.style.cssText =
          "writing-mode:vertical-rl;position:absolute;inset:0;text-align:center;white-space:nowrap;line-height:1;color:" +
          spineInk(o) +
          ";font-size:" +
          (Math.min(4, o.spine * 0.56) * 100) / (420 + o.spine) +
          "cqi";
        spine.append(label);
      }
      el.append(spine);
    }
    const side = document.createElement("div");
    side.style.cssText =
      "position:relative;flex:1;aspect-ratio:210/297;min-width:0";
    const c = document.createElement("canvas"),
      scratch = document.createElement("canvas");
    c.width = scratch.width = 420;
    c.height = scratch.height = 594;
    paintStrip(i, c, scratch, 420, 594, 0, {
      ...o,
      binding: 0,
      trimPreview: true,
    });
    side.append(c, sheetVector(i, undefined, o));
    el.append(side);
  }
}
function spineInk(o) {
  const [r, g, b] = o.spineColor
    .slice(1)
    .match(/../g)
    .map((s) => parseInt(s, 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 145 ? "#000000" : "#ffffff";
}
function setupProduction(o, apply) {
  $("#folio").value = o.numbers;
  $("#folioInk").value = o.folioInk;
  $("#folioFont").value = o.folioFont;
  $("#hideFolio").oninput = (e) => {
    pg().hideFolio = e.target.checked;
  };
  $("#production").ontoggle = () => jacketPreview(getCurrent());
  const getCurrent = () =>
    pressOptions({
      ...o,
      ...getProduction(),
      bleed: +$("#press-bleed").value,
      binding: +$("#press-binding").value,
      left: !!$("#pressSide").selectedIndex,
    });
  const check = $("#useICC"),
    info = $("#iccInfo"),
    proof = $("#softProof"),
    input = $("#iccInput"),
    vectorButton = $("#pressVector"),
    saveButton = $("#pressSave"),
    coverButton = $("#jacket");
  check.checked =
    !!printICC && printICC.project === currentBook?.id && printICC.enabled;
  function status(message) {
    check.disabled = proof.disabled = !printICC;
    info.textContent = message || printICC?.name || "Kein CMYK-Profil geladen";
    if (!check.isConnected) return;
    if (printICC) {
      printICC.enabled = check.checked;
      printICC.project = currentBook?.id;
    }
    vectorButton.disabled = input.disabled;
    vectorButton.textContent = check.checked
      ? "PDF/X-4 · CMYK mit Vektorpfaden"
      : "PDF mit Vektorpfaden";
    saveButton.disabled = input.disabled;
    coverButton.disabled = input.disabled || doc.pages.length < 2;
    coverButton.textContent = check.checked
      ? "Umschlag als PDF/X-4 · CMYK"
      : "Umschlag als PDF";
    saveButton.textContent = check.checked
      ? "PDF/X-4 · CMYK herunterladen"
      : "PDF herunterladen · " + $("#pressDpi").value;
  }
  status();
  check.onchange = () => status();
  input.onchange = async () => {
    const f = input.files[0];
    if (!f) return;
    input.disabled = true;
    printICC = null;
    check.checked = false;
    $("#proofView").replaceChildren();
    status("Profil wird geprüft …");
    try {
      const loaded = await loadPrinterProfile(f);
      if (!input.isConnected || !modal.open) return;
      printICC = loaded;
      check.checked = true;
      status();
    } catch (e) {
      status(e.message);
    } finally {
      input.disabled = false;
      vectorButton.disabled = false;
      saveButton.disabled = false;
      coverButton.disabled = doc.pages.length < 2;
      input.value = "";
    }
  };
  proof.onclick = async () => {
    const target = $("#proofView");
    proof.disabled = true;
    try {
      target.textContent = "Farbauszüge werden berechnet …";
      await showProof(target, page, printICC, getCurrent());
    } catch {
      target.textContent = "Farbvergleich nicht verfügbar.";
    } finally {
      proof.disabled = !printICC;
    }
  };
  for (const name of ["booklet", "jacket"])
    $("#" + name).onclick = () => {
      const options = apply();
      const icc = name === "jacket" && check.checked ? printICC : null;
      if (name === "jacket" && options.spineText.trim() && options.spine < 4) {
        toast("Für den Titel mindestens 4 mm Rückenbreite wählen.");
        return;
      }
      modal.close();
      runPress(
        { ...options, icc, format: name },
        doc.pages.map((_, i) => i),
        true,
      );
    };
}
async function showProof(target, i, icc, o) {
  const c = document.createElement("canvas"),
    scratch = c.cloneNode();
  const w = (c.width = scratch.width = 800),
    h = (c.height = scratch.height = Math.round((w * 297) / 210));
  const ctx = paintStrip(i, c, scratch, w, h, 0, { ...o, trimPreview: true });
  const svg = sheetVector(i, undefined, o);
  svg.setAttribute("width", w);
  svg.setAttribute("height", h);
  const { shift } = pressGeometry(o, i);
  svg.innerHTML = `<g transform="translate(${shift / mmUnit} 0)">${svg.innerHTML}</g><g transform="scale(${1 / mmUnit})">${folioSVG(o, i)}</g>`;
  const key = target.dataset.revision;
  await embedFonts(svg, new Set(doc.pages[i].items.flatMap(objectFonts)));
  const original = await decodeVector(svg);
  const mask = o.pureK && blackMask(svg);
  const print = c.cloneNode(),
    printContext = print.getContext("2d");
  printContext.drawImage(c, 0, 0);
  printContext.drawImage(mask ? await decodeVector(svg) : original, 0, 0);
  ctx.drawImage(original, 0, 0);
  const image = printContext.getImageData(0, 0, w, h);
  const plates = printPixels(
    image.data,
    icc,
    mask && (await maskCoverage(mask, svg, scratch)),
  );
  const result = icc.simulate(plates);
  function output(label, channel) {
    const canvas = c.cloneNode(),
      dest = canvas.getContext("2d");
    for (let j = 0, k = 0; j < plates.length; j += 4) {
      for (let n = 0; n < 3; n++)
        image.data[j + n] =
          channel == null ? result[k++] : 255 - plates[j + channel];
      image.data[j + 3] = 255;
    }
    dest.putImageData(image, 0, 0);
    canvas.setAttribute("aria-label", label);
    return canvas;
  }
  if (key !== target.dataset.revision || !target.isConnected) return;
  const caption = (text) => {
    const span = document.createElement("span");
    span.textContent = text;
    return span;
  };
  target.replaceChildren(
    c,
    output("Drucksimulation"),
    caption("Original"),
    caption("Drucksimulation"),
  );
  const controls = document.createElement("div");
  controls.className = "plates";
  const plate = output("Schwarz", 3);
  const names = ["Cyan", "Magenta", "Gelb", "Schwarz"];
  const view = document.createElement("div");
  view.className = "plateView";
  view.append(plate);
  for (const [j, label] of names.entries()) {
    const button = document.createElement("button");
    button.textContent = label;
    button.setAttribute("aria-pressed", j === 3);
    button.onclick = () => {
      for (const b of controls.children)
        b.setAttribute("aria-pressed", b === button);
      view.replaceChildren(output(label, j));
    };
    controls.append(button);
  }
  view.tabIndex = 0;
  view.setAttribute("role", "button");
  view.setAttribute("aria-label", "Farbauszug vergrößern oder verkleinern");
  view.onclick = () =>
    view.setAttribute("aria-pressed", view.classList.toggle("enlarged"));
  view.onkeydown = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      view.click();
    }
  };
  const hint = document.createElement("p");
  hint.textContent =
    "Dunkel bedeutet viel Farbe auf der gewählten Platte. Zum Vergrößern antippen.";
  target.append(controls, view, hint);
}

// Millimetre coordinates measured from the bottom left of the output sheet.
function printSheets(o, indices) {
  if (o.format === "booklet") {
    const pages = indices.slice();
    while (pages.length % 4) pages.push(null);
    const sheets = [],
      scale = 200 / 297;
    for (let n = 0; n < pages.length / 2; n++) {
      const pair = [pages[pages.length - 1 - n], pages[n]];
      if (n % 2) pair.reverse();
      sheets.push({
        w: 297,
        h: 210,
        edge: 0,
        extra: 0,
        marks: [],
        slots: pair.map((i, j) => ({
          i,
          scale,
          x: 148.5 + (j - 1) * 210 * scale,
          y: 5,
          shift: 0,
          zoom: 1,
        })),
      });
    }
    return sheets;
  }
  if (o.format === "jacket") {
    const g = pressGeometry(o, 0),
      more = 210 + o.spine;
    return [
      {
        ...g,
        w: g.w + more,
        marks: g.marks.map((line) =>
          line.map((v, k) => (k % 2 || v < g.w / 2 ? v : v + more)),
        ),
        slots: [indices.at(-1), indices[0]].map((i, j) => ({
          i,
          x: g.edge + more * j,
          y: g.edge,
          scale: 1,
          zoom: coverZoom(i, o),
          shift: 0,
          left: j === 0,
          right: j === 1,
        })),
      },
    ];
  }
  return indices.map((i) => {
    const g = pressGeometry(o, i);
    return {
      ...g,
      slots: [
        {
          i,
          x: g.edge,
          y: g.edge,
          scale: 1,
          zoom: coverZoom(i, o),
          shift: g.shift,
        },
      ],
    };
  });
}
function folio(o, i) {
  if (
    !o.numbers ||
    o.numbers === "off" ||
    i + 1 < o.from ||
    doc.pages[i].layout === 6 ||
    doc.pages[i].hideFolio ||
    o.format === "jacket"
  )
    return null;
  const right = (i % 2 === 0) !== (o.format !== "booklet" && o.left);
  const text = String(o.number + i + 1 - o.from);
  const size = ((o.folioSize || 10) * 25.4) / 72;
  const font = o.folioFont ?? 2;
  const half = (fxFonts.get(font)?.getAdvanceWidth(text, size) || 0) / 2;
  const inset = Math.max(o.folioInset || 15, half + 1);
  const x = o.numbers === "center" ? 105 : right ? 210 - inset : inset;
  const gap = o.folioGap || 7,
    y = o.folioTop ? gap : 297 - gap;
  const white =
    o.folioInk === "auto"
      ? darkUnderNumber(i, o, x, y)
      : o.folioInk === "white";
  return { x, y, text, font, size, white };
}
function darkUnderNumber(i, o, x, y) {
  const c = document.createElement("canvas"),
    scratch = c.cloneNode();
  c.width = scratch.width = 210;
  c.height = scratch.height = 5;
  const preview = o.format === "booklet" ? { ...o, binding: 0, bleed: 0 } : o;
  const ctx = paintStrip(i, c, scratch, 210, 297, Math.round(y) - 2, {
    ...preview,
    trimPreview: true,
  });
  const data = ctx.getImageData(clamp(Math.round(x) - 3, 0, 203), 0, 7, 5).data;
  let brightness = 0;
  for (let j = 0; j < data.length; j += 4)
    brightness += data[j] * 0.299 + data[j + 1] * 0.587 + data[j + 2] * 0.114;
  return brightness < 35 * 145;
}
function typePath(text, size, face = 2) {
  const font = fxFonts.get(face);
  if (!font) throw Error("Schrift für den Aufdruck fehlt.");
  if (Array.from(text).some((ch) => !hasMappedGlyph(font, ch)))
    throw Error("Rückentitel enthält nicht unterstützte Zeichen.");
  const width = font.getAdvanceWidth(text, size);
  return font.getPath(text, -width / 2, size * 0.34, size).toPathData(4);
}
function folioSVG(o, i) {
  const n = folio(o, i);
  return n
    ? `<path d="${typePath(n.text, n.size, n.font)}" transform="translate(${n.x} ${n.y})" fill="${n.white ? "#ffffff" : "#000000"}" stroke="${n.white ? "#000000" : "#ffffff"}" stroke-width=".34" paint-order="stroke"/>`
    : "";
}
function pdfComponents(color, icc) {
  const rgb = new Uint8Array(
    color
      .slice(1)
      .match(/../g)
      .map((s) => parseInt(s, 16)),
  );
  return Array.from(icc ? icc.convert(rgb) : rgb, (n) =>
    (n / 255).toFixed(5),
  ).join(" ");
}
function pdfColor(color, icc) {
  return pdfComponents(color, icc) + (icc ? " k" : " rg");
}
function pdfLabel(
  o,
  text,
  size,
  x,
  y,
  pt,
  rotate = false,
  white = false,
  face = 2,
) {
  const scale = pt(1);
  const matrix = rotate ? `0 -${scale} -${scale} 0` : `${scale} 0 0 -${scale}`;
  const ink = o.icc
    ? white
      ? "0 0 0 0 k"
      : "0 0 0 1 k"
    : white
      ? "1 g"
      : "0 g";
  const path = pdfPath(typePath(text, size, face));
  const outline = o.icc
    ? white
      ? "0 0 0 1 K"
      : "0 0 0 0 K"
    : white
      ? "0 G"
      : "1 G";
  return `q ${matrix} ${pt(x)} ${pt(y)} cm ${ink} ${rotate ? "" : outline + " .34 w 1 j " + path + "S"} ${path} f Q\n`;
}
function pdfExtras(o, s, pt) {
  let content = "";
  if (o.format === "jacket" && o.spine) {
    const start = s.edge + 210;
    content += `q ${pdfColor(o.spineColor, o.icc)} ${pt(start)} ${pt(s.extra)} ${pt(o.spine)} ${pt(s.h - 2 * s.extra)} re f Q\n`;
    if (o.spineText.trim()) {
      const width = fxFonts.get(2).getAdvanceWidth(o.spineText, 1);
      const size = Math.min(4, o.spine * 0.56, 275 / width);
      content += pdfLabel(
        o,
        o.spineText,
        size,
        start + o.spine / 2,
        s.h / 2,
        pt,
        true,
        spineInk(o) === "#ffffff",
      );
    }
  }
  for (const slot of s.slots) {
    if (slot.i == null) continue;
    const n = folio(o, slot.i);
    if (n)
      content += pdfLabel(
        o,
        n.text,
        n.size * slot.scale,
        slot.x + n.x * slot.scale,
        slot.y + (297 - n.y) * slot.scale,
        pt,
        false,
        n.white,
        n.font,
      );
  }
  return content;
}
// PDF/X-4 (PDF 1.6), CMYK artwork and optional vector paths, one embedded output intent.
// Keep all variable-length UTF-8 data inside byte-counted streams.
function pdfXHeader(icc, object) {
  const iso = new Date().toISOString().slice(0, 19) + "Z";
  const stamp = iso.replace(/[-T:]/g, "");
  const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  const profile =
    icc.name.replace(/[^A-Za-z0-9 ._-]/g, " ").slice(0, 120) || "CMYK";
  const producer = "Stromschlag Comic Studio",
    title = "Comic";
  const xml = `<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:pdfxid="http://www.npes.org/pdfx/ns/id/" xmlns:pdf="http://ns.adobe.com/pdf/1.3/" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:dc="http://purl.org/dc/elements/1.1/" pdfxid:GTS_PDFXVersion="PDF/X-4" pdf:Trapped="False" pdf:Producer="${producer}" xmp:CreateDate="${iso}" xmp:ModifyDate="${iso}" xmp:MetadataDate="${iso}" dc:format="application/pdf"><dc:title><rdf:Alt><rdf:li xml:lang="x-default">${title}</rdf:li></rdf:Alt></dc:title></rdf:Description></rdf:RDF></x:xmpmeta>
<?xpacket end="w"?>`;
  object(
    1,
    "/Type /Catalog /Pages 2 0 R /OutputIntents [3 0 R] /Metadata 5 0 R",
  );
  object(
    3,
    `/Type /OutputIntent /S /GTS_PDFX /OutputConditionIdentifier (Custom) /OutputCondition (${profile}) /Info (${profile}) /DestOutputProfile 4 0 R`,
  );
  object(4, "/N 4", new Blob([icc.bytes]));
  object(5, "/Type /Metadata /Subtype /XML", new Blob([xml]));
  object(
    6,
    `/Title (${title}) /Producer (${producer}) /Trapped /False /GTS_PDFXVersion (PDF/X-4) /CreationDate (D:${stamp}) /ModDate (D:${stamp})`,
  );
  return ` /Info 6 0 R /ID [<${id}> <${id}>]`;
}
