# CCL - Workspace 2, Round 2: advanced decorating tools

Date: 11 December 2026. Status: **isolated implementation and numerical/contract tests pass; integrated Phase 7 acceptance is NOT complete.**

## Baseline and evidence boundary

The current accessible uploads are `Crazy-Cake-Lady-Post-Phase-1-Workspace-2.zip` and the earlier `CCL-Workspace-2-Phase-4-Patch.zip`, plus that delivery's reports. No approved, integrated Round 1 archive or actual Workspace 1/3/4/5 Round 1 interfaces were supplied in this turn. The shared conversation is not source code for those interfaces.

Development used a separate copy of the supplied `crazycakelady/`, overlaid with **only Workspace 2's earlier changed-files delivery**. None of its proposal patches were applied. This is the **local comparison baseline**, not the approved integrated baseline. The post-Phase-1 archive reports commit `5c73d7e` plus local changes; that statement is inherited provenance, not a new Git inspection. No Git operation was performed.

Reviewed the supplied handoff, builder documentation, audit/Phase 7 scope, instructor requirements and actual placement/catalog/geometry/state/loading code. The instructor's vanilla-JavaScript, independent-understanding and AI-acknowledgment requirements remain applicable. Existing contact data and pricing remain owned elsewhere.

All 816 files in the local comparison baseline remain byte-identical. This delivery adds four runtime modules, five test/harness files and scoped documentation/proposals. It does not change the customer HTML, authoritative state, renderer, camera, persistence, placement validator, models, prices or quotations.

## New runtime modules

| File | Responsibility |
| --- | --- |
| `js/decoration-arrangements.js` | Pure deterministic layout proposals, surface paths, strict input/size/capacity checks and all-or-nothing calls to the shared validator. |
| `js/decoration-groups.js` | UI-only multi-selection, optional versioned group records, top/side transform and duplication proposals, strict extension-envelope validation. |
| `js/decoration-arrangement-session.js` | Preview/commit/cancel adapter requiring an explicit owner transaction port. Does not call `Builder.setState`, create production history, save data or recalculate prices. |
| `js/decoration-arrangement-controls.js` | Opt-in native controls for Workspace 5. No automatic mount or modification of the Builder page. |

The four globals are `DecorationArrangements`, `DecorationGroups`, `DecorationArrangementSession` and `DecorationArrangementControls`. They are classic scripts with no third-party runtime dependency. The existing geometry/catalog/placement scripts must load first. See `INTERFACES.md` for complete contracts and examples.

## Implemented and tested in isolation

**Floral and mixed clusters.** Deterministic hexagonal centers, metadata-derived default center spacing, explicit requested scale and optional mixed templates. Flower soft-petal overlap is still decided by Phase 1, not by a new overlap exception. Fruit examples include whole strawberries, individual blueberries and kiwi slices; existing composite variants remain indivisible supplied meshes.

**Cascades.** Each flower is attached to a real supported sidewall, allocated deterministically from a chosen upper tier down to an explicit lower tier. Wrap/sweep controls change the path; no floating bridges, invented stems or support surfaces are created. Multi-tier side groups can translate/duplicate around those walls; multi-tier side rotation is rejected rather than guessed.

**Circles, mirrored pairs and repeated lines.** Counts are exact. Closed paths never repeat their closing endpoint. Partial arcs include both endpoints. Mirrored pairs share a template identity without mirroring the original mesh. Rotation/direction use the existing model coordinate system, not screen-relative gestures.

**Top/ledge and sidewall piping.** Top borders offset the actual convex tier perimeter inward by the cap bevel, a conservative model-footprint clearance and any explicit extra inset. Half-plane intersection prevents the inverted corners produced by naive vertex-normal subtraction on deeply inset squares. An exact square corner has one piece aligned to a tangent bisector. The existing validator remains the final contact/overlap authority. Side patterns use the real perimeter U and permitted wall V, including seam wrapping.

A full-coverage border means a pattern distributed around the whole perimeter, **not necessarily a continuous strip of icing**. At the retained 20-piece limit, full-size beads and shells can have visible gaps in quantity mode. Spacing mode calculates the complete required count and rejects the whole request when that count exceeds capacity; it does not truncate, hide gaps, compress the requested model size or claim a dense continuous border is available.

**Selection and groups.** Multi-selection itself is transient and produces no history entry. Top groups move/rotate in a common cake X/Z plane, retaining individual tier anchors and sizes. Single-tier side groups use an unwrapped wall plane; rotations spanning more than half a perimeter are explicitly ambiguous and rejected. Mixed top/side transforms are rejected. Copies get new piece/group identities; originals remain occupied blockers. A partially copied group produces ungrouped copied members, never dangling group references. Individual transforms remain stored on each ordinary decoration.

**Transactions.** Repeated previews reuse reserved identities and leave committed state unchanged. Only one owner commit is requested. Invalid re-preview clears the earlier valid overlay and cannot accidentally commit it. Cancel, no-op, stale revision and failed commit paths are tested. Undo/redo tests use the documented reference host, not the unavailable Workspace 1 implementation.

**Structural preflight.** The module reports missing fixed tiers before the older validator can clamp them. Invalid shape/tier/profile changes do not shrink, delete or remap pieces. Valid shape/height changes retain the exact records. The real state owner must call preflight before its normalizer; merely loading these modules does not fix structural changes elsewhere in Builder.

## Dependency gates and ownership

| Owner / gate | Required integration | Current status |
| --- | --- | --- |
| Workspace 1: interaction | Bind the explicit transaction port to its real preview/cancel/atomic commit contract; use a monotonic committed revision, authoritative identity allocator, and one undo entry. Connect picking/multi-selection and structural preflight. | Not supplied; no guessed Builder API calls or fallback `setState` loop. |
| Workspace 1: message collision | Confirm shared validation includes actual independently positioned message geometry. Set the engine's `messageBoundsReady` only after this is verified. | Independently attached messages fail closed by default; legacy centered messages still use existing Phase 1 validation. |
| Workspace 3: canonical schema | Choose the canonical location/migration for the optional group envelope, validate it, and persist exact piece transforms plus group records together through save/load/share/cart/export/history. | Envelope helpers tested, canonical schema NOT changed. Group manipulation requires the persistence capability flag as well as the interaction flag. |
| Workspace 4: capacity/rendering | Verify the coordinated count limit across state, renderer, picking, history and serialization, and supply a documented approval record before increasing capacity. Render previews without expensive committed side effects. | Production default remains 20. Larger limits in tests are explicitly fictional fixtures, not performance approvals. Browser/GPU performance unverified. |
| Workspace 5: controls | Mount/review the opt-in controls, connect ownership/selection, coordinate gestures and responsive/accessibility behavior, and wire disposal/Escape/cancel. | Standalone controls supplied; not mounted on customer page. |
| Foliage | Supply a suitable real registered mesh, orientation/contact metadata and documented source/usage rights. | No standalone foliage/eucalyptus registered. Flower-plus-foliage is disabled/rejected; no fake entry added. |

The separately supplied `proposals/workspace5-script-loading.patch` **only loads the new scripts** against the inspected older HTML. It does not enable the feature, install a second history system or assert compatibility with an unseen integrated baseline. `proposals/owner-binding.example.js` demonstrates binding by injection without assuming any teammate's API names. Review/rebase these proposals after receiving the actual integrated baseline; do not apply them automatically.

For deletion of grouped pieces, Workspace 1/3 must update membership in the same explicit action, dropping or ungrouping undersized groups according to an agreed policy. Restoring a malformed/dangling group is rejected; the loader must not silently repair it by discarding pieces or group data.

## Asset-specific restrictions retained

No GLB, runtime mesh, source metadata, authored pivot or requested scale was changed. Existing botanical submeshes in fruit variants remain part of those fruit assets, not rebranded standalone foliage. No new licensing assertion is made about existing assets.

`bow`, `scroll` and `swag` are blocked for generated side patterns because their rear-mount corrections from Round 1 are still proposals in the available baseline. They can still participate in top-only piping proposals where the shared validator accepts them. Alternative unsupported fruit poses and branch-aware collision are not introduced by this work.

## Verification

Fresh runs in this session:

- Original uploaded post-Phase-1 baseline: 147 tests; 146 passed, one existing skip, zero failures.
- Local comparison baseline (post-Phase-1 plus Workspace 2 Round 1 only): 160 tests; 159 passed, one existing skip, zero failures.
- New Phase 7 tests: 40 passed, zero failures.
- Final `node --test tests/*.test.cjs`: **200 tests; 199 passed, one existing skip, zero failures**.

The 40 tests cover both shapes, full/partial/directional patterns, exposed ledges, tier cascades, 19-piece mixed arrangements, exact square corners, rejection at capacity, requested scale, message occupancy, real-validator calls, stable IDs, group transforms/copies, extension errors, cancellation, stale edits, no-op commits, undo/redo, structural changes and reference-fixture restoration. See `VERIFICATION.md` and packaged TAP logs for evidence boundaries.

Chromium navigation to the new harness failed **before page load** with `net::ERR_BLOCKED_BY_ADMINISTRATOR`. No new screenshot, live UI interaction, WebGL appearance, native browser undo, performance, touch, keyboard-accessibility or mobile certification is claimed. The browser runner's `checks` list is empty; numerical results are not substituted for browser evidence.

## Run and review

After combining the new files with a reviewed baseline containing compatible Round 1 behavior metadata:

```sh
node --test tests/workspace2-arrangements.test.cjs
node --test tests/*.test.cjs
python3 -m http.server 8000 --bind 127.0.0.1
```

Open `http://127.0.0.1:8000/tests/workspace2-arrangements.html`. The page uses real supplied mesh assets and native WebGL but an explicitly labeled in-memory test host. Its fixture JSON is NOT a canonical design save, cart payload or share format. It makes no quote submission and writes no persistent storage.

Manual review should verify contact from top/front/side views, full/partial square corners, motif tangents, both directions, empty/occupied/messaged surfaces, invalid-preview cancellation, repeated edits, copy occupancy, group selection, explicit failure at capacity, structure rejection and exact restoration. Review actual Builder integration separately after owner bindings are supplied. Do not mark these manual checks passed merely because the harness exists.

## Student understanding and next integration step

This is an AI-assisted implementation aid, not proof of independent student authorship or instructor approval. Acknowledge assistance, review/adapt each module, and independently implement/defend the owner integrations. Explain why a fixed arrangement cannot use `find()` to silently scatter rejected pieces; why group membership does not replace individual transforms; why IDs survive preview/undo; why square offsetting is separate from collision validation; and why transaction/capacity/persistence gates are necessary.

The missing input for final integration is the **approved integrated Round 1 project**, including actual interaction API, canonical schema/migration and capacity approval decisions. Keep this delivery separate from other workspaces until that common baseline is available. No staging, committing, merging, pushing or deployment was performed.
