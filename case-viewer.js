(() => {
  if (!window.HTMLDialogElement?.prototype.showModal) return;

  const icons = {
    expand: "M9 4H4v5 M15 4h5v5 M20 15v5h-5 M4 15v5h5",
    close: "M5 5l14 14 M19 5L5 19",
    prev: "M20 12H4 M11 5l-7 7 7 7",
    next: "M4 12h16 M13 5l7 7-7 7",
    minus: "M5 12h14",
    plus: "M5 12h14 M12 5v14",
    play: "M6 4l13 8-13 8Z",
    stop: "M5 5h14v14H5Z",
  };
  function icon(name) {
    return '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="' + icons[name] + '"/></svg>';
  }
  function button(name, label) {
    return '<button type="button" class="viewer-' + name + '" aria-label="' + label + '" title="' + label + '">' + icon(name) + '</button>';
  }

  const dialog = document.createElement("dialog");
  dialog.className = "case-viewer";
  dialog.setAttribute("aria-label", "Просмотр скриншотов");
  dialog.innerHTML =
    '<div class="viewer-header"><span class="viewer-title"></span><span class="viewer-count"></span>' +
      button("close", "Закрыть (Esc)") + '</div>' +
    '<div class="viewer-stage"></div>' +
    '<p class="viewer-caption" role="status"></p>' +
    button("prev", "Предыдущий скриншот (←)") +
    '<div class="viewer-tools">' + button("play", "Воспроизвести анимацию") +
      button("minus", "Уменьшить") +
      '<button class="viewer-reset" type="button" title="По размеру окна" aria-label="По размеру окна">100%</button>' +
      button("plus", "Увеличить") + '</div>' +
    button("next", "Следующий скриншот (→)");
  document.body.append(dialog);

  const get = name => dialog.querySelector(".viewer-" + name);
  get("title").textContent = document.querySelector("#case-title").textContent;
  const stage = get("stage");
  const play = get("play");
  const swipeMotion = window.matchMedia("(width <= 720px) and (prefers-reduced-motion: no-preference)");
  const slides = [];
  let index = 0;
  let opener, art, image, sequence, playing;
  let width, height, scale = 1, x = 0, y = 0;
  const pointers = new Map();

  // Collect static sources before the inline player starts. Reuse repeated cover shots.
  for (const source of document.querySelectorAll(".case-cover img, .case-shot-plate img")) {
    const figure = source.closest("figure");
    const plate = source.closest(".case-shot-plate") ||
      source.closest(".case-device, .case-phone-screen, .case-cover");
    const src = source.getAttribute("src");
    const caption = figure.querySelector("figcaption > span")?.textContent ||
      figure.closest(".case-chapter")?.querySelector("h3").textContent || source.alt;
    // Keep the chapter order when a cover also occurs later in the story.
    const duplicate = slides.findIndex(item => item.src === src);
    const slide = duplicate < 0 ? { src } : slides.splice(duplicate, 1)[0];
    slides.push(slide);
    Object.assign(slide, { source, caption });
    const link = plate.querySelector(".case-diagram-preview");
    const trigger = link || document.createElement("button");
    if (!link) {
      trigger.type = "button";
      trigger.className = "shot-open";
      trigger.innerHTML = icon("expand");
      plate.append(trigger);
    }
    trigger.setAttribute("aria-label", "Увеличить — " + caption);
    trigger.setAttribute("aria-haspopup", "dialog");
    trigger.addEventListener("click", event => {
      if (link && (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) return;
      event.preventDefault();
      opener = trigger;
      dialog.showModal();
      show(slides.indexOf(slide));
    });
  }

  const clamp = (n, limit) => Math.max(-limit, Math.min(n, limit));
  const maxZoom = 6;
  function paint() {
    const limitX = Math.max(0, (art.offsetWidth * scale - stage.clientWidth) / 2);
    const limitY = Math.max(0, (art.offsetHeight * scale - stage.clientHeight) / 2);
    x = clamp(x, limitX);
    y = clamp(y, limitY);
    art.style.transform = "translate(" + x + "px," + y + "px) scale(" + scale + ")";
    stage.classList.toggle("is-zoomed", scale > 1);
    get("reset").textContent = Math.round(scale * 100) + "%";
    const minus = get("minus");
    const plus = get("plus");
    if ((scale === 1 && document.activeElement === minus) ||
        (scale === maxZoom && document.activeElement === plus)) get("reset").focus();
    minus.disabled = scale === 1;
    plus.disabled = scale === maxZoom;
  }

  function fit() {
    if (!dialog.open || !art) return;
    const inset = Math.min(48, stage.clientWidth * .08, stage.clientHeight * .1);
    const ratio = Math.min((stage.clientWidth - inset) / width, (stage.clientHeight - inset) / height);
    art.style.width = width * ratio + "px";
    art.style.aspectRatio = width + " / " + height;
    paint();
  }

  // Keep the content beneath the pointer (or the midpoint of two fingers) stationary.
  function zoom(value, anchor = { x: 0, y: 0 }, target = anchor) {
    const next = Math.max(1, Math.min(maxZoom, value));
    x = target.x - (anchor.x - x) * next / scale;
    y = target.y - (anchor.y - y) * next / scale;
    scale = next;
    paint();
  }

  function playback(active) {
    playing = active;
    play.innerHTML = icon(active ? "stop" : "play");
    play.title = active ? "Остановить анимацию" : "Воспроизвести анимацию";
    play.setAttribute("aria-label", play.title);
    if (sequence) {
      sequence(active);
      if (!active) {
        height = Number(image.getAttribute("height"));
        fit();
      }
    } else if (image.dataset.animation) {
      image.src = active ? image.dataset.animation : slides[index].src;
    }
  }

  function animateSwipe(previous, direction) {
    const distance = stage.clientWidth * direction;
    const position = offset => `calc(-50% + ${offset}px) -50%`;
    const timing = { duration: 260, easing: "cubic-bezier(.22, .61, .36, 1)" };
    previous.inert = true;
    previous.animate({ translate: ["-50% -50%", position(-distance)] }, timing).onfinish = () => previous.remove();
    art.animate({ translate: [position(distance), "-50% -50%"] }, timing);
  }

  function show(next, swipeDirection = 0) {
    const previous = swipeDirection ? art : null;
    lastTap = null;
    pointers.clear();
    sequence?.(false);
    sequence = null;
    index = (next + slides.length) % slides.length;
    const { source, src, caption } = slides[index];
    width = Number(source.getAttribute("width"));
    height = Number(source.getAttribute("height"));
    scale = 1;
    x = y = 0;
    art = document.createElement("div");
    art.className = "viewer-art";
    if (source.closest(".case-device, .case-phone-screen")) art.classList.add("is-phone");
    image = source.cloneNode(false);
    // Zoom always uses the original, regardless of the inline preview size.
    image.removeAttribute("srcset");
    image.removeAttribute("sizes");
    image.hidden = false;
    image.draggable = false;
    image.loading = "eager";
    image.src = src;
    art.append(image);
    if (previous) stage.replaceChildren(previous, art);
    else stage.replaceChildren(art);
    get("count").textContent = String(index + 1).padStart(2, "0") + " / " + slides.length;
    get("caption").textContent = caption;
    const playable = source.dataset.animation || source.dataset.sequence;
    if (!playable && document.activeElement === play) get("next").focus();
    play.hidden = !playable;
    const current = image;
    function fail() {
      if (current !== image || !dialog.open) return;
      if (playing) {
        playback(false);
        if (document.activeElement === play) get("next").focus();
        play.hidden = true;
      } else {
        get("caption").textContent = "Не удалось загрузить изображение";
      }
    }
    image.addEventListener("error", fail);
    if (source.dataset.sequence) {
      art.classList.add("case-sequence");
      sequence = createCaseSequence(image, fail, frameHeight => {
        height = frameHeight;
        fit();
      });
    }
    playback(false);
    fit();
    if (previous) animateSwipe(previous, swipeDirection);
  }

  new ResizeObserver(fit).observe(stage);
  dialog.addEventListener("close", () => {
    pointers.clear();
    sequence?.(false);
    sequence = null;
    stage.replaceChildren();
    image = art = null;
    opener.focus({ preventScroll: true });
  });
  get("close").onclick = () => dialog.close();
  get("prev").onclick = () => show(index - 1);
  get("next").onclick = () => show(index + 1);
  get("minus").onclick = () => zoom(scale / 1.5);
  get("plus").onclick = () => zoom(scale * 1.5);
  get("reset").onclick = () => zoom(1);
  play.onclick = () => playback(!playing);
  dialog.addEventListener("keydown", event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    switch (event.key) {
      case "ArrowLeft":
      case "ArrowRight": {
        const direction = event.key === "ArrowRight" ? 1 : -1;
        if (event.shiftKey && scale > 1) {
          x -= direction * 80;
          paint();
        } else show(index + direction);
        break;
      }
      case "ArrowUp": y += 80; paint(); break;
      case "ArrowDown": y -= 80; paint(); break;
      case "Home": show(0); break;
      case "End": show(slides.length - 1); break;
      case "+": case "=": zoom(scale * 1.5); break;
      case "-": zoom(scale / 1.5); break;
      case "0": zoom(1); break;
      default: return;
    }
    event.preventDefault();
  });

  function point(event) {
    const rect = stage.getBoundingClientRect();
    return { x: event.clientX - rect.left - rect.width / 2, y: event.clientY - rect.top - rect.height / 2 };
  }
  function pinch() {
    const [a, b] = pointers.values();
    return {
      center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      distance: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
    };
  }
  let start, multi, moved, onImage, lastTap;
  stage.addEventListener("pointerdown", event => {
    if (event.button !== 0 || pointers.size >= 2) return;
    stage.setPointerCapture(event.pointerId);
    if (!pointers.size) {
      start = point(event);
      moved = multi = false;
      onImage = art.contains(event.target);
    } else {
      multi = true;
      lastTap = null;
    }
    pointers.set(event.pointerId, point(event));
  });
  stage.addEventListener("pointermove", event => {
    const old = pointers.get(event.pointerId);
    if (!old) return;
    const before = pointers.size === 2 && pinch();
    const pos = point(event);
    pointers.set(event.pointerId, pos);
    if (before) {
      const after = pinch();
      zoom(scale * after.distance / before.distance, before.center, after.center);
    } else {
      if (Math.hypot(pos.x - start.x, pos.y - start.y) > 6) moved = true;
      if (scale > 1) {
        x += pos.x - old.x;
        y += pos.y - old.y;
        paint();
      }
    }
  });
  stage.addEventListener("lostpointercapture", event => pointers.delete(event.pointerId));
  stage.addEventListener("pointerup", event => {
    if (!pointers.delete(event.pointerId) || multi) return;
    const end = point(event);
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    if (moved || Math.hypot(dx, dy) > 6) {
      lastTap = null;
      if (scale === 1 && Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        const direction = dx < 0 ? 1 : -1;
        const animate = event.pointerType === "touch" && swipeMotion.matches && slides.length > 1;
        show(index + direction, animate ? direction : 0);
      }
      return;
    }
    if (!onImage) {
      dialog.close();
      return;
    }
    if (event.pointerType === "touch") {
      const now = performance.now();
      if (!lastTap || now - lastTap.time > 330 || Math.hypot(end.x - lastTap.x, end.y - lastTap.y) > 30) {
        lastTap = { ...end, time: now };
        return;
      }
      lastTap = null;
    }
    zoom(scale > 1 ? 1 : 2.5, end);
  });
  stage.addEventListener("wheel", event => {
    event.preventDefault();
    zoom(scale * Math.exp(-clamp(event.deltaY, 120) * (event.ctrlKey ? .01 : .003)), point(event));
  }, { passive: false });
})();
