// The four buttons address the style-linked family (name ID 1). In particular,
// a condensed family can have the same typographic name (ID 16) as the normal one.
const cutNames = ["Normal", "Fett", "Kursiv", "Fett kursiv"];
const cutIndex = (b) => Number(!!b.bold) + 2 * Number(!!b.italic);
const cutFlags = (n) => ({ bold: !!(n & 1), italic: !!(n & 2) });
const cutStyle = (n) => ({
  weight: n & 1 ? "700" : "400",
  style: n & 2 ? "italic" : "normal",
});
// Avoid allocating a large intermediate array per cut in multi-family imports.
function sfntBytes(raw) {
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}
function fontInfo(filename, src) {
  const stem = filename.replace(/\.(otf|ttf|woff2?)$/i, "");
  const suffix = stem.match(
    /[ _-]+(regular|normal|roman|bold(?:[ _-]?(?:italic|oblique))?|italic|oblique)$/i,
  );
  let name = suffix ? stem.slice(0, suffix.index) : stem;
  let style = suffix?.[1] || "",
    flags = 0;
  try {
    const raw = atob(src.split(",")[1]);
    if (["OTTO", "true", "\x00\x01\x00\x00"].includes(raw.slice(0, 4))) {
      const bytes = sfntBytes(raw);
      const v = new DataView(bytes.buffer);
      const tables = new Map();
      for (let j = 0; j < v.getUint16(4); j++) {
        const a = 12 + 16 * j;
        tables.set(raw.slice(a, a + 4), v.getUint32(a + 8));
      }
      if (tables.has("head")) flags = v.getUint16(tables.get("head") + 44) & 3;
      const start = tables.get("name");
      if (start) {
        const strings = start + v.getUint16(start + 4);
        const names = new Map();
        for (let j = 0; j < v.getUint16(start + 2); j++) {
          const a = start + 6 + 12 * j,
            platform = v.getUint16(a),
            id = v.getUint16(a + 6);
          if (![1, 2, 16, 17].includes(id) || ![0, 3].includes(platform))
            continue;
          const rank = v.getUint16(a + 4) === 0x409 ? 2 : 1;
          if ((names.get(id)?.rank || 0) >= rank) continue;
          const off = strings + v.getUint16(a + 10),
            length = v.getUint16(a + 8);
          if (length > 512 || off + length > bytes.length) continue;
          const value = new TextDecoder("utf-16be")
            .decode(bytes.subarray(off, off + length))
            .replace(/[\x00-\x1f]/g, "")
            .trim();
          if (value) names.set(id, { rank, value });
        }
        name = names.get(1)?.value || names.get(16)?.value || name;
        style = names.get(2)?.value || names.get(17)?.value || style;
      }
    }
  } catch {
    /* The browser still validates the font before registration. */
  }
  if (/bold|fett/i.test(style)) flags |= 1;
  if (/italic|oblique|kursiv/i.test(style)) flags |= 2;
  return { name, slot: flags };
}
function facesOf(f) {
  return f ? [f, ...(f.extra || [])] : [];
}
// A file picker and the OS can report different MIME types for identical bytes.
function sameFontBytes(a, b) {
  if (a === b) return true;
  const x = a.indexOf(",") + 1,
    y = b.indexOf(",") + 1;
  return (
    x > 0 && y > 0 && a.length - x === b.length - y && a.slice(x) === b.slice(y)
  );
}
async function addFont(filename, src, options = {}) {
  if (
    typeof filename !== "string" ||
    typeof src !== "string" ||
    !/^data:[a-z0-9.+/-]*;base64,[a-z0-9+/=]+$/i.test(src)
  )
    throw Error();
  const batch = options.batch;
  const library = batch?.library ?? customFonts;
  const info =
    options.slot != null && options.name != null
      ? options
      : fontInfo(filename, src);
  const slot = options.slot ?? info.slot;
  if (!Number.isInteger(slot) || slot < 0 || slot > 3) throw Error();
  const name = options.name ?? info.name;
  let i = options.target;
  if (i == null && !options.separate) {
    const same = library.findIndex((f) =>
      facesOf(f).some((face) => sameFontBytes(face.src, src)),
    );
    if (same >= 0) return same + 6;
    const match = library.findIndex(
      (f) => f.name === name && !facesOf(f).some((face) => face.slot === slot),
    );
    if (match >= 0) i = match + 6;
  }
  i ??= 6 + library.length;
  const f = library[i - 6];
  if (facesOf(f).some((face) => face.slot === slot)) throw Error();
  const font = new FontFace(family(i), "url(" + src + ")", cutStyle(slot));
  await font.load();
  if (batch) batch.loaded.push(font);
  else document.fonts.add(font);
  const tags = readTags(src);
  if (f) {
    f.extra.push({ src, slot });
    f.tags = [...new Set([...f.tags, ...tags])].sort();
  } else {
    library.push({ name, src, slot, extra: [], tags });
    if (!batch) fonts.push(name);
  }
  if (!batch) widths.clear();
  return i;
}
// Restore old single-file entries independently so saved numeric IDs stay valid.
async function restoreFont(f, session = false, batch = null) {
  if (!Array.isArray(f.extra ?? []) || f.extra?.length > 3) throw Error();
  const faces = facesOf(f);
  if (!session) {
    const same = (batch?.library ?? customFonts).findIndex((existing) =>
      faces.every((a) =>
        facesOf(existing).some(
          (b) => sameFontBytes(a.src, b.src) && (a.slot ?? 0) === b.slot,
        ),
      ),
    );
    if (same >= 0) return same + 6;
  }
  const i = await addFont(f.name, f.src, {
    batch,
    separate: true,
    name: f.name,
    slot: f.slot ?? 0,
  });
  for (const a of f.extra || [])
    await addFont(f.name, a.src, { target: i, slot: a.slot, batch });
  return i;
}
function faceSummary(i, cut) {
  const faces = facesOf(customFonts[i - 6]);
  if (!faces.length) return "";
  const available = cutNames.filter((_, n) => faces.some((a) => a.slot === n));
  return (
    available.join(" · ") +
    (available.includes(cutNames[cut]) ? "" : " · Ersatz für " + cutNames[cut])
  );
}
