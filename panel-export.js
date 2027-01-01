// Keep the image's layout rectangle for painting. A hand-edited polygon can
// occupy only part of that rectangle, so the export viewport is independent.
function panelCrop(i, r, { frame, lettering, transparent }) {
  const { frameWidth = 6, frameStyle = 0, frameColor = "#101014" } = pg();
  const weight = frame ? frameWidth : 0;
  const pad = weight * (frameStyle === 3 ? 0.82 : 0.5);
  const [x, y, w, h] = polygonBounds(vertices(r));
  const view = [x - pad, y - pad, w + 2 * pad, h + 2 * pad];
  const pixels = (n) =>
    Math.max(1, Math.round((((n * 210) / 1000) * 300) / 25.4));
  return {
    i,
    r,
    view,
    lettering,
    transparent,
    width: pixels(view[2]),
    height: pixels(view[3]),
    frame: frameSVG(r, frameStyle, weight, frameColor, i),
  };
}
function artworkTransform(ctx, [x, y, w, h], width, height) {
  ctx.setTransform(width / w, 0, 0, height / h, 0, 0);
  ctx.translate(-x, -y);
}
async function drawArtworkSVG(ctx, view, body, fonts, clip) {
  if (!body) return;
  const svg = $("#vector").cloneNode(false);
  svg.removeAttribute("id");
  svg.setAttribute("width", ctx.canvas.width);
  svg.setAttribute("height", ctx.canvas.height);
  svg.setAttribute("viewBox", view.join(" "));
  svg.setAttribute("preserveAspectRatio", "none");
  svg.innerHTML = body;
  if (fonts.length) await embedFonts(svg, fonts);
  const image = await decodeVector(svg);
  ctx.save();
  if (clip) clipPanel(ctx, clip);
  ctx.resetTransform();
  ctx.drawImage(image, 0, 0);
  ctx.restore();
}
async function renderPanel(index, crop, target, limit = Infinity) {
  const { i, r, view, width, height, transparent, lettering, frame } = crop;
  const scale = Math.min(1, limit / Math.max(width, height));
  const scratch = document.createElement("canvas");
  scratch.width = target.width = Math.max(1, Math.round(width * scale));
  scratch.height = target.height = Math.max(1, Math.round(height * scale));
  const ctx = target.getContext("2d");
  if (!transparent) {
    ctx.fillStyle = doc.pages[index].paperColor || "#fff";
    ctx.fillRect(0, 0, target.width, target.height);
  }
  artworkTransform(ctx, view, target.width, target.height);
  try {
    onSheet(index, () => drawPanel(r, i, true, ctx, scratch));
  } finally {
    scratch.width = 0;
  }
  await drawArtworkSVG(ctx, view, frame, []);
  if (lettering) {
    const items = doc.pages[index].items;
    const body = onSheet(
      index,
      () =>
        items.map(bridge).join("") +
        items.map((b, j) => svgItem(b, j, true)).join(""),
    );
    await drawArtworkSVG(
      ctx,
      view,
      body,
      [...new Set(items.filter((b) => !b.hidden).flatMap(objectFonts))],
      r,
    );
  }
}

function downloadArtwork(blob, filename) {
  const url = URL.createObjectURL(blob);
  download(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// PNG metadata and ZIP members both use standard CRC-32.
const artworkCRC = Uint32Array.from({ length: 256 }, (_, i) => {
  for (let n = 0; n < 8; n++) i = (i >>> 1) ^ (i & 1 ? 0xedb88320 : 0);
  return i;
});
function crc32(bytes) {
  let crc = -1;
  for (let i = 0; i < bytes.length; i++)
    crc = (crc >>> 8) ^ artworkCRC[(crc ^ bytes[i]) & 255];
  return (crc ^ -1) >>> 0;
}
// Canvas PNGs can be tagged 96 ppi. Supply the actual print size without
// resampling the pixels or recompressing any of the IDAT chunks.
async function png300(canvas) {
  const file = await new Promise((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (!file) throw Error("PNG");
  const chunk = new DataView(new ArrayBuffer(21));
  chunk.setUint32(0, 9);
  chunk.setUint32(4, 0x70485973); // pHYs
  chunk.setUint32(8, 11811);
  chunk.setUint32(12, 11811);
  chunk.setUint8(16, 1);
  chunk.setUint32(17, crc32(new Uint8Array(chunk.buffer, 4, 13)));
  const header = new DataView(await file.slice(0, 65536).arrayBuffer());
  let pos = 33,
    skip = 0;
  while (pos + 8 <= header.byteLength) {
    const type = header.getUint32(pos + 4);
    if (type === 0x49444154) break; // IDAT
    if (type === 0x70485973) {
      skip = 12 + header.getUint32(pos);
      break;
    }
    pos += 12 + header.getUint32(pos);
  }
  return new Blob([file.slice(0, pos), chunk, file.slice(pos + skip)], {
    type: "image/png",
  });
}

// Store already encoded files as ZIP members. Retain the blobs, never a set
// of full-resolution canvases. Use generated ASCII names inside the archive.
async function panelZip(files) {
  const parts = [],
    directory = [];
  const now = new Date();
  const date =
    ((now.getFullYear() - 1980) << 9) |
    ((now.getMonth() + 1) << 5) |
    now.getDate();
  const time =
    (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  let offset = 0;
  for (const { name, file } of files) {
    const filename = new TextEncoder().encode(name);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(10, time, true);
    local.setUint16(12, date, true);
    local.setUint32(14, crc32(new Uint8Array(await file.arrayBuffer())), true);
    local.setUint32(18, file.size, true);
    local.setUint32(22, file.size, true);
    local.setUint16(26, filename.length, true);
    parts.push(local, filename, file);
    const record = new DataView(new ArrayBuffer(46));
    record.setUint32(0, 0x02014b50, true);
    record.setUint16(4, 20, true);
    new Uint8Array(record.buffer, 6, 26).set(
      new Uint8Array(local.buffer, 4, 26),
    );
    record.setUint32(42, offset, true);
    directory.push(record, filename);
    offset += 30 + filename.length + file.size;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  const size = directory.reduce((sum, d) => sum + d.byteLength, 0);
  if (files.length >= 65535 || offset + size >= 0xffffffff)
    throw Error("ZIP zu groß");
  end.setUint32(12, size, true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...directory, end], { type: "application/zip" });
}

function panelExportDialog() {
  const index = page,
    frames = rects(),
    name = doc.name + "-" + (index + 1);
  let current = frames[pi] ? pi : 0,
    version = 0;
  dialog(
    "Panels exportieren",
    `<div id="panelExport">
    <div class="row"><strong>Seite ${index + 1} · 300 ppi</strong>
    <label ${frames.length === 1 ? "hidden" : ""}><input type="checkbox" id="panelAll">Alle als ZIP</label></div>
    <div id="panelTiles">${frames.map((_, i) => `<button data-panel="${i}" aria-label="Panel ${i + 1}"><span></span><b>Panel ${i + 1}</b><small></small></button>`).join("")}</div>
    <div id="panelOptions">
    <label><input id="panelLettering" type="checkbox" checked>Lettering</label>
    <label><input id="panelFrame" type="checkbox" checked>Rahmen</label>
    <label><input id="panelClear" type="checkbox">Transparenter Hintergrund</label>
    </div>
    <p>Lettering umfasst Sprechblasen, Captions, Text und Soundeffekte. Alles wird an der Panelkante beschnitten.</p>
    <div class="row"><button id="panelPNG" class="yellow">${icon("file-image")}PNG</button>
    <button id="panelPSD" class="border">${icon("layers")}PSD mit Ebenen</button></div>
    <div role="status"></div>
  </div>`,
  );
  const root = $("#panelExport"),
    all = $("#panelAll"),
    tiles = [...root.querySelectorAll("[data-panel]")],
    status = root.querySelector("[role=status]");
  const options = () => ({
    lettering: $("#panelLettering").checked,
    frame: $("#panelFrame").checked,
    transparent: $("#panelClear").checked,
  });
  const alive = () => modal.open && root.isConnected;
  function select() {
    tiles.forEach((tile, i) =>
      tile.setAttribute("aria-pressed", all.checked || current === i),
    );
    status.textContent = all.checked
      ? `${tiles.length} Dateien in einem ZIP-Archiv`
      : `Panel ${current + 1} ausgewählt`;
  }
  tiles.forEach(
    (tile, i) =>
      (tile.onclick = () => {
        current = i;
        all.checked = false;
        select();
      }),
  );
  async function preview() {
    const job = ++version,
      settings = options();
    for (const [i, tile] of tiles.entries()) {
      if (!alive() || job !== version) return;
      const crop = panelCrop(i, frames[i], settings),
        target = document.createElement("canvas");
      tile.querySelector("small").textContent =
        `${crop.width} × ${crop.height} px`;
      try {
        await renderPanel(index, crop, target, 360);
        if (!alive() || job !== version) return;
        tile.querySelector("span").replaceChildren(target);
      } catch {
        if (job === version)
          tile.querySelector("span").textContent = "Keine Vorschau";
      }
    }
  }
  root.onchange = (e) => {
    select();
    if (e.target !== all) preview();
  };
  select();
  preview();
  tiles[current].scrollIntoView({ block: "nearest" });
  async function savePanels(format) {
    const jobs = all.checked ? [...frames.keys()] : [current],
      settings = options(),
      files = [];
    const progress = document.createElement("p");
    root.inert = true;
    version++;
    status.replaceChildren(progress);
    status.scrollIntoView({ block: "nearest" });
    try {
      for (const i of jobs) {
        if (!alive()) return;
        const crop = panelCrop(i, frames[i], settings);
        progress.textContent = `Panel ${i + 1} wird erstellt …`;
        const filename =
          "Panel-" + String(i + 1).padStart(2, "0") + "." + format;
        let file;
        if (format === "psd") file = await makePSD(index, progress, crop);
        else {
          const target = document.createElement("canvas");
          try {
            await renderPanel(index, crop, target);
            file = await png300(target);
          } finally {
            target.width = 0;
          }
        }
        files.push({ name: filename, file });
      }
      if (!alive()) return;
      const zip = files.length > 1;
      progress.textContent = "Download wird vorbereitet …";
      const file = zip ? await panelZip(files) : files[0].file;
      if (!alive()) return;
      downloadArtwork(
        file,
        name + "-" + (zip ? "Panels-" + format + ".zip" : files[0].name),
      );
      modal.close();
    } catch (error) {
      if (!alive()) return;
      console.error(error);
      root.inert = false;
      status.textContent =
        "Export fehlgeschlagen. Versuche ein einzelnes Panel als PNG.";
      preview();
    }
  }
  $("#panelPNG").onclick = () => savePanels("png");
  $("#panelPSD").onclick = () => savePanels("psd");
}
