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
  const simulate = (data) =>
    cms.cmsDoTransform(reverse, convert(data), data.length / 3);
  simulate(new Uint8Array([0, 0, 0]));
  return { name, bytes, convert, simulate };
}
function productionOptions(p) {
  return {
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
 <label>Erste Nummer<input type="number" id="folioStart" min="1" max="9999" value="${o.number}"></label></div>
 <p>Für die PDF-Ausgabe und den Browserdruck. Cover bleiben ohne Zahl. Unten 7 mm Platz lassen.</p>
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
 <button class="wide border" id="softProof">Farbvergleich · aktuelle Seite</button>
 <div id="proofView"></div>
 <p>Relativ farbmetrisch mit Tiefenkompensation. Simulation ohne Papierweiß. Die CMYK-Ausgabe enthält auch Schrift als Bild. Vor Druck extern auf PDF/X-4 prüfen. Broschüre, Browserdruck und Vektor-PDF bleiben RGB.</p></details>`;
}
function getProduction() {
  return productionOptions({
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
  const key = o.spine + "|" + o.spineText + "|" + o.spineColor;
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
    paintStrip(i, c, scratch, 420, 594, 0);
    side.append(c, sheetVector(i));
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
  $("#production").ontoggle = () => jacketPreview(getCurrent());
  const getCurrent = () => ({
    ...o,
    ...getProduction(),
    bleed: +$("#press-bleed").value,
  });
  const check = $("#useICC"),
    info = $("#iccInfo"),
    proof = $("#softProof"),
    input = $("#iccInput"),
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
      saveButton.disabled = false;
      coverButton.disabled = doc.pages.length < 2;
      input.value = "";
    }
  };
  proof.onclick = async () => {
    const target = $("#proofView");
    proof.disabled = true;
    try {
      await showProof(target, page, printICC);
    } catch {
      target.textContent = "Farbvergleich nicht verfügbar.";
    } finally {
      proof.disabled = false;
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
async function showProof(target, i, icc) {
  const c = document.createElement("canvas"),
    scratch = document.createElement("canvas");
  c.width = scratch.width = 600;
  c.height = scratch.height = 849;
  const ctx = paintStrip(i, c, scratch, 600, 849, 0),
    svg = sheetVector(i);
  svg.setAttribute("width", 600);
  svg.setAttribute("height", 849);
  await embedFonts(svg, new Set(doc.pages[i].items.flatMap(objectFonts)));
  ctx.drawImage(await decodeVector(svg), 0, 0);
  const proof = c.cloneNode(),
    image = ctx.getImageData(0, 0, 600, 849),
    data = image.data;
  const rgb = new Uint8Array((data.length / 4) * 3);
  for (let j = 0, k = 0; j < data.length; j += 4) {
    rgb[k++] = data[j];
    rgb[k++] = data[j + 1];
    rgb[k++] = data[j + 2];
  }
  const result = icc.simulate(rgb);
  for (let j = 0, k = 0; j < data.length; j += 4) {
    data[j] = result[k++];
    data[j + 1] = result[k++];
    data[j + 2] = result[k++];
  }
  proof.getContext("2d").putImageData(image, 0, 0);
  target.replaceChildren(c, proof, "Original", "Drucksimulation");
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
    o.format === "jacket"
  )
    return null;
  const right = (i % 2 === 0) !== (o.format !== "booklet" && o.left);
  return {
    text: String(o.number + i + 1 - o.from),
    x: o.numbers === "center" ? 105 : right ? 195 : 15,
  };
}
function typePath(text, size) {
  const font = fxFonts.get(2);
  if (!font || Array.from(text).some((ch) => !hasMappedGlyph(font, ch)))
    throw Error("Rückentitel enthält nicht unterstützte Zeichen.");
  const width = font.getAdvanceWidth(text, size);
  return font.getPath(text, -width / 2, size * 0.34, size).toPathData(4);
}
function folioSVG(o, i) {
  const n = folio(o, i);
  return n
    ? `<path d="${typePath(n.text, 3.5)}" transform="translate(${n.x} 290)" fill="black" stroke="white" stroke-width=".34" paint-order="stroke"/>`
    : "";
}
function pdfColor(color, icc) {
  const rgb = new Uint8Array(
    color
      .slice(1)
      .match(/../g)
      .map((s) => parseInt(s, 16)),
  );
  return (
    Array.from(icc ? icc.convert(rgb) : rgb, (n) => (n / 255).toFixed(5)).join(
      " ",
    ) + (icc ? " k" : " rg")
  );
}
function pdfLabel(o, text, size, x, y, pt, rotate = false, white = false) {
  const scale = pt(1);
  const matrix = rotate ? `0 -${scale} -${scale} 0` : `${scale} 0 0 -${scale}`;
  const ink = o.icc
    ? white
      ? "0 0 0 0 k"
      : "0 0 0 1 k"
    : white
      ? "1 g"
      : "0 g";
  const path = pdfPath(typePath(text, size));
  return `q ${matrix} ${pt(x)} ${pt(y)} cm ${ink} ${rotate ? "" : (o.icc ? "0 0 0 0 K" : "1 G") + " .34 w 1 j " + path + "S"} ${path} f Q\n`;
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
        3.5 * slot.scale,
        slot.x + n.x * slot.scale,
        slot.y + 7 * slot.scale,
        pt,
      );
  }
  return content;
}
// PDF/X-4 (PDF 1.6), flattened CMYK artwork, one embedded output intent.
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
