// shares local dates and clipboard access between inquiry forms
// use local time so a morning in iloilo has the right date
export function todayString() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return now.getFullYear() + "-" + month + "-" + day;
}

// keep a manual way to copy when the browser blocks clipboard access
export function copyText(text, success, fallback) {
  if (!navigator.clipboard || !window.isSecureContext) {
    fallback();
    return;
  }
  navigator.clipboard.writeText(text).then(success, fallback);
}
