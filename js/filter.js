// filter.js - Cakes page script (owner: Stacey).
// 1) Filter buttons show one category at a time. 2) "Add to cart" buttons use CartStore.

(function () {
  const filterButtons = document.querySelectorAll(".filter-buttons button");
  const cards = document.querySelectorAll(".cake-card");
  const status = document.querySelector(".filter-status");
  const emptyMessage = document.querySelector(".filter-empty");

  // Show only the cards of one category ("all" shows every card).
  function applyFilter(filter) {
    let count = 0;

    filterButtons.forEach(function (button) {
      // true/false becomes the text "true"/"false", which is what aria-pressed needs
      button.setAttribute("aria-pressed", button.dataset.filter === filter);
    });

    cards.forEach(function (card) {
      card.hidden = !(filter === "all" || card.dataset.category === filter);
      if (!card.hidden) {
        count++;
      }
    });

    status.textContent = "Showing " + count + (count === 1 ? " cake" : " cakes");
    emptyMessage.hidden = count !== 0;
  }

  filterButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      applyFilter(button.dataset.filter);
    });
  });

  // Add to cart: read the cake's info from the card's data-* attributes.
  document.querySelectorAll(".add-to-cart").forEach(function (button) {
    button.addEventListener("click", function () {
      const card = button.closest(".cake-card");

      try {
        CartStore.addItem({
          type: "catalog",
          name: card.dataset.name,
          price: card.dataset.price === "" ? null : Number(card.dataset.price), // "" = Price on inquiry
          qty: 1,
          image: card.querySelector("img")?.getAttribute("src") || "",
          details: card.dataset.category
        });

        status.textContent = "Added " + card.dataset.name + " to your cart";
      } catch (_) {
        status.textContent = "This item could not be saved. Free some browser storage and try again.";
      }
    });
  });

  // On page load, use ?category=wedding from the link (an unknown category shows all cakes).
  const wanted = (new URLSearchParams(location.search).get("category") || "").toLowerCase();
  const known = Array.from(filterButtons).some(function (button) {
    return button.dataset.filter === wanted;
  });
  applyFilter(known ? wanted : "all");
})();
