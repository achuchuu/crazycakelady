// cart-store.js - shared cart storage (owner: Stacey), loaded on EVERY page.
// The cart is a list of items saved in localStorage under the key "ccl-cart".

(function () {
  const KEY = "ccl-cart";
  const MAX_QTY = 20;

  // Get the saved items. If nothing is saved (or the data is broken), use an empty list.
  function read() {
    try {
      const items = JSON.parse(localStorage.getItem(KEY));
      return Array.isArray(items) ? items.filter(item => item && typeof item.id === "string"
        && typeof item.name === "string" && ["catalog", "custom", "freebie"].includes(item.type))
        .map(item => ({ ...item,
          qty: item.type === "freebie" ? 1 : Math.min(MAX_QTY, Math.max(1, Math.round(Number(item.qty)) || 1)),
          price: typeof item.price === "number" && Number.isFinite(item.price) && item.price >= 0 ? item.price : null,
          image: typeof item.image === "string" ? item.image : "",
          details: typeof item.details === "string" ? item.details : ""
        })) : [];
    } catch {
      return [];
    }
  }

  // Show the total quantity in every ".cart-count" (the number in the header link).
  function updateCount() {
    let count = 0;
    read().forEach(function (item) {
      count += item.qty;
    });
    document.querySelectorAll(".cart-count").forEach(function (el) {
      el.textContent = count;
    });
  }

  // Every change goes through here: save, update the header, tell the other scripts.
  function write(items) {
    localStorage.setItem(KEY, JSON.stringify(items));
    updateCount();
    document.dispatchEvent(new CustomEvent("cart:change"));
  }

  // Add an item. The same catalog cake only raises its quantity.
  function addItem(item) {
    const items = read();
    const same = items.find(function (i) {
      return item.type === "catalog" && i.type === "catalog" && i.name === item.name;
    });

    if (same) {
      updateQty(same.id, same.qty + item.qty); // updateQty also keeps it at MAX_QTY
      return;
    }

    // Make a copy of the item with a unique id (we never change the old array)
    const newItem = { ...item, id: "c-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6) };
    write([...items, newItem]);
  }

  // Find the readable name of an option (like "round" becomes "Round"). Uses the id if not found.
  function nameOf(list, id) {
    const found = list.find(function (option) {
      return option.id === id;
    });
    return found ? found.name : id;
  }

  // Add a design from Jehna's builder. Returns true if saved, false if the browser storage is full.
  // It uses the lists from builder-data.js to write a readable one-line summary.
  function addDesign(state, price, preview = {}) {
    const color = COLORS.find(function (c) {
      return c.hex.toLowerCase() === state.color.toLowerCase();
    });
    const count = state.decorations.length;

    const parts = [
      nameOf(SHAPES, state.shape),
      state.tiers === 1 ? "1 tier" : state.tiers + " tiers",
      nameOf(WEIGHTS, state.weight),
      nameOf(FILLINGS, state.filling),
      color ? color.name : state.color,
      count === 1 ? "1 decoration" : count + " decorations"
    ];
    if (state.message) {
      parts.push("Message: " + state.message);
    }
    if (state.notes) {
      parts.push("Notes: " + state.notes);
    }

    // A small live thumbnail, or a labeled static reference if graphics are unavailable.
    // Jehna's optional live WebGL thumbnail; old two-argument callers still work.
    const hasPreview = typeof preview.image === "string" && preview.image.length <= 150000
      && (/^data:image\/(png|jpeg);base64,/.test(preview.image)
        || /^images\/cake-bases\/preview-(round|square)-([1-5]|tall)\.png$/.test(preview.image));
    const image = hasPreview ? preview.image : typeof window.BuilderTools?.toImage === "function"
      ? window.BuilderTools.toImage(state, 160, "image/jpeg")
      : "images/cake-bases/preview-" + (state.shape === "square" ? "square" : "round")
        + "-" + (state.heightProfile === "tall" ? "tall" : Math.min(5, Math.max(1, Math.round(state.tiers) || 1))) + ".png";
    const details = typeof preview.details === "string"
      ? preview.details.slice(0, 3000) : parts.join(" · ");

    try {
      // type "custom" is never merged, so two designs stay two items
      addItem({ type: "custom", name: "Custom cake design", price: price, qty: 1, image: image, details: details,
        priceKind: ["starting", "sample", "inquiry"].includes(preview.pricing?.kind) ? preview.pricing.kind : "sample" });
      return true;
    } catch {
      if (!preview.silent) alert("Sorry, your cart is full, so this design could not be saved. Please remove an item and try again.");
      return false;
    }
  }

  // Change one item's quantity, always between 1 and MAX_QTY.
  function updateQty(id, qty) {
    const safeQty = Math.min(Math.max(Math.round(Number(qty)) || 1, 1), MAX_QTY);
    write(read().map(function (i) {
      return i.id === id ? { ...i, qty: safeQty } : i;
    }));
  }

  function removeItem(id) {
    write(read().filter(function (i) {
      return i.id !== id;
    }));
  }

  function clear() {
    write([]);
  }

  // Add up price x qty. Items with price null ("Price on inquiry") are skipped.
  function total() {
    let sum = 0;
    read().forEach(function (i) {
      if (typeof i.price === "number") {
        sum += i.price * i.qty;
      }
    });
    return sum;
  }

  // Show the saved count as soon as the page loads.
  updateCount();

  // If the cart changes in another browser tab, update this tab too.
  window.addEventListener("storage", function (event) {
    if (event.key === KEY) {
      updateCount();
      document.dispatchEvent(new CustomEvent("cart:change"));
    }
  });

  // The only thing other pages can use: CartStore.addItem(...), CartStore.total(), etc.
  window.CartStore = { getItems: read, addItem, addDesign, updateQty, removeItem, clear, total };
})();
