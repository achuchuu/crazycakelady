/* =========================================================
   nav.js - mobile menu, active page link, back-to-top
   Owner: Shanti. Loaded with defer on every page.
   Wrapped in an IIFE so it creates no global variables.
   ========================================================= */
(function () {
  "use strict";

  const DESKTOP_MIN_PX = 1200; // same breakpoint as layout.css
  const SHOW_AFTER_PX = 600;   // scroll distance before back-to-top appears

  const toggle = document.querySelector(".nav-toggle");
  const nav = document.getElementById("site-nav");
  const backToTop = document.querySelector(".back-to-top");

  /* ---------- Mobile menu ---------- */
  // aria-expanded tells screen readers whether the menu is open.
  function setMenuOpen(isOpen) {
    nav.classList.toggle("is-open", isOpen);
    toggle.setAttribute("aria-expanded", String(isOpen));
  }

  function isMenuOpen() {
    return nav.classList.contains("is-open");
  }

  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      setMenuOpen(!isMenuOpen());
    });

    // Escape closes the menu and puts focus back on the button, so keyboard users don't get lost.
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && isMenuOpen()) {
        setMenuOpen(false);
        toggle.focus();
      }
    });

    // Picking a link closes the menu (matters for links to the same page).
    nav.addEventListener("click", function (event) {
      if (event.target.closest("a")) {
        setMenuOpen(false);
      }
    });

    // On desktop the links are always visible, so reset the mobile state.
    window.addEventListener("resize", function () {
      if (window.innerWidth >= DESKTOP_MIN_PX && isMenuOpen()) {
        setMenuOpen(false);
      }
    });
  }

  /* ---------- Active page link ---------- */
  // Vercel may serve "/about" instead of "/about.html", and "/" for the home page,
  // so compare names with ".html" removed.
  function pageName(path) {
    return path.replace(/\.html$/, "");
  }

  const current = location.pathname.split("/").pop() || "index.html";

  if (nav) {
    nav.querySelectorAll("a").forEach(function (link) {
      if (pageName(link.getAttribute("href")) === pageName(current)) {
        link.setAttribute("aria-current", "page");
      }
    });
  }

  /* ---------- Back to top ---------- */
  if (backToTop) {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    function updateBackToTop() {
      backToTop.hidden = window.scrollY < SHOW_AFTER_PX;
    }

    window.addEventListener("scroll", updateBackToTop, { passive: true });
    updateBackToTop(); // correct state if the page loads already scrolled

    backToTop.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: reduceMotion.matches ? "auto" : "smooth" });
    });
  }
})();
