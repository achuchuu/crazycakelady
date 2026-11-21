/* js/validation.js (Danielle)
   Contact page: validates the inquiry form in the browser.
   This is a static site. Nothing is sent or stored anywhere, so the success
   screen says "demo" and never claims the message went anywhere.
   Everything is inside one IIFE so we add no globals. */
(function () {
  "use strict";

  const form = document.getElementById("inquiry-form");
  if (!form) return; // this script only does something on contact.html

  const summaryBox = form.querySelector(".error-summary");
  const successBox = document.getElementById("form-success");
  const successHeading = document.getElementById("success-heading");
  const summaryText = document.getElementById("summary-text");
  const copyButton = document.getElementById("copy-summary");
  const startOverButton = document.getElementById("start-over");
  const copyStatus = successBox.querySelector(".copy-status");

  /* ---------- Settings ---------- */
  const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB
  const MESSAGE_MIN = 10;
  const MESSAGE_MAX = 1000;

  // Letters (including ñ and accented letters), apostrophe, space and dash
  const NAME_PATTERN = /^[A-Za-zÀ-ÿñÑ' -]{2,50}$/;
  const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const PHONE_PATTERN = /^(09|\+639)\d{9}$/;

  // Every field in page order. "label" is used in the error list and the summary.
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

  /* ---------- Small helpers ---------- */

  // Trimmed text value of a field
  function getValue(id) {
    return document.getElementById(id).value.trim();
  }

  // The element(s) that hold the value. The occasion is a group of radios.
  function getControls(id) {
    if (id === "occasion") {
      return Array.from(form.querySelectorAll('input[name="occasion"]'));
    }
    return [document.getElementById(id)];
  }

  // Today as a LOCAL "YYYY-MM-DD" string.
  // We don't use toISOString() because it gives the UTC date, which is
  // still "yesterday" before 8 AM in the Philippines (UTC+8).
  function todayString() {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return now.getFullYear() + "-" + month + "-" + day;
  }

  /* ---------- Rules: one function per field ----------
     Each returns an error message, or "" when the value is fine. */

  function checkName(value, label) {
    if (value === "") return "Enter your " + label + ".";
    if (!NAME_PATTERN.test(value)) {
      return "Use letters only (2 to 50 characters) for your " + label + ".";
    }
    return "";
  }

  const rules = {
    "first-name": function () {
      return checkName(getValue("first-name"), "first name");
    },

    "last-name": function () {
      return checkName(getValue("last-name"), "last name");
    },

    "email": function () {
      const value = getValue("email");
      if (value === "") return "Enter your email address.";
      if (!EMAIL_PATTERN.test(value)) return "Enter an email like ana@example.com.";
      return "";
    },

    "phone": function () {
      // Remove spaces and dashes first, so "0917 123-4567" passes
      const cleaned = getValue("phone").replace(/[\s-]/g, "");
      if (cleaned === "") return "Enter your phone number.";
      if (!PHONE_PATTERN.test(cleaned)) {
        return "Enter a PH mobile number like 0917 123 4567";
      }
      return "";
    },

    "date": function () {
      const value = getValue("date");
      if (value === "") return "Choose a preferred date.";
      // Both are "YYYY-MM-DD" text, so comparing them as text compares the dates
      if (value < todayString()) return "Choose today or a later date.";
      return "";
    },

    "time": function () {
      if (getValue("time") === "") return "Choose a preferred time.";
      return "";
    },

    "occasion": function () {
      if (!form.querySelector('input[name="occasion"]:checked')) {
        return "Choose an occasion.";
      }
      return "";
    },

    "cake-type": function () {
      if (getValue("cake-type") === "") return "Choose a cake type.";
      return "";
    },

    "message": function () {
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

    "photo": function () {
      const file = document.getElementById("photo").files[0];
      if (!file) return ""; // the photo is optional
      if (!file.type.startsWith("image/")) {
        return "Choose an image file (for example JPG, PNG or WebP).";
      }
      if (file.size > MAX_PHOTO_BYTES) {
        return "The photo must be 5 MB or smaller.";
      }
      return "";
    }
  };

  /* ---------- Showing and clearing errors ---------- */

  function showError(id, message) {
    const errorText = document.getElementById(id + "-error");
    errorText.textContent = message; // textContent, never innerHTML
    errorText.hidden = false;
    getControls(id).forEach(function (control) {
      control.setAttribute("aria-invalid", "true");
    });
  }

  function clearError(id) {
    const errorText = document.getElementById(id + "-error");
    errorText.textContent = "";
    errorText.hidden = true;
    getControls(id).forEach(function (control) {
      control.removeAttribute("aria-invalid");
    });
  }

  // Check one field, show or clear its error, and return the message
  function validateField(id) {
    const message = rules[id]();
    if (message) {
      showError(id, message);
    } else {
      clearError(id);
    }
    return message;
  }

  // Check every field. Returns a list of { id, label, message } for the bad ones.
  function validateAll() {
    const problems = [];
    FIELDS.forEach(function (field) {
      const message = validateField(field.id);
      if (message) {
        problems.push({ id: field.id, label: field.label, message: message });
      }
    });
    return problems;
  }

  /* ---------- Error summary at the top of the form ---------- */

  function showSummary(problems) {
    summaryBox.textContent = ""; // empty it before refilling

    const title = document.createElement("p");
    title.textContent =
      "Please fix " + problems.length + (problems.length === 1 ? " problem:" : " problems:");

    const list = document.createElement("ul");
    problems.forEach(function (problem) {
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.href = "#" + problem.id; // jumps to the field
      link.textContent = problem.label + ": " + problem.message;
      item.appendChild(link);
      list.appendChild(item);
    });

    summaryBox.appendChild(title);
    summaryBox.appendChild(list);
    summaryBox.hidden = false;
    summaryBox.focus(); // so keyboard and screen reader users land on it
  }

  function hideSummary() {
    summaryBox.hidden = true;
    summaryBox.textContent = "";
  }

  // Clicking a link in the summary moves focus to that field
  summaryBox.addEventListener("click", function (event) {
    const link = event.target.closest("a");
    if (!link) return;
    event.preventDefault();
    const target = document.getElementById(link.getAttribute("href").slice(1));
    if (target) target.focus();
  });

  /* ---------- When to validate ---------- */

  // Re-check only if this field already shows an error,
  // so the error disappears as soon as the user fixes it
  function revalidateIfShowingError(id) {
    if (!document.getElementById(id + "-error").hidden) {
      validateField(id);
    }
  }

  FIELDS.forEach(function (field) {
    getControls(field.id).forEach(function (control) {
      // blur = the user left the field (radios are handled below)
      if (field.id !== "occasion") {
        control.addEventListener("blur", function () {
          validateField(field.id);
        });
      }
      // input / change = the user is typing or choosing
      control.addEventListener("input", function () {
        revalidateIfShowingError(field.id);
      });
      control.addEventListener("change", function () {
        revalidateIfShowingError(field.id);
      });
    });
  });

  // Radios: only validate when focus leaves the whole group,
  // not when the arrow keys move between the radio buttons
  const occasionGroup = form.querySelector("fieldset");
  occasionGroup.addEventListener("focusout", function (event) {
    if (!occasionGroup.contains(event.relatedTarget)) {
      validateField("occasion");
    }
  });

  /* ---------- Submit ---------- */

  form.addEventListener("submit", function (event) {
    event.preventDefault(); // this form never goes anywhere
    const problems = validateAll();

    if (problems.length > 0) {
      showSummary(problems);
      return;
    }

    hideSummary();
    showSuccess();
  });

  // Plain-text summary of what the user typed
  function buildSummary() {
    const addons = Array.from(form.querySelectorAll('input[name="addons"]:checked'))
      .map(function (box) { return box.value; });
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
    // "Demo" notice is already in the HTML. We never say the message went anywhere.
    successHeading.textContent =
      "Thank you, " + getValue("first-name") + "! Your details are complete.";
    summaryText.value = buildSummary();
    copyStatus.textContent = "";

    form.hidden = true;
    successBox.hidden = false;
    successBox.focus();
  }

  /* ---------- Success buttons ---------- */

  function setCopyStatus(message) {
    copyStatus.textContent = message;
  }

  // Older way to copy, used when the clipboard API isn't available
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

  copyButton.addEventListener("click", function () {
    // The clipboard API only works on https or localhost, so keep a fallback
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(summaryText.value).then(function () {
        setCopyStatus("Summary copied.");
      }, fallbackCopy);
    } else {
      fallbackCopy();
    }
  });

  startOverButton.addEventListener("click", function () {
    form.reset();
    FIELDS.forEach(function (field) { clearError(field.id); });
    hideSummary();
    setCopyStatus("");
    successBox.hidden = true;
    form.hidden = false;
    document.getElementById("first-name").focus();
  });
})();