# Workspace 1 Phase 3 handoff - owner review

## Local integration update

The patch was applied alongside the current Workspace 3 delivery, Workspace 4
Round 2 renderer, and Workspace 5 history controls. Browser testing exposed a
selection-driven viewport resize that could cancel a drag. The bounded preview
now reserves room for the selection action, and the six-viewport harness checks
that selecting a piece keeps the canvas dimensions fixed. Help and selection
copy now cover dragging and the existing position controls.

Chrome accepted real mouse drags onto a round top and a square side, cancelled
invalid drops and Escape, and preserved empty-space orbit. Each successful drag
created one history entry with exact Undo, Redo, named save and JSON restoration.
Emulated touch verified a one-finger move and handoff to the existing two-finger
pinch. The combined Node suite passed 467 tests with one existing skip. Physical
touch, Safari/Firefox input behavior and screen-reader announcements remain open.

## Original delivery


## Baseline and status

Source: `Crazy-Cake-Lady-Integrated-Round-1.zip`, SHA-256
`20de4b1721baf4c29d40d061e8a83454a1fb42bcac87cd0f41d51018b7f666ff`.
Use this patch only against that integrated source, not a post-Phase-1 or
single-workspace Round 1 copy. No deployment/release approval is implied.

Read/rechecked: `HANDOFF.md`, `docs/jehna.md`, the comprehensive audit,
`docs/builder-roadmap.md`, `Final Project Details.pdf`, and the five owners'
handoffs listed in `HANDOFF.md`. Older statements that selection is canonical or
Redo does not exist are superseded by the integrated source. The actual remaining
CCL-04/05 work was the connection from precise renderer picking through native
input ownership to validated Builder transactions, not a replacement renderer.

Implementation status: direct manipulation for loaded registered decoration
assets is implemented and covered by focused executable regressions. Final
CCL-04/05 acceptance is conditional on real-browser/device checks and the small
Workspace 5 help-copy integration below. Independently movable messages remain
separate, exactly as directed by the integrated handoff and latest assignment.

## Changed-function inventory

| File | Function/area | Reason |
| --- | --- | --- |
| `js/builder.js` | new `renderTransformPreview`; `render` | Use Workspace 4's per-object validated preview path instead of rebuilding the full scene for each direct sample; retain full fallback. |
| same | `beginInteraction` | Optional transient transform-preview mode; no canonical schema change. |
| same | new `invalidateInteraction` | An off-cake/no-target sample must invalidate an earlier valid draft. |
| same | `cancelInteraction`, no-op branch of `commitInteraction` | Explicitly clear renderer overlays. |
| same | Builder exports and customization context | Add invalidation and pass the existing committed-state getter to the controller. |
| `js/builder-customization.js` | new `dragSurface` | Ray/bounds/cake-triangle mapping to existing top, exposed ledge and wall coordinates. |
| same | new `createDirectManipulation` | Capture-phase acquisition/arbitration, grab offset, preview/commit/cancel, pinch handoff, interruptions, disposal and feedback. |
| same | `mount` | Install the controller through the already-supplied renderer reference. |
| same | `positionHandles`, `renderDecorationList`, `render` | Selected-only explicit position aid, clarified label and selection refresh without replacing keyed nodes. |
| `tests/helpers/builder-state-host.cjs` | `createHost` | Optional pre-Builder fixture setup callback; existing default fixture unchanged. |
| `tests/helpers/direct-manipulation-host.cjs` (new) | fixture and input helpers | Real Builder, geometry, validator, renderer and supplied meshes; mocked DOM propagation/capture and WebGL boundaries. |
| `tests/builder-direct-manipulation.test.cjs` (new) | 53 focused regressions | End-to-end controller, placement, history, renderer ownership and persistence checks. |

No change to `builder-workspace.js` was necessary. No existing assertion was
removed or weakened. Two runtime files and one existing test helper changed;
other additions are tests/documentation. Renderer, geometry/placement source,
asset metadata, GLBs, runtime meshes/textures, persistence, cart, HTML and CSS
remain untouched. The final package includes a machine-readable scope report.
The production limit remains 20; no transport/stress-test allowance was promoted.

## Observable behavior and review points

A mesh click/tap selects without a history entry. A drag starts only after a small
movement threshold; empty-space drags stay with native camera orbit. A valid
continuous object movement commits exactly once. Invalid final drops, Escape,
lost capture and interrupts restore the committed original. Pointer-up is checked
even if no preview frame ran. Undo/Redo restore exact stored transforms, not a
recomputed placement. Ctrl+Z during a drag cancels only that draft.

Top/side transitions use category support and contact/collision validation.
Unsupported fruit side placement is rejected; roses can traverse supported tops
and walls. Exposed lower ledges work when actually visible to the camera; the
controller does not ray-select through a nearer upper tier. Side height uses the
existing usable-wall interval. Bevels/board/underside are not valid attachments.
Requested dimensions are never adjusted to make a placement succeed.

An invalid intermediate sample keeps the last valid preview visible while
announcing rejection. Releasing then restores the original. A later valid sample
can recover and commit. There is no geometry silhouette/ghost red overlay; the
existing live-status area and cursor/selected position aid are used.

The native renderer's precise picker is used for loaded registered assets,
including small blueberries, thin strawberry slices, flowers and large toppers.
A regression selects an exposed blueberry triangle behind a larger topper while
its occluded center correctly selects the nearer topper. Fully hidden pieces
remain selectable in the list. Procedural legacy/message proxy picking is not
claimed to be exact.

### Executed evidence and its limits

The package's `TEST_RESULTS.md` is the authoritative run summary and links to
complete TAP logs. Tests execute project scripts and supplied CPU geometry;
DOM capture/bubbling, browser layout and WebGL are instrumented doubles. They do
not prove physical touch, GPU correctness, visual quality, frame rate or assistive
technology behavior.

The focused call-count regression delivers 30 valid samples and observes zero
full `renderer.update` calls, zero price/list/marker-container replacements,
unchanged unrelated instance/list-node identities, and zero committed change
events during preview. Terminal commit makes one renderer update and one design
change. These are work counts, not performance timings or FPS.

Chromium 144.0.7559.96 was attempted against a local HTTP server; navigation was
blocked by `ERR_BLOCKED_BY_ADMINISTRATOR` before the app loaded. No real browser
interaction or screenshot is claimed. Run the checklist below on an unrestricted
local browser before accepting/releasing.

## Smallest coordinated follow-ups (not applied)

### Workspace 5 - help and accessibility copy

`builder.html` still describes the pre-Phase-3 interaction. Preserve these IDs
and let Workspace 5 update their text, not event wiring:

- `cake-drag-tip`: 'Drag a decoration to move it. Drag empty space to turn the
  cake. Pinch to zoom; swipe outside the preview to scroll.'
- `cake-preview-instructions`: explain that visible registered decorations can
  be tapped/clicked, drag uses valid surfaces, Escape/invalid release restores the
  original, empty-space drag retains the existing axis-based orbit, and existing
  arrow/+/-/Tab shortcuts and mouse-wheel page scrolling remain.
- `cake-selection-summary`: revise the initial list-or-marker instruction to
  list-or-visible-decoration, while retaining the selected position-handle aid.
  `builder-interface.js` also writes this empty-selection copy; update it there
  in the same owning change rather than changing markup alone.

`#cake-viewport[data-manipulation="invalid"]` is available for a scoped non-color-
only visual state. Existing `cake-decoration-placement-status` is already a live
status region. Review announcements and focus behavior on real devices. Do not
change only `touch-action` or replace renderer listeners. Visible Redo is a
separate existing UI dependency, not needed for keyboard/API Redo.

### Workspace 4 - review the native pinch handoff

Review the documented current-pointer replay in the companion contract and test
it on target browsers. No renderer code/private API was replaced. If native
capture ordering requires adjustment, expose a small public adopt/reanchor input
hook, then update only the adapter; do not implement a second camera controller.

### Workspaces 2/3/4 - messages and legacy procedural picking

Keep independent message transforms out of production until authoritative state,
message attachment/contact validation, precise geometry/text picking, renderer
forwarding and persistence migrations are integrated together. Current centered
message reservations still reject colliding decoration drops. Optional geometry
helpers alone are not a complete movable-message feature. Cart editing and
message/group schemas remain outside this patch.

## Local integration and browser acceptance

Apply either the unified patch or the changed-file overlay, not both. Inspect
baseline hashes first; do not overwrite newer teammate files blindly. From an
isolated copy of the integrated `crazycakelady/` folder:

```sh
patch --dry-run -p1 < /path/to/CCL_Workspace1_Phase3.patch
patch -p1 < /path/to/CCL_Workspace1_Phase3.patch
node --test tests/*.test.cjs
python3 -m http.server 8000 --bind 127.0.0.1
```

Open `/builder.html` through that server. The patch requires no npm install or
new production dependency. Keep the original archive as rollback. Review/apply
locally only; no Git or deployment action is requested.

| Manual check | Expected result | Current evidence |
| --- | --- | --- |
| Mouse on round/square, single/multiple/tall tiers | Mesh click selects; valid movement only affects its ID; one Undo; Redo exact. | Automated geometry/input tests; native browser not run. |
| Small berry, slice, rose, large topper; partially occluded piece | Exact visible mesh selection; empty gaps/nearer opaque surfaces are not selected through. | Real CPU-mesh tests plus unchanged W4 exact-picker regressions; visual check open. |
| Top to wall and back; exposed ledge; square corners | Only supported surfaces accepted; no scale change, snap to unrelated slot or through-tier movement. | Automated coordinate/contact tests; physical dragging open. |
| Move to invalid/colliding/message-reserved/board/outside location | Clear reason; release restores original and no Undo entry. | Automated; real feedback/readability open. |
| Escape, lost capture, pointercancel, tab switch, resize, context loss | Original committed pose, no stale callback, camera restored. | Simulated events; native ordering/recovery open. |
| Finger tap/jitter/drag; second finger mid-drag; lift either finger | Selection jitter does not edit; pinch cancels object draft and zooms; no jump/frozen capture. | Instrumented touch streams; physical iOS/Android/browser gate open. |
| Empty-space orbit; arrows/+/-; list/rotation/size/tilt controls | Existing accessible alternatives and renderer camera remain functional. | Existing and new regression suite; keyboard focus/screen-reader check open. |
| Duplicate; named save/reload; JSON import/export; compact share | Independent IDs, exact committed transforms; notes excluded from public share; cap 20. | Automated actual codec/store round trips; native downloads/storage UI open. |

Record browser/OS/device, viewport/DPR, input type, fixture, console errors,
expected/actual result and any screenshots separately. Screenshots alone do not
prove event handling or timing. Do not mark these rows manually passed from the
Node results.

## Student implementation/review guide

Trace the call chain before integrating: capture-phase down -> renderer exact
pick -> stable-ID selection -> threshold -> Builder transaction -> canvas ray ->
nearest cake triangle -> shared validator -> renderer overlay -> one commit.
Explain why ray hits are proposals, not valid placement by themselves; why side
v and top percentages differ; and why invalid terminal samples must poison an
earlier accepted preview. Walk through the exact-return no-op and Ctrl+Z tests,
which caught real edge cases during implementation.

Students should independently review the pointer replay and surface conversion,
reproduce/extend a category-specific test, complete the native browser checklist,
and explain their own integration decisions. AI assistance was used for source
inspection, implementation/debugging and regression/documentation preparation.
This scoped patch is not a complete submitted website, evidence of independent
student authorship, or instructor approval. Follow the PDF's understanding,
substantial independent implementation and acknowledgment requirements.

Stop: owner review and coordinated integration. No staging, commit, merge, push
or deployment was performed.
