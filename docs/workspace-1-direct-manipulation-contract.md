# Workspace 1 - direct manipulation contract

See the [local integration update](workspace-1-phase-3.md#local-integration-update)
for the browser evidence and selection layout fix. Physical-device checks remain open.


Date: 11 December 2026. Applies to the integrated Round 1 archive plus this
scoped Phase 3 patch. This supplements, not replaces,
`workspace-1-interaction-contract.md`. Browser/physical-device acceptance remains
open; tests with DOM/WebGL doubles are not browser evidence.

## Ownership and unchanged state

Builder remains the only committed design/history owner. Selection, pointer IDs,
pointer positions, camera pose, input mode, frame scheduling, screen-space grab
offset and renderer previews are transient. None enters a design file, public
share, cart, quotation or named save. There is no canonical schema/version change.
Stable decoration IDs, requested scale, rotation, tilt, variant, tint and category
attachment rules remain authoritative. The production capacity is still 20.

The renderer owns camera matrices, projection, native orbit/pinch/key handlers,
asset triangle picking, rendering and resource lifetime. Workspace 1 consumes
these interfaces rather than introducing another camera or asset picker.
`DecorationPlacement.validate` and `CakeDecorationAssets.attachment` remain the
Phase 1 acceptance/attachment path. Direct movement never calls placement `find`,
never searches for a different empty slot, and never shrinks a model to fit.

## New/additive interfaces

### Builder.beginInteraction(options)

Existing options and behavior remain. A decoration transaction may additionally
request `{previewMode: 'transform'}`. This is a rendering optimization only, not
permission to bypass validation. The default remains the previous full-update
path, including text, tint and variant editing.

For an accepted transform-only preview, Builder forwards the validated piece to
`renderer.previewDecoration(id, pose)`. It sends `tier: null` explicitly for a
follow-top attachment, because omitting it would retain the renderer's original
fixed tier. If a mesh is unavailable, preview is refused, or variant/tint differs,
Builder clears render-only previews and uses the existing full-update path for
the rest of that transaction. It does not mix a changed draft base with overlays.
Commit sends the canonical state to the renderer once. Cancel and no-op commit
explicitly clear render-only previews.

### Builder.invalidateInteraction(token, reason = 'surface') -> boolean

Marks the active transaction's most recent sample invalid without changing its
last accepted draft, committed state, history or revision. Returns false for an
expired token. Accepted reason codes are `surface`, `occupied`, `unsupported`,
and `unavailable`; other values become `invalid`. A subsequent valid preview
clears the reason. Commit is refused while invalid.

Use this when a pointer ray misses or a surface is unsupported and there is no
candidate pose to validate. Otherwise a final off-cake drop could incorrectly
commit the preceding valid frame. This method does not emit a committed change
or a new preview event. The existing `getInteraction()` exposes `valid`/`reason`.
The direct controller updates the existing placement-status live region.

### BuilderCustomization.dragSurface(design, ray) -> target | null

A pure mapping of a renderer world ray to the nearest visible cake attachment.
`ray` has finite three-element `origin`/`direction` arrays and a positive finite
`maxDistance`, exactly as supplied by `CakeRenderer.getPickingRay`. It returns:

```js
{ tier: 1, surface: 'top', x: 62.3, y: 44.1 }
// or
{ tier: 1, surface: 'side', u: 0.25, v: 0.5 }
```

It uses the existing cached `CAKE_MODELS` meshes, including tall-profile geometry,
with bounds rejection followed by two-sided triangle intersections. Only cake
meshes are queried during a drag; asset BVH picking occurs at acquisition, not
on every movement sample. Board, underside, bevel and nearer obstructing tiers
are not skipped to select a farther valid-looking surface.

Top X/Z map to the existing tier-local percentages. An exposed lower tier cap
must pass `CakeGeometry.isTopExposed`. Side coordinates come from the exact
existing tessellated perimeter, including rounded square corners. `v` means the
fraction of the **usable wall**, not fraction of total tier height. The controller
rejects values outside the established 0.18-0.82 wall interval before normalization
can clamp them. Actual contact/overlap/category acceptance still belongs to the
shared placement validator.

### BuilderCustomization.createDirectManipulation(context)

Used internally by `mount`; additive for focused tests and integration review.
Requires the Builder getters/transaction methods and the supplied renderer,
`input` viewport, `canvas` and a `feedback(text)` callback. Returns `{cancel,
dispose}`, or null when the required native pointer/renderer capability is absent.
Null preserves the existing list/buttons/marker fallback. No new global renderer
instance or production module/script tag is introduced.

## Gesture lifecycle

1. A primary-button pointer-down is converted from client coordinates to
   canvas-local CSS pixels, accounting for canvas rectangle scaling and offset.
   Existing form/link/button interactions remain outside the controller, except
   the explicitly selected position handle.
2. A real `pickDecoration` hit selects its stable ID without history. Picking uses
   the integrated renderer's transformed bounds and exact loaded asset triangles.
   Empty space/cake/unsupported proxy blockers continue to the renderer's normal
   camera listeners. An explicitly selected handle is a movement aid, not a claim
   that the underlying model is unoccluded.
3. For a decoration hit, a capture-phase listener disables camera input before
   the renderer's ordinary down listener, focuses the viewport, and captures the
   pointer. It records a fixed screen offset from the grabbed triangle to the
   decoration's surface anchor, avoiding an initial snap of the model's base.
4. Movement below 5 client CSS pixels for mouse/pen or 9 for touch is selection
   jitter. Crossing the threshold opens one transaction. Samples are coalesced
   to at most one preview per animation frame.
5. The offset anchor ray maps to a surface and goes through
   `previewInteraction`. Existing IDs and non-position transform values remain.
   An originally follow-top object remains follow-top when returned to the top
   tier during that gesture; landing on a lower tier records that tier explicitly.
   Fixed-tier objects remain explicitly attached. Returning within half a client
   pixel of the original grabbed point restores its exact original coordinates,
   preventing Float32 camera round-trip noise from consuming Undo/Redo history.
6. Pointer-up always validates its own terminal coordinates, even when the last
   animation frame has not run. A valid changed pose commits once. An invalid
   final position cancels the **entire gesture to its original committed pose**,
   not the last valid intermediate frame. No-op leaves Redo intact.
7. Escape, pointer cancellation, lost capture, released buttons, blur, resize,
   scroll, hidden page, page exit, graphics-context loss, external selection/state
   change or a changed camera/layout ends the gesture safely. Pending frames are
   cancelled and camera ownership restored. BFCache pagehide cancels but keeps
   handlers; a normal pagehide disposes them.

Ctrl/Cmd+Z and Redo during a live drag are delegated to the existing Workspace
shortcut handler: its first action cancels the transaction. The capture handler
must not pre-cancel and then accidentally undo the preceding committed action.
Other keyboard controls and all list/button alternatives retain their handlers.

## Two-finger handoff (Workspace 4 review required)

The existing renderer does not expose an adopt-current-pointers API. When a
second touch arrives during object ownership, the adapter cancels the draft,
restores camera input, and redispatches a native `PointerEvent('pointerdown')` for
the still-active first finger at its **current** position. A reentrancy guard keeps
the adapter out of this replay. The original second down then bubbles normally,
so the unchanged renderer owns both fingers and pinch zoom. No private camera
method is called; pointer IDs are real active IDs, not invented contacts.

This handoff passes the instrumented input/real-renderer regression. It remains
an explicit physical-browser acceptance gate, especially native capture/lost-
capture ordering and synthetic-event handling. Workspace 4 should review it;
a small public adopt/reanchor hook could replace this adapter if target browsers
require one. Do not independently duplicate renderer pinch mathematics.

## UI and events

`builder:change`, `builder:preview` and `builder:interaction` retain their existing
schemas. Only committed actions emit meaningful design changes. The existing
placement-status region describes selection, valid motion, rejection, cancel and
commit. Viewport `data-manipulation` is `selected`, `dragging` or `invalid` while
owned, then removed. Existing `is-dragging` and grab/grabbing cursors are reused.

Only the selected decoration retains a screen position handle in direct mode.
Unselected handles remain keyed DOM nodes but hidden, preventing approximate
markers from covering real geometry and intercepting picks. The renderer's
`selectedHandle: true` policy intentionally lets a selected position aid remain
visible when its anchor is occluded; its label now says 'Position handle'. The
object list remains the reliable way to reach fully hidden pieces. This is not
an outline/silhouette renderer or a promise that every hidden model is directly
clickable.

## Separate owner integrations

- Workspace 2/3/4: independent messages are NOT wired. Current message proxy
  blockers/reservations remain. The optional Workspace 2 message geometry
  interface still needs canonical fields, validation, renderer forwarding,
  precise text hit policy, migrations and persistence tests together.
- Workspace 4: exact picking of legacy procedural objects/messages remains the
  documented conservative-proxy limitation; list/button alternatives remain.
- Workspace 5: update static help/selection copy and review invalid feedback,
  focus/screen-reader behavior and touch target presentation. See the companion
  handoff for exact existing IDs and proposed copy. No HTML/CSS edits are bundled.
- Workspace 3: JSON/named-save/compact-share round trips of committed moved
  decorations are tested with the unchanged codec. Cart editable-scene work is
  separate. No private notes are added to public shares.
