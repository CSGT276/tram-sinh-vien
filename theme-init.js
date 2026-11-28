(function () {
  var saved = null;
  try {
    saved = localStorage.getItem("tsv_theme");
  } catch (_) {}
  var mq = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)");
  var apply = function (theme) {
    if (theme === "dark" || theme === "light") {
      document.documentElement.setAttribute("data-theme", theme);
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
  };
  if (saved === "dark" || saved === "light") {
    apply(saved);
  }
  if (mq && typeof mq.addEventListener === "function") {
    mq.addEventListener("change", function () {
      var cur = null;
      try {
        cur = localStorage.getItem("tsv_theme");
      } catch (_) {}
      if (!cur) apply(null);
    });
  }
})();
