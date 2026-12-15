/* =========================================================
   home.js - photo zoom and occasion picker
   owner: kate
   ========================================================= */
(function () {
  "use strict";

  /* ---------- photo zoom ---------- */
  const zoomButton = document.querySelector(".zoom-btn");
  const frame = document.querySelector(".studio-frame");

  if (zoomButton && frame) {
    zoomButton.addEventListener("click", function () {
      // toggle returns true when the class was added
      const isZoomed = frame.classList.toggle("is-zoomed");
      zoomButton.textContent = isZoomed ? "Show the whole cake" : "Look closer";
    });
  }

  /* ---------- occasion picker ---------- */
  const tabGroup = document.querySelector(".picker-tabs");
  const tabs = Array.from(document.querySelectorAll(".picker-tab"));
  const panels = Array.from(document.querySelectorAll(".picker-panel"));

  // show one panel and mark its button
  function showOccasion(name) {
    tabs.forEach(function (tab) {
      tab.setAttribute("aria-pressed", String(tab.dataset.show === name));
    });

    panels.forEach(function (panel) {
      panel.hidden = panel.dataset.panel !== name;
    });
  }

  if (tabGroup && tabs.length > 0) {
    // buttons stay hidden until the script runs
    tabGroup.hidden = false;
    showOccasion(tabs[0].dataset.show);

    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        showOccasion(tab.dataset.show);
      });
    });
  }
})();
