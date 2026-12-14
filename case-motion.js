const reducedCaseMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const activeAnimationGroups = new Map();
const caseViewer = document.querySelector(".case-viewer");
const playerInsets = document.querySelectorAll(".site-header, .case-toc");

for (const image of document.querySelectorAll(".case-shot img:is([data-animation], [data-sequence])")) {
  const figure = image.closest("figure");
  const button = figure.querySelector(".case-animation-control");
  const poster = image.getAttribute("src");
  const posterSet = image.srcset;
  const group = image.dataset.animationGroup;
  let visible = false;
  let stopped = false;
  let userStarted = false;
  let playing = false;
  const sequence = image.dataset.sequence ? createCaseSequence(image, failPlayback) : null;

  function showPlayback(nextPlaying) {
    if (playing === nextPlaying) return;
    playing = nextPlaying;
    if (sequence) {
      sequence(playing);
    } else {
      const source = playing ? image.dataset.animation : poster;
      if (posterSet) image.srcset = playing ? "" : posterSet;
      if (image.getAttribute("src") !== source) image.src = source;
    }
    button.textContent = playing ? "Остановить анимацию" : "Воспроизвести анимацию";
  }

  function showPoster() {
    showPlayback(false);
  }

  function updatePlayback() {
    const shouldPlay = visible && !document.hidden && !caseViewer?.open && !stopped && (!reducedCaseMotion.matches || userStarted);
    const active = activeAnimationGroups.get(group);
    if (group && shouldPlay && active !== showPoster) {
      active?.();
      activeAnimationGroups.set(group, showPoster);
    } else if (!shouldPlay && active === showPoster) {
      activeAnimationGroups.delete(group);
    }
    showPlayback(shouldPlay);
  }

  // Exclude the area covered by the sticky header and contents bar.
  let observer;
  const resize = new ResizeObserver(() => {
    const inset = [...playerInsets].reduce((sum, bar) => sum + bar.offsetHeight, 0);
    observer?.disconnect();
    observer = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= .2;
      updatePlayback();
    }, { threshold: .2, rootMargin: `-${inset}px 0px 0px` });
    observer.observe(figure.querySelector(".case-shot-plate"));
  });
  playerInsets.forEach(bar => resize.observe(bar));

  button.addEventListener("click", () => {
    stopped = playing;
    userStarted = !stopped;
    if (userStarted) visible = true;
    updatePlayback();
  });
  image.addEventListener("error", () => {
    if (!sequence && image.getAttribute("src") === image.dataset.animation) failPlayback();
  });
  function failPlayback() {
    stopped = true;
    updatePlayback();
    button.hidden = true;
    resize.disconnect();
    observer?.disconnect();
  }
  document.addEventListener("visibilitychange", updatePlayback);
  caseViewer?.addEventListener("toggle", updatePlayback);
  reducedCaseMotion.addEventListener("change", () => {
    userStarted = false;
    updatePlayback();
  });
  button.hidden = false;
}
