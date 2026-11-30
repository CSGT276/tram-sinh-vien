(function () {
  var saved = null;
  try {
    saved = localStorage.getItem("tsv_theme");
  } catch (_) {}
  var theme = saved === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", theme);
})();
