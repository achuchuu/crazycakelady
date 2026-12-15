/* =========================================================
   nav.js - mobile menu, active page link, back-to-top
   Owner: Shanti. Loaded with defer on every page.
   Wrapped in an IIFE so it creates no global variables.
   ========================================================= */
(function () {
  "use strict";

  const DESKTOP_MIN_PX = 1200; // same breakpoint as layout.css
  const SHOW_AFTER_PX = 600;   // scroll distance before back-to-top appears
  const SCROLLED_AFTER_PX = 8; // scroll distance before the header gets its shadow

  const header = document.querySelector(".site-header");
  const toggle = document.querySelector(".nav-toggle");
  const nav = document.getElementById("site-nav");
  const cartLink = document.querySelector(".nav-cart");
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

    // A click anywhere outside the header closes the open menu.
    document.addEventListener("click", function (event) {
      if (isMenuOpen() && header && !header.contains(event.target)) {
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

  /* ---------- Header shadow after scrolling ---------- */
  // Only a class changes (shadow + blur in layout.css), never the height, so nothing jumps.
  if (header) {
    function updateHeader() {
      header.classList.toggle("is-scrolled", window.scrollY > SCROLLED_AFTER_PX);
    }
    window.addEventListener("scroll", updateHeader, { passive: true });
    updateHeader();
  }

  /* ---------- Cart badge ---------- */
  // cart-store.js writes the number into .cart-count and fires "cart:change".
  // Here we only style it: a quiet badge at 0, and a short pop when it changes.
  if (cartLink) {
    const count = cartLink.querySelector(".cart-count");
    let lastCount = count ? count.textContent : "0";

    function updateCartBadge() {
      if (!count) return;
      cartLink.dataset.empty = String(count.textContent === "0");
      if (count.textContent !== lastCount) {
        cartLink.classList.remove("is-bumped");
        void cartLink.offsetWidth; // restart the animation if it is already running
        cartLink.classList.add("is-bumped");
        lastCount = count.textContent;
      }
    }
    document.addEventListener("cart:change", updateCartBadge);
    updateCartBadge();
  }

  /* ---------- Active page link ---------- */
  // Vercel may serve "/about" instead of "/about.html", and "/" for the home page,
  // so compare names with ".html" removed.
  function pageName(path) {
    return path.replace(/\.html$/, "");
  }

  const current = location.pathname.split("/").pop() || "index.html";

  // The menu links, plus the cart link (it sits outside the nav).
  const pageLinks = nav ? Array.from(nav.querySelectorAll("a")) : [];
  if (cartLink) pageLinks.push(cartLink);

  pageLinks.forEach(function (link) {
    if (pageName(link.getAttribute("href")) === pageName(current)) {
      link.setAttribute("aria-current", "page");
    }
  });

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
