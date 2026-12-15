(() => {
  const nav = document.querySelector(".case-toc");
  if (!nav) return;

  const header = document.querySelector(".site-header");
  const menu = nav.querySelector("details");
  const list = menu.querySelector(".toc-list");
  const links = [...list.querySelectorAll("a")];
  const sections = links.map(link => document.getElementById(link.hash.slice(1)));
  const number = n => String(n).padStart(2, "0");
  let current = -1;
  let frame;

  function update() {
    frame = null;
    const headerBottom = header.getBoundingClientRect().bottom;
    nav.classList.toggle("is-stuck", nav.getBoundingClientRect().top <= headerBottom + 0.5);
    const line = headerBottom + nav.offsetHeight + Math.min(innerHeight * .15, 120);
    let index = 0;
    for (let i = 1; i < sections.length; i++) {
      if (sections[i].getBoundingClientRect().top > line) break;
      index = i;
    }
    if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) index = links.length - 1;
    if (index === current) return;

    links[current]?.removeAttribute("aria-current");
    current = index;
    links[index].setAttribute("aria-current", "location");
    nav.querySelector(".toc-count").textContent = number(index + 1) + " / " + number(links.length);
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }

  menu.addEventListener("toggle", () => {
    if (!menu.open) return;
    if (nav.getBoundingClientRect().bottom + list.offsetHeight > innerHeight) {
      nav.scrollIntoView({ block: "start", behavior: "instant" });
    }
    list.scrollTop = links[current].offsetTop - (list.clientHeight - links[current].offsetHeight) / 2;
  });
  document.addEventListener("click", event => {
    if (menu.open && !menu.contains(event.target)) menu.open = false;
  });
  list.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const link = event.target.closest("a");
    const section = sections[links.indexOf(link)];
    if (!section) return;

    event.preventDefault();
    if (location.hash !== link.hash) history.pushState(null, "", link.hash);
    if (event.detail === 0) {
      section.tabIndex = -1;
      section.focus({ preventScroll: true });
    }
    window.scrollTo({
      top: scrollY + section.getBoundingClientRect().top - header.offsetHeight - nav.offsetHeight,
    });
    menu.open = false;
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && menu.open) {
      menu.open = false;
      menu.querySelector("summary").focus({ preventScroll: true });
    }
  });

  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  window.addEventListener("pageshow", schedule);
  new ResizeObserver(schedule).observe(document.body);
  update();
})();
