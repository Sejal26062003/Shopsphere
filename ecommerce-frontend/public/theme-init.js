// Applies the saved light/dark theme before the first paint (no flash).
// Kept as a separate file (not inline) so the site can use a strict
// Content-Security-Policy that blocks all inline scripts.
(function () {
  var theme = "dark";
  try {
    var saved = localStorage.getItem("theme");
    if (saved === "light" || saved === "dark") {
      theme = saved;
    } else if (window.matchMedia("(prefers-color-scheme: light)").matches) {
      theme = "light";
    }
  } catch (e) {
    // storage blocked: keep the default
  }
  document.documentElement.setAttribute("data-theme", theme);
})();
