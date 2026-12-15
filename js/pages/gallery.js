// filters gallery cakes and connects them to the cart and builder
import { GalleryCakes } from '../builder/logic/gallery.js';
import { CartStore } from '../shared/cart-store.js';

const filterButtons = document.querySelectorAll(".filter-buttons button");
const cards = document.querySelectorAll(".cake-card");
const status = document.querySelector(".filter-status");
const emptyMessage = document.querySelector(".filter-empty");
cards.forEach(card => {
  const id = card.querySelector("img").getAttribute("src").split("/").pop().replace(/\.webp$/, "");
  const cake = GalleryCakes?.get(id);
  if (!cake) return;
  card.dataset.cakeId = id;
  const customize = card.querySelector("a[href='builder.html']");
  const url = "builder.html?from=" + encodeURIComponent(id);
  if (cake.starter) {
    customize.href = url;
    customize.hidden = false;
  } else if (cake.model) {
    const view = document.createElement("a");
    view.className = "cake-reference-link";
    view.href = url;
    view.textContent = "3D";
    view.setAttribute("aria-label", "Customize " + cake.title + " in 3D");
    card.append(view);
  }
});
// keep the count and empty message in step with the visible cards
function applyFilter(filter) {
  let count = 0;
  filterButtons.forEach(function(button) {
    button.setAttribute("aria-pressed", button.dataset.filter === filter);
  });
  cards.forEach(function(card) {
    card.hidden = !(filter === "all" || card.dataset.category === filter);
    if (!card.hidden) {
      count++;
    }
  });
  status.textContent = "Showing " + count + (count === 1 ? " cake" : " cakes");
  emptyMessage.hidden = count !== 0;
}
filterButtons.forEach(function(button) {
  button.addEventListener("click", function() {
    applyFilter(button.dataset.filter);
  });
});
document.querySelectorAll(".add-to-cart").forEach(function(button) {
  button.addEventListener("click", function() {
    const card = button.closest(".cake-card");
    CartStore.addItem({
      type: "catalog",
      name: card.dataset.name,
      price: card.dataset.price === "" ? null : Number(card.dataset.price),
      qty: 1,
      image: card.querySelector("img").getAttribute("src"),
      details: card.dataset.category
    });
    status.textContent = "Added " + card.dataset.name + " to your cart";
  });
});
const wanted = (new URLSearchParams(location.search).get("category") || "").toLowerCase();
const known = Array.from(filterButtons).some(function(button) {
  return button.dataset.filter === wanted;
});
applyFilter(known ? wanted : "all");
