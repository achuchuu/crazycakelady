# Phase 7 isolated interfaces, version 1

These are newly proposed Workspace 2 seams. They are not claims about the APIs in an unseen integrated Round 1 baseline. No production state/persistence schema is rewritten.

## Script prerequisites and factory

Load existing `CakeGeometry`, category-specific `DecorationCatalog` metadata, `CakeDecorationAssets`, `DecorationContactData`, and `DecorationPlacement` before the new modules. Load the new scripts in this order: `decoration-arrangements.js`, `decoration-groups.js`, `decoration-arrangement-session.js`, `decoration-arrangement-controls.js`.

```js
const engine = DecorationArrangements.create({
  // Optional injections default to the existing globals:
  geometry: CakeGeometry,
  catalog: DecorationCatalog,
  placement: DecorationPlacement,
  // Do not set true until the SHARED validator includes actual message geometry.
  messageBoundsReady: false
});
```

`engine.capacity` is 20 by default. A higher value requires a trusted owner-supplied `capacityApproval` with `{version: 1, owner: 'workspace4', approved: true, maxDecorations, reference}`. It is configuration, never recipe/import input. Its reference must point to real approval evidence in integration; the module cannot authenticate that evidence. No such production approval is supplied here.

Future standalone foliage requires registered real assets and an injected `foliageRights` map keyed by `type/variant`, with `{approved: true, source: '...', usageRights: '...'}`. Strings must be nonempty. The owner must verify the rights, not treat the Boolean as a license. No foliage records are shipped.

## Pure proposals

```js
const recipe = {
  kind: 'fruit-cluster',
  items: [
    {type: 'strawberry', variant: 'whole'},
    {type: 'blueberry', variant: 'single'},
    {type: 'kiwi', variant: 'slice'}
  ],
  quantity: 6,
  scale: 1,
  spacingM: 0.065,
  x: 50, y: 50
};
const description = engine.describe(recipe, committedState);
// The OWNER reserves exactly description.quantity collision-free IDs after ok.
const result = description.ok
  ? engine.plan(committedState, recipe, reservedIds)
  : description;
```

A successful plan returns `{ok: true, pieces, decorations, summary}`. `pieces` are the new ordinary decoration instances; `decorations` is the full proposed list. A rejection returns `{ok: false, reason, ...diagnostics}` and no partially accepted `pieces` list. The engine does not mutate state, reserve IDs, alter history, fetch assets or commit. IDs must be reserved externally and remain the same across previews; the session adapter does this through the owner port.

Every proposed scene piece goes through the real `DecorationPlacement.validate`, with only its own identity excluded. Hidden position/tier/type/scale normalization is rejected rather than accepted as a fix. `find()` is deliberately not called: its relocation would destroy arrangement structure. Existing IDs, tint and other existing fields are copied rather than regenerated. Legacy catalog aliases can be validated without rewriting their stored type.

### Recipe fields

| Field | Meaning |
| --- | --- |
| `kind` | `cluster`, `floral-cluster`, `floral-foliage`, `fruit-cluster`, `circle`, `symmetric`, `repeat`, `cascade`, `border`, `side-pattern`. |
| `items` | Nonempty ordered template list. A template has exact registered `type`, optional `variant`, optional per-item `scale`, `rotation`, integer `tilt`, supported `tint`. Unknown types/variants/invalid scales are rejected. Templates cycle; symmetrical pairs share a template. |
| `quantity` | Exact total in count mode. All requested templates must appear at least once. No truncation to capacity. |
| `scale` | Default scale for templates without their own override; defaults to 1. No automatic fitting. |
| `spacingM` | Center spacing for cluster/repeat/symmetric; maximum path pitch in spacing mode. Default derives conservatively from supplied dimensions/spacing. Reference metres use the existing `baseWidth / 0.28` mapping, not an edible-cake promise. |
| `distribution` | `count` (default), or `spacing` for circle/border/side-pattern. In count mode path pitch is derived from count/coverage, not constrained by `spacingM`. In spacing mode count is calculated and returned, not taken from `quantity`. |
| `coverage` | Fraction of a circle/perimeter, greater than 0 through 1; defaults to 1. Full paths omit a duplicated endpoint; partial paths include both endpoints. |
| `direction` | +1 or -1 in the model perimeter direction. Not a camera-dependent screen direction. |
| `start` | Perimeter fraction from 0 through 1; defaults to 0. Top borders start nearest the middle of the +X face; sidewalls use the existing geometry U convention. |
| `angle` | Model-space yaw / motif offset, in degrees. Quantized to the existing integer-degree decoration representation. |
| `x`, `y` | Top-layout center percentages, defaults 50/50. Not used by border/sidewall/cascade paths. |
| `tier` | Optional fixed one-based tier. Omitted ordinary arrangements follow the top. Cascade instances receive explicit tier identities. Missing tiers are rejected before normalization. |
| `radiusM` | Circle radius in reference metres, default .08. |
| `insetM` | Extra top-border clearance after cap/model-footprint allowance, default .001. |
| `v` | Side-pattern wall height fraction; default .5, supported interval .18 to .82. |
| `endTier`, `sweep` | Cascade final tier (default 1) and total perimeter fraction sweep (default .08). Each requested tier receives at least one instance. |
| `grouped`, `label` | Used by the session, not encoded into ordinary pieces. Grouping is gated and requires at least two members. |

`summary.actualSpacingM` reports the center pitch actually used. It is not a minimum clearance between model surfaces. The shared validator controls collisions and intentional overlap. For a mixed recipe, a spacing large enough for one piece may still be too small for another; the entire proposal is rejected, not partially re-packed.

`engine.validateBatch(state, additions, replacingIds=[])` validates an atomic append or exact replacement set, retaining list order on replacement. Duplicate IDs, incomplete replacement sets and out-of-capacity results fail. `engine.validateScene(proposedState)` is a pure structural/placement preflight; call it before the authoritative normalizer can clamp tier anchors or discard records.

## Multi-selection, transforms and group data

`new DecorationGroups.Selection()` provides `set(ids, decorations)`, `toggle(id, decorations)`, `values()`, `reconcile(decorations)` and `clear()`. It never calls the owner. The direct-manipulation workspace can adapt picking to this set without adding selection to design history.

```js
// Top-plane rigid transform around the selected anchors' centroid:
const moved = DecorationGroups.transform(engine, state, selectedIds,
  {dxM: .01, dzM: -.005, rotation: 30});
// Copy, preserving the original pieces as blockers:
const copied = DecorationGroups.transform(engine, state, selectedIds,
  {dxM: .08, rotation: 0}, newReservedIds);
// Supported sidewall transform uses the unwrapped surface plane:
const side = DecorationGroups.transform(engine, state, selectedIds,
  {du: .1, dv: 0, rotation: 15});
```

Top transforms support different top tiers through shared X/Z units. Side rotation requires a single tier and a unique short unwrapping (span no greater than half a perimeter). Multi-tier side translation/duplication supports `du`/`dv` with zero rotation. Mixed top/side transforms, unsupported fit, repeated IDs and coincident copies are rejected. Rotation never silently scales a group. Rotating a surface-space side group is not a rigid 3D-body simulation around square corners; each piece remains independently attached and must validate.

`makeRecord(id, memberIds, label, optionalKind)` returns a checked record. `regroup`, `ungroup` and `duplicateRecords` return proposals. Full copies of a group get new group/member IDs; partial group copies are deliberately ungrouped. A piece can belong to only one group in version 1; nested groups are not supported.

The optional envelope returned by `encode(groups, decorations)` is:

```json
{
  "version": 1,
  "groups": [{
    "version": 1,
    "id": "group-42",
    "label": "Berry cluster",
    "memberIds": ["piece-51", "piece-52"],
    "origin": {"generator": "ccl-arrangements", "version": 1, "kind": "fruit-cluster"}
  }]
}
```

`origin` is optional provenance, **not a regeneration recipe**. Positions, individual edits, exact requested scales and tier attachments remain in the canonical decoration records. Workspace 3 chooses the envelope's canonical location and any design schema/version migration; no assumed `state.groups` or extension key is written here.

`validate(groups, decorations)`, `encode(...)` and `decode(envelope, decorations)` reject unknown versions, malformed records, duplicate group IDs, overlapping membership and dangling members. Absent legacy envelopes decode to an empty group list without touching the pieces. Invalid supplied envelopes are not silently stripped. JSON restoration in the harness exercises this envelope only; it does not prove canonical save/share/cart compatibility.

## Required transaction port (proposal)

```js
const host = {
  contractVersion: 1,
  capabilities: {
    transactions: 1,       // Workspace 1 reviewed atomic preview/commit/cancel
    groups: 1,             // Workspace 1 reviewed group manipulation
    persistenceGroups: 1  // Workspace 3 reviewed exact group round trips
  },
  read() {},        // -> {revision, state, groups}; copies of COMMITTED data only
  reserveIds() {},  // (count, 'piece'|'group') -> unique IDs, never reused
  begin() {},       // ({baseRevision, label}) -> {ok:true, token}, or explicit failure
  preview() {},     // (token, payload) -> {ok:true}; render-only, no design/history writes
  clearPreview() {},// (token) -> {ok:true}; restore committed view, keep transaction
  commit() {},      // (token, payload) -> {ok:true}; ONE atomic, revision-checked action
  cancel() {}       // (token) -> {ok:true}; no history/pricing/persistence effects
};
```

The methods above are interface declarations, not implementations. Bind them to the actual owner contract; do not fill them with loops calling existing single-piece mutation APIs. The concrete development-only implementation is `tests/workspace2-arrangement-reference-host.js`.

Each payload is `{baseRevision, label, decorations, groups}`. Only those design components are proposed; other state fields must be preserved. State and group metadata must commit together. A failure/throw from `commit` must mean **no partial write**; the adapter cannot reverse a secretly partial owner commit. Preview operations must not trigger pricing/review/serialization/export side effects. Owner undo/redo must restore the same identities and group records, not regenerate them.

The revision is a stable string or safe integer identifying the committed design including structural and group changes. It must advance on every meaningful committed change, including undo/redo. Camera/selection changes should not advance it. The adapter cancels stale operations instead of overwriting a newer edit.

```js
const session = DecorationArrangementSession.create({engine, host});
session.previewRecipe(recipe);           // reuse IDs on subsequent previews
session.previewTransform(ids, operation, {duplicate: false});
session.previewGrouping(ids, 'Cluster');
session.previewUngroup(groupId);
session.commit();                        // at most one owner commit
session.cancel();                        // Escape, pointercancel, navigation, disposal
```

`hasPreview()` indicates a currently committable proposal. Missing group/persistence capabilities disable group creation/manipulation, but ungrouped arrangement proposals can still use the transaction port. Missing transactions reject session construction; there is no fallback to a legacy state setter.

## Workspace 5 controls

```js
const controls = DecorationArrangementControls.mount(containerElement, {
  engine, session, read: host.read
});
controls.refresh(); // after external committed changes / undo / redo
controls.dispose(); // releases listeners and cancels any active transaction
```

The controls expose layout, primary/secondary variants, count or spacing, requested scale, coverage, direction, heading, top center, tier, side height, inset and cascade sweep. Native multi-select and group controls provide movement/rotation/copy/group/ungroup. Changing inputs cancels an earlier preview; Escape also cancels. The engine can accept more than two templates even though this initial control panel offers primary plus one secondary. Workspace 5 owns production layout, accessibility/device verification, gesture arbitration and connection to existing selection.

No live customer-page binding is shipped. The script-loading proposal and binding example are separate review artifacts.
