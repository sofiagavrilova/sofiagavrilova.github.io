function createCaseSequence(poster, onError, onHeightChange) {
  const { sheet, heights, viewport, background, start, steps } = JSON.parse(poster.dataset.sequence);
  const frame = poster.parentElement;
  const width = Number(poster.getAttribute("width"));
  const viewHeight = (index) => viewport ?? heights[index];
  const maximumHeight = viewport ?? Math.max(...heights);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = maximumHeight;
  canvas.hidden = true;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", poster.alt);
  frame.append(canvas);
  const context = canvas.getContext("2d", { alpha: false });
  const atlas = new Image();

  let sheetTop = 0;
  const positions = heights.map((height) => {
    const top = sheetTop;
    sheetTop += height;
    return top;
  });

  const timeline = [];
  let duration = 0;
  let pose = { x: start[0], y: start[1], index: 0, scroll: 0 };

  function addSegment(length, changes = {}, clicked = false) {
    const next = { ...pose, ...changes };
    const animating = clicked || Object.keys(changes).some((key) => next[key] !== pose[key]);
    timeline.push({ start: duration, length, from: pose, to: next, clicked, animating });
    duration += length;
    pose = next;
  }

  for (const { point, next, wait, scroll, nextScroll } of steps) {
    addSegment(wait);
    if (scroll != null && scroll !== pose.scroll) addSegment(620, { scroll });
    addSegment(520, { x: point[0], y: point[1] });
    addSegment(200);
    addSegment(175, {}, true);
    const isNewScreen = viewHeight(pose.index) !== viewHeight(next) || nextScroll != null;
    addSegment(isNewScreen ? 410 : 160, { index: next, scroll: nextScroll ?? pose.scroll });
  }
  addSegment(480, { x: start[0], y: start[1] });

  const blend = (from, to, ratio) => from + (to - from) * ratio;

  function drawStage(index, scroll, opacity = 1) {
    const height = viewHeight(index);
    context.globalAlpha = opacity;
    context.drawImage(atlas, 0, positions[index] + scroll, width, height, 0, 0, width, height);
    context.globalAlpha = 1;
  }

  function drawPointer(x, y, pressProgress) {
    context.save();
    context.translate(x, y);
    if (pressProgress != null) {
      context.beginPath();
      context.arc(0, 0, blend(7, 28, pressProgress), 0, 2 * Math.PI);
      context.strokeStyle = `rgba(97, 51, 47, ${.55 * (1 - pressProgress)})`;
      context.lineWidth = 2.5;
      context.stroke();
      const scale = 1 - .16 * Math.sin(Math.PI * pressProgress);
      context.scale(scale, scale);
    }
    context.beginPath();
    context.moveTo(0, 1);
    context.lineTo(1, 28);
    context.lineTo(8, 21);
    context.lineTo(14, 33);
    context.lineTo(20, 30);
    context.lineTo(14, 19);
    context.lineTo(24, 18);
    context.closePath();
    context.lineJoin = "round";
    context.strokeStyle = "#fff";
    context.lineWidth = 3;
    context.stroke();
    context.fillStyle = "#252221";
    context.fill();
    context.restore();
  }

  let renderedHeight = 0;

  function render({ from, to, clicked }, progress) {
    const eased = .5 - .5 * Math.cos(Math.PI * progress);
    const fromHeight = viewHeight(from.index);
    const toHeight = viewHeight(to.index);
    const height = Math.round(blend(fromHeight, toHeight, eased) * 10) / 10;
    if (renderedHeight !== height) {
      frame.style.aspectRatio = `${width} / ${height}`;
      renderedHeight = height;
      onHeightChange?.(height);
    }

    context.fillStyle = background;
    context.fillRect(0, 0, width, maximumHeight);
    if (from.index === to.index) {
      drawStage(from.index, blend(from.scroll, to.scroll, eased));
    } else if (fromHeight === toHeight && from.scroll === to.scroll) {
      drawStage(from.index, from.scroll);
      drawStage(to.index, to.scroll, eased);
    } else {
      drawStage(from.index, from.scroll, Math.max(0, 1 - eased / .72));
      drawStage(to.index, to.scroll, Math.max(0, (eased - .22) / .78));
    }
    const x = blend(from.x, to.x, eased);
    const y = Math.min(blend(from.y, to.y, eased), height - 33);
    drawPointer(x, y, clicked ? progress : null);
  }

  let playing = false;
  let request;

  function begin() {
    if (!context || atlas.naturalWidth !== width || atlas.naturalHeight !== sheetTop) {
      onError();
      return;
    }
    let started;
    let index = 0;
    let lastTime = 0;
    let lastSegment = timeline[0];
    render(timeline[0], 0);
    poster.hidden = true;
    canvas.hidden = false;

    // Keep the underlying page at the same height while inspecting a frame.
    const viewer = document.querySelector(".case-viewer");
    const inPage = viewer && !viewer.contains(frame);
    function tick(timestamp) {
      if (inPage && viewer.open) {
        const pausedRequest = request;
        viewer.addEventListener("close", () => {
          if (playing && request === pausedRequest) {
            started = performance.now() - lastTime;
            request = requestAnimationFrame(tick);
          }
        }, { once: true });
        return;
      }
      started ??= timestamp;
      const time = (timestamp - started) % duration;
      if (time < lastTime) index = 0;
      lastTime = time;
      while (time >= timeline[index].start + timeline[index].length) index++;
      const segment = timeline[index];
      if (segment !== lastSegment || segment.animating) render(segment, (time - segment.start) / segment.length);
      lastSegment = segment;
      request = requestAnimationFrame(tick);
    }
    request = requestAnimationFrame(tick);
  }

  atlas.addEventListener("load", () => {
    if (playing) begin();
  });
  atlas.addEventListener("error", onError);

  return (shouldPlay) => {
    playing = shouldPlay;
    if (playing) {
      if (!atlas.src) atlas.src = sheet;
      else if (atlas.naturalWidth) begin();
    } else {
      cancelAnimationFrame(request);
      renderedHeight = 0;
      frame.style.removeProperty("aspect-ratio");
      canvas.hidden = true;
      poster.hidden = false;
    }
  };
}
