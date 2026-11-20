/* =========================================================
   lightbox.js - gallery photo viewer
   ========================================================= */
(function () {
  "use strict";

  const allItems = Array.from(document.querySelectorAll(".gallery-item"));
  const dialog = document.querySelector(".lightbox");

  // stop if this page has no gallery
  if (allItems.length === 0 || !dialog) {
    return;
  }

  let items = allItems; // the photos the viewer steps through

  const bigImage = dialog.querySelector(".lightbox-img");
  const caption = dialog.querySelector(".lightbox-caption");
  const counter = dialog.querySelector(".lightbox-counter");
  const closeButton = dialog.querySelector(".lightbox-close");
  const prevButton = dialog.querySelector(".lightbox-prev");
  const nextButton = dialog.querySelector(".lightbox-next");

  let current = 0;        // photo being shown
  let lastTrigger = null; // thumbnail that opened the viewer

  /* ---------- show one photo ---------- */
  function show(index) {
    // % wraps around: after the last photo comes the first
    current = (index + items.length) % items.length;

    const item = items[current];
    bigImage.src = item.dataset.full;
    bigImage.alt = item.querySelector("img").alt;
    caption.textContent = item.dataset.caption;
    counter.textContent = (current + 1) + " of " + items.length;

    // load the next photo early
    const nextItem = items[(current + 1) % items.length];
    new Image().src = nextItem.dataset.full;
  }

  /* ---------- open ---------- */
  allItems.forEach(function (item) {
    item.addEventListener("click", function () {
      // only step through the photos the filter is showing
      items = allItems.filter(function (photo) {
        return !photo.closest("li").hidden;
      });
      lastTrigger = item;
      show(items.indexOf(item));
      // showmodal keeps focus inside and closes on esc
      dialog.showModal();
    });
  });

  /* ---------- previous and next ---------- */
  prevButton.addEventListener("click", function () {
    show(current - 1);
  });

  nextButton.addEventListener("click", function () {
    show(current + 1);
  });

  // arrow keys
  dialog.addEventListener("keydown", function (event) {
    if (event.key === "ArrowLeft") {
      show(current - 1);
    }
    if (event.key === "ArrowRight") {
      show(current + 1);
    }
  });

  /* ---------- close ---------- */
  closeButton.addEventListener("click", function () {
    dialog.close();
  });

  // click outside the photo box
  dialog.addEventListener("click", function (event) {
    if (event.target === dialog) {
      dialog.close();
    }
  });

  // put focus back on the thumbnail
  dialog.addEventListener("close", function () {
    if (lastTrigger) {
      lastTrigger.focus();
    }
  });
})();
