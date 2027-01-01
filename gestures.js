// Route fingers inside the workspace only. Mouse and pen keep their native pointer path.
function installGestures(view) {
  view.addEventListener(
    "touchstart",
    (e) => {
      if (e.cancelable && !inline.contains(e.target)) e.preventDefault();
    },
    { passive: false },
  );
  const touches = new Map(),
    paper = $("#paper");
  let base = null,
    preview = null,
    action = null,
    frame = 0,
    navigating = false;

  // Normalize wheel notches and accumulate fine trackpad deltas before rounding.
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let scrollFrame = 0,
    scrollTarget = 0,
    scrollTime = 0;
  function glide(now) {
    const delta = scrollTarget - view.scrollTop;
    const step = 1 - Math.exp(-Math.max(1, now - scrollTime) / 40);
    scrollTime = now;
    const before = view.scrollTop;
    view.scrollTop += delta * step;
    if (Math.abs(delta) < 1 || view.scrollTop === before) {
      view.scrollTop = scrollTarget;
      scrollFrame = 0;
    } else scrollFrame = requestAnimationFrame(glide);
  }
  function stopScroll() {
    cancelAnimationFrame(scrollFrame);
    scrollFrame = 0;
  }
  let wheelZoom = 0,
    wheelFrame = 0,
    previousFrame,
    wheelStart,
    lastZoom,
    wheelX,
    wheelY,
    anchor,
    lastWheel = 0;
  function animateWheel(now) {
    wheelFrame = 0;
    if (drag || touches.size || lastZoom !== zoom) {
      anchor = null;
      drawVectors();
      return;
    }
    // Keep moving even when wheel events arrive on every animation frame.
    const elapsed = Math.max(0, now - previousFrame);
    const remaining = Math.max(1, wheelStart + 150 - previousFrame);
    const progress = Math.min(1, elapsed / remaining);
    const eased = 1 - (1 - progress) ** 3;
    const next =
      progress === 1
        ? Math.round(wheelZoom)
        : zoom * (wheelZoom / zoom) ** eased;
    zoomAt(next, wheelX, wheelY, anchor, progress < 1);
    lastZoom = zoom;
    previousFrame = now;
    if (progress < 1) wheelFrame = requestAnimationFrame(animateWheel);
  }
  function stopWheel() {
    anchor = null;
    if (!wheelFrame) return;
    cancelAnimationFrame(wheelFrame);
    wheelFrame = 0;
    zoomAt(Math.round(zoom), wheelX, wheelY);
  }
  document.addEventListener("pointerdown", stopWheel, true);
  document.addEventListener("pointerdown", stopScroll, true);
  window.addEventListener("blur", stopWheel);
  view.addEventListener(
    "wheel",
    (e) => {
      if (!e.ctrlKey || !e.deltaY) {
        stopWheel();
        // Leave small trackpad deltas, text editing and horizontal scrolling native.
        const delta = e.deltaY * (e.deltaMode === 1 ? 40 : 1);
        if (
          !e.cancelable ||
          e.deltaMode === 2 ||
          Math.abs(delta) < 80 ||
          e.deltaX ||
          e.shiftKey ||
          e.metaKey ||
          e.altKey ||
          inline.contains(e.target) ||
          drag ||
          touches.size ||
          reducedMotion.matches ||
          view.scrollHeight <= view.clientHeight
        ) {
          stopScroll();
          return;
        }
        e.preventDefault();
        if (!scrollFrame || (scrollTarget - view.scrollTop) * delta < 0)
          scrollTarget = view.scrollTop;
        scrollTarget = clamp(
          scrollTarget + delta,
          0,
          view.scrollHeight - view.clientHeight,
        );
        if (!scrollFrame) {
          scrollTime = performance.now() - 8;
          scrollFrame = requestAnimationFrame(glide);
        }
        return;
      }
      stopScroll();
      e.preventDefault();
      if (touches.size || drag) return;
      const unit = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? 120 : 1;
      const ticks = clamp((e.deltaY * unit) / 120, -4, 4);
      if (Math.round(wheelZoom) !== zoom && !wheelFrame) wheelZoom = zoom;
      wheelZoom = clamp(
        wheelZoom * 1.25 ** -ticks,
        zoomSteps[0],
        zoomSteps.at(-1),
      );
      // A centered page cannot scroll yet. Retain the original target until it can.
      if (
        !anchor ||
        e.clientX !== wheelX ||
        e.clientY !== wheelY ||
        e.timeStamp - lastWheel > 500
      )
        anchor = zoomAnchor(e.clientX, e.clientY);
      lastWheel = e.timeStamp;
      wheelX = e.clientX;
      wheelY = e.clientY;
      lastZoom = zoom;
      wheelStart = performance.now() - (reducedMotion.matches ? 160 : 0);
      if (!wheelFrame) {
        previousFrame = wheelStart;
        wheelFrame = requestAnimationFrame(animateWheel);
      }
    },
    { passive: false },
  );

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
      rect: r,
      viewport: view.getBoundingClientRect(),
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
    // Keep layout and scroll offsets fixed while both fingers are moving.
    const next = clamp(
        (base.zoom * c.span) / base.span,
        zoomSteps[0],
        zoomSteps.at(-1),
      ),
      scale = next / base.zoom,
      { rect, viewport } = base;
    function offset(point, fraction, size, start, available) {
      const length = size * scale;
      return length <= available
        ? start + (available - length) / 2
        : clamp(point - fraction * length, start + available - length, start);
    }
    const left = offset(
        c.x,
        base.fx,
        rect.width,
        viewport.left,
        viewport.width,
      ),
      top = offset(c.y, base.fy, rect.height, viewport.top, viewport.height);
    if (!preview) paper.classList.add("pinching");
    preview = { next, left, top };
    paper.style.transform = `translate3d(${left - rect.left}px,${top - rect.top}px,0) scale(${scale})`;
  }
  function commitPreview() {
    if (!preview) return;
    zoom = Math.round(preview.next);
    paper.classList.remove("pinching");
    paper.style.removeProperty("transform");
    sizePaper();
    const r = canvas.getBoundingClientRect();
    view.scrollBy(r.left - preview.left, r.top - preview.top);
    preview = null;
  }
  function flush() {
    if (frame) {
      cancelAnimationFrame(frame);
      position();
    }
    commitPreview();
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
      ({ pi, selected, moreSelected, pickMany, mode } = action);
      if (drag?.path) releaseInkPath(drag);
      clearPanelPreview(drag);
      drag?.cropPreview?.remove();
      drag = null;
      ui();
      persist();
    }
    action = null;
  }
  let holdTimer;
  function stopHold() {
    clearTimeout(holdTimer);
  }
  function holdContext(e) {
    stopHold();
    if (
      !["Auswahl", "Bilder"].includes(mode) ||
      formatSource ||
      masking ||
      !inline.hidden
    )
      return;
    holdTimer = setTimeout(() => {
      if (touches.size !== 1 || action?.down !== e || action.started || drag)
        return;
      action = null;
      openObjectMenu(e);
    }, 550);
  }
  const modifiers = new Set();
  const corner = (e) =>
    e.target === canvas &&
    textGrip(item(), boxes[selected], ...point(e))?.kind === "resize";
  function clear() {
    stopHold();
    modifiers.clear();
    heldTextFinger = false;
    cancelAnimationFrame(frame);
    frame = 0;
    commitPreview();
    if (action?.started) cancelEdit();
    touches.clear();
    base = action = null;
    navigating = false;
  }
  function beginEdit() {
    stopHold();
    action.started = true;
    canvas.onpointerdown(action.down);
    if (drag?.textTransform) drag.secondFinger = !!modifiers.size;
  }
  view.addEventListener(
    "pointerdown",
    (e) => {
      stopHold();
      if (e.pointerType !== "touch") {
        if (touches.size === 1 && corner(e) && !action?.started) {
          modifiers.add(touches.keys().next().value);
          heldTextFinger = true;
          touches.clear();
          action = null;
          navigating = false;
        } else if (touches.size) clear();
        return;
      }
      // Reserve a second contact only while grabbing a text handle.
      if (
        (drag?.textTransform && drag.kind === "resize") ||
        (!action?.started && action && corner(action.down))
      ) {
        e.stopPropagation();
        view.setPointerCapture(e.pointerId);
        modifiers.add(e.pointerId);
        if (drag) drag.secondFinger = true;
        return;
      }
      if (!action?.started && touches.size === 1 && corner(e)) {
        modifiers.add(touches.keys().next().value);
        heldTextFinger = true;
        touches.clear();
        action = null;
        navigating = false;
      }
      // An extra palm contact must not move the page under a pen stroke.
      if (drag && !touches.has(drag.id)) {
        e.stopPropagation();
        e.preventDefault();
        return;
      }
      if (inline.contains(e.target) && !touches.size) return;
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
            moreSelected: moreSelected.slice(),
            pickMany,
            mode,
            past: past.slice(),
            future,
          };
        if (!navigating) holdContext(e);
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
    stopHold();
    if (modifiers.delete(e.pointerId)) {
      heldTextFinger = !!modifiers.size;
      if (drag?.textTransform) drag.secondFinger = !!modifiers.size;
      e.stopPropagation();
      return;
    }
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
