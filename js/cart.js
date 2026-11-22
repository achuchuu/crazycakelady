// cart.js - Cart page script (owner: Stacey).
// 1) Draws the cart items, 2) handles quantity / remove / clear, 3) builds the inquiry message.

(function () {
  const emptyBox = document.querySelector(".cart-empty");
  const fullBox = document.querySelector(".cart-full");
  const list = document.querySelector(".cart-list");
  const totalText = document.querySelector(".cart-total");
  const form = document.getElementById("inquiry-form");
  const nameInput = document.getElementById("inquiry-name");
  const dateInput = document.getElementById("inquiry-date");
  const timeInput = document.getElementById("inquiry-time");
  const notesInput = document.getElementById("inquiry-notes");
  const result = document.querySelector(".inquiry-result");
  const messageBox = document.getElementById("inquiry-text");
  const copyStatus = document.querySelector(".copy-status");

  // Formats numbers as pesos, for example 1800 becomes "₱1,800"
  const money = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", maximumFractionDigits: 0 });

  // Make an element and set its text with textContent (not innerHTML, because details can hold typed text)
  function makeElement(tag, text) {
    const element = document.createElement(tag);
    element.textContent = text;
    return element;
  }

  function makeButton(text, label, key, onClick, className) {
    const button = makeElement("button", text);
    button.type = "button";
    button.dataset.key = key; // used by putFocusBack() after the page is drawn again
    button.className = className || "btn btn-secondary";
    button.setAttribute("aria-label", label);
    button.addEventListener("click", onClick);
    return button;
  }

  // Build one cart row for one item
  function makeRow(item, index) {
    const row = document.createElement("li");
    row.className = "cart-item";
    row.dataset.type = item.type; // cart.css styles catalog, custom and freebie rows a little differently

    const picture = document.createElement("img");
    picture.src = item.image;
    picture.alt = "Picture of " + item.name;

    let priceText = "Price on inquiry";
    if (item.type === "freebie") {
      priceText = "FREE";
    } else if (item.price !== null) {
      priceText = (item.priceKind === "starting" ? "Starting price " : "Sample price ") + money.format(item.price * item.qty);
    }

    const info = document.createElement("div");
    info.className = "cart-info";
    const details = makeElement("p", item.details);
    details.className = "cart-details";
    const price = makeElement("p", priceText);
    price.className = "cart-price";
    info.append(makeElement("strong", item.name), details, price);

    const actions = document.createElement("div");
    actions.className = "cart-actions";

    // Freebies always stay at quantity 1, so they get no quantity controls
    if (item.type !== "freebie") {
      const quantity = document.createElement("input");
      quantity.type = "number";
      quantity.min = 1;
      quantity.max = 20;
      quantity.value = item.qty;
      quantity.className = "qty-input";
      quantity.setAttribute("aria-label", "Quantity for " + item.name);
      quantity.dataset.key = "qty-" + index;
      quantity.addEventListener("change", function () {
        // Wait a moment so the Tab key can finish moving focus first. Then putFocusBack() keeps it there.
        setTimeout(function () {
          CartStore.updateQty(item.id, quantity.value);
        }, 0);
      });

      actions.append(
        makeButton("−", "Decrease quantity of " + item.name, "minus-" + index, function () {
          CartStore.updateQty(item.id, item.qty - 1);
        }, "qty-btn"),
        quantity,
        makeButton("+", "Increase quantity of " + item.name, "plus-" + index, function () {
          CartStore.updateQty(item.id, item.qty + 1);
        }, "qty-btn")
      );
    }

    actions.append(makeButton("Remove", "Remove " + item.name + " from the cart", "remove-" + index, function () {
      CartStore.removeItem(item.id);
    }, "cart-remove"));

    if (item.image) row.append(picture);
    row.append(info, actions);
    return row;
  }

  // After a redraw the old buttons are gone, so keyboard focus would jump to the top of the page.
  // This focuses the control in the same row position again. If that row is gone (the last row
  // was removed) it uses the last row, and if the cart is empty it uses the "Browse cakes" link.
  function putFocusBack(key) {
    if (key === undefined) {
      return; // focus was not on a cart control, so leave it alone
    }
    const target = list.querySelector("[data-key='" + key + "']") ||
      list.querySelector("li:last-child [data-key^='remove-']") ||
      emptyBox.querySelector("a");
    target.focus();
  }

  // Draw the whole page again from the saved cart
  function render() {
    const items = CartStore.getItems();
    const focusedKey = document.activeElement.dataset.key; // undefined when focus is somewhere else

    emptyBox.hidden = items.length > 0;
    fullBox.hidden = items.length === 0;
    result.hidden = true; // an old message would not match the new cart

    list.textContent = "";
    items.forEach(function (item, index) {
      list.appendChild(makeRow(item, index));
    });

    let text = "Total: " + money.format(CartStore.total());
    const inquiryCount = items.filter(function (item) {
      return item.price === null;
    }).length;
    if (inquiryCount > 0) {
      text += " + " + inquiryCount + (inquiryCount === 1 ? " item" : " items") + " priced on inquiry";
    }
    totalText.textContent = text;
    renderReceipt(items, inquiryCount);
    putFocusBack(focusedKey);
  }

  /* ---------- Receipt summary (the paper slip beside the cart) ---------- */
  const receiptLines = document.querySelector(".receipt__lines");
  const receiptTotal = document.querySelector(".receipt__total-value");
  const receiptInquiry = document.querySelector(".receipt__inquiry");
  const momentValue = document.querySelector(".receipt__moment-value");

  // One line per item: "2×  Floral cake ........ ₱1,200"
  function renderReceipt(items, inquiryCount) {
    if (!receiptLines) return; // page without the receipt
    receiptLines.textContent = "";
    items.forEach(function (item) {
      let price = "On inquiry";
      if (item.type === "freebie") {
        price = "Free";
      } else if (item.price !== null) {
        price = money.format(item.price * item.qty);
      }
      const line = document.createElement("li");
      line.className = "receipt__line";
      const parts = [["receipt__qty", item.qty + "×"], ["receipt__name", item.name], ["receipt__price", price]];
      parts.forEach(function (part) {
        const span = makeElement("span", part[1]);
        span.className = part[0];
        line.appendChild(span);
      });
      receiptLines.appendChild(line);
    });
    // Only "on inquiry" items: say so instead of showing ₱0
    receiptTotal.textContent = CartStore.total() === 0 && inquiryCount > 0 ? "On inquiry" : money.format(CartStore.total());
    receiptInquiry.textContent = inquiryCount > 0
      ? "+ " + inquiryCount + (inquiryCount === 1 ? " item" : " items") + " priced on inquiry"
      : "";
  }

  // "Your sweet moment": the event date and time from the form, as they are typed
  function renderMoment() {
    if (!momentValue) return;
    if (dateInput.value === "") {
      momentValue.textContent = "Pick your event date below";
      return;
    }
    const day = new Date(dateInput.value + "T00:00").toLocaleDateString("en-PH",
      { weekday: "short", day: "numeric", month: "short", year: "numeric" });
    momentValue.textContent = day + (timeInput.value ? " · " + formatTime(timeInput.value) : "");
  }

  if (momentValue) {
    dateInput.addEventListener("input", renderMoment);
    timeInput.addEventListener("input", renderMoment);
    renderMoment();
  }

  // Show or clear the error under one field. Returns true when the field is fine.
  function setError(input, message) {
    const error = document.getElementById(input.id + "-error");
    error.textContent = message;
    error.hidden = message === "";
    input.setAttribute("aria-invalid", message !== "");
    return message === "";
  }

  function formIsValid() {
    // Today as YYYY-MM-DD from the LOCAL date (toISOString() uses UTC and can be a day off in the Philippines)
    const now = new Date();
    const today = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");

    let dateMessage = "";
    if (dateInput.value === "") {
      dateMessage = "Please choose the event date.";
    } else if (dateInput.value < today) {
      dateMessage = "The event date can't be in the past.";
    }

    // All three checks run, so every wrong field shows its error at the same time
    const nameOk = setError(nameInput, nameInput.value.trim() === "" ? "Please enter your name." : "");
    const dateOk = setError(dateInput, dateMessage);
    const timeOk = setError(timeInput, timeInput.value === "" ? "Please choose the event time." : "");
    return nameOk && dateOk && timeOk;
  }

  // "15:00" becomes "3:00 PM"
  function formatTime(text) {
    const parts = text.split(":");
    const hour = Number(parts[0]);
    return (hour % 12 || 12) + ":" + parts[1] + (hour < 12 ? " AM" : " PM");
  }

  // Put the whole inquiry together as plain text, one line at a time
  function buildMessage() {
    const lines = ["Hi Crazy Cake Lady! I'd like to inquire about:"];

    CartStore.getItems().forEach(function (item) {
      let line = "- " + item.qty + " × " + item.name;
      if (item.type !== "freebie") {
        const price = item.price === null ? "Price on inquiry" : (item.priceKind === "starting" ? "Starting price " : "Sample price ") + money.format(item.price);
        line += " (" + item.details + ") – " + price;
      }
      lines.push(line);
    });

    lines.push("Event: " + dateInput.value + ", " + formatTime(timeInput.value));
    lines.push("Name: " + nameInput.value.trim());
    if (notesInput.value.trim() !== "") {
      lines.push("Notes: " + notesInput.value.trim());
    }
    return lines.join("\n");
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault(); // the form stays on this page, nothing is sent anywhere

    if (!formIsValid()) {
      form.querySelector("[aria-invalid='true']").focus();
      return;
    }
    messageBox.value = buildMessage();
    copyStatus.textContent = "";
    result.hidden = false;
  });

  document.querySelector(".copy-message").addEventListener("click", function () {
    // Without the clipboard (or if it says no), select the text so the person can press Ctrl+C
    function selectText() {
      messageBox.select();
      copyStatus.textContent = "Press Ctrl+C to copy";
    }

    if (!navigator.clipboard) {
      selectText();
      return;
    }
    navigator.clipboard.writeText(messageBox.value).then(function () {
      copyStatus.textContent = "Message copied.";
    }, selectText);
  });

  document.querySelector(".clear-cart").addEventListener("click", function () {
    if (confirm("Remove everything from your cart?")) {
      CartStore.clear();
      emptyBox.querySelector("a").focus();
    }
  });

  document.addEventListener("cart:change", render);
  render();
})();
