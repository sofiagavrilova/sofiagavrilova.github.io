function configureHeader() {
  const header = document.querySelector(".site-header");
  if (!header) return;
  const backTop = document.querySelector(".back-top");

  function updateBackground() {
    header.classList.toggle("is-scrolled", window.scrollY > 0);
    backTop?.classList.toggle("is-visible", window.scrollY >= window.innerHeight * .75);
  }

  function updateHeight() {
    document.documentElement.style.setProperty("--site-header-height", header.offsetHeight + "px");
  }

  const observer = new ResizeObserver(updateHeight);
  observer.observe(header);
  window.addEventListener("scroll", updateBackground, { passive: true });
  window.addEventListener("pageshow", updateBackground);
  window.addEventListener("resize", updateBackground);
  updateHeight();
  updateBackground();
}

function configureMobileNav() {
  const menu = document.querySelector(".mobile-nav");
  if (!menu) return;

  const trigger = menu.querySelector("summary");
  menu.addEventListener("click", (event) => {
    if (event.target.closest("a")) menu.open = false;
  });
  menu.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !menu.open) return;
    event.preventDefault();
    menu.open = false;
    trigger.focus();
  });
  document.addEventListener("click", (event) => {
    if (menu.open && !menu.contains(event.target)) menu.open = false;
  });
  window.matchMedia("(max-width: 720px)").addEventListener("change", (event) => {
    if (!event.matches) menu.open = false;
  });
}

function configureReveals() {
  if (!("IntersectionObserver" in window)) return;

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.intersectionRatio < .12) continue;
      entry.target.classList.add("is-visible");
      observer.unobserve(entry.target);
    }
  }, { threshold: .12 });

  const note = document.querySelector(".contact-note");
  if (note) {
    note.classList.add("reveal-note");
    observer.observe(note);
  }
  if (document.querySelector(".hero")) {
    for (const item of document.querySelectorAll(".reveal:not(.hero .reveal)")) {
      observer.observe(item);
    }
  }
}

async function configureHeroPortrait() {
  const portrait = document.querySelector(".hero-portrait--toggle");
  if (!portrait) return;

  const button = portrait.querySelector(".hero-portrait-button");
  const illustration = portrait.querySelector(".hero-portrait-illustration");
  try {
    await illustration.decode();
  } catch {
    return;
  }

  let pinned = false;
  let returnTimer;
  button.addEventListener("pointerenter", (event) => {
    if (event.pointerType !== "mouse") return;
    clearTimeout(returnTimer);
    portrait.classList.add("is-illustrated");
  });
  button.addEventListener("pointerleave", (event) => {
    if (event.pointerType !== "mouse" || pinned) return;
    returnTimer = setTimeout(() => portrait.classList.remove("is-illustrated"), 260);
  });
  button.addEventListener("click", () => {
    clearTimeout(returnTimer);
    pinned = !pinned;
    button.setAttribute("aria-pressed", String(pinned));
    portrait.classList.toggle("is-illustrated", pinned);
  });
  button.hidden = false;
}

function configurePointerMotion() {
  const cursor = document.querySelector(".motion-cursor");
  if (!cursor) return;

  const pointerMotion = window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
  const wideScreen = window.matchMedia("(width > 720px)");
  const hideCursor = () => cursor.classList.remove("is-active", "is-interactive");
  window.addEventListener("pointermove", (event) => {
    if (!pointerMotion.matches || event.pointerType !== "mouse") {
      hideCursor();
      return;
    }

    cursor.style.setProperty("--cursor-x", `${event.clientX}px`);
    cursor.style.setProperty("--cursor-y", `${event.clientY}px`);
    cursor.classList.add("is-active");
    cursor.classList.toggle("is-interactive", Boolean(event.target.closest?.("a[href], button, summary")));
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", hideCursor);
  window.addEventListener("blur", hideCursor);
  pointerMotion.addEventListener("change", hideCursor);

  for (const card of document.querySelectorAll(".project-card")) {
    const resetPreview = () => {
      card.style.removeProperty("--preview-x");
      card.style.removeProperty("--preview-y");
    };

    card.addEventListener("pointermove", (event) => {
      if (!pointerMotion.matches || !wideScreen.matches || event.pointerType !== "mouse") return;
      const { left, top, width, height } = card.getBoundingClientRect();
      const x = (event.clientX - left) / width - .5;
      const y = (event.clientY - top) / height - .5;
      card.style.setProperty("--preview-x", `${Math.max(-8, Math.min(8, x * 16))}px`);
      card.style.setProperty("--preview-y", `${Math.max(-7, Math.min(7, y * 14))}px`);
    }, { passive: true });
    card.addEventListener("pointerleave", resetPreview);
    pointerMotion.addEventListener("change", resetPreview);
    wideScreen.addEventListener("change", resetPreview);
  }
}

configureHeroPortrait();
configureHeader();
configureMobileNav();
configureReveals();

const telegramBlock = document.querySelector(".contact-telegram");
if (telegramBlock) {
  const button = telegramBlock.querySelector("button");
  const address = telegramBlock.querySelector("a");
  const status = telegramBlock.querySelector("[role=status]");
  let reset;
  button.hidden = false;
  button.addEventListener("click", async () => {
    clearTimeout(reset);
    try {
      await navigator.clipboard.writeText(address.textContent);
      status.textContent = "Ник скопирован";
      reset = setTimeout(() => { status.textContent = ""; }, 3000);
    } catch {
      window.getSelection().selectAllChildren(address);
      status.textContent = "Ник выделен. Скопируйте его вручную.";
    }
  });
}
configurePointerMotion();
