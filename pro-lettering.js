// Presentation-only helpers. Measure the selected face at the actual dialogue size.
const faceFeatures = new WeakMap();
function previewTags(i, cut = previewCut) {
  const f = facesOf(customFonts[i - 6]).find((f) => f.slot === cut);
  if (!f) return [];
  if (!faceFeatures.has(f)) faceFeatures.set(f, readTags(f.src));
  return faceFeatures.get(f);
}
// Single-glyph PDF paths cannot reproduce automatic substitutions.
function requiresShaping(b) {
  const settings = profile(b.font).features || {};
  if (Object.entries(settings).some(([tag, value]) => tag !== "kern" && value))
    return true;
  return (
    b.font >= 6 &&
    previewTags(b.font, cutIndex(b)).some(
      (tag) =>
        ["liga", "clig", "calt", "rlig"].includes(tag) &&
        settings[tag] !== false,
    )
  );
}
function proofFace(i) {
  // The bundled Comic Neue file already has a bold italic design.
  if (i === 0) return "Mitgelieferter Schnitt · Fett kursiv";
  if (i < 3) return "Mitgelieferter Schnitt · Normal";
  if (i < 6) return "Systemschrift · " + cutNames[previewCut];
  return facesOf(customFonts[i - 6]).some((f) => f.slot === previewCut)
    ? cutNames[previewCut]
    : "Ersatz für " + cutNames[previewCut];
}
function featureProof() {
  const target = $("#featureProof");
  if (!target) return;
  const tags = previewTags(chosen);
  const sample = (sampleText.trim() || "Wirklich?").slice(0, 100);
  const { css } = typeStyle({
    font: chosen,
    size: 24,
    ...cutFlags(previewCut),
  });
  const off = tags
    .concat(["calt", "liga", "kern", "clig"])
    .filter((k) => /^[a-z0-9]{4}$/.test(k))
    .map((k) => "'" + k + "' 0")
    .join(",");
  target.innerHTML =
    "<small>" +
    esc(proofFace(chosen)) +
    " · " +
    (tags.length
      ? "Erkannt für diesen Schnitt: " + esc(tags.join(", "))
      : "Keine auslesbare Merkmalliste") +
    "</small>" +
    ["Ohne Varianten", "Mit Profil"]
      .map(
        (label, i) =>
          "<div><small>" +
          label +
          '</small><div style="' +
          esc(
            css + (i ? "" : ";font-kerning:none;font-feature-settings:" + off),
          ) +
          '">' +
          esc(sample) +
          "<br>AV · TT MM II LL FF · fi fl</div></div>",
      )
      .join("");
}
// A4 sheets use exactly the same design units and CSS as the editor.
function typeSheets() {
  const ids = comparison.size
    ? [...comparison].filter((i) => fonts[i] != null)
    : [chosen];
  const text = (sampleText.trim() || "Wir müssen hier raus!")
    .replace(/\s+/g, " ")
    .slice(0, 120);
  const out = [];
  for (let i = 0; i < ids.length; i += 5) {
    let s =
      '<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 1000 ' +
      H +
      '" fill="#151515" font-family="sans-serif" font-size="16"><rect width="100%" height="100%" fill="white"/><text x="54" y="70" font-size="27" font-weight="bold">Dialogprobe · ' +
      esc(cutNames[previewCut]) +
      '</text><text x="54" y="103">Schriftprofil aktiv · Größen in Punkt · Zeilenabstand in Prozent</text>';
    ids.slice(i, i + 5).forEach((font, j) => {
      const y = 151 + j * 233;
      s +=
        '<text x="54" y="' +
        y +
        '" font-size="20" font-weight="bold">' +
        esc(fonts[font].slice(0, 40)) +
        '</text><text x="946" y="' +
        y +
        '" text-anchor="end">' +
        esc(proofFace(font)) +
        "</text>";
      [7, 8, 9, 10, 11].forEach((points, c) => {
        const x = 54 + c * 180;
        s +=
          '<text x="' + x + '" y="' + (y + 28) + '">' + points + " pt</text>";
        for (const [row, leading] of [100, 120].entries()) {
          const b = {
            ...base,
            font,
            size: points / pt,
            leading,
            ...cutFlags(previewCut),
            text,
            width: 152,
            shape: 4,
            x: 0,
            y: 0,
          };
          const r = measure(b);
          const v = y + 40 + row * 88;
          s +=
            '<svg x="' +
            x +
            '" y="' +
            v +
            '" style="width:168px;height:85px" overflow="hidden"><text font-size="12" fill="#666" y="12">' +
            leading +
            ' %</text><g style="' +
            esc(r.css) +
            '">' +
            r.lines
              .slice(0, 2)
              .map(
                (t, k) =>
                  '<text x="0" y="' +
                  (16 + r.size + k * r.lh) +
                  '">' +
                  esc(t) +
                  "</text>",
              )
              .join("") +
            "</g></svg>";
        }
      });
    });
    s +=
      '<path stroke="#151515" stroke-width="2" d="M54 1335v12m0 -6h' +
      50 / mmUnit +
      'v-6m0 6v6"/><text x="310" y="1346">50 mm · DIN A4 · Bei 100 % ohne Seitenanpassung drucken</text></svg>';
    out.push('<div class="typeSheet">' + s + "</div>");
  }
  return out.join("");
}
function openTypeProof() {
  const dlg = document.createElement("dialog");
  dlg.className = "typeProof";
  dlg.innerHTML =
    '<div class="proofTop"><strong>A4-Schriftprobe</strong><button class="yellow">Drucken / PDF</button><button class="border">Zurück</button></div><p>Die Häkchen in der Bibliothek wählen die Vergleichsschriften. Ohne Häkchen wird der aktuelle Font verwendet. Pro Feld siehst du die ersten beiden Zeilen.</p><div class="proofSheets"></div>';
  document.body.append(dlg);
  dlg.querySelector(".proofSheets").innerHTML = typeSheets();
  dlg.onclose = () => dlg.remove();
  dlg.querySelector(".border").onclick = () => dlg.close();
  dlg.querySelector(".yellow").onclick = async () => {
    await document.fonts.ready;
    if (!dlg.open) return;
    const root = dlg.querySelector(".proofSheets").cloneNode(true);
    root.id = "print";
    root.className = "";
    document.body.append(root);
    const cleanup = () => {
      root.remove();
      window.removeEventListener("afterprint", cleanup);
      dlg.removeEventListener("close", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    dlg.addEventListener("close", cleanup);
    window.print();
  };
  dlg.showModal();
}
function dialogueChoices(b) {
  const seen = new Set(),
    variants = [];
  const options = [
    b.width,
    ...Array.from({ length: 44 }, (_, i) => 70 + i * 17),
  ];
  for (const width of options) {
    const copy = {
      ...b,
      x: 0,
      y: 0,
      tailMode: 2,
      width,
      lettering: true,
      minW: 0,
      minH: 0,
      sideFrame: 0,
      fixedFrame: 0,
    };
    const r = measure(copy),
      key = r.lines.join("\n");
    if (seen.has(key)) continue;
    seen.add(key);
    variants.push({ width, r, copy });
  }
  const closest = variants
    .slice(0, 1)
    .concat(
      variants
        .slice(1)
        .sort(
          (a, c) => Math.abs(a.width - b.width) - Math.abs(c.width - b.width),
        )
        .slice(0, 5),
    )
    .sort((a, c) => a.width - c.width);
  const margin = Math.max(6, b.outline * (b.doubleLine ? 2.5 : 1));
  const factor = b.erupt
    ? 1.45
    : b.shape === 3
      ? 1.27
      : b.shape === 2 || b.edgeStyle
        ? 1.14
        : 1.02;
  const frame = (w, h) => {
    const x = (w * factor) / 2 + margin,
      y = (h * factor) / 2 + margin;
    return [-x, -y, x * 2, y * 2].join(" ");
  };
  const shared = frame(
    Math.max(...closest.map(({ r }) => r.w)),
    Math.max(...closest.map(({ r }) => r.h)),
  );
  const cards = closest
    .map(({ copy, r }, i) => {
      const hint = letteringAdvice(copy, r)[0];
      return (
        '<button class="border" data-wrap="' +
        i +
        '"><svg viewBox="' +
        frame(r.w, r.h) +
        '">' +
        letterSVG(copy, null, true, r) +
        "</svg><span>" +
        r.lines.length +
        (r.lines.length === 1 ? " Zeile" : " Zeilen") +
        " · " +
        Math.round(r.w * mmUnit) +
        " mm</span>" +
        (hint ? "<small>" + esc(hint) + "</small>" : "") +
        "</button>"
      );
    })
    .join("");
  dialog(
    "Umbruch wählen",
    '<p>Schriftgröße und feste Zeilenwechsel bleiben erhalten. Wähle eine Blase zum Übernehmen.</p><label class="stackScale"><input type="checkbox"> Alle Blasen im gleichen Maßstab zeigen</label><div class="stackChoices">' +
      cards +
      "</div>",
  );
  modal.querySelector(".stackScale input").onchange = (e) => {
    for (const el of modal.querySelectorAll("[data-wrap]")) {
      const { r } = closest[+el.dataset.wrap];
      el.querySelector("svg").setAttribute(
        "viewBox",
        e.target.checked ? shared : frame(r.w, r.h),
      );
    }
  };
  for (const el of modal.querySelectorAll("[data-wrap]"))
    el.onclick = () => {
      save();
      Object.assign(b, {
        width: closest[+el.dataset.wrap].width,
        lettering: true,
      });
      for (const key of ["minW", "minH", "fixedFrame", "sideFrame"])
        delete b[key];
      modal.close();
      snapDock(b);
      ui();
    };
}
let clipSequence = 0;
function clippedLetter(html, d) {
  const id = "letterClip" + ++clipSequence;
  return (
    '<g><defs><clipPath id="' +
    id +
    '"><path clip-rule="evenodd" d="' +
    d +
    '"/></clipPath></defs><g clip-path="url(#' +
    id +
    ')">' +
    html +
    "</g></g>"
  );
}
function maskSound(b, svg) {
  if (!b.cover) return svg;
  for (const poly of b.cover)
    svg = clippedLetter(
      svg,
      "M-5000 -5000H6000V6500H-5000Z M" + poly.join("L") + "Z",
    );
  return svg;
}
function validCover(v) {
  return (
    Array.isArray(v) &&
    v.every(
      (p) =>
        Array.isArray(p) &&
        p.length >= 3 &&
        p.every(
          (q) => Array.isArray(q) && q.length === 2 && q.every(Number.isFinite),
        ),
    )
  );
}
let masking = null;
function maskControls(b) {
  return (
    '<p class="wordTip">Ecken skalieren proportional. Zweiter Finger oder Umschalt streckt frei. Außen drehen, seitlich strecken.</p>' +
    row(
      btn("pro:reset", null, "Skalierung 100 %", "border") +
        btn("pro:upright", null, "0°", "border"),
    ) +
    wide(
      "pro:cover",
      null,
      masking === b ? "Abbrechen · Esc" : "Vordergrund nachzeichnen",
      masking === b ? "yellow" : "border",
    ) +
    (masking === b
      ? "<p>Umfahre den Teil des Bildes, der den Schriftzug verdecken soll. Loslassen schließt die Fläche.</p>"
      : "") +
    (b.cover?.length ? wide("pro:uncover", null, "Letzte Abdeckung lösen") : "")
  );
}
function coverOverlay() {
  if (drag?.kind !== "cover") return "";
  return (
    '<polygon points="' +
    drag.points.join(" ") +
    '" fill="#f3c06b44" stroke="#f3c06b" stroke-width="2" stroke-dasharray="6 4" vector-effect="non-scaling-stroke"/>'
  );
}
function finishCover(d, b, commit) {
  if (commit && b && d.points.length >= 3) {
    save();
    (b.cover ??= []).push(d.points);
  }
  masking = null;
  ui();
}
// Anchors are stored with the balloon. The visible edge coincides with the panel border.
function dockRect(b) {
  const r = rects()[b.anchorPanel];
  return r && !r.poly ? r : null;
}
function snapDock(b) {
  if (!b.dock || b.shape >= 4) return;
  const frame = dockRect(b);
  if (!frame) return;
  const [x, y, w, h] = frame,
    r = measure(b);
  const edge = pg().frameWidth / 2 || 0;
  const cut = Math.min(
    Math.max(0, (r.h - r.lines.length * r.lh) / 2 - 3),
    r.h * 0.23,
  );
  const side = Math.min(Math.max(0, (r.w - r.tw) / 2 - 4), r.w * 0.16);
  if (b.dock === 1) b.y = y + edge + r.h / 2 - cut;
  if (b.dock === 2) b.x = x + w - edge - r.w / 2 + side;
  if (b.dock === 3) b.y = y + h - edge - r.h / 2 + cut;
  if (b.dock === 4) b.x = x + edge + r.w / 2 - side;
  if (b.dock % 2)
    b.x = clamp(b.x, x + Math.min(w, r.w) / 2, x + w - Math.min(w, r.w) / 2);
  else b.y = clamp(b.y, y + Math.min(h, r.h) / 2, y + h - Math.min(h, r.h) / 2);
}
function realignDocks() {
  for (const b of pg().items)
    if (!b.locked) {
      if (b.dock) snapDock(b);
      if (b.tailMode === 5) offPanel(b);
    }
}
function clipDock(b, svg) {
  const r = b.dock && dockRect(b);
  if (!r) return svg;
  let [x, y, w, h] = r;
  const gap = (pg().frameWidth || 0) / 2;
  const a = [-3000, -3000, 4000, 5000];
  if (b.dock === 1) a[1] = y + gap;
  if (b.dock === 2) a[2] = x + w - gap;
  if (b.dock === 3) a[3] = y + h - gap;
  if (b.dock === 4) a[0] = x + gap;
  return clippedLetter(
    svg,
    "M" + a[0] + " " + a[1] + "H" + a[2] + "V" + a[3] + "H" + a[0] + "Z",
  );
}
function offPanel(b) {
  const i = hitPanel(b.x, b.y);
  if (i < 0) return;
  const pts = vertices(rects()[i]);
  let best = Infinity,
    tip;
  for (let j = 0; j < pts.length; j++) {
    const [x, y] = pts[j],
      [u, v] = pts[(j + 1) % pts.length],
      dx = u - x,
      dy = v - y;
    const t = clamp(
      ((b.tx - x) * dx + (b.ty - y) * dy) / (dx * dx + dy * dy || 1),
      0,
      1,
    );
    const a = x + t * dx,
      c = y + t * dy,
      d = Math.hypot(a - b.tx, c - b.ty);
    if (d < best) {
      best = d;
      tip = [a, c];
    }
  }
  if (tip) [b.tx, b.ty] = tip;
}
function tailWidth(b) {
  if (!b.autoTail) return b.tail;
  const { css } = typeStyle(b),
    key = "tail:" + css;
  if (!widths.has(key)) {
    probe.style.cssText =
      "position:fixed;visibility:hidden;white-space:pre;top:0;left:0;" +
      css +
      ";letter-spacing:0";
    probe.textContent = "O";
    widths.set(key, probe.getBoundingClientRect().width);
  }
  return clamp(widths.get(key) || b.tail, 4, 90);
}
function secondTail(b) {
  return { ...b, tx: b.tx2, ty: b.ty2, bend: 0, tailMode: 0 };
}
function extraTail(b, r) {
  const { ax, ay, nx, ny, control } = curve(b, r),
    w = tailWidth(b);
  const a = [ax, ay],
    z = [b.tx, b.ty];
  const p = ([x, y], k) => [x + nx * k * w, y + ny * k * w].join(" ");
  if (b.tailMode === 4) {
    const [u, v] = curveControls(b, r);
    return (
      '<path d="M' +
      p(a, 0.68) +
      "C" +
      p(u, 0.46) +
      " " +
      p(v, 0.2) +
      " " +
      p(z, 0) +
      "C" +
      p(v, -0.2) +
      " " +
      p(u, -0.46) +
      " " +
      p(a, -0.68) +
      'Z"/>'
    );
  }
  let html =
    '<path d="M' +
    p(a, 0.68) +
    "Q" +
    p(control, 0.24) +
    " " +
    p(z, 0) +
    "Q" +
    p(control, -0.24) +
    " " +
    p(a, -0.68) +
    'Z"/>';
  if (b.tailMode === 3) {
    const points = Array.from({ length: 16 }, (_, i) => {
      const a = (i * Math.PI) / 8,
        k = (i % 2 ? 0.54 : 1) * Math.max(11, w);
      return [b.tx + k * Math.cos(a), b.ty + k * Math.sin(a)];
    });
    html += '<polygon points="' + points.join(" ") + '"/>';
  }
  return html;
}
function curveControls(b, r) {
  const { ax, ay, nx, ny } = curve(b, r);
  return [1 / 3, 2 / 3].map((t, i) => {
    const offset = i ? (b.bend2 ?? -45) : b.bend;
    return [
      ax + (b.tx - ax) * t + nx * offset,
      ay + (b.ty - ay) * t + ny * offset,
    ];
  });
}
function tailGrips(b, r) {
  return b.tailMode === 4 ? curveControls(b, r) : [curve(b, r).mid];
}
function balloonTools(b) {
  const choiceButton = (id, label, on) =>
    btn("pro:" + id, null, label, on ? "on" : "border");
  return (
    '<details class="balloonPro"><summary>Blase &amp; Panelrand</summary>' +
    choice("Am Rahmen andocken", "dock", b.dock || 0, [
      "Frei",
      "Oben",
      "Rechts",
      "Unten",
      "Links",
    ]) +
    '<div class="inkChoices">' +
    choiceButton("double", "Doppelkontur", b.doubleLine) +
    choiceButton("erupt", "Ausbruch", b.erupt) +
    (b.shape !== 2
      ? choiceButton("two", "Zweite Spitze", Number.isFinite(b.tx2)) +
        choiceButton("off", "Stimme im Off", b.tailMode === 5)
      : "") +
    "</div><small>„Ausbruch“ hebt bei mehrzeiligem Text die letzte Zeile über den Blasenrand. Die Stimme im Off endet an der nächsten Panelkante.</small></details>"
  );
}
function proAction(v, b) {
  if (!b) return;
  if (v === "wrap") return dialogueChoices(b);
  if (v === "cover") {
    masking = masking === b ? null : b;
    panelUI();
    drawVectors();
    return;
  }
  save();
  if (v === "uncover") {
    b.cover?.pop();
    masking = null;
  }
  if (v === "reset") {
    delete b.stretchX;
    delete b.stretchY;
  }
  if (v === "upright") b.angle = 0;
  if (v === "double") b.doubleLine = b.doubleLine ? 0 : 1;
  if (v === "erupt") b.erupt = b.erupt ? 0 : 1;
  if (v === "two") {
    if (Number.isFinite(b.tx2)) {
      delete b.tx2;
      delete b.ty2;
    } else {
      b.tx2 = clamp(b.x + (b.tx >= b.x ? -100 : 100), 0, 1000);
      b.ty2 = b.ty;
      if (b.tailMode === 2) b.tailMode = 0;
    }
  }
  if (v === "off") {
    if (b.tailMode === 5) b.tailMode = 0;
    else {
      b.tailMode = 5;
      disconnectBalloon(b);
      offPanel(b);
    }
  }
  if (v === "autoTail") {
    if (b.autoTail) b.tail = tailWidth(b);
    b.autoTail = b.autoTail ? 0 : 1;
  }
  const opened = $(".balloonPro")?.open;
  panelUI();
  if (opened && $(".balloonPro")) $(".balloonPro").open = true;
  drawVectors();
  persist();
}
function liveLetterCheck() {
  const b = item(),
    r = boxes[selected];
  if (
    !b ||
    b.shape >= 4 ||
    !r ||
    !drag?.saved ||
    !["move", "resize", "tail", "tail2", "bend", "bend2"].includes(drag.kind)
  )
    return "";
  const obj = { b, r };
  const tails = (b, r) =>
    tailSegments(b, r).concat(
      Number.isFinite(b.tx2) ? tailSegments(secondTail(b), r) : [],
    );
  const issues = new Set();
  const frame = rects().find((f) => inPanel(f, b.x, b.y));
  if (
    frame &&
    !b.dock &&
    pg().frameWidth &&
    touchesFrame(obj, frame, pg().frameWidth)
  )
    issues.add("Panelrand");
  for (const [i, t] of pg().items.entries()) {
    if (
      b === t ||
      t.hidden ||
      t.shape >= 4 ||
      linked(t) === b ||
      linked(b) === t
    )
      continue;
    const other = boxes[i];
    if (tailCrosses(tails(b, r), tails(t, other)))
      issues.add("Schweife kreuzen sich");
    if (balloonGap(obj, { b: t, r: other }) < 5) issues.add("Blasen zu nah");
  }
  if (!issues.size) return "";
  const msg = [...issues].join(" · "),
    k = 1000 / canvas.getBoundingClientRect().width;
  const w = (msg.length * 7 + 18) * k;
  return (
    '<g data-letter-warning="" transform="translate(' +
    clamp(b.x - w / 2, 0, Math.max(0, 1000 - w)) +
    " " +
    (b.y - r.h / 2 > 32 * k ? b.y - r.h / 2 - 32 * k : b.y + r.h / 2 + 12 * k) +
    ") scale(" +
    k +
    ')"><rect width="' +
    w / k +
    '" height="22" rx="5" fill="#922e47"/><text x="8" y="15" font-size="12" fill="white">' +
    esc(msg) +
    "</text></g>"
  );
}
