// The first three kinds produce artwork. Other cards stay in the plan.
const storyKinds = [
  "Dialog",
  "Caption",
  "Soundeffekt",
  "Handlung",
  "Spielanweisung",
  "Atmosphäre",
  "Musik",
  "Übergang",
  "Notiz",
  "Szene",
  "Regiehinweis",
];
function isSceneCaption(c) {
  return c.kind === 1 && c.id === c.sceneId;
}
function cardLabel(c) {
  return isSceneCaption(c) ? "Szene · Caption" : storyKinds[c.kind];
}
const storyStates = [
  "Geplant",
  "Skizziert",
  "Illustration fehlt",
  "Lettering offen",
  "Fertig",
];
const planFields = {
  summary: "Bildbeschreibung",
  camera: "Perspektive",
  characters: "Figuren",
  notes: "Notizen",
};
function validPlan(p) {
  return (
    p == null ||
    (Number.isInteger(p.status) &&
      p.status >= 0 &&
      p.status < storyStates.length &&
      Object.keys(planFields).every(
        (k) => p[k] == null || typeof p[k] === "string",
      ) &&
      Array.isArray(p.refs) &&
      p.refs.every((id) => typeof id === "string"))
  );
}
function storyDocumentId(source, format) {
  const id = format === "stromscript" && JSON.parse(source).documentId;
  return typeof id === "string" ? id : "";
}
function storyDialog(title, body) {
  const box = document.createElement("dialog");
  box.className = "storyDialog";
  box.setAttribute("aria-label", title);
  box.innerHTML = `<div class="row"><h2>${title}</h2><button aria-label="Schließen">${icon("x")}</button></div>${body}`;
  box.querySelector("button").onclick = () => box.close();
  box.onclose = () => box.remove();
  document.body.append(box);
  box.showModal();
  return box;
}

function storyImport({ source, format }, done) {
  const incoming = readScript(source, format, true);
  const old = doc.script || [],
    sourceId = storyDocumentId(source, format);
  const prior = new Map(old.map((c) => [c.id, c]));
  const placed = new Map();
  for (const p of doc.pages)
    for (const b of p.items) {
      if (!b.cue) continue;
      if (!placed.has(b.cue)) placed.set(b.cue, []);
      placed.get(b.cue).push(b);
    }
  const different = !!(sourceId && doc.scriptId && doc.scriptId !== sourceId);
  const native = format === "stromscript";
  const changes = [],
    ids = new Set(incoming.map((c) => c.id));
  const equal = (a, b) =>
    a.text === b.text &&
    a.kind === b.kind &&
    a.scene === b.scene &&
    a.sceneId === b.sceneId &&
    a.roleId === b.roleId &&
    a.role === b.role;
  for (const c of incoming) {
    const was = prior.get(c.id);
    if (was && equal(was, c)) continue;
    if (!c.source && old.some((a) => equal(a, c))) continue;
    const items = placed.get(c.id) || [];
    const safe = items.filter(
      (b) =>
        was &&
        was.kind === c.kind &&
        c.kind < 3 &&
        b.text === was.text &&
        !b.locked &&
        !b.hidden &&
        !b.fx &&
        !b.marks?.length &&
        !b.glyphs?.length,
    );
    changes.push({ c, was, safe, protected: items.length - safe.length });
  }
  if (native && !different && incoming.some((c) => c.source))
    for (const was of old) {
      if (was.source && was.documentId === sourceId && !ids.has(was.id))
        changes.push({ was });
    }
  const caption = (c) =>
    [!isSceneCaption(c) && c.scene, c.role || cardLabel(c), c.text]
      .filter(Boolean)
      .join(" · ");
  const box = storyDialog(
    old.length ? "Skript abgleichen" : "Skript übernehmen",
    `
    <p>${different ? "Andere Projektkennung. Prüfe die Zuordnung vor der Übernahme." : native ? "Änderungen werden über die Absatz-IDs zugeordnet." : "Ohne Absatz-IDs werden neue Karten ergänzt."}
    Angepasste, geteilte, gesperrte und hervorgehobene Comictexte bleiben erhalten.</p>
    <p>Ausgewählte Karten und Notizen werden in der .comic-Datei gespeichert.</p>
    <div class="row"><strong id="changeCount"></strong><button id="markAll">Alle</button><button id="markNone">Keine</button></div>
    <div id="storyChanges">${
      changes
        .map(
          ({ c, was, safe, protected: guard }) => `
      <label><input type="checkbox" ${c && c.kind !== 8 && !different ? "checked" : ""}>
      <span><b>${!c ? "Entfallen · Karte entfernen, Texte behalten" : was ? "Geändert" : "Neu"}</b>
      ${was ? `<small>${esc(caption(was))}</small>` : ""}
      ${c ? esc(caption(c)) : ""}
      ${guard ? `<em>${guard} eigene Textfassung(en) bleiben erhalten</em>` : ""}
      ${safe?.length ? `<small>${safe.length} Platzierung(en) aktualisierbar</small>` : ""}</span></label>`,
        )
        .join("") || "<p>Keine Textänderungen gefunden.</p>"
    }</div>
    ${changes.some((x) => x.safe?.length) ? '<label><input id="updateLetters" type="checkbox" checked>Unveränderte Texte auf den Seiten aktualisieren</label>' : ""}
    <button class="yellow wide" id="acceptScript">Auswahl übernehmen</button>`,
  );
  const checks = [...box.querySelectorAll("#storyChanges input")];
  const apply = box.querySelector("#acceptScript");
  function summary() {
    const n = checks.filter((c) => c.checked).length;
    box.querySelector("#changeCount").textContent =
      n + " von " + checks.length + " ausgewählt";
    apply.disabled = !n;
  }
  for (const id of ["markAll", "markNone"])
    box.querySelector("#" + id).onclick = () => {
      for (const input of checks) input.checked = id === "markAll";
      summary();
    };
  box.onchange = summary;
  summary();
  apply.onclick = () => {
    save();
    const merged = new Map(prior);
    changes.forEach(({ c, was, safe }, i) => {
      if (!checks[i].checked) return;
      if (c) {
        merged.set(c.id, c);
        if (box.querySelector("#updateLetters")?.checked)
          for (const b of safe) b.text = c.text;
      } else {
        merged.delete(was.id);
        detachStoryCard(was.id);
      }
    });
    // Keep the comic's scene order. Append additions to their own scene.
    const scenes = new Map();
    for (const card of merged.values()) {
      const key = card.sceneId || card.scene;
      if (!scenes.has(key)) scenes.set(key, []);
      // Projects from 0.9.12 may already have the dialogue but no scene card.
      if (isSceneCaption(card)) scenes.get(key).unshift(card);
      else scenes.get(key).push(card);
    }
    doc.script = [...scenes.values()].flat();
    if (sourceId) doc.scriptId = sourceId;
    box.close();
    done();
  };
}

function detachStoryCard(id) {
  for (const p of doc.pages) {
    for (const q of p.panels)
      if (q.plan) q.plan.refs = q.plan.refs.filter((key) => key !== id);
    for (const b of p.items)
      if (b.cue === id) {
        delete b.cue;
        delete b.roleStyle;
      }
  }
}
