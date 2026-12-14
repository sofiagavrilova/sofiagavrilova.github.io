/* Прогресс чтения и активный раздел в общей шапке сайта. */
(() => {
  const header = document.querySelector(".site-header");
  if (!header) return;

  const navLinks = [...header.querySelectorAll('.site-nav a[href^="#"], .mobile-nav a[href^="#"]')];
  const sectionHashes = new Set(navLinks.map((link) => link.hash));
  const sections = [...document.querySelectorAll("main section[id], footer[id]")]
    .filter((section) => sectionHashes.has(`#${section.id}`));

  let frame = 0;
  let activeId = null;

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function setActiveSection() {
    if (!sections.length) return;

    const readingLine = header.offsetHeight + 24;
    let current = "";

    for (const section of sections) {
      if (section.getBoundingClientRect().top <= readingLine) {
        current = section.id;
      }
    }

    // В самом низу страницы оставляем подсвеченным последний раздел.
    const atBottom =
      window.innerHeight + window.scrollY >=
      document.documentElement.scrollHeight - 2;
    if (atBottom && document.documentElement.scrollHeight > window.innerHeight) {
      current = sections[sections.length - 1].id;
      const target = sections.find((section) => `#${section.id}` === location.hash);
      if (target && target.getBoundingClientRect().top >= header.offsetHeight) {
        current = target.id;
      }
    }

    if (current === activeId) return;
    activeId = current;

    for (const link of navLinks) {
      if (link.hash === `#${current}`) {
        link.setAttribute("aria-current", "location");
      } else {
        link.removeAttribute("aria-current");
      }
    }
  }

  function updateHeader() {
    frame = 0;

    const max = document.documentElement.scrollHeight - window.innerHeight;
    const progress = max > 0 ? clamp(window.scrollY / max, 0, 1) : 0;

    header.style.setProperty("--header-progress", progress.toFixed(4));

    setActiveSection();
  }

  function requestUpdate() {
    if (!frame) frame = requestAnimationFrame(updateHeader);
  }

  window.addEventListener("scroll", requestUpdate, { passive: true });
  window.addEventListener("hashchange", requestUpdate);
  window.addEventListener("resize", requestUpdate);
  window.addEventListener("pageshow", requestUpdate);

  if ("ResizeObserver" in window) {
    new ResizeObserver(requestUpdate).observe(document.body);
  }

  updateHeader();
})();
