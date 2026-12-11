# Ownership, interfaces and replay

## Local integration

This delivery was reconciled with the combined Builder, including Workspace 1
transactions, Workspace 4 Round 2 picking, and Workspace 5's Review panel. The
Builder checks its actual `getInteraction()` and snapshot revision before saving
or exporting. The renderer fits the export without changing the customer's
camera. The original delivery notes below describe the earlier isolated source.

The local regression suite passed 400 tests with one existing skip. Chrome
passed all 11 delivery browser checks. The actual Review button downloaded an
HTML sheet that opened offline and supplied separate PNG and editable JSON
downloads. At a 390px emulated viewport, native WebGL context loss refused the
sheet, saved the exact design with a static cart reference, and recovered the
rendered export. Physical-device memory and cross-tab storage isolation were
outside those checks. The Builder still supports 20 pieces. Arrangement groups
and independently positioned messages remain outside this persistence format.

## Baseline gate

Available inputs were `Crazy-Cake-Lady-Post-Phase-1-Workspace-2.zip` and the previously
delivered `CCL-Workspace-3-Persistence-Patch.zip`. No newer combined Round 1 source
was attached or found. The reproducible reference applies that prior package's
three reviewed patch files to a new copy of the supplied baseline. No other
workspace's unseen work is assumed present. Reconcile this delivery against the
actual approved combined baseline before accepting it there.

Workspace 3 runtime changes: `js/cart-store.js`, `js/builder-design-sheet.js`, and
new `js/builder-delivery.js`. Round 1 codec/parser/persistence modules are unchanged.
All source, runtime meshes, metadata and original GLBs remain available for tests.

## Separately reviewable proposals

| Owner | Files | Smallest required integration |
|---|---|---|
| Workspace 1 | js/builder.js | Optional signal checks between awaited snapshot stages; delegate fitDesign snapshots to renderer hook |
| Workspace 1 | js/builder-customization.js | Delegate existing cart/sheet buttons to BuilderDelivery inside existing try/finally handlers |
| Workspace 4 | js/cake-renderer.js | Add snapshotDesign that temporarily fits current visual bounds and restores camera/baseline afterward |
| Cart owner (source identifies Stacey) | js/cart.js, cart.html | Reopen copy link, legacy/status text, storage recovery, honest local quotation labels and manual attachment instructions |
| Builder page owner | builder.html | One deferred module include and complete-export button/help wording |

These changes exist only in the disposable integration-test candidate and separate
owner patches/full-file proposals. They have not been merged into another owner's
work. Existing test-host setup in cake-renderer.test.cjs gains codec globals for
its real-cart tests; existing assertions are not removed or relaxed.

## Contract with Workspace 1

`BuilderDelivery.capture(api)` obtains one committed canonical snapshot plus
`getPriceBreakdown()`, `getPrice()` and `getPriceInfo()` references. It uses an
optional `getCommittedState()` hook and refuses an active interaction when an
optional `isDesignTransactionActive()` hook returns true. The supplied reference
has only the existing getState contract. On a newer architecture the owner must
wire the actual transaction API and ensure the pricing APIs describe that same
committed design. Do not export preview-only transforms or stale pricing.

The identity is compared again after awaited work. A changed design cancels the
old operation; selection alone does not change canonical identity. Reopening
calls the existing applyDesign contract so the owner retains undo/redo semantics,
selection policy and rollback ownership. This delivery does not rewrite shared
state or undo implementations. An owner hook should commit a restored design as
one meaningful history entry and leave rejected data out of history.

`api.snapshot(size, {highResolution, fitDesign:true, signal})` must honor cancellation
before and after ready/fonts/update/assets waits. The renderer export hook must
operate on the same fully loaded design. Without it, export gives a JSON recovery
message; it must not quietly claim a correctly framed sheet from an arbitrary zoom.
The old non-fit snapshot signature remains supported for existing callers.

## Contract with Workspace 4

The proposed snapshotDesign settles rendering, measures existing visual bounds
(including runtime instances and message meshes), fits only the export camera,
then calls the unchanged PNG snapshot. try/finally restores view and fit baseline;
existing snapshot cleanup restores drawing-buffer size. No geometry is shrunk,
no placement is altered, and interactive camera policy remains owned by Workspace 4.
The method refuses a hidden/zero-size, disposed or lost-context canvas.

Numerical tests use real runtime vertices and transforms at maximum supported
asset scales; their deliberately dense layouts stress framing, not collision
validity. GL, texture pixels and Canvas2D are mocked. The actual renderer owner
must verify live WebGL framing, graphics recovery and user camera preservation.

## Contracts with asset/message and cart owners

Only the current schema's message text/style/lettering/color and decoration fields
are accepted. New authored message positions, groups or layout metadata require
joint schema validation, migration and round-trip tests before use. Unknown new
fields are rejected rather than silently lost. Current 20-piece capacity is read
from Builder and is not raised in this patch.

The cart retains old display fields and full summaries. New custom rows store a
complete canonical scene and a non-confirmed quotation reference. Catalog/freebie
APIs and rules remain compatible. Only direct summary-only custom addItem calls
are intentionally tightened: they must use addDesign or supply a validated scene.

The quotation form still generates a local draft only. No fetch, mail send,
order submission, payment collection or bakery delivery action has been added.
The user manually copies the draft and manually attaches the JSON/complete sheet.
Do not change the status to sent/submitted without an actual supported delivery
service and verified response; there is no such service in this static baseline.

## Replay in a disposable copy

After owner review, use the package's patches against the exact reconstructed
Round 1 reference. Do not apply additions twice or overwrite a newer owner's file.
The package contains full proposed files for comparison, not permission to copy
over unrelated teammate changes. All patch headers are project-relative.

```sh
patch -p1 < /path/to/delivery/patches/workspace3-owned.patch
patch -p1 < /path/to/delivery/patches/workspace1-hooks.patch
patch -p1 < /path/to/delivery/patches/workspace4-export-fit.patch
patch -p1 < /path/to/delivery/patches/cart-owner-integration.patch
patch -p1 < /path/to/delivery/patches/builder-page-integration.patch
node --test tests/*.test.cjs
```

Run the supplied native browser acceptance page in a clean local HTTP profile,
then review the remaining manual gates in verification.md. None of these steps
stage, commit, merge, push or deploy anything. Approval and actual baseline
reconciliation remain with the project owners.
