/* =========================================================
   gallery.js - style filter for the gallery
   owner: kate
   ========================================================= */
(function () {
  "use strict";

  const group = document.querySelector(".filters");
  const buttons = Array.from(document.querySelectorAll(".filter-btn"));
  const cakes = Array.from(document.querySelectorAll(".gallery-grid li"));
  const count = document.querySelector(".filter-count");

  if (!group || buttons.length === 0) {
    return;
  }

  // show only the cakes of one style, or all of them
  function showStyle(style) {
    let shown = 0;

    buttons.forEach(function (button) {
      button.setAttribute("aria-pressed", String(button.dataset.style === style));
    });

    cakes.forEach(function (cake) {
      const match = style === "all" || cake.dataset.style === style;
      cake.hidden = !match;
      if (match) {
        shown++;
      }
    });

    count.textContent = "Showing " + shown + " cakes";
  }

  // add how many cakes each tab has, e.g. "Floral 14"
  buttons.forEach(function (button) {
    const style = button.dataset.style;
    const total = cakes.filter(function (cake) {
      return style === "all" || cake.dataset.style === style;
    }).length;

    const number = document.createElement("span");
    number.className = "filter-num";
    number.textContent = total;
    button.append(" ", number);
  });

  // buttons stay hidden until the script runs
  group.hidden = false;
  showStyle("all");

  buttons.forEach(function (button) {
    button.addEventListener("click", function () {
      showStyle(button.dataset.style);
    });
  });
})();
