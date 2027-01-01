// The standalone HTML has no script URL or update service.
if (document.currentScript.src && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    watchStudioUpdates().catch(() => {
      // The editor also works when offline or registration is blocked.
    });
  });
}

async function watchStudioUpdates() {
  const registration = await navigator.serviceWorker.register("./sw.js", {
    updateViaCache: "none",
  });
  let dismissed;
  function notify() {
    const next = registration.waiting;
    if (
      !next ||
      !navigator.serviceWorker.controller ||
      next === dismissed ||
      document.getElementById("web-update-notice")
    )
      return;
    const notice = document.createElement("div");
    notice.id = "web-update-notice";
    notice.setAttribute("role", "status");
    const text = document.createElement("p");
    text.textContent =
      "Eine neue Version von STROMSCHLAG Comic Studio ist bereit. Du kannst weiterarbeiten. Nach dem Schließen aller Comic-Studio-Tabs wird sie beim nächsten Start verwendet. Deine lokal gesicherten Projekte bleiben erhalten.";
    const warning = document.createElement("p");
    warning.className = "save-warning";
    warning.textContent =
      "Sichere deine Änderungen vor dem Schließen als .comic-Datei.";
    const later = document.createElement("button");
    later.type = "button";
    later.textContent = "Später";
    later.onclick = () => {
      dismissed = registration.waiting;
      notice.remove();
    };
    notice.append(text, warning, later);
    document.body.append(notice);
  }
  function observe() {
    registration.installing?.addEventListener("statechange", notify);
    notify();
  }
  registration.addEventListener("updatefound", observe);
  observe();

  // A drawing session can last hours without a navigation.
  const interval = 15 * 60 * 1000;
  let lastCheck = Date.now();
  function check() {
    if (document.hidden || Date.now() - lastCheck < interval) return;
    lastCheck = Date.now();
    registration.update().catch(() => {});
  }
  setInterval(check, interval);
  document.addEventListener("visibilitychange", check);
  window.addEventListener("online", check);
}
