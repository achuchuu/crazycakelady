# Workspace 4: renderer optimization and integration handoff

**Status: scoped implementation and mocked regression checks completed; real browser / GPU acceptance NOT completed.**

## Baseline and ownership

The supplied `Crazy-Cake-Lady-Post-Phase-1-Workspace-2.zip` was extracted into an untouched baseline and a separate working copy. Archive SHA-256:

```text
e08f2f24b755a3a115da0dc140df1afd379dea4df14f5d56ed8c475297d61612
```

All 800 entries in the included `BASELINE_MANIFEST.sha256` matched. The packaged post-Phase-1 source, not the earlier audit's line numbers, was used. Reviewed sources: `HANDOFF.md`, `docs/jehna.md`, `CCL_Builder_Audit_and_Roadmap.md` (particularly CCL-05, CCL-08 and CCL-15), and `Final Project Details.pdf`. The instructor's technical and AI-assistance requirements are on page 3; ownership and acknowledgment requirements also appear on page 7.

Only one existing production file changes: **`js/cake-renderer.js`**. All other deliverables are new isolated development tests, a profiling harness, or this handoff. No Builder, placement, serialization, asset, metadata, message-generation, pricing, cart, HTML production entry point, stylesheet, GLB, or runtime-mesh file changes. No staging, commits, merges, pushes, or deployment occurred.

The 20-decoration production limit is unchanged. Stress counts are not newly supported customer capacity. No additional production dependency or script tag is required.

## Findings and changes

### CCL-08: renderer-side repeated work

The baseline calls `instances.find` for each marker, creates new filtered attachment lists for each marker, computes the model-view matrix and eye position repeatedly, and searches the same transition weights repeatedly. The new renderer indexes instances by stable owner ID, caches their centers and the occlusion-proxy list until scene inputs change, and shares a single projection context across `onFrame` marker queries. Public query results do not expose mutable internal matrices or bounds.

Default marker positions and default visibility behavior are preserved. A before/after test compared 2,880 markers and 7,632 draw submissions across repeated/mixed assets, both cake shapes, one/three/five tiers, and several yaw/pitch values. These are numerical/mocked comparisons, **not pixel parity**.

A trial bounds-tree traversal for all marker queries produced inconsistent CPU results and was removed from that hot path. The tree is built lazily only for explicit picking. The all-marker occlusion policy still has **worst-case quadratic ray/box work**. Workspace 1 should display/query the selected and hovered handles during manipulation rather than request every marker on every pointer update. No claim is made that the entire CCL-08 UI/history issue is resolved.

### CCL-15: redundant draw-state submissions

Within each existing asset pass, repeated material parameters, identical color/ivory values, and unchanged opacity/depth-write state are no longer submitted redundantly. Caches are local to that pass, so text rendering, texture loading, and context recovery cannot leave stale cached driver state across frames. Existing buffer and texture reuse, instance matrices, index ranges, draw order, alpha transitions and geometry are retained.

For 200 repeated roses, the mocked command probe records **400 -> 1 material `uniform4f` submissions per frame**. The number of draw calls remains **402 -> 402**, including the board and one tier. Instancing, reordering, material-major batching, mesh simplification and texture downsampling were **not** introduced. There is no real-browser evidence here that an instanced path improves this workload; adding a second shader/attribute path without that evidence would be speculative.

The renderer still uses its existing native WebGL 1 indexed-draw path, including on implementations without `ANGLE_instanced_arrays`. It adds no extension requirement. Unsupported WebGL still uses the project's existing unavailable-preview handling outside this file.

### CCL-05: selection information versus actual geometry

`projectDecoration(piece)` preserves the previous conservative anchor policy. Its additive fields explicitly label that policy as approximate. A caller may opt into a selected-handle policy; that handle is not proof the underlying mesh is visible.

New picking APIs intersect loaded registered decoration triangles, using the original CPU mesh data already held by `SceneAssets`, with a bounds broad phase and per-instance inverse transforms. Nearest cake triangles also block picks. A synthetic ring test verifies that a hole inside an object's box is not selected, and a nearer opaque cake prevents selecting an object behind it. A separate test hits the actual supplied rose mesh.

This is an integration interface, **not a finished click/drag UI**. No events were wired into Builder's selection/history controls. For legacy procedural details and message geometry, the current `CakeDetails` contract exposes bounds rather than CPU triangles; these are conservative `proxy-blocker` results. Their bounds are not advertised as exact mesh hits. Visual review of real open-letter toppers, petals, thin fruit slices, dense groups, and transparency remains required.

### Resource and state cleanup

The baseline already deleted its owned graphics handles during normal disposal; the probe did **not** establish a GPU leak. It did establish that a retained disposed renderer still referenced its instance array and listener records. Disposal now releases the renderer's details reference, instance/query caches, listeners, pending-load map, callback references, uniform locations and program reference, and resets its queued-frame ID. Mocked create/delete counts balance after disposal and warm remove/re-add cycles do not allocate new mesh or texture handles.

Context loss invalidates renderer-owned GPU references and cancels render-only previews before rebuilding from the committed design. Shared CPU asset caches remain owned by the asset module. Context recovery tests use simulated events and mocked GL handles; they are not evidence of successful driver recovery.

The renderer also cleans the text program's enabled position/UV attribute arrays at the pass boundary. `CakeDetails.drawText` leaves those enabled; its four-vertex UV buffer must not accidentally supply a different attribute in a subsequent indexed cake draw. The new state-oriented test verifies the cleanup. A real-driver reproduction and visual check are still needed.

## Workspace 1 renderer interface

Existing APIs retain their signatures, except for backward-compatible optional arguments. The following methods are additive. New projection/picking methods use **canvas-local CSS pixels**, not device pixels or page coordinates. Geometry points and returned distances use original cake/model units before the display-weight/camera matrix. The existing `projectTop` and marker APIs retain their existing input-element-relative coordinate convention.

| Method | Contract |
|---|---|
| `getCameraProjection()` | Returns fresh `model`, `view`, `projection`, `mvp`, `inverseMVP`, `width`, `height`; null while unavailable/lost/disposed. Width/height describe the canvas CSS dimensions. |
| `projectPoint([x, y, z])` | Returns `{x, y, depth, visible}` for a model-space point. `depth` is normalized clip depth in [-1, 1] when inside the clipping interval. Visibility here means inside the camera frustum, not unoccluded. Invalid input returns null. |
| `getPickingRay(x, y)` | Returns `{origin, direction, maxDistance}` between near/far clip planes; direction is unit length in original model units. Invalid/outside/zero-area inputs return null. |
| `pick(x, y)` | Nearest supported geometry hit: `{id, kind, tier, distance, point, approximate}`. Kinds: `decoration`, `cake`, `proxy-blocker`. Null means no hit. Cake hits currently have a null tier; use cake surface geometry for a drag target. |
| `pickDecoration(x, y)` | Returns a `decoration` hit only; returns null for no hit or a nearer cake/proxy blocker. Does not select or mutate anything. |
| `getInstanceTransform(id)` | Fresh copies of `{id, matrix, bounds, normal, point, tier, ready, preview}`. Null for missing/unavailable instances. Geometry buffers remain shared. |
| `previewDecoration(id, pose)` | Applies a temporary transform to one loaded registered decoration. Uses the existing `CakeDecorationAssets.attachment` and Phase 1 contact data. Returns true/false. Does not normalize/validate placement, mutate the committed snapshot, rebuild all details, calculate pricing, or write history. |
| `clearDecorationPreview(id)` | Cancels one preview. With no argument, cancels all. Returns whether anything changed. |
| `setCameraInteractionEnabled(boolean)` | Disables/enables the renderer's native camera gestures. Disabling releases current pointer capture. It does not implement a Builder transaction or object drag. Explicit camera methods remain available. |
| `projectDecoration(piece, {selectedHandle: true})` | Optional handle remains displayable in-frustum even when the approximate anchor is hidden/back-facing. Added fields: `anchorVisible`, `inFrustum`, `occluded`, `visibilityApproximate`. Do not use this UI affordance for picking. |
| `snapshot(size, {highResolution, includePreview})` | Existing behavior is preserved without previews. With previews, the default captures committed geometry and then restores previews. `includePreview: true` explicitly captures the temporary visual state. |

### Preview restrictions and invalidation

Pass a validated pose from Workspace 1. Supported transform fields are `x`, `y`, `u`, `v`, `scale`, `rotation`, `tilt`, `tier`, and `surface`. `tier: null` follows the current top tier. The instance must be loaded. Non-finite transform values, nonpositive scale, nonexistent tiers, or unsupported surface names are rejected. Changing `id`, `type` or `variant` during this operation is rejected; geometry changes belong to a committed update. This method is not a color/message/variant editor.

Placement acceptance, allowed ranges, surface support, collisions, group constraints and pricing remain the owning workspace's responsibility. A finite drawable pose is not necessarily a valid cake arrangement. The renderer calls the shared transform; it does not replace it with offsets or auto-shrinking.

`update(committedState)` cancels all outstanding previews, including when the committed design is unchanged. Context loss cancels previews. Cancellation restores the committed instance matrices. Unrelated instances keep their buffers and transforms. Previews never write into `detailState` or the caller's input snapshot. A changed preview revision invalidates query/bounds caches without moving the structural pivot or changing the stored zoom value.

### Integration sequence (not yet wired into Builder)

The existing `builder.js` already passes its renderer into `BuilderCustomization.mount`; Workspace 1 can use that supplied reference without introducing a new global or changing existing public Builder methods. The existing `Builder.snapshot()` calls `renderer.update(design)` before export, which supersedes previews by contract. The transaction owner should finish/cancel an active interaction or defer export; the temporary-preview preservation described above applies to direct `renderer.snapshot()` calls.

On pointer-down, Workspace 1 should obtain canvas-local coordinates, call `pickDecoration`, and decide whether to begin a design transaction. Capture-phase arbitration or a containing interaction coordinator must disable renderer camera handling **before** its ordinary pointer-down handler runs. Begin history/selection logic in Workspace 1, not here.

During movement, use the initial hit and `getPickingRay` with the existing cake-surface/placement service. Validate the proposed attachment pose and call `previewDecoration` for visual feedback. Do not ray-test every triangle on every drag move when a surface-constrained ray calculation suffices. Defer expensive review/pricing/export/history work in Workspace 1 until commit.

On acceptance, commit one authoritative design action and pass that state to `update`. On cancel, call `clearDecorationPreview`. In either case, restore camera input in a `finally` path. Context loss, pointer cancellation, lost capture, Escape, element removal and a change of selected object must end the Workspace 1 transaction as well. Preserve the accessible object list for hidden pieces.

## Workspace 2 dependencies (not implemented here)

No asset-loading or geometry-generation file was changed. Exact picking of procedural details/messages would need a small extension to `CakeDetails` mesh descriptors: retain read-only CPU positions and triangle indices alongside the existing GPU buffers, with owner/tier information. Alpha-tested lettering also needs an explicit hit policy or alpha mask; its entire bounding rectangle must not silently become an exact opaque hit. Coordinate that descriptor rather than letting the renderer reconstruct message geometry independently.

Text uniform/attribute location caching inside `CakeDetails.drawText` is a further possible improvement for Workspace 2. The scoped patch only restores renderer attribute-state boundaries and does not rewrite that module.

## Reproduce the executed checks

From the extracted project root, with this patch applied:

```sh
node --test tests/*.test.cjs
node tests/renderer-profile.cjs . after-profile.json
node tests/renderer-profile.cjs /path/to/untouched/crazycakelady before-profile.json
node tests/renderer-compatibility.cjs /path/to/untouched/crazycakelady compatibility.json
```

The profile scripts use **real project scripts and mesh JSON with a mocked DOM/WebGL implementation**. Mock texture loading verifies local PNG presence/dimensions but does not decode or render the images. Their CPU timing includes the VM and mock-call instrumentation. It is not a browser/driver/GPU performance result.

Executed suite: **159 tests; 158 pass; 0 fail; 1 pre-existing skip**. The skipped case is `extended supplied catalog filters and adds inquiry items without missing or mismatched photographs`. Twelve new W4 tests cover projections, indexed lookup/shared frame context, transform previews, malformed previews, exact triangle gaps/occlusion, supplied-mesh picking, selected-handle policy, camera arbitration, snapshot separation, simulated recovery, reuse/disposal, and text attribute cleanup.

## Browser harness and acceptance gate

Serve the project normally and open:

```text
tests/renderer-performance.html
```

The harness loads all current pack/contact data. It runs 1/10/20/50/100/200 repeated and mixed decorations, warm camera samples, first-use preparation/resource timings, idle rendering, remove/re-add resource counts, text rendering, two requested context-loss/recovery cycles when available, a viewport/DPR check, and preview separation. Results can be saved as JSON with native browser APIs. The scenes intentionally overlap at high counts; they are renderer stress fixtures, not validated customer arrangements.

For a baseline run, retain the original renderer under a different same-origin filename, keeping all other source/assets identical:

```text
tests/renderer-performance.html?renderer=js/cake-renderer.before.js
```

Use a fresh page for each run to reset the module CPU caches. Keep the same device/browser, CSS canvas dimensions, browser viewport, DPR and procedure. Record browser version and the actual renderer string. Do not compare a software rasterizer run with a hardware-GPU run or infer real GPU memory from handle counts. The harness measures callback/submission timing, not hardware input latency or displayed FPS. It does not issue GPU timer queries.

In this environment, Chromium 144.0.7559.96 started, but localhost, loopback and file navigation were blocked with `net::ERR_BLOCKED_BY_ADMINISTRATOR`. No application browser checks, real frame measurements, screenshots, texture rendering, GPU resource tests, or real context recovery were completed. The browser harness was syntax checked, not successfully exercised. Physical-device pinch/drag, cross-browser differences, visual quality, camera motion, thin/open geometry and target-device memory behavior remain acceptance gates.

## Remaining bottlenecks and decisions

Per-instance/per-material draw calls remain. Native instancing is deferred until a real-browser measurement justifies it and proves visual/resource parity with the indexed fallback. Marker proxy occlusion can still be quadratic; DOM/list/history/review costs remain outside Workspace 4 ownership. New exact picking can be expensive for many overlapping high-triangle meshes; use it at acquisition or controlled hover frequency, not as a substitute for surface-constrained drag math. Existing full-design serialization in `update`, full detail assembly on committed edits, text-program uniform lookups, and long-lived warm CPU asset caches are unchanged.

No asset detail, requested model size, material shader, texture resolution, DPR cap or production limit was degraded. This patch is ready for **student/team review and local integration testing**, not a release/performance certification or a declaration that CCL-05/08/15 are fully closed.

## Implementation explanation and acknowledgment

The instance index trades a one-time Map build per scene revision for stable-ID lookups. The projection context computes view-dependent values once per drawn frame. Material caching avoids identical WebGL calls without changing draw order or independent transforms. Picking first rejects boxes, then tests actual mesh triangles; the selected-handle policy is deliberately separate. Preview overlays are render data, not a second source of truth. Clearing references at disposal allows a retained renderer object to stop retaining its old scene/helper objects.

AI assistance was used to inspect the supplied source, develop and debug this scoped patch, and prepare tests/documentation. Students should independently review and integrate it, explain its cache invalidation/coordinate conventions/ownership boundaries, and complete the browser checks. This is not a substitute for the instructor's substantial independent implementation and acknowledgment requirements.

External technical references consulted: Khronos `ANGLE_instanced_arrays` extension specification and MDN WebGL best practices. They inform capability/resource cautions, not a measured performance claim. Reference addresses:

```text
https://registry.khronos.org/webgl/extensions/ANGLE_instanced_arrays/
https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices
```
