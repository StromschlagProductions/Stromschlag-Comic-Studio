// Panel-local effects are parameter sets, so changing the panel size or output
// resolution never stretches a bitmap. The two tracks can be combined.
const artTracks = {
  tone: ["Punkte", "Schraffur", "Kreuz"],
  lines: ["Tempo", "Fokus", "Explosion"],
};
const artLimits = {
  kind: [0, 2],
  opacity: [1, 100],
  angle: [-180, 180],
  x: [0, 1],
  y: [0, 1],
  step: [5, 40],
  weight: [5, 100],
  fade: [0, 3],
  amount: [8, 220],
  width: [1, 24],
  length: [10, 100],
  clear: [0, 80],
  seed: [0, 65535],
};
function validArt(p) {
  return Object.keys(artTracks).every((key) => {
    const a = p[key];
    if (a == null) return true;
    const keys =
      key === "tone"
        ? ["step", "weight", "fade"]
        : ["amount", "width", "length", "clear", "seed"];
    return (
      /^#[0-9a-f]{6}$/i.test(a.color) &&
      typeof a.behind === "boolean" &&
      typeof a.hidden === "boolean" &&
      ["kind", "opacity", "angle", "x", "y", ...keys].every((k) => {
        const [min, max] = artLimits[k];
        return (
          Number.isFinite(a[k]) &&
          a[k] >= min &&
          a[k] <= max &&
          (k === "x" || k === "y" || Number.isInteger(a[k]))
        );
      })
    );
  });
}
function newArt(key, kind) {
  const common = {
    kind,
    hidden: false,
    behind: false,
    x: 0.5,
    y: 0.5,
    color: "#151421",
  };
  return key === "tone"
    ? { ...common, angle: 45, opacity: 65, step: 12, weight: 55, fade: 0 }
    : {
        ...common,
        angle: 0,
        opacity: 90,
        amount: kind === 2 ? 36 : kind ? 110 : 52,
        width: kind === 2 ? 14 : 4,
        length: 85,
        clear: 23,
        seed: 1,
      };
}
function paintArt(c, r, key, a) {
  if (!a || a.hidden) return;
  c.save();
  c.translate(r[0], r[1]);
  c.globalAlpha *= a.opacity / 100;
  c.fillStyle = c.strokeStyle = a.color;
  if (key === "tone") paintTone(c, r[2], r[3], a);
  else paintActionLines(c, r[2], r[3], a);
  c.restore();
}
function paintTone(c, w, h, a) {
  const angle = (a.angle * Math.PI) / 180,
    cos = Math.cos(angle),
    sin = Math.sin(angle);
  const half = (Math.abs(w * cos) + Math.abs(h * sin)) / 2 + a.step,
    high = (Math.abs(w * sin) + Math.abs(h * cos)) / 2 + a.step;
  const scale = Math.min(w, h) / 2;
  const strength = (x, y) => {
    if (!a.fade) return 1;
    if (a.fade === 1)
      return clamp(
        0.5 +
          ((x - w * a.x) * cos) / (2 * half) +
          ((y - h * a.y) * sin) / (2 * half),
        0,
        1,
      );
    const v = clamp(Math.hypot(x - w * a.x, y - h * a.y) / scale, 0, 1);
    return a.fade === 2 ? v : 1 - v;
  };
  // One path for each family of marks to avoid dark seams between stamps.
  c.beginPath();
  if (a.kind === 0) {
    const radius = (a.step * a.weight) / 200;
    for (let j = -Math.ceil(high / a.step); j <= high / a.step; j++) {
      for (let i = -Math.ceil(half / a.step); i <= half / a.step; i++) {
        const x = w / 2 + (i * cos - j * sin) * a.step,
          y = h / 2 + (i * sin + j * cos) * a.step;
        if (x < -radius || x > w + radius || y < -radius || y > h + radius)
          continue;
        const size = radius * strength(x, y);
        if (size < 0.04) continue;
        c.moveTo(x + size, y);
        c.arc(x, y, size, 0, 2 * Math.PI);
      }
    }
  } else {
    function hatch(dx, dy, span, extent) {
      const n = a.fade ? Math.ceil((2 * span) / 5) : 1;
      for (let j = -Math.ceil(extent / a.step); j <= extent / a.step; j++) {
        for (const side of [1, -1]) {
          for (let m = 0; m <= n; m++) {
            const t = side * span * ((2 * m) / n - 1);
            const x = w / 2 + t * dx - j * a.step * dy,
              y = h / 2 + t * dy + j * a.step * dx;
            const offset = ((side * a.step * a.weight) / 440) * strength(x, y);
            if (m === 0 && side === 1)
              c.moveTo(x - offset * dy, y + offset * dx);
            else c.lineTo(x - offset * dy, y + offset * dx);
          }
        }
        c.closePath();
      }
    }
    hatch(cos, sin, half, high);
    if (a.kind === 2) hatch(-sin, cos, high, half);
  }
  c.fill();
}
function paintActionLines(c, w, h, a) {
  // Seeded irregularity keeps strokes fixed while editing, in thumbnails,
  // and across separately rendered PDF strips.
  let state = a.seed + 1;
  function random() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  }
  const x = w * a.x,
    y = h * a.y,
    angle = (a.angle * Math.PI) / 180;
  const radius = (Math.min(w, h) * a.clear) / 100;
  const dx = Math.cos(angle),
    dy = Math.sin(angle);
  const span = Math.abs(dx) * w + Math.abs(dy) * h;
  const across = Math.abs(dy) * w + Math.abs(dx) * h;
  c.beginPath();
  for (let i = 0; i < a.amount; i++) {
    const t = (i + random() * 0.83) / a.amount;
    const thick = (a.width * (0.25 + random() * 0.75)) / 2;
    const len = (a.length * (0.5 + 0.5 * random())) / 100;
    if (!a.kind) {
      // Parallel streaks with tapered ends and a circular opening around the subject.
      const offset = (t - 0.5) * across;
      const u = w / 2 - dy * offset,
        v = h / 2 + dx * offset;
      const d = Math.abs((x - u) * dy - (y - v) * dx);
      const end =
        d < radius
          ? (x - u) * dx + (y - v) * dy - Math.sqrt(radius * radius - d * d)
          : Infinity;
      const start = span * (random() * (1 - len) - 0.5);
      const stop = Math.min(end, start + span * len);
      if (stop <= start) continue;
      const mid = start + (stop - start) * 0.35;
      c.moveTo(u + start * dx, v + start * dy);
      c.lineTo(u + mid * dx - dy * thick, v + mid * dy + dx * thick);
      c.lineTo(u + stop * dx, v + stop * dy);
      c.lineTo(u + mid * dx + dy * thick, v + mid * dy - dx * thick);
    } else {
      const theta = t * 2 * Math.PI + angle,
        ux = Math.cos(theta),
        uy = Math.sin(theta);
      const edge = Math.min(
        (ux > 0 ? w - x : x) / Math.abs(ux || 1e-8),
        (uy > 0 ? h - y : y) / Math.abs(uy || 1e-8),
      );
      if (edge <= radius) continue;
      const burst = a.kind === 2;
      const sharp = burst
        ? radius + (edge - radius) * len
        : radius + (edge - radius) * (1 - len) ** 2;
      const base = burst ? radius : edge + thick;
      const broad = burst
        ? Math.min(
            thick,
            (Math.PI * Math.max(1, radius, sharp * 0.18)) / a.amount,
          )
        : thick;
      c.moveTo(x + sharp * ux, y + sharp * uy);
      c.lineTo(x + base * ux - uy * broad, y + base * uy + ux * broad);
      c.lineTo(x + base * ux + uy * broad, y + base * uy - ux * broad);
    }
    c.closePath();
  }
  c.fill();
}

const artMode = "Panel-Effekte";
let artTrack = "tone";
function artButton() {
  return wide("tool:" + artMode, "burst", "Raster & Aktionslinien");
}
function panelArtUI(p) {
  const a = p[artTrack];
  const gallery = Object.entries(artTracks)
    .map(
      ([key, names]) =>
        '<div class="artTiles">' +
        names
          .map((name, i) => {
            const picked = p[key]?.kind === i;
            return (
              '<button data-act="artPick:' +
              key +
              i +
              '" class="border ' +
              (picked && p[key].hidden ? "muted " : "") +
              (picked ? (key === artTrack ? "on" : "artUsed") : "") +
              '" aria-pressed="' +
              picked +
              '"><canvas width="160" height="74" aria-hidden="true"></canvas>' +
              name +
              "</button>"
            );
          })
          .join("") +
        "</div>",
    )
    .join("");
  const body = group(
    row(
      '<label for="artPanel">Panel</label><select id="artPanel">' +
        rects()
          .map(
            (_, i) =>
              '<option value="' +
              i +
              '" ' +
              (i === pi ? "selected" : "") +
              ">" +
              (i + 1) +
              "</option>",
          )
          .join("") +
        "</select>",
    ) +
      gallery +
      "<p>Pro Panel kannst du ein Raster und einen Linieneffekt kombinieren.</p>",
  );
  if (!a) return body;
  function slider(label, key, unit = "") {
    return range(label, "art_" + key, a[key], ...artLimits[key], unit);
  }
  const tone = artTrack === "tone";
  const focus = !tone || a.fade;
  return (
    body +
    group(
      row(
        "<strong>" +
          artTracks[artTrack][a.kind] +
          "</strong>" +
          btn(
            "artHide",
            "eye",
            "",
            a.hidden ? "border muted" : "border",
            a.hidden ? "Einblenden" : "Ausblenden",
          ) +
          btn("artRemove", "trash-2", "", "border", "Effekt entfernen"),
      ) +
        (focus
          ? "<p>Tippe oder ziehe im Panel, um " +
            (tone ? "den Verlauf" : "den Mittelpunkt") +
            " zu verschieben.</p>"
          : "") +
        (tone
          ? choice("Verlauf", "art_fade", a.fade, [
              "Gleichmäßig",
              "Linear",
              "Mitte frei",
              "Nach außen heller",
            ]) +
            slider("Abstand", "step", " px") +
            slider(a.kind ? "Strichstärke" : "Punktgröße", "weight", " %")
          : slider("Freie Mitte", "clear", " %") +
            slider("Anzahl", "amount") +
            slider("Strichstärke", "width", " px") +
            slider("Länge", "length", " %")) +
        slider("Winkel", "angle", "°") +
        row(
          color("Farbe", "art_color", a.color) +
            btn("artInvert", null, "Schwarz / Weiß", "border"),
        ) +
        slider("Deckkraft", "opacity", " %") +
        '<label class="artBehind"><input type="checkbox" data-key="art_behind" ' +
        (a.behind ? "checked" : "") +
        "> Hinter das Bild legen</label>" +
        (a.behind
          ? "<p>Hinter dem Bild ist der Effekt nur an transparenten und freien Stellen sichtbar.</p>"
          : "") +
        (focus
          ? row(
              btn("artCenter", null, "Zentrieren", "border") +
                (tone ? "" : btn("artMix", null, "Neu mischen", "border")),
            )
          : ""),
    )
  );
}
function paintArtTiles() {
  document.querySelectorAll(".artTiles canvas").forEach((el, i) => {
    const c = el.getContext("2d");
    c.fillStyle = "#f2e7d0";
    c.fillRect(0, 0, 160, 74);
    c.scale(0.32, 0.32);
    const key = i < 3 ? "tone" : "lines";
    const a = newArt(key, i % 3);
    a.step = 22;
    a.opacity = 100;
    if (i === 3) {
      a.angle = -12;
      a.amount = 32;
      a.width = 7;
    }
    paintArt(c, [0, 0, 500, 232], key, a);
  });
}
function artAction(action, v, p) {
  if (
    ![
      "artPick",
      "artHide",
      "artRemove",
      "artInvert",
      "artCenter",
      "artMix",
    ].includes(action)
  )
    return false;
  if (action === "artPick") {
    artTrack = v.slice(0, -1);
    const kind = +v.slice(-1);
    if (p[artTrack]?.kind !== kind) {
      save();
      p[artTrack] = newArt(artTrack, kind);
    }
  } else {
    const a = p[artTrack];
    save();
    if (action === "artHide") a.hidden = !a.hidden;
    if (action === "artRemove") delete p[artTrack];
    if (action === "artInvert")
      a.color = a.color === "#ffffff" ? "#000000" : "#ffffff";
    if (action === "artCenter") a.x = a.y = 0.5;
    if (action === "artMix") a.seed = (a.seed + 1) % 65536;
  }
  ui();
  persist();
  return true;
}
// Pointer and slider events can arrive faster than the screen refreshes.
let artFrame;
function queueArtDraw() {
  if (artFrame) return;
  artFrame = requestAnimationFrame(() => {
    artFrame = 0;
    if (mode === artMode) draw();
  });
}
function artInput(el, key) {
  const a = active()[artTrack];
  if (editing !== el) {
    save();
    editing = el;
  }
  a[key] =
    el.type === "color"
      ? el.value
      : el.type === "checkbox"
        ? el.checked
        : +el.value;
  if (el.type === "range")
    el.previousElementSibling.querySelector("output").textContent =
      el.value + el.dataset.unit;
  if (key === "fade" || key === "behind") panelUI();
  queueArtDraw();
  persist();
}
function selectArtPanel(i) {
  pi = i;
  const p = active();
  if (!p[artTrack] && (p.tone || p.lines))
    artTrack = p.lines ? "lines" : "tone";
  ui();
}
function setArtCenter(x, y) {
  const [left, top, w, h] = rects()[pi],
    a = active()[artTrack];
  a.x = clamp((x - left) / w, 0, 1);
  a.y = clamp((y - top) / h, 0, 1);
  queueArtDraw();
}
function artPointer(i, x, y, start) {
  if (i < 0) return;
  if (i !== pi) return selectArtPanel(i);
  const a = active()[artTrack];
  if (!a || a.hidden || (artTrack === "tone" && !a.fade)) return;
  save();
  start("artCenter", { saved: true });
  setArtCenter(x, y);
}
