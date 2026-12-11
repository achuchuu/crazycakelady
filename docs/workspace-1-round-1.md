# Workspace 1 - Round 1 implementation handoff

Date: 2026-12-11. Status: **scoped implementation ready for integration review; browser acceptance remains open. Stop at Round 1.**

## Baseline and authority

Source: `Crazy-Cake-Lady-Post-Phase-1-Workspace-2.zip`, extracted `crazycakelady/`.

ZIP SHA-256: `e08f2f24b755a3a115da0dc140df1afd379dea4df14f5d56ed8c475297d61612`.

The archive's HANDOFF is titled Workspace 2, but this conversation explicitly assigns Workspace 1 interaction/state work. Only its three assigned existing modules were edited. The archive's supplied base-commit reference is `5c73d7e` plus local changes; there is no Git repository identity verification here and no Git operation was performed.

Read: HANDOFF.md, docs/jehna.md, CCL_Builder_Audit_and_Roadmap.md and Final Project Details.pdf. The audit's CCL-08/09 behavior was checked against this actual post-Phase-1 source, not assumed current merely because it appeared in the audit. The initial source-access blocker and earlier documentation-only proposal are superseded by this implementation package.

Phase 1 placement, original assets/runtime meshes/metadata, requested sizes, pricing tables, public legacy APIs and existing designs remain the baseline. All 801 pre-existing archive files were compared; only the three owned JavaScript files differ and no original files are missing. No teammates' patches are assumed present.

## Changed-file and changed-function inventory

| Existing file | Changed functions / responsibilities |
| --- | --- |
| `js/builder.js` | State initialization and snapshot-copy helper; `renderCake`, `render`, `getState`, `setState`; core control handlers; `showStep` cancellation; `getPrice`, `getPriceBreakdown`, `getPriceInfo`; snapshot guards and page lifecycle. New state/change helpers `same`, `writable`, `emit`, `pricePieces`, `describeChange`, `presentation`, `commitDesign`; new getters and selection/history APIs; `beginInteraction`, `validateDraft`, `previewInteraction`, `previewTextInteraction`, `commitInteraction`, `cancelInteraction`; price calculation/cache split. The legacy 20-piece normalizer limit is named, not increased. |
| `js/builder-customization.js` | `mount` state/maps and control wiring; `editDecoration` validation; new continuous-control helpers `previewControl`, `finishControl`, `cancelControl`, `finishText`; `render` split into `renderGeneralControls`, keyed `renderDecorationList`, scoped `renderInspector`; cached attributes/input synchronization; indexed `positionHandles`; color-target refresh, `capture`, snapshot/design-sheet and cart caller revision guards. Existing `encode`/`decode` formats, cart schema, pricing/business rules and geometry are unchanged. |
| `js/builder-workspace.js` | `updateButtons`, `undo`, new `redo`, core history delegation, keyboard/event handlers, optional Redo button binding; Duplicate reads the shared existing capacity limit. Named save/load schema and public tools remain compatible. |

New project files:

- `tests/helpers/builder-state-host.cjs`: dependency-free DOM host adapted from the existing test fixture; real catalog, placement and application modules; explicit renderer boundary double.
- `tests/builder-interactions.test.cjs`: 41 focused regressions.
- `docs/workspace-1-interaction-contract.md`: actual canonical state, APIs, lifecycle, events, dependency requests and limitations.
- `docs/workspace-1-round-1.md`: this handoff.

No edits to renderer, decoration assets/metadata, placement solver, serialization modules, cart, HTML or CSS. No external libraries or frameworks were introduced. No staging, committing, merging, pushing, deployment, or connected-file modification occurred.

## Implementation summary

Committed data is now separate from selection and temporary drafts; camera remains renderer-owned. Legacy `getState()` retains `selectedId` while `getCommittedState()` excludes it. Meaningful commands share one bounded history, with exact snapshot Undo/Redo and selection-context sidecars. Selection cannot consume history or invalidate Redo.

Decoration gestures use one begin/preview/commit/cancel token. Invalid/stale/overlapping operations cannot partially commit; cancellation restores original presentation. Group-shaped batches of existing IDs are atomic. Rotation, tilt and tint input are continuous transactions. Focused message/notes editing uses the same boundary, retaining native text Undo and legacy synthetic-input compatibility.

Rows/markers retain stable DOM identity across ordinary selection and transforms; unrelated inspector controls are not rewritten. Review/pricing/export work is not run for every preview. Pricing calculations are cached with relevant invalidation. Async export guards distinguish committed revisions from selection changes. Phase 1 still validates geometric edits and finds Add/Duplicate poses; history replay does neither.

## Executed verification

Environment: Node v22.16.0. Commands executed from the actual project root.

| Check | Observed result |
| --- | --- |
| Baseline `node --test tests/*.test.cjs` | 147 tests: 146 passed, 0 failed, 1 skipped. |
| Two initial CCL-08/09 reproductions against baseline | Both failed: selection consumed Undo and unrelated rows/markers were replaced. |
| Focused `node --test tests/builder-interactions.test.cjs` | 41 passed, 0 failed, no skips. |
| Final `node --test tests/*.test.cjs` | 188 tests: 187 passed, 0 failed, 1 skipped. |
| JavaScript syntax checks | Run for the three changed runtime files and both new test files; see packaged syntax evidence. |
| Fresh-baseline patch application and suite | Clean dry run and application to an untouched archive copy; 188 tests: 187 passed, 0 failed, 1 skipped. |
| Browser navigation | Blocked: Chromium/Playwright `Page.goto` returned `ERR_BLOCKED_BY_ADMINISTRATOR` for the local builder. No browser performance or interaction result claimed. |

The unchanged skipped test is `extended supplied catalog filters and adds inquiry items without missing or mismatched photographs`. It is not counted as passed. No project tests were removed or weakened.

Focused cases cover selection/history/redo, exact transforms, cancellation and no-ops, malformed/stale tokens, invalid final input, group rejection, variant/prototype validation, independent instances, selection interruption/restoration, native cake controls, tier colors, variant acceptance/rejection, structure changes, duplicate/delete, keyboard rules, input/blur/Escape/pointer cancellation, lifecycle events, pricing cache dependencies, save/share preview exclusion, asynchronous exports, reentrancy, bounded history, focused text sessions and side attachments on round/square cakes.

### Measured UI work, not FPS

An instrumented DOM host used the original three files, then the patched three files, with all other application/catalog/placement inputs held constant. Fixture: two roses placed by Phase 1; 40 alternating selection-only `setState` calls; one Undo.

| Counter for those 40 selection changes | Original | Patched |
| --- | ---: | ---: |
| Decoration list `replaceChildren` | 40 | 0 |
| Marker container `replaceChildren` | 40 | 0 |
| Price breakdown `replaceChildren` | 40 | 0 |
| Renderer `update` calls | 40 | 0 |
| Slice `clearRect` calls | 40 | 0 |
| Review list replacement | 0 | 0 |
| Legacy `builder:change` notifications | 40 | 40 |

Unrelated row identity was lost originally and retained after the patch. One Undo originally left both pieces present because it undid selection; after the patch it undid the second Add and left only the first piece. The review counter did not improve because its prior cache already prevented replacement in this scenario; no improvement is invented.

These are call counts from a boundary double, not browser timing, allocations, input-to-frame latency or GPU throughput. The renderer's remaining internal work/occlusion path is not measured or rewritten here.

## Acceptance and unresolved dependencies

| Requirement | Status |
| --- | --- |
| Selection does not alter meaningful history | Verified in focused integration tests and before/after counter experiment. |
| Cancel restores original design; no-op preserves redo | Verified. |
| Undo/Redo restores exact accepted independent transforms | Verified, including side attachment u/v and replay without placement recomputation. |
| One continuous editing session creates one history entry | Verified for transform controls, explicit transaction batches, and focused message/notes editing. |
| Ordinary edits retain unrelated rows/markers/inspector | Verified with DOM identity and write counters. |
| Price/review/export do not consume preview as committed data | Verified at state/UI/caller boundaries; existing pricing/cart tests pass. |
| Tier colors, variants, structure and selection loss investigated | Covered by real normalization/control/placement tests; no speculative schema rewrite. |
| Real browser interaction, mobile focus/IME, latency/allocations | Open: environment browser policy blocked navigation. |
| Renderer-internal incremental updates and occlusion scaling | Workspace 4 dependency; unchanged renderer remains a scope limit for full CCL-08 closure. |
| Canvas picking/dragging, persistent groups, movable messages, expanded capacity | Future coordinated work, not claimed implemented. Interfaces are documented. |
| Visible Redo control | HTML owner follow-up; keyboard/API Redo works, optional hook exists. |

CCL-09's state/history defect is fixed in the tested source. The Workspace 1 portion of CCL-08 is implemented and instrumented, but the audit's real-hardware performance acceptance gate is still open. This is not a deployment/release approval.

## Local integration procedure

Use a copy of exactly the supplied baseline, not another workspace's independently modified three files. From its `crazycakelady/` directory:

```sh
patch -p1 --dry-run < /path/to/workspace-1-round-1.patch
patch -p1 < /path/to/workspace-1-round-1.patch
node --test tests/*.test.cjs
```

Alternatively review/copy the mirrored paths under `changed-files/`; do not apply both methods. Review conflicts against the original ZIP rather than overwriting another workspace's edits. Apply no unrelated assets or generated data. The package contains verification evidence and file hashes; the source ZIP hash above identifies the expected baseline.

After a real browser is available, run the existing static site and verify: select A/B then Undo; continuous rotation/tint then one Undo/Redo; Escape and pointer cancellation; type message/notes then blur and undo; color one tier; switch a variant; reduce the tier count then Undo; duplicate/delete; share/save/export during and after an edit; and camera independence. Record browser/device, console output and actual performance traces. Keep the existing Phase 1 browser harness as a separate integration gate.

## Student implementation/review handoff

This is an AI-assisted, focused debugging/architecture patch, not evidence of independent student authorship or instructor approval. The PDF requires understanding and substantial independent implementation. Review each changed function, reproduce the regressions, and retain the team's required acknowledgement of assistance.

Before integration, each implementing student should be able to explain: why selection is projected rather than committed; why previews cannot enter persistence; why history restores values instead of re-running geometry; how validation rejects a whole group; why a selection event remains for compatibility but does not trigger pricing; and why mock call counts do not establish real browser performance. Demonstrate one rejected edit and one exact Undo/Redo live once browser access is available.

No further phase, cross-workspace integration, merge, push or deployment is authorized by this handoff. Stop for Round 1 review.
