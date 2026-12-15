/* js/freebies.js (Danielle)
   Freebies page: pick pastries, show them in the box, claim them into the cart.
   DEMO ONLY: this is not a real promotion. The limit below is a placeholder
   until the owner confirms the freebie rules.
   Everything is inside one IIFE so we add no globals. */
(function () {
  "use strict";

  const FREEBIE_LIMIT = 3; // placeholder until the owner confirms

  // The pastries. "id" must match data-id on the buttons in freebies.html.

  const PASTRIES = [
    { id: "cookie",    name: "Cookie",    image: "images/freebies/cookie.svg",    alt: "Illustration of a cookie" },
    { id: "cupcake",   name: "Cupcake",   image: "images/freebies/cupcake.svg",   alt: "Illustration of a cupcake" },
    { id: "macaron",   name: "Macaron",   image: "images/freebies/macaron.svg",   alt: "Illustration of a macaron" },
    { id: "brownie",   name: "Brownie",   image: "images/freebies/brownie.svg",   alt: "Illustration of a brownie" },
    { id: "croissant", name: "Croissant", image: "images/freebies/croissant.svg", alt: "Illustration of a croissant" }
  ];

  /* ---------- Page elements ---------- */
  const caseList = document.querySelector(".pastry-case");
  const pastryButtons = Array.from(document.querySelectorAll(".pastry"));
  const box = document.querySelector(".freebie-box");
  const boxList = document.getElementById("box-items");
  const boxEmpty = document.getElementById("box-empty");
  const registerCount = document.getElementById("register-count");
  const limitMessage = document.getElementById("limit-message");
  const claimButton = document.getElementById("claim-button");
  const dialog = document.querySelector(".claim-dialog");
  const claimList = document.getElementById("claim-list");

  if (!caseList || !box || !boxList || !claimButton || !dialog) return; // not the freebies page

  /* ---------- State ---------- */
  // The ids of the picked pastries. We never change this array in place.
  // We replace it with a new array, so each change is easy to follow.
  let picked = [];

  function findPastry(id) {
    return PASTRIES.find(function (pastry) { return pastry.id === id; });
  }

  /* ---------- Draw the page from the state ---------- */
  // newId = the pastry just added, so only that item plays the drop-in animation
  function render(newId) {
    // 1. Pastry buttons: pressed or not
    pastryButtons.forEach(function (button) {
      button.setAttribute("aria-pressed", String(picked.indexOf(button.dataset.id) !== -1));
    });

    // 2. Freebie box: rebuild the list with textContent (never innerHTML)
    boxList.textContent = "";
    picked.forEach(function (id) {
      const pastry = findPastry(id);
      if (!pastry) return;

      const item = document.createElement("li");
      item.className = "box-item";
      if (id === newId) item.classList.add("drop-in");

      const image = document.createElement("img");
      image.className = "box-item-image";
      image.src = pastry.image;
      image.alt = pastry.alt;
      image.width = 48;
      image.height = 48;

      const name = document.createElement("span");
      name.className = "box-item-name";
      name.textContent = pastry.name;

      const remove = document.createElement("button");
      remove.className = "btn btn-secondary box-remove";
      remove.type = "button";
      remove.dataset.id = id;
      remove.textContent = "Remove";
      remove.setAttribute("aria-label", "Remove " + pastry.name + " from your box");

      item.append(image, name, remove);
      boxList.appendChild(item);
    });
    boxEmpty.hidden = picked.length > 0;
    boxList.hidden = picked.length === 0;

    // 3. Register: "2 of 3 picked" (announced to screen readers by aria-live)
    registerCount.textContent = picked.length + " of " + FREEBIE_LIMIT + " picked";

    // 4. Claim button: only works when something is picked
    claimButton.disabled = picked.length === 0;
  }

  /* ---------- Picking and removing ---------- */
  function addPastry(id) {
    if (picked.indexOf(id) !== -1) return; // already in the box

    if (picked.length >= FREEBIE_LIMIT) {
      // At the limit: don't add, and explain how to swap
      limitMessage.textContent = "You can pick " + FREEBIE_LIMIT + ". Remove one to swap.";
      return;
    }

    picked = [...picked, id];          // new array with the new id at the end
    limitMessage.textContent = "";
    render(id);
  }

  function removePastry(id) {
    picked = picked.filter(function (pickedId) { return pickedId !== id; }); // new array without it
    limitMessage.textContent = "";
    render();
  }

  function togglePastry(id) {
    if (picked.indexOf(id) !== -1) {
      removePastry(id);
    } else {
      addPastry(id);
    }
  }

  // Clicking a pastry in the case toggles it (one listener for all buttons)
  caseList.addEventListener("click", function (event) {
    const button = event.target.closest(".pastry");
    if (!button || !findPastry(button.dataset.id)) return;
    togglePastry(button.dataset.id);
  });

  // Remove button inside the box
  boxList.addEventListener("click", function (event) {
    const button = event.target.closest(".box-remove");
    if (!button) return;
    const id = button.dataset.id;
    removePastry(id);

    // The Remove button just disappeared, so put keyboard focus on the same
    // pastry in the case instead of losing it
    const pastryButton = caseList.querySelector('.pastry[data-id="' + id + '"]');
    if (pastryButton) pastryButton.focus();
  });

  /* ---------- Optional extra: drag a pastry into the box ----------
     Clicking always works, because dragging does not work on phones or with a
     keyboard. You can delete this whole block and the page still works. */
  pastryButtons.forEach(function (button) {
    button.setAttribute("draggable", "true");
    const image = button.querySelector("img");
    if (image) image.draggable = false; // drag the whole button, not just the picture
  });

  caseList.addEventListener("dragstart", function (event) {
    const button = event.target.closest(".pastry");
    if (!button) return;
    event.dataTransfer.setData("text/plain", button.dataset.id); // remember which pastry
    event.dataTransfer.effectAllowed = "copy";
  });

  box.addEventListener("dragover", function (event) {
    event.preventDefault();            // this is what allows a drop here
    box.classList.add("drag-over");
  });

  box.addEventListener("dragleave", function (event) {
    if (!box.contains(event.relatedTarget)) box.classList.remove("drag-over");
  });

  box.addEventListener("drop", function (event) {
    event.preventDefault();
    box.classList.remove("drag-over");
    const id = event.dataTransfer.getData("text/plain");
    if (findPastry(id)) addPastry(id);
  });

  /* ---------- Claim: put the picks in the cart ---------- */
  claimButton.addEventListener("click", function () {
    if (picked.length === 0) return;

    // The cart comes from js/cart-store.js (Stacey). Check it loaded.
    if (typeof CartStore === "undefined") {
      limitMessage.textContent = "The cart is not available right now. Please reload the page.";
      return;
    }

    // 1. Remove old freebies first, so claiming twice never doubles them
    CartStore.getItems()
      .filter(function (item) { return item.type === "freebie"; })
      .forEach(function (item) { CartStore.removeItem(item.id); });

    // 2. Add one cart item per picked pastry (free, quantity 1)
    picked.forEach(function (id) {
      const pastry = findPastry(id);
      if (!pastry) return;
      CartStore.addItem({
        type: "freebie",
        name: "Free pastry: " + pastry.name,
        price: 0,
        qty: 1,
        image: pastry.image,
        details: "Freebie (demo)"
      });
    });

    // 3. Fill the dialog with what was claimed, then open it
    claimList.textContent = "";
    picked.forEach(function (id) {
      const pastry = findPastry(id);
      if (!pastry) return;
      const item = document.createElement("li");
      item.textContent = pastry.name;
      claimList.appendChild(item);
    });

    if (typeof dialog.showModal === "function") {
      dialog.showModal();
    }
  });

  // When the dialog closes (Keep browsing or Esc), return focus to the Claim button
  dialog.addEventListener("close", function () {
    claimButton.focus();
  });

  // First draw: empty box, "0 of 3 picked", Claim disabled
  render();
})();