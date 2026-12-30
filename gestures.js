// Route fingers inside the workspace only. Mouse and pen keep their native pointer path.
function installGestures(view) {
  view.addEventListener(
    "touchstart",
    (e) => {
      if (e.cancelable && e.target !== inline) e.preventDefault();
    },
    { passive: false },
  );
  const touches = new Map();
  let base = null,
    action = null,
    frame = 0,
    navigating = false;

  function center() {
    const [a, b = a] = touches.values();
    return {
      x: (a.clientX + b.clientX) / 2,
      y: (a.clientY + b.clientY) / 2,
      span: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
    };
  }
  function rebase() {
    const c = center(),
      r = canvas.getBoundingClientRect();
    base = {
      ...c,
      zoom,
      fx: (c.x - r.left) / r.width,
      fy: (c.y - r.top) / r.height,
      left: view.scrollLeft,
      top: view.scrollTop,
    };
  }
  function position() {
    frame = 0;
    if (!base || !touches.size) return;
    const c = center();
    if (touches.size === 1 || base.span < 2) {
      view.scrollTo(base.left + base.x - c.x, base.top + base.y - c.y);
      if (touches.size > 1 && c.span >= 2) rebase();
      return;
    }
    zoom = clamp(Math.round((base.zoom * c.span) / base.span), 50, 350);
    sizePaper();
    const r = canvas.getBoundingClientRect();
    view.scrollBy(
      r.left + base.fx * r.width - c.x,
      r.top + base.fy * r.height - c.y,
    );
  }
  function flush() {
    if (frame) {
      cancelAnimationFrame(frame);
      position();
    }
  }
  function cancelEdit() {
    if (!action) return;
    if (action.started) {
      // A second finger can land after the first has already moved an object.
      if (past.at(-1) !== action.past.at(-1)) {
        doc = past.at(-1).doc;
        past = action.past;
        future = action.future;
      }
      ({ pi, selected, mode } = action);
      drag = null;
      ui();
      persist();
    }
    action = null;
  }
  function clear() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (action?.started) cancelEdit();
    touches.clear();
    base = action = null;
    navigating = false;
  }
  function beginEdit() {
    action.started = true;
    canvas.onpointerdown(action.down);
  }
  view.addEventListener(
    "pointerdown",
    (e) => {
      if (e.pointerType !== "touch") {
        if (touches.size) clear();
        return;
      }
      // An extra palm contact must not move the page under a pen stroke.
      if (drag && !touches.has(drag.id)) {
        e.stopPropagation();
        e.preventDefault();
        return;
      }
      if (e.target === inline && !touches.size) return;
      e.stopPropagation();
      flush();
      view.setPointerCapture(e.pointerId);
      touches.set(e.pointerId, e);
      if (touches.size === 2) {
        cancelEdit();
        navigating = true;
      } else if (touches.size === 1) {
        navigating =
          e.target !== canvas ||
          mode === "Hand" ||
          (pencilOnly && ["Zeichnen", "Radierer"].includes(mode));
        if (!navigating)
          action = {
            down: e,
            started: false,
            pi,
            selected,
            mode,
            past: past.slice(),
            future,
          };
      }
      if (navigating) rebase();
    },
    true,
  );
  view.addEventListener(
    "pointermove",
    (e) => {
      if (!touches.has(e.pointerId)) return;
      e.stopPropagation();
      touches.set(e.pointerId, e);
      if (navigating) {
        if (!frame) frame = requestAnimationFrame(position);
      } else if (action) {
        if (!action.started) {
          if (
            Math.hypot(
              e.clientX - action.down.clientX,
              e.clientY - action.down.clientY,
            ) < 3
          )
            return;
          beginEdit();
        }
        canvas.onpointermove(e);
      }
    },
    true,
  );
  function finish(e) {
    if (!touches.has(e.pointerId)) return;
    e.stopPropagation();
    flush();
    if (action) {
      if (!action.started && e.type === "pointerup") beginEdit();
      if (action.started) canvas.onpointerup(e);
      action = null;
    }
    touches.delete(e.pointerId);
    if (touches.size) rebase();
    else {
      if (navigating) drawVectors();
      base = null;
      navigating = false;
    }
  }
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
    view.addEventListener(type, finish, true);
  window.addEventListener("blur", clear);
}
