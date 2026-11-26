// Site menu: dropdown sections on wide screens, one "Menu" panel on phones.
// Disclosure pattern (buttons with aria-expanded), so Tab, Enter and Escape behave as expected.
(function () {
  function init() {
    var navs = document.querySelectorAll("[data-nav]");
    for (var i = 0; i < navs.length; i++) setup(navs[i]);
  }

  function setup(nav) {
    var toggle = nav.querySelector("[data-nav-toggle]");
    var groups = nav.querySelectorAll(".dd > button[aria-controls]");

    function panelOf(btn) { return document.getElementById(btn.getAttribute("aria-controls")); }
    function closeGroups(except) {
      for (var i = 0; i < groups.length; i++) {
        if (groups[i] === except) continue;
        groups[i].setAttribute("aria-expanded", "false");
        panelOf(groups[i]).hidden = true;
      }
    }
    function closeMenu() {
      if (!toggle) return;
      toggle.setAttribute("aria-expanded", "false");
      nav.classList.remove("open");
    }
    function closeAll() { closeGroups(null); closeMenu(); }

    for (var g = 0; g < groups.length; g++) {
      groups[g].addEventListener("click", function () {
        var open = this.getAttribute("aria-expanded") === "true";
        closeGroups(this);
        this.setAttribute("aria-expanded", open ? "false" : "true");
        panelOf(this).hidden = open;
      });
    }
    if (toggle) {
      toggle.addEventListener("click", function () {
        var open = toggle.getAttribute("aria-expanded") === "true";
        toggle.setAttribute("aria-expanded", open ? "false" : "true");
        nav.classList.toggle("open", !open);
        if (open) closeGroups(null);
      });
    }
    // Following a link closes everything.
    nav.addEventListener("click", function (e) { if (e.target.closest("a")) closeAll(); });
    // Clicking elsewhere closes open dropdowns (and the phone menu).
    document.addEventListener("click", function (e) { if (!nav.contains(e.target)) closeAll(); });
    // Escape closes the innermost open thing and returns focus to its button.
    nav.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      for (var i = 0; i < groups.length; i++) {
        if (groups[i].getAttribute("aria-expanded") === "true") { closeGroups(null); groups[i].focus(); return; }
      }
      if (toggle && toggle.getAttribute("aria-expanded") === "true") { closeMenu(); toggle.focus(); }
    });
    // Tabbing out of a dropdown closes it.
    nav.addEventListener("focusout", function (e) {
      var to = e.relatedTarget;
      if (!to) return;
      for (var i = 0; i < groups.length; i++) {
        var li = groups[i].parentNode;
        if (li.contains(e.target) && !li.contains(to)) { groups[i].setAttribute("aria-expanded", "false"); panelOf(groups[i]).hidden = true; }
      }
    });
    window.addEventListener("hashchange", closeAll);
  }

  // Mark the current page in the menu: the link itself, and the section it sits in.
  window.markNav = function (view) {
    var links = document.querySelectorAll("[data-nav] a[data-view]");
    for (var i = 0; i < links.length; i++) {
      links[i].setAttribute("aria-current", links[i].getAttribute("data-view") === view ? "page" : "false");
    }
    var dds = document.querySelectorAll("[data-nav] .dd");
    for (var j = 0; j < dds.length; j++) {
      dds[j].classList.toggle("current", !!dds[j].querySelector('a[aria-current="page"]'));
    }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
