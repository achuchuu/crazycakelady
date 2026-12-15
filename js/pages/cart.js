// shows the cart and prepares an inquiry for the customer to copy
import { todayString, copyText } from '../shared/forms.js';
import { CartStore } from '../shared/cart-store.js';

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
const storageStatus = document.querySelector(".cart-storage-status");
const recoveryButton = document.querySelector(".cart-recovery");

function showStorage(message) {
  if (storageStatus) {
    storageStatus.textContent = message;
    storageStatus.hidden = !message;
  }
}

function changeCart(action) {
  try { action(); } catch (error) {
    render();
    showStorage(error.message + " The saved cart was not changed.");
  }
}

const money = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", maximumFractionDigits: 0 });

function makeElement(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}

function makeButton(text, label, key, onClick, className) {
  const button = makeElement("button", text);
  button.type = "button";
  button.dataset.key = key;
  button.className = className || "btn btn-secondary";
  button.setAttribute("aria-label", label);
  button.addEventListener("click", onClick);
  return button;
}

// saved designs need a way back to the builder
function makeRow(item, index) {
  const row = document.createElement("li");
  row.className = "cart-item";
  row.dataset.type = item.type;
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
  if (item.type !== "freebie") {
    const quantity = document.createElement("input");
    quantity.type = "number";
    quantity.min = 1;
    quantity.max = 20;
    quantity.value = item.qty;
    quantity.className = "qty-input";
    quantity.setAttribute("aria-label", "Quantity for " + item.name);
    quantity.dataset.key = "qty-" + index;
    quantity.addEventListener("change", function() {
      setTimeout(function() {
        changeCart(() => CartStore.updateQty(item.id, quantity.value));
      }, 0);
    });
    actions.append(
      makeButton("−", "Decrease quantity of " + item.name, "minus-" + index, function() {
        changeCart(() => CartStore.updateQty(item.id, item.qty - 1));
      }, "qty-btn"),
      quantity,
      makeButton("+", "Increase quantity of " + item.name, "plus-" + index, function() {
        changeCart(() => CartStore.updateQty(item.id, item.qty + 1));
      }, "qty-btn")
    );
  }
  actions.append(makeButton("Remove", "Remove " + item.name + " from the cart", "remove-" + index, function() {
    changeCart(() => CartStore.removeItem(item.id));
  }, "cart-remove"));
  if (item.type === "custom") {
    const status = CartStore.designStatus?.(item) || "legacy";
    if (status === "available") {
      const open = makeElement("a", "Reopen editable design");
      open.href = "builder.html#cart=" + encodeURIComponent(item.id);
      open.className = "btn btn-secondary";
      open.dataset.key = "reopen-" + index;
      open.setAttribute("aria-label", "Reopen an independent copy of custom design " + (index + 1));
      actions.append(open);
      info.append(makeElement("p", "Editable snapshot stored. Reopening validates it and makes a copy; it does not change this cart item."));
    } else {
      info.append(makeElement("p", status === "legacy" ?
        "Legacy item: only the summary and picture were saved. An exact editable scene is unavailable." :
        "This editable snapshot needs a compatible Builder. The original stored data is retained."));
    }
    if (item.previewKind === "reference") {
      picture.alt = "Static cake reference, not a rendering of this custom design";
      info.append(makeElement("p", "Static reference only. The editable JSON and specification, not this picture, describe your cake."));
    }
  }
  if (item.image) row.append(picture);
  row.append(info, actions);
  return row;
}

// put focus near the edited item when the list changes
function putFocusBack(key) {
  if (key === undefined) {
    return;
  }
  const target = list.querySelector("[data-key='" + key + "']") ||
    list.querySelector("li:last-child [data-key^='remove-']") ||
    emptyBox.querySelector("a");
  target.focus();
}

function render() {
  const items = CartStore.getItems();
  const focusedKey = document.activeElement?.dataset?.key;
  const storage = CartStore.getStatus?.() || { ok: true };
  showStorage(storage.ok ? "" : storage.message);
  if (recoveryButton) recoveryButton.hidden = storage.ok;
  emptyBox.hidden = items.length > 0 || !storage.ok;
  fullBox.hidden = items.length === 0;
  result.hidden = true;
  list.textContent = "";
  items.forEach(function(item, index) {
    list.appendChild(makeRow(item, index));
  });
  let text = "Priced-item subtotal (starting/sample, not a charge): " + money.format(CartStore.total());
  const inquiryCount = items.reduce(function(count, item) {
    return count + (item.price === null ? item.qty : 0);
  }, 0);
  if (inquiryCount > 0) {
    text += " + " + inquiryCount + (inquiryCount === 1 ? " item" : " items") + " priced on inquiry";
  }
  totalText.textContent = text;
  renderReceipt(items, inquiryCount);
  putFocusBack(focusedKey);
}

const receiptLines = document.querySelector(".receipt__lines");
const receiptTotal = document.querySelector(".receipt__total-value");
const receiptInquiry = document.querySelector(".receipt__inquiry");
const momentValue = document.querySelector(".receipt__moment-value");
// keep the estimate separate from the message to the studio
function renderReceipt(items, inquiryCount) {
  if (!receiptLines) return;
  receiptLines.textContent = "";
  items.forEach(function(item) {
    let price = "On inquiry";
    if (item.type === "freebie") {
      price = "Free";
    } else if (item.price !== null) {
      price = (item.priceKind === "starting" ? "Guide " : "Sample ") + money.format(item.price * item.qty);
    }
    const line = document.createElement("li");
    line.className = "receipt__line";
    const parts = [["receipt__qty", item.qty + "×"], ["receipt__name", item.name], ["receipt__price", price]];
    parts.forEach(function(part) {
      const span = makeElement("span", part[1]);
      span.className = part[0];
      line.appendChild(span);
    });
    receiptLines.appendChild(line);
  });
  receiptTotal.textContent = CartStore.total() === 0 && inquiryCount > 0 ? "On inquiry" : money.format(CartStore.total());
  receiptInquiry.textContent = inquiryCount > 0 ?
    "+ " + inquiryCount + (inquiryCount === 1 ? " item" : " items") + " priced on inquiry" :
    "";
}

function renderMoment() {
  if (!momentValue) return;
  if (dateInput.value === "") {
    momentValue.textContent = "Pick your event date below";
    return;
  }
  const day = new Date(dateInput.value + "T00:00").toLocaleDateString("en-PH", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  momentValue.textContent = day + (timeInput.value ? " · " + formatTime(timeInput.value) : "");
}
if (momentValue) {
  dateInput.addEventListener("input", renderMoment);
  timeInput.addEventListener("input", renderMoment);
  renderMoment();
}

function setError(input, message) {
  const error = document.getElementById(input.id + "-error");
  error.textContent = message;
  error.hidden = message === "";
  input.setAttribute("aria-invalid", message !== "");
  return message === "";
}

// check every field so the customer can fix all the errors at once
function formIsValid() {
  const today = todayString();
  let dateMessage = "";
  if (dateInput.value === "") {
    dateMessage = "Please choose the event date.";
  } else if (dateInput.value < today) {
    dateMessage = "The event date can't be in the past.";
  }
  const nameOk = setError(nameInput, nameInput.value.trim() === "" ? "Please enter your name." : "");
  const dateOk = setError(dateInput, dateMessage);
  const timeOk = setError(timeInput, timeInput.value === "" ? "Please choose the event time." : "");
  return nameOk && dateOk && timeOk;
}

function formatTime(text) {
  const parts = text.split(":");
  const hour = Number(parts[0]);
  return (hour % 12 || 12) + ":" + parts[1] + (hour < 12 ? " AM" : " PM");
}

// the customer chooses where to send this text
function buildMessage() {
  const lines = ["Hi Crazy Cake Lady! I'd like to request a quotation for:",
    "Reference estimates only; please confirm feasibility, availability and the final price."];
  CartStore.getItems().forEach(function(item) {
    let line = "- " + item.qty + " × " + item.name;
    if (item.type !== "freebie") {
      const price = item.price === null ? "Price on inquiry" : (item.priceKind === "starting" ? "Starting price " : "Sample price ") + money.format(item.price);
      line += " (" + item.details + ") - " + price + " per cake";
      if (item.price !== null) line += "; line estimate " + money.format(item.price * item.qty);
    }
    lines.push(line);
    if (item.type === "custom") {
      lines.push("  Cart reference: " + item.id);
      if (item.quotation?.guideDate) lines.push("  Starting guide date: " + item.quotation.guideDate + "; subject to studio confirmation.");
      if (item.price === null && Number.isFinite(item.quotation?.knownSubtotal))
        lines.push("  Known subtotal per cake only: " + money.format(item.quotation.knownSubtotal) + "; unpriced options require a quote.");
      lines.push(CartStore.designStatus?.(item) === "available" ?
        "  I will attach the exact design JSON or complete design sheet manually. This text message alone is not the editable scene." :
        "  This older/unsupported cart item does not provide a verified editable scene; please use its summary as a reference only.");
    }
  });
  lines.push("Event: " + dateInput.value + ", " + formatTime(timeInput.value));
  lines.push("Name: " + nameInput.value.trim());
  if (notesInput.value.trim() !== "") {
    lines.push("Notes: " + notesInput.value.trim());
  }
  lines.push("This draft was prepared locally. Nothing has been sent, ordered or paid on the website.");
  return lines.join("\n");
}
[nameInput, dateInput, timeInput, notesInput].forEach(input => input.addEventListener("input", () => {
  result.hidden = true;
  messageBox.value = "";
  copyStatus.textContent = "";
}));
form.addEventListener("submit", function(event) {
  event.preventDefault();
  const items = CartStore.getItems();
  const storage = CartStore.getStatus?.() || { ok: true };
  if (!storage.ok || !items.length) {
    result.hidden = true;
    showStorage(storage.ok ? "Add an item before preparing an inquiry." : storage.message);
    return;
  }
  if (!formIsValid()) {
    form.querySelector("[aria-invalid='true']").focus();
    return;
  }
  messageBox.value = buildMessage();
  copyStatus.textContent = "";
  result.hidden = false;
});
document.querySelector(".copy-message").addEventListener("click", function() {
  function selectText() {
    messageBox.select();
    copyStatus.textContent = "Press Ctrl+C to copy";
  }
  copyText(messageBox.value, function() {
    copyStatus.textContent = "Message copied, not sent. Paste it into the studio channel yourself.";
  }, selectText);
});
document.querySelector(".clear-cart").addEventListener("click", function() {
  if (confirm("Remove everything from your cart?")) {
    changeCart(() => {
      CartStore.clear();
      emptyBox.querySelector("a").focus();
    });
  }
});
recoveryButton?.addEventListener("click", () => {
  try {
    const raw = CartStore.getRawBackup();
    if (raw === null) throw Error("There is no stored cart value to back up.");
    const url = URL.createObjectURL(new Blob([raw], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    try {
      link.href = url;
      link.download = "crazy-cake-lady-raw-cart-backup.txt";
      document.body.appendChild(link);
      link.click();
    } finally {
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    }
    showStorage("Raw backup download requested. It includes private notes and may contain damaged data; it is not an importable design file. The original cart is unchanged.");
  } catch (error) { showStorage(error.message); }
});
document.addEventListener("cart:change", render);
render();
