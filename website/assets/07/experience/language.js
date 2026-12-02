(() => {
  const key = "hg-language";
  const buttons = document.querySelectorAll("[data-language-switch]");
  const landing = document.querySelector(".air-cover");
  let current;

  function apply(language) {
    if (language === current) return;
    current = language;
    const english = language === "en";
    document.documentElement.lang = english ? "en" : "zh-CN";
    for (const button of buttons) {
      button.textContent = english ? "中文" : "English";
      button.lang = english ? "zh-CN" : "en";
      button.setAttribute("aria-label", english ? "切换到中文" : "Switch to English");
    }
    if (landing) {
      for (const el of document.querySelectorAll("[data-zh][data-en]")) {
        el.textContent = el.dataset[language];
      }
      for (const el of document.querySelectorAll("[data-label-zh]")) {
        el.setAttribute("aria-label", english ? el.dataset.labelEn : el.dataset.labelZh);
      }
      for (const el of document.querySelectorAll("[data-alt-zh]")) {
        el.alt = english ? el.dataset.altEn : el.dataset.altZh;
      }
    }
    document.dispatchEvent(new Event("hg-language-change"));
  }
  function restore() {
    apply(localStorage.getItem(key) === "en" ? "en" : "zh");
  }
  for (const button of buttons) {
    button.addEventListener("click", () => {
      const next = current === "en" ? "zh" : "en";
      localStorage.setItem(key, next);
      apply(next);
    });
  }
  window.addEventListener("storage", event => {
    if (event.key === key || event.key === null) restore();
  });
  window.addEventListener("pageshow", restore);
  restore();
})();
