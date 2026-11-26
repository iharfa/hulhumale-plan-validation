// Light / dark mode switch, shared by every page.
// Loaded in <head> so the saved choice applies before the page paints. With no saved choice
// the page follows the device setting; the button stores an explicit choice in this browser.
(function () {
  var KEY = "hpv_theme", root = document.documentElement;
  var get = function () { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  var set = function (v) { try { localStorage.setItem(KEY, v); } catch (e) {} };
  var saved = get();
  if (saved === "light" || saved === "dark") root.setAttribute("data-theme", saved);

  var mq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  var isDark = function () {
    var t = root.getAttribute("data-theme");
    return t ? t === "dark" : !!(mq && mq.matches);
  };
  var MOON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path fill="currentColor" d="M20.7 14.6A8.5 8.5 0 0 1 9.4 3.3a.6.6 0 0 0-.8-.7 9.7 9.7 0 1 0 12.8 12.8.6.6 0 0 0-.7-.8Z"/></svg>';
  var SUN = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4.2" fill="currentColor"/><g stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></g></svg>';

  function paint() {
    var dark = isDark();
    var buttons = document.querySelectorAll("[data-theme-toggle]");
    for (var i = 0; i < buttons.length; i++) {
      var b = buttons[i];
      b.setAttribute("aria-pressed", dark ? "true" : "false");
      b.title = dark ? "Switch to light mode" : "Switch to dark mode";
      b.innerHTML = (dark ? SUN : MOON) + '<span class="tt-label">' + (dark ? "Light" : "Dark") + "</span>";
    }
    var meta = document.querySelector('meta[name="theme-color"][data-follow-theme]');
    if (meta) meta.setAttribute("content", dark ? "#211d1b" : "#f5f2ef");
  }
  function wire() {
    var buttons = document.querySelectorAll("[data-theme-toggle]");
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener("click", function () {
        var next = isDark() ? "light" : "dark";
        root.setAttribute("data-theme", next);
        set(next);
        paint();
      });
    }
    paint();
  }
  if (mq && mq.addEventListener) mq.addEventListener("change", paint);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire);
  else wire();
})();
