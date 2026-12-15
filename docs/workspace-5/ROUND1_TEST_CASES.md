# Integrated Round 1 test cases and results

> The findings below record the earlier source. See the [local checkout update](ROUND1_INTEGRATED_QA.md#local-checkout-update) for the verified cart and browser results.


All executed results below belong to this supplied combined source with the scoped W5 candidate, not the separate earlier workspaces. `PASS-HOST` means actual production JavaScript plus explicit browser-boundary test doubles. It does not mean native browser interaction passed. Full command and output: delivery `evidence/final-regression.tap` (305 pass / 0 fail / 1 skip). The 14 added cases are a subset.

## New cross-module regression cases

| ID | Input / action | Expected | Actually observed |
|---|---|---|---|
| IQ01 | Load native `redo-btn`; add rose; click Undo then Redo through actual workspace listeners | Bind once, correct disabled states, exact state restored, feedback | PASS-HOST; one listener, committed states equal before/after snapshots; real status says redone |
| IQ02 | Add two roses, edit notes, Undo; switch selection 40 times; Redo | Selection cannot change revision/history or erase redo | PASS-HOST; revision/history identical; prior notes edit redone |
| IQ03 | Create redo branch; begin notes draft; click Redo twice | First cancels draft only, second redoes committed action | PASS-HOST; no first-click commit/revision change; second restores notes |
| IQ04 | Ctrl+Y / Meta+Shift+Z events targeted at input, textarea, select, contenteditable | Native editing not prevented and design history unchanged | PASS-HOST. These are mock key events, not OS/assistive-technology tests |
| IQ05 | Round, one tier; add 20 pearls with actual placement search, validate all; JSON export/import; Undo/Redo | Exact scene/IDs/price, one import history action, cap 20 | PASS-HOST; all 20 validated and exact scene restored |
| IQ06 | Square, three tiers; same workflow | Same invariants on square multi-tier state | PASS-HOST; all 20 validated; no size substitution |
| IQ07 | 21-record direct setState and imported document | `CAPACITY_EXCEEDED`, no change in design/history/revision/price | PASS-HOST; no truncation and cap remains 20 |
| IQ08 | Start asynchronous file read; edit then Undo before resolving bytes | `STALE_IMPORT` even if authored values equal start | PASS-HOST; pending import rejected; no newer history overwritten |
| IQ09 | Begin text draft; attempt import, capture and actual share UI | `ACTIVE_EDIT`; draft never serialized; cancel via visible Redo | PASS-HOST; all reject; committed scene exact after cancellation |
| IQ10 | Private notes + public cake text + URL query; actual share UI | Link omits notes/query/selection, keeps cake text with disclosure; private JSON keeps notes | PASS-HOST; decoded document exact to public contract |
| IQ11 | 20-record design and deliberately very long base URL | Complete public-file fallback, no dropped pieces/private notes | PASS-HOST; `LINK_TOO_LONG`,20 pieces; not a higher-capacity test |
| IQ12 | Quota-throwing storage; actual Workspace Save | Error not success; unchanged scene/history/store | PASS-HOST; storage-full message and false return |
| IQ13 | Mount real JSON file tools; feed duplicate-key invalid file via input change | Actionable unchanged-design feedback; input resets for retry | PASS-HOST; before/after scene/history equal. Native file chooser NOT RUN |
| IQ14 | Inspect production script ordering/history markup/CSS/max constant | Dependencies ordered; native disabled Redo; correct help; 20 cap | PASS-SOURCE |

## Independent cart/inquiry diagnostics - do not omit the failures

Command: `node tools/cart_inquiry_diagnostics.cjs PROJECT_ROOT evidence/cart-inquiry-diagnostics.json` from the delivery directory. The diagnostic executes `builder-customization.js`, `cart-store.js` and `cart.js`; it supplies test DOM, canvas snapshot, storage and clipboard boundaries. No HTTP inquiry is sent. It deliberately records known failures and returns a nonzero status when they are present.

| ID | Setup and expected result | Actual result |
|---|---|---|
| CART-01 | Actual add-cart control on a valid rose design: one row, unchanged price basis, honest local feedback | PASS-HOST: row uses null/inquiry price for this registered variant, includes readable details/notes; preview is an explicitly mocked data URI, not an app screenshot |
| CART-02 | Same row should retain versioned editable design and `qa-stable-rose` identity | **FAIL-HOST**: fields only `type,name,price,qty,image,details,priceKind,id`; no canonical document or stable piece ID |
| CART-03 | Existing cart + quota exception: preserve prior bytes and Builder, useful error, reenable button | PASS-HOST: error says design could not be saved and advises storage recovery; no false success |
| INQUIRY-01 | Blank required name/date/time | PASS-HOST: result hidden; three invalid flags and first-name focus invocation |
| INQUIRY-02 | QA name, date 2099-12-31, time 15:30, actual cart row | PASS-HOST: 680-character plain message with cake text/price basis; submit prevented; cart unchanged; no transmission API used |
| INQUIRY-03 | Clipboard API unavailable | PASS-HOST: message selected and manual Ctrl+C guidance |
| CART-04 | Seed malformed `ccl-cart` raw bytes; add design | **FAIL-HOST**: returns true and overwrites malformed data with new array rather than preserving/reporting it |

The diagnostic used the date above only as a future valid test input; it is not a real booking. The raw malformed JSON contains dummy QA text, not customer data.

## Source, HTTP, assets and reliability

`source_smoke.py` checks actual local bytes, local references/anchors, unique IDs, static field naming, image alt presence, HTML5/h1 structure and syntax. Observed eight pages HTTP200;282 local references resolved;31 JS parses pass. These are not claims that meaningful alternative text, tab order, visual contrast or rendered scrolling passed. External links and font/CDN availability were not probed.

`build-workspace2-metadata.cjs --check` and `workspace2-inventory.cjs` inspected 101 variants / 57 entries and their referenced files. All registered paths checked by the inventory resolved. They do not prove visually correct texture mapping or legal usage rights. The full suite additionally covers geometry, pricing, invalid placement, asynchronous asset failures, shader/context recovery, native handler logic and legacy migration within its documented host boundaries.

Browser test: Playwright launched installed Chromium 144.0.7559.96. `Page.goto` was denied with `net::ERR_BLOCKED_BY_ADMINISTRATOR`. No page-level functional assertion or screenshot was reached. All browser cases in the readiness matrix are BLOCKED, not skipped passes. Physical devices, Firefox/Safari and the existing deployed URL are NOT RUN.

## Performance evidence (bounded, not a speed claim)

See `ROUND1_PERFORMANCE.md`. Renderer-only command/CPU measurements at 1/10/20 are not placement/capacity approval, real frame rate, GPU timing, texture-decode speed or browser heap evidence. Production stays at 20.

## Regression accounting and reproducibility

Full baseline:291 pass/ 1 skip; full candidate:305 pass/ 1 skip. New 14 focused passes are included in 305. The separate diagnostic's five passes/two failures are not folded into the Node suite totals. Renderer probe samples are measurements, not additional unit tests. The retained early new-fixture failure was caused by incorrect dependency order in the QA host and was corrected without a production fix.

Use the supplied helper only in development tests. It composes the real state/catalog/placement/customization/codec/persistence/workspace scripts and deliberately substitutes platform boundaries. Production HTML does not load this helper or any test/diagnostic dependency.
