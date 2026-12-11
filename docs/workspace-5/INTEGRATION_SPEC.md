# Workspace 5 - interface integration specification

> **Integrated Round 1 update - 11 December 2026.** This file below records the earlier standalone Phase 1-based interface work. For the supplied combined Workspaces 1-5 source and this review, use [Integrated QA](ROUND1_INTEGRATED_QA.md), [readiness matrix](ROUND1_READINESS_MATRIX.md) and [owner handoffs](ROUND1_OWNER_HANDOFFS.md). Selection is now outside history; W1 implements Redo and this W5 patch supplies the real visible button. Exact JSON, c4 public sharing and capacity rejection are integrated. Statements below about absent Redo, selection/history coupling or a not-yet-supplied combined baseline are historical, not current findings. The [local checkout update](ROUND1_INTEGRATED_QA.md#local-checkout-update) records newer browser and cart verification. The production cap stays at 20.

## Historical standalone record

This document separates **existing contracts used by the patch** from **proposals for the owning workspaces**. Proposed interfaces below are not implemented APIs and must not be called until the relevant owner supplies and documents them.

## Existing bindings preserved

| Surface | Current binding and rule |
|---|---|
| Authoritative design | `Builder.getState()`, `Builder.setState()`, `Builder.getPrice()` and `builder:change` remain owned by the original modules. The new `builder-interface.js` only calls `getState()`. Existing shape controls in `builder-studio.js` still use their original state binding. |
| Current selection | Reads `state.selectedId` and `state.decorations`. It does not copy or persist the design and does not emit a design event. |
| Catalog | Reads `DecorationCatalog.entries`, `get(type)` and `variant(asset, variantId)`. No metadata or asset normalization is changed. |
| Catalog buttons | Reuses existing button nodes and their handlers. Current source exposes card titles rather than a stable asset-ID data attribute, so the adapter maps exact, unique registered names. Tests assert name uniqueness across the current 57 entries. |
| Category visibility | Original category logic owns `button.hidden` and `aria-pressed`. The search adapter owns only `data-interface-filtered`; both flags must allow a card to display. |
| Step navigation | Uses original `[data-builder-step]` button clicks. The existing `BuilderWorkspace.focusStep` presentation hook is reused; its bounded-layout behavior is retained. |
| Feedback | Original `cake-status`, `cake-decoration-assets-status`, `cake-decoration-retry`, `cake-tools-status`, `tools-status`, `cake-decoration-placement-status` IDs and handlers stay intact. Only their placement and visibility treatment change. |
| Object controls | All original control IDs stay intact, including the `cake-flower-*` IDs also used for non-flower pieces. Do not rename them as a cosmetic cleanup. |
| History | `undo-btn` remains the actual Undo control with original disabled/shortcut behavior. There is no Redo handler. |
| Camera | Original zoom, rotation, Fit and Reset controls remain; no projection, input, picking or render loop is changed. |
| Saving and inquiries | Original save/share/design-sheet/cart controls and handlers remain. Search/focus helpers do not call them. A design sheet is described as an image, not a lossless editable file. |

## DOM responsibilities

`builder-studio.js` remains the page-layout enhancer and runs before the new `builder-interface.js`. The latter mounts only when the existing Builder and catalog DOM are available. It indexes cards once per actual palette child-list change, then applies query flags without rebuilding the palette. Small observers track only the relevant selection/feedback/category nodes. Observers/listeners are disconnected on non-BFCache page exit.

`#cake-selection-region` is the selected-object area. Existing supported transformations are inside it; it is not an advanced-arrangement implementation. `#cake-history-actions` is a real Undo group with a presentation slot for an eventual supported Redo. `#cake-interface-feedback` is the shared visible feedback area. These are useful integration locations, not new behavior APIs.

On desktop, nav / feedback / options / footer occupy explicit rows 1 / 2 / 3 / 4. Do not remove explicit rows when feedback is hidden. At widths below 960 px, the preview, options and footer are normal document flow. CSS selectors are scoped to the Builder page; shared navigation styles and brand variables were not edited.

## Workspace 1: state, selection, direct manipulation and gestures

**Existing dependency:** this baseline stores selection in design state and exposes selection changes through its existing refresh/event path. That behavior was not repaired here.

**Smallest proposed integration:** when selection becomes transient, expose an agreed read-only selected-ID accessor and selection-change notification; replace the adapter's two selection reads/subscription points rather than serializing selection back into the design. Keep meaningful design commits distinguishable from preview, camera and selection changes. WS5 should not receive full design writes for focus/search.

For a real Redo control, WS1 must provide redo availability, action and notification semantics first. After that, WS5 can add a correctly disabled/labeled button beside Undo. No guessed redo method is invoked by this patch.

For direct dragging/grouping/arrangements, WS1 must define pick/select, preview/commit/cancel, rejection reason, capability availability and focus recovery. A continuous transform should remain one owner-controlled transaction. Add arrangement UI only after a supported capability exists; hide unsupported actions instead of shipping inert controls.

**Gesture limitation:** current `touch-action: none` and native renderer pointer capture remain unchanged. In-flow mobile layout and the outside-preview scroll route reduce navigation friction, but do not make a one-finger swipe starting on the canvas scroll the page. Do not change only `touch-action` to `pan-y`: that would conflict with the existing vertical rotation/pinch handlers. WS1 and WS4 need to agree on modes/capture/cancel behavior and test physical touch before changing this contract.

## Workspace 2: decoration controls, assets and messages

No registry, original GLB, runtime mesh, contact profile, variant restriction or requested size changed. The real selected variant determines the inspector thumbnail. Missing thumbnail handling is visual only; it does not mark the model unavailable.

**Smallest proposed integration:** have the owner of card creation expose a stable `data-asset-id` on each existing catalog button, then change the WS5 adapter lookup from unique title to that ID. This is not required for this tested baseline, but avoids coupling a future rename or localization to indexing.

Variant-before-add would require a supported Add command accepting a variant and the same Phase 1 placement/validation path. Until supplied, the UI explicitly says to add a piece first, then choose a variant. Future size/rotation/tilt/surface changes must continue to reflect the registry's actual supported values, not general modeling controls.

Messages currently have fixed top-center positioning and separate geometry. The page discloses this instead of presenting movement controls. WS2/WS1/WS3 must first coordinate geometry, interaction and persistence for independent message positioning. This patch does not claim CCL-07 or CCL-12 resolved.

## Workspace 3: review, persistence and export

Original save, share, PNG/design-sheet, review, cart and quotation paths were not rewritten. Search text, focus, query flags, live status and DOM disclosure state must not become serialized design fields.

**Smallest proposed integration:** retain existing status IDs or provide one agreed presentation callback containing truthful success/failure text and recovery action after validation completes. Import/export controls should be added only when the real validated import and lossless export functions exist. Keep public-share notes exclusion and state-unchanged-on-rejection in the owner layer; the UI is not a security boundary.

Current review copy does not claim the cart contains a fully editable scene or that an inquiry was transmitted. CCL-10/11 data-loss/share-limit work remains with the owner. The in-flow footer must keep quote disclaimers readable after any new review/export controls are added.

## Workspace 4: renderer and inspection

Camera buttons keep their actual native methods and original identifiers. Fit and Reset meanings in help were checked against current source. No live compass, snap-to-front preset, performance metric or direct object-picking claim was added.

**Smallest proposed integration:** a future orientation indicator needs a documented camera-state read/notification source with an agreed reference frame. Display a textual description and non-color-only feedback only after those values exist. Dynamic error/context-loss text should continue to use the existing status nodes so it remains visible across steps. Keep event frequency low enough to avoid announcing every frame.

Selection-marker accuracy, occlusion and physical camera interaction are not corrected in this interface patch. They require owner verification against actual meshes and browser rendering.

## Integration order and non-regression gates

Review WS5 alone against the supplied archive first. The package's patch and overlay are alternatives, not sequential steps. Apply in an isolated local copy; if the four original file hashes differ, inspect and reconcile the diff rather than overwriting newer teammate work.

After an approved combined baseline exists, rerun all tests and the browser harness. Recheck card identity mapping, transient selection, history availability, placement rejection text, category capabilities, public sharing, image/design-file distinctions, pricing disclaimers and camera touch capture. Preserve all original source IDs and navigation destinations unless the owning team deliberately updates every dependent binding and regression test together.
