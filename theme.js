(() => {
  const storageKey = "portfolio-theme";
  const root = document.documentElement;
  const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
  const themeColors = document.querySelectorAll('meta[name="theme-color"]');
  const normalizePreference = (value) => value === "light" || value === "dark" ? value : "system";
  let preference = readPreference("system");

  function readPreference(fallback) {
    try {
      return normalizePreference(window.localStorage.getItem(storageKey));
    } catch {
      return fallback;
    }
  }

  function applyTheme() {
    root.dataset.themePreference = preference;
    const dark = preference === "dark" || (preference === "system" && systemTheme.matches);
    for (const meta of themeColors) meta.content = dark ? "#161615" : "#f4f4f2";
  }

  applyTheme();
  systemTheme.addEventListener("change", applyTheme);

  document.addEventListener("DOMContentLoaded", () => {
    const picker = document.querySelector(".theme-picker");
    if (!picker) return;

    const trigger = picker.querySelector("summary");
    const current = picker.querySelector("#theme-current");
    const options = [...picker.querySelectorAll('input[name="theme"]')];

    function closePicker() {
      picker.open = false;
      trigger.focus({ preventScroll: true });
    }

    function updatePicker() {
      for (const option of options) {
        option.checked = option.value === preference;
        if (option.checked) {
          const label = option.labels[0].querySelector(".theme-option-label");
          current.textContent = `Выбрано «${label.textContent}»`;
        }
      }
    }

    picker.addEventListener("change", (event) => {
      if (!options.includes(event.target) || !event.target.checked) return;
      preference = event.target.value;
      applyTheme();
      updatePicker();
      try {
        if (preference === "system") window.localStorage.removeItem(storageKey);
        else window.localStorage.setItem(storageKey, preference);
      } catch {
        // Keep the choice active for this page when it cannot be saved.
      }
    });

    picker.addEventListener("click", (event) => {
      if (options.includes(event.target)) requestAnimationFrame(closePicker);
    });
    picker.addEventListener("keydown", (event) => {
      if (!picker.open) return;
      if (event.key === "Escape") {
        event.preventDefault();
        closePicker();
      }
      if (event.key === "Enter" && options.includes(event.target)) {
        event.preventDefault();
        event.target.click();
      }
    });
    picker.addEventListener("focusout", (event) => {
      if (event.relatedTarget && !picker.contains(event.relatedTarget)) picker.open = false;
    });
    document.addEventListener("click", (event) => {
      if (!picker.contains(event.target)) picker.open = false;
    });

    window.addEventListener("storage", (event) => {
      if (event.key !== storageKey && event.key !== null) return;
      preference = normalizePreference(event.newValue);
      applyTheme();
      updatePicker();
    });
    window.addEventListener("pageshow", (event) => {
      if (event.persisted) {
        preference = readPreference(preference);
        applyTheme();
      }
      // History traversal can restore radio values after pageshow has fired.
      window.requestAnimationFrame(updatePicker);
    });

    updatePicker();
    picker.hidden = false;
  });
})();
