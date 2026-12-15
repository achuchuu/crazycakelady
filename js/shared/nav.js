// controls the menu, cart badge and return to the top
import './cart-store.js';

const DESKTOP_MIN_PX = 1200;
// the menu must close at the same width as the desktop layout
const SHOW_AFTER_PX = 600;
const SCROLLED_AFTER_PX = 8;
const header = document.querySelector(".site-header");
const toggle = document.querySelector(".nav-toggle");
const nav = document.getElementById("site-nav");
const cartLink = document.querySelector(".nav-cart");
const backToTop = document.querySelector(".back-to-top");

function setMenuOpen(isOpen) {
  nav.classList.toggle("is-open", isOpen);
  toggle.setAttribute("aria-expanded", String(isOpen));
}

function isMenuOpen() {
  return nav.classList.contains("is-open");
}
if (toggle && nav) {
  toggle.addEventListener("click", function() {
    setMenuOpen(!isMenuOpen());
  });
  document.addEventListener("keydown", function(event) {
    if (event.key === "Escape" && isMenuOpen()) {
      setMenuOpen(false);
      toggle.focus();
    }
  });
  nav.addEventListener("click", function(event) {
    if (event.target.closest("a")) {
      setMenuOpen(false);
    }
  });
  document.addEventListener("click", function(event) {
    if (isMenuOpen() && header && !header.contains(event.target)) {
      setMenuOpen(false);
    }
  });
  window.addEventListener("resize", function() {
    if (window.innerWidth >= DESKTOP_MIN_PX && isMenuOpen()) {
      setMenuOpen(false);
    }
  });
}
if (header) {
  function updateHeader() {
    header.classList.toggle("is-scrolled", window.scrollY > SCROLLED_AFTER_PX);
  }
  window.addEventListener("scroll", updateHeader, { passive: true });
  updateHeader();
}
if (cartLink) {
  const count = cartLink.querySelector(".cart-count");
  let lastCount = count ? count.textContent : "0";
  // restart the badge motion when items are added in quick succession
  function updateCartBadge() {
    if (!count) return;
    cartLink.dataset.empty = String(count.textContent === "0");
    if (count.textContent !== lastCount) {
      cartLink.classList.remove("is-bumped");
      void cartLink.offsetWidth;
      cartLink.classList.add("is-bumped");
      lastCount = count.textContent;
    }
  }
  document.addEventListener("cart:change", updateCartBadge);
  updateCartBadge();
}

function pageName(path) {
  return path.replace(/\.html$/, "");
}

const current = location.pathname.split("/").pop() || "index.html";
const pageLinks = nav ? Array.from(nav.querySelectorAll("a")) : [];
if (cartLink) pageLinks.push(cartLink);
pageLinks.forEach(function(link) {
  if (pageName(link.getAttribute("href")) === pageName(current)) {
    link.setAttribute("aria-current", "page");
  }
});
if (backToTop) {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function updateBackToTop() {
    backToTop.hidden = window.scrollY < SHOW_AFTER_PX;
  }
  window.addEventListener("scroll", updateBackToTop, { passive: true });
  updateBackToTop();
  backToTop.addEventListener("click", function() {
    window.scrollTo({ top: 0, behavior: reduceMotion.matches ? "auto" : "smooth" });
  });
}
