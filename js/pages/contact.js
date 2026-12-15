// checks the practice form and prepares a summary on this page
import { todayString, copyText } from '../shared/forms.js';

const form = document.getElementById("inquiry-form");
const summaryBox = form.querySelector(".error-summary");
const successBox = document.getElementById("form-success");
const successHeading = document.getElementById("success-heading");
const summaryText = document.getElementById("summary-text");
const copyButton = document.getElementById("copy-summary");
const startOverButton = document.getElementById("start-over");
const copyStatus = successBox.querySelector(".copy-status");
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const MESSAGE_MIN = 10;
const MESSAGE_MAX = 1000;
const NAME_PATTERN = /^[A-Za-zÀ-ÿñÑ' -]{2,50}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_PATTERN = /^(09|\+639)\d{9}$/;
const FIELDS = [
  { id: "first-name", label: "First name" },
  { id: "last-name", label: "Last name" },
  { id: "email", label: "Email" },
  { id: "phone", label: "Phone" },
  { id: "date", label: "Preferred date" },
  { id: "time", label: "Preferred time" },
  { id: "occasion", label: "Occasion" },
  { id: "cake-type", label: "Cake type" },
  { id: "message", label: "Message" },
  { id: "photo", label: "Reference photo" }
];

function getValue(id) {
  return document.getElementById(id).value.trim();
}

function getControls(id) {
  if (id === "occasion") {
    return Array.from(form.querySelectorAll('input[name="occasion"]'));
  }
  return [document.getElementById(id)];
}

// allow names that include spaces and accents
function checkName(value, label) {
  if (value === "") return "Enter your " + label + ".";
  if (!NAME_PATTERN.test(value)) {
    return "Use letters only (2 to 50 characters) for your " + label + ".";
  }
  return "";
}

const rules = {
  "first-name": function() {
    return checkName(getValue("first-name"), "first name");
  },
  "last-name": function() {
    return checkName(getValue("last-name"), "last name");
  },
  "email": function() {
    const value = getValue("email");
    if (value === "") return "Enter your email address.";
    if (!EMAIL_PATTERN.test(value)) return "Enter an email like ana@example.com.";
    return "";
  },
  "phone": function() {
    const cleaned = getValue("phone").replace(/[\s-]/g, "");
    if (cleaned === "") return "Enter your phone number.";
    if (!PHONE_PATTERN.test(cleaned)) {
      return "Enter a PH mobile number like 0917 123 4567";
    }
    return "";
  },
  "date": function() {
    const value = getValue("date");
    if (value === "") return "Choose a preferred date.";
    if (value < todayString()) return "Choose today or a later date.";
    return "";
  },
  "time": function() {
    if (getValue("time") === "") return "Choose a preferred time.";
    return "";
  },
  "occasion": function() {
    if (!form.querySelector('input[name="occasion"]:checked')) {
      return "Choose an occasion.";
    }
    return "";
  },
  "cake-type": function() {
    if (getValue("cake-type") === "") return "Choose a cake type.";
    return "";
  },
  "message": function() {
    const length = getValue("message").length;
    if (length === 0) return "Tell us about the cake you want.";
    if (length < MESSAGE_MIN) {
      return "Write at least " + MESSAGE_MIN + " characters (you have " + length + ").";
    }
    if (length > MESSAGE_MAX) {
      return "Keep it to " + MESSAGE_MAX + " characters or fewer (you have " + length + ").";
    }
    return "";
  },
  "photo": function() {
    const file = document.getElementById("photo").files[0];
    if (!file) return "";
    if (!file.type.startsWith("image/")) {
      return "Choose an image file (for example JPG, PNG or WebP).";
    }
    if (file.size > MAX_PHOTO_BYTES) {
      return "The photo must be 5 MB or smaller.";
    }
    return "";
  }
};
// link the error to the field so it can be read on focus
function showError(id, message) {
  const errorText = document.getElementById(id + "-error");
  errorText.textContent = message;
  errorText.hidden = false;
  getControls(id).forEach(function(control) {
    control.setAttribute("aria-invalid", "true");
  });
}

function clearError(id) {
  const errorText = document.getElementById(id + "-error");
  errorText.textContent = "";
  errorText.hidden = true;
  getControls(id).forEach(function(control) {
    control.removeAttribute("aria-invalid");
  });
}

function validateField(id) {
  const message = rules[id]();
  if (message) {
    showError(id, message);
  } else {
    clearError(id);
  }
  return message;
}

// show all missing details in one pass
function validateAll() {
  const problems = [];
  FIELDS.forEach(function(field) {
    const message = validateField(field.id);
    if (message) {
      problems.push({ id: field.id, label: field.label, message: message });
    }
  });
  return problems;
}

// put the problems together with links back to the fields
function showSummary(problems) {
  summaryBox.textContent = "";
  const title = document.createElement("p");
  title.textContent =
    "Please fix " + problems.length + (problems.length === 1 ? " problem:" : " problems:");
  const list = document.createElement("ul");
  problems.forEach(function(problem) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.href = "#" + problem.id;
    link.textContent = problem.label + ": " + problem.message;
    item.appendChild(link);
    list.appendChild(item);
  });
  summaryBox.appendChild(title);
  summaryBox.appendChild(list);
  summaryBox.hidden = false;
  summaryBox.focus();
}

function hideSummary() {
  summaryBox.hidden = true;
  summaryBox.textContent = "";
}
summaryBox.addEventListener("click", function(event) {
  const link = event.target.closest("a");
  if (!link) return;
  event.preventDefault();
  const target = document.getElementById(link.getAttribute("href").slice(1));
  if (target) target.focus();
});

function revalidateIfShowingError(id) {
  if (!document.getElementById(id + "-error").hidden) {
    validateField(id);
  }
}
FIELDS.forEach(function(field) {
  getControls(field.id).forEach(function(control) {
    if (field.id !== "occasion") {
      control.addEventListener("blur", function() {
        validateField(field.id);
      });
    }
    control.addEventListener("input", function() {
      revalidateIfShowingError(field.id);
    });
    control.addEventListener("change", function() {
      revalidateIfShowingError(field.id);
    });
  });
});
const occasionGroup = form.querySelector("fieldset");
occasionGroup.addEventListener("focusout", function(event) {
  if (!occasionGroup.contains(event.relatedTarget)) {
    validateField("occasion");
  }
});
form.addEventListener("submit", function(event) {
  event.preventDefault();
  const problems = validateAll();
  if (problems.length > 0) {
    showSummary(problems);
    return;
  }
  hideSummary();
  showSuccess();
});
// keep the summary on this device until the customer copies it
function buildSummary() {
  const addons = Array.from(form.querySelectorAll('input[name="addons"]:checked'))
    .map(function(box) { return box.value; });
  const photo = document.getElementById("photo").files[0];
  return [
    "Name: " + getValue("first-name") + " " + getValue("last-name"),
    "Email: " + getValue("email"),
    "Phone: " + getValue("phone"),
    "Preferred date: " + getValue("date"),
    "Preferred time: " + getValue("time"),
    "Occasion: " + form.querySelector('input[name="occasion"]:checked').value,
    "Cake type: " + getValue("cake-type"),
    "Add-ons: " + (addons.length ? addons.join(", ") : "None"),
    "Message: " + getValue("message"),
    "Reference photo: " + (photo ? photo.name + " (attach it yourself in Messenger)" : "None")
  ].join("\n");
}

function showSuccess() {
  successHeading.textContent =
    "Thank you, " + getValue("first-name") + "! Your details are complete.";
  summaryText.value = buildSummary();
  copyStatus.textContent = "";
  form.hidden = true;
  successBox.hidden = false;
  successBox.focus();
}

function setCopyStatus(message) {
  copyStatus.textContent = message;
}

// select the text if the browser blocks a direct copy
function fallbackCopy() {
  summaryText.select();
  let worked = false;
  try {
    worked = document.execCommand("copy");
  } catch (error) {
    worked = false;
  }
  setCopyStatus(worked ? "Summary copied." : "Could not copy. Select the text and copy it yourself.");
}
copyButton.addEventListener("click", function() {
  copyText(summaryText.value, () => setCopyStatus("Summary copied."), fallbackCopy);
});
startOverButton.addEventListener("click", function() {
  form.reset();
  FIELDS.forEach(function(field) { clearError(field.id); });
  hideSummary();
  setCopyStatus("");
  successBox.hidden = true;
  form.hidden = false;
  document.getElementById("first-name").focus();
});
