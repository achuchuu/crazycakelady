// runs the practice pastry picker and shows the choices in the box
import { CartStore } from '../shared/cart-store.js';

// the limit applies to the whole box
const FREEBIE_LIMIT = 3;
const PASTRIES = [
  { id: "cookie", name: "Cookie", image: "images/freebies/cookie.svg", alt: "Illustration of a cookie" },
  { id: "cupcake", name: "Cupcake", image: "images/freebies/cupcake.svg", alt: "Illustration of a cupcake" },
  { id: "macaron", name: "Macaron", image: "images/freebies/macaron.svg", alt: "Illustration of a macaron" },
  { id: "brownie", name: "Brownie", image: "images/freebies/brownie.svg", alt: "Illustration of a brownie" },
  { id: "croissant", name: "Croissant", image: "images/freebies/croissant.svg", alt: "Illustration of a croissant" }
];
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
let picked = [];

function findPastry(id) {
  return PASTRIES.find(function(pastry) { return pastry.id === id; });
}

// use the same picks for the display case and the count
function render(newId) {
  pastryButtons.forEach(function(button) {
    button.setAttribute("aria-pressed", String(picked.indexOf(button.dataset.id) !== -1));
  });
  boxList.textContent = "";
  picked.forEach(function(id) {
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
  registerCount.textContent = picked.length + " of " + FREEBIE_LIMIT + " picked";
  claimButton.disabled = picked.length === 0;
}

// check the limit before adding anything to the box
function addPastry(id) {
  if (picked.indexOf(id) !== -1) return;
  if (picked.length >= FREEBIE_LIMIT) {
    limitMessage.textContent = "You can pick " + FREEBIE_LIMIT + ". Remove one to swap.";
    return;
  }
  picked = [...picked, id];
  limitMessage.textContent = "";
  render(id);
}

function removePastry(id) {
  picked = picked.filter(function(pickedId) { return pickedId !== id; });
  limitMessage.textContent = "";
  render();
}

// tapping a chosen pastry again lets the customer take it out
function togglePastry(id) {
  if (picked.indexOf(id) !== -1) {
    removePastry(id);
  } else {
    addPastry(id);
  }
}
caseList.addEventListener("click", function(event) {
  const button = event.target.closest(".pastry");
  if (!button || !findPastry(button.dataset.id)) return;
  togglePastry(button.dataset.id);
});
boxList.addEventListener("click", function(event) {
  const button = event.target.closest(".box-remove");
  if (!button) return;
  const id = button.dataset.id;
  removePastry(id);
  const pastryButton = caseList.querySelector('.pastry[data-id="' + id + '"]');
  if (pastryButton) pastryButton.focus();
});
pastryButtons.forEach(function(button) {
  button.setAttribute("draggable", "true");
  const image = button.querySelector("img");
  if (image) image.draggable = false;
});
caseList.addEventListener("dragstart", function(event) {
  const button = event.target.closest(".pastry");
  if (!button) return;
  event.dataTransfer.setData("text/plain", button.dataset.id);
  event.dataTransfer.effectAllowed = "copy";
});
box.addEventListener("dragover", function(event) {
  event.preventDefault();
  box.classList.add("drag-over");
});
box.addEventListener("dragleave", function(event) {
  if (!box.contains(event.relatedTarget)) box.classList.remove("drag-over");
});
box.addEventListener("drop", function(event) {
  event.preventDefault();
  box.classList.remove("drag-over");
  const id = event.dataTransfer.getData("text/plain");
  if (findPastry(id)) addPastry(id);
});
claimButton.addEventListener("click", function() {
  if (picked.length === 0) return;
  if (typeof CartStore === "undefined") {
    limitMessage.textContent = "The cart is not available right now. Please reload the page.";
    return;
  }
  CartStore.getItems()
    .filter(function(item) { return item.type === "freebie"; })
    .forEach(function(item) { CartStore.removeItem(item.id); });
  picked.forEach(function(id) {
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
  claimList.textContent = "";
  picked.forEach(function(id) {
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
dialog.addEventListener("close", function() {
  claimButton.focus();
});
render();
