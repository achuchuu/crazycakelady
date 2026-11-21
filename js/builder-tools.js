/* Builder tools (Shanti): undo, duplicate, save/load and PNG export.
   Phase 4 stub: only proves that builder.js and this file can talk.
   builder.js (Jehna) fires "builder:change" after every change, with
   detail = { state, fromHistory }. Phase 5 fills in the real tools. */
(function () {
  "use strict";

  document.addEventListener("builder:change", function (event) {
    const detail = event.detail;
    // Phase 4 check: put a breakpoint on the next line, change an option
    // in the builder, and confirm the breakpoint is hit.
    if (!detail || !detail.state) return;
  });
})();
