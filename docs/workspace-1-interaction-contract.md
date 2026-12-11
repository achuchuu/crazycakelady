# Workspace 1 - interaction and authoritative state contract

Date: 2026-12-11. Status: implemented in the accompanying Round 1 patch; Node/DOM-host verified, live browser verification blocked. This document describes the supplied post-Phase-1 baseline plus only Workspace 1 changes. Other workspaces' patches are not assumed integrated.

## 1. Ownership and compatibility

`js/builder.js` owns committed design, selection, the active transaction, revision, and bounded history. `js/builder-customization.js` adapts existing controls and keyed decoration rows/markers. `js/builder-workspace.js` delegates Undo/Redo to Builder and retains named saves, duplication and existing tool integrations.

The renderer still owns camera/view and native WebGL. Phase 1 remains the placement authority. No renderer, asset/metadata, placement solver, serializer module, cart module, HTML or CSS file is changed.

Existing `Builder.getState()`, `setState()`, `getPrice()`, `getPriceBreakdown()`, `getPriceInfo()` and `snapshot()` remain available. Other properties previously registered on `window.Builder` are preserved. `BuilderWorkspace.undo`, `duplicate`, `save`, and `focusStep` remain; `redo` is additive.

### Current canonical design payload

This is the existing normalized payload, not a new persistence version:

| Area | Fields / meaning |
| --- | --- |
| Cake | `shape`, `tiers`, `heightProfile`, `weight`, `edibility` |
| Recipe and finish | `filling`, `flavor`, `ganache`, `coating`, `frosting`, `color`, `tierColors` |
| Decorations | Ordered `decorations` array; stable unique instance `id`, existing `type`/`variant` identifiers, and supported per-instance attachment/transform fields |
| Message | `message`, `messageStyle`, `messageLettering`, `messageColor` |
| Private detail | `notes` |

Catalog-specific fields retain the existing catalog-dependent defaults and migration rules. The supplied catalog supports five tiers; `tierColors` remains normalized to that catalog limit. Messages retain the 30-character limit and notes the 300-character limit. Unknown/missing legacy fields are still handled by the existing normalizers; this patch does not introduce a new schema migration or promise to retain arbitrary unsupported fields.

Asset-backed decoration records use `id`, `type`, `variant`, `surface`, `x`, `y`, `scale`, `rotation`, `tilt`, optional fixed `tier`, optional tint, and side-specific `u`/`v`. An omitted fixed tier follows the top of the stack. Top coordinates are the existing percentage coordinates; side coordinates retain the existing attachment convention. Rotation/tilt are the existing degree values. Legacy procedural pieces retain their existing smaller record shape. Asset definitions and Phase 1 determine supported variants, surfaces, sizes and poses.

**Not canonical design:** `selectedId`, camera values, transaction tokens/drafts, history cursor, revision, DOM references, pricing cache and other derived UI state.

### Read interfaces

| Method | Contract |
| --- | --- |
| `getState()` | Independent committed-data copy plus runtime `selectedId`, preserving the legacy API shape. Never returns preview values. |
| `getCommittedState()` | Independent committed-data copy without `selectedId`. Preferred for new persistence consumers. |
| `getPresentationState()` | Independent render/control view: active preview, if any, plus runtime selection. Never use this for persistence or quotations. |
| `getRevision()` | Monotonic in-memory revision. Increments for a meaningful accepted command, Undo, or Redo; not selection/preview/cancel/no-op. Not a serialized schema version. |
| `getInteraction()` | Safe metadata copy or `null`: token, affected IDs, label, base revision, optional text field, validity and reason. No mutable draft is exposed. |
| `getLimits()` | Copy of current limits: 20 decorations, 50 history states, catalog tier limit. This does not authorize increased capacity. |
| `getHistoryStatus()` | Undo/redo depths, limit, and button availability. During a preview, Undo and Redo are available to cancel it first. |

History stores independent exact design snapshots plus a selection-context sidecar. The sidecar does not participate in design equality and selection changes never insert history. Snapshot copies do not use JSON serialization. Camera is not captured or restored by design history.

Existing named-save envelopes still use `getState()` and can retain the legacy `selectedId` field. Share encoding still removes selection and private notes. Changing those persistence formats belongs to Workspace 3; no preview data leaks into either path.

## 2. Discrete commands and history

`setState(nextState, options)` remains a complete-state replacement/normalization API, not a partial patch API. Callers editing one field should spread `getState()` as before. It cancels an active preview before replacing committed data. One meaningful replacement creates one history state. An identical design with a changed selection is selection-only; a true no-op creates nothing and preserves Redo.

The normalizer is not a new global placement rejection gate: previously accepted intersecting legacy layouts remain loadable. Existing Add, Duplicate, movement, surface, tier and variant handlers still use Phase 1 before applying their design action. Unchanged decoration records are retained across nonstructural edits to avoid repeated projection drift.

History holds at most 50 states, i.e. at most 49 undo transitions when full. A new meaningful command after Undo truncates Redo; selection, rejected actions, cancelled previews and no-ops do not. Undo and Redo restore snapshots directly rather than re-running placement, generating IDs, normalizing transforms again, or subtracting floating-point deltas.

Selection restored with a design action is validated against restored IDs. Deleting a selected instance then undoing restores its original record and valid selection. Camera remains unchanged. The legacy `setState(..., { fromHistory: true })` option establishes/replaces the current history head without adding an edit and discards a now-incompatible redo branch. New integrations should use `Builder.undo()`/`redo()` rather than building another history stack.

## 3. Decoration transactions

### Begin

```js
const token = Builder.beginInteraction({
  ids: [decorationId],
  label: 'Move decoration'
});
```

Returns a unique token or `null` for invalid/missing/duplicate targets, an invalid options object, or an already-active transaction. There is one active transaction at a time. Begin captures the committed revision and a copy-on-write draft; no history state or price calculation is created.

### Preview

```js
const result = Builder.previewInteraction(token, [
  { id: decorationId, x: 52, y: 61, rotation: 20 }
]);
```

Updates are partial absolute property values, merged onto that instance's current draft; they are not movement deltas. Compute pointer-derived values from the gesture's starting pose rather than repeatedly adding rounded deltas.

Allowed patch properties: `id`, `x`, `y`, `u`, `v`, `tier`, `surface`, `scale`, `rotation`, `tilt`, `variant`, `tint`. IDs cannot change and must be in the transaction. New instances and arbitrary properties cannot be inserted. Numeric values must be finite; explicit scales must be within the selected variant's supported range; invalid variant/prototype keys and unsupported surfaces/tints are rejected. Null/undefined fixed tier means follow the top; null tint removes a tint override.

The final candidate batch is validated against Phase 1, excluding only the instance being checked. Each member sees the other members' candidate positions. Placement failures reject the entire candidate update, not half a group. Existing normalizer conventions still apply to accepted orientation/attachment values. Exact history restoration means exact **accepted** states, not preservation of unnormalized user input.

Tint-only changes and returning to the original pose can preserve an existing intersecting legacy layout without forcing it through a new placement search. Geometry-changing edits must pass placement validation.

Returns `{ ok: true, changed }` or `{ ok: false, reason }`. Reasons include `expired`, `stale`, `invalid`, `unsupported`, `unavailable`, and the existing Phase 1 placement reasons. An invalid sample retains the last valid visible preview but marks the session invalid: committing that session is blocked until a valid correction or cancellation. This prevents silently committing an earlier pose after a rejected final pointer sample.

### Commit / cancel

```js
const outcome = Builder.commitInteraction(token);
// outcome: { ok: true, changed, revision }, or { ok: false, reason }

// Alternative terminal action:
Builder.cancelInteraction(token, 'escape');
```

Commit checks token/revision/validity and revalidates placement. A meaningful accepted result becomes committed state with exactly one history insertion and one committed change event. A no-op closes without a revision, history, price or review change. A rejected commit leaves the transaction available for correction/cancel.

Cancel removes the draft, restores controls/render presentation from committed data, and leaves design, history, redo, pricing and camera untouched. It returns `false` for an expired/already-closed token. Late callbacks cannot close a newer transaction.

## 4. Text interaction support

`beginInteraction({ field: 'message' })` or `{ field: 'notes' }` creates a text draft with no decoration targets. Other fields and mixed text/decoration targets are rejected. `previewTextInteraction(token, text)` accepts only strings and applies the existing 30/300-character limits. Use the same commit/cancel functions afterward.

The existing message/notes controls begin on focus and preview on input; change/blur commits one editing session. Escape cancels. Native text Undo is not intercepted. A subsequent input in the still-focused field starts a new session if needed. Legacy synthetic/programmatic input dispatched without a focus lifecycle remains an immediate `setState` action; public `setState` calls are never silently coalesced.

Decoration rotation, tilt and tint controls similarly preview continuous input and commit on change/blur. The final input sample is processed before commit. Discrete scale/surface/variant/tier/move/add/duplicate/delete controls remain one command per deliberate action.

## 5. Interruption policy

Selecting a different instance cancels the current preview before changing selection. A full `setState` replacement, step navigation, Escape, page hiding through `pagehide`, or a cancelled/lost pointer capture closes the applicable preview. Cancelled controls ignore trailing native change events that could otherwise commit stale values to a newly selected piece.

**First Undo or Redo during a preview cancels that preview only.** The next request traverses committed history. This rule is shared by buttons, APIs and non-text keyboard shortcuts. Ctrl/Cmd+Z undoes; Ctrl/Cmd+Shift+Z and Ctrl+Y redo. Input, textarea, select and contenteditable keyboard history remains native.

The existing HTML has Undo but no Redo button. Keyboard/API redo is implemented. Workspace 1 also binds an optional element with ID `redo-btn` when an owning UI workspace adds it; no HTML is changed here.

## 6. Events and derived work

All events are dispatched on `document`. During notification, synchronous attempts to mutate Builder throw; schedule follow-up edits after the notification, for example using `queueMicrotask`. Atomic committed state/history is established before notification.

| Event | Payload / timing |
| --- | --- |
| `builder:change` | Existing `state` and `fromHistory`, plus `designChanged`, `kind`, `revision`, `label`, `changes`. Emitted once per meaningful command/Undo/Redo **and still on selection-only changes for legacy compatibility**. |
| `builder:preview` | `{ token, revision, changes }`; presentation feedback only. No full design serialization, persistence, pricing or history insertion. |
| `builder:interaction` | Lifecycle `phase`: `begin`, `commit`, `cancel`, `no-op`; token, affected IDs and revision, plus start metadata or cancellation reason where applicable. On commit, the committed change notification precedes the terminal lifecycle notification. |

`changes` carries `fields`, `decorationIds`, `addedIds`, `removedIds`, `structural`, `selectionChanged`, `previousSelectedId`, and `priceChanged`. Internal UI-only refreshes may additionally use `colorTarget` or `interactionClosed`; they are not persisted design changes.

New save/export/review subscribers must gate on `event.detail.designChanged === true`; do not treat every legacy `builder:change` as a design edit. Selection consumers must continue handling `kind: 'selection'`. Consumers needing a durable snapshot should read committed state, record its revision, and discard stale asynchronous results.

Decoration controls/markers are keyed by stable ID. Single-instance changes patch relevant labels/values; selection changes update pressed states, not list membership. Full list replacement is limited to added/removed/reordered instances. Unchanged inspector controls retain identity; editing an unselected instance does not rewrite the selected inspector. A map replaces the customizer's per-marker linear instance lookup.

Pricing caches the existing validated line-item calculation. It invalidates on cake/pricing dependencies or the type/variant multiset, not selection, spatial transforms, tint, notes, or message previews. Rates, pricing provenance, quotation wording and incomplete-price behavior are unchanged. Review/estimate/slice work is suppressed during preview; commit refreshes only relevant consumers. Exports remain explicit user actions; asynchronous export guards use committed revision/state identity rather than selection-dependent serialization. Active previews block snapshot export.

## 7. Cross-workspace integration requests

| Owner | Available now | Smallest coordinated follow-up |
| --- | --- | --- |
| Workspace 4: picking/dragging/camera | Stable-ID selection, presentation getter, tokenized preview/commit/cancel, metadata events. | Pick a stable instance ID; call selection; open one token per drag; send absolute candidate samples; finish once. Camera-versus-object pointer ownership and world-to-anchor conversion stay in the renderer/controller. No picking or direct canvas dragging is claimed in this patch. |
| Workspace 4: rendering | Current compatible `renderer.update(presentation)` and existing projection APIs are retained. | Add a renderer-owned targeted preview/update hook and batched projection/occlusion results if profiling supports it. Renderer-internal serialization, scene rebuilds and per-marker occlusion scanning are not fixed here. |
| Workspace 2: attachments/variants | Existing `DecorationPlacement.validate/find` and metadata conventions are consumed unchanged. | Keep IDs and attachment/normalizer contracts stable. Coordinate any new transform property or attachment frame before state accepts it. |
| Workspace 2 + 3: message positioning | Text-content transactions exist; message geometry is unchanged. | Agree on actual position/attachment fields and their persisted representation, then extend the whitelist/schema deliberately. No speculative message geometry fields were inserted. |
| Workspace 3: persistence/export | `getCommittedState()`, revision, and `designChanged` events. Existing save/share/cart formats retained. | Persist committed snapshots only and version-gate async results. Own schema migration, URI-size limits and transport/export changes. |
| Grouping owner | Atomic existing-ID batches in one transaction and one history state. | Decide whether groups are persistent identities or only multi-selection before adding group schema. Persistent grouping and multi-select UI are not implemented. |
| Capacity owner | `getLimits()` reports the existing 20-piece limit; UI Add/Duplicate retain Phase 1 rules. | Capacity expansion requires coordinated normalizer, serialization, renderer and resource-budget changes. Legacy over-limit truncation is unchanged, not newly solved. |
| UI owner | Undo and redo APIs/shortcuts; optional `redo-btn` binding. | Add a native `button` with `id="redo-btn"`, `type="button"` and an accessible Redo label in the existing tools area, styled consistently. |

## 8. State-loss investigation results

Tier-color edits retain unrelated decoration records and selection; changing only the color target is UI state, not history. Variant edits retain instance identity and pass the existing asset/placement checks; rejected occupied variants leave committed design and history unchanged. Variant normalizers can still remove unsupported pose/tint fields as before, so exact previous records are retained in history rather than reconstructed on Undo.

Structural cake changes retain existing normalizer behavior, including reattachment and clamping fixed tier references when the stack shrinks. Requested scales and IDs are preserved in covered fixtures; Undo restores the exact pre-change attachments. This does not newly guarantee geometric collision-free imported/structurally migrated layouts. Native cake controls explicitly carry runtime selection after the canonical state split, preventing an introduced selection-clear regression.

Selection restoration is ID-based, not array-position or DOM-reference based. Camera state remains independent. Existing Phase 1 tests still cover all catalog variants and advertised side placements on both cake shapes.

## 9. Verification boundary

The package includes 41 focused tests using real Builder/catalog/Phase 1 modules with an instrumented DOM and renderer boundary double, plus the unchanged existing project suite. Read `workspace-1-round-1.md` and the raw evidence for executed results. These tests are not real pointer, GPU, browser focus/IME, mobile, accessibility, or performance certification. Browser navigation was denied by the environment with `ERR_BLOCKED_BY_ADMINISTRATOR`; no workaround was used.
