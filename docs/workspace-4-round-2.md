# Workspace 4 - Round 2 renderer handoff

## Status and exact baseline

This is a scoped, unintegrated candidate. It does not complete Phase 6 or certify graphics-related Phase 8 acceptance. No higher production limit is enabled and no owner approval is inferred.

Available inputs were the post-Phase-1 archive and W4 Round 1 patch. The approved integrated Round 1 source was not supplied. The reference was reconstructed by overlaying only W4's prior changed files onto the post-Phase-1 project. Do not overwrite a teammate's later integration with these files.

Reference renderer SHA-256:
`ae9afdcb7f4804b87d00c9ce8ef431d1d60292ed421d2efa3a91a5681bf44ba7`

Candidate renderer SHA-256:
`45159c187bd2502d26bfb6644f2b229720b62f79a6295ca15d5aa57853ab6478`

Input archive hashes are recorded in `evidence/input-sha256.json`. The required HANDOFF, Jehna documentation, audit and instructor PDF were reopened from the archive. Audit findings were treated as historical and rechecked against current supplied source. Academic constraints remain HTML/CSS/vanilla JavaScript/native WebGL, retained original assets and student understanding/acknowledgment of AI assistance.

## Production change

Only `js/cake-renderer.js` modifies an existing production file. Asset files, GLBs, metadata, placement, attachment calculations, authoritative state, public Builder methods, pricing, cart behavior, history, serialization, production HTML/CSS and the existing ceiling remain unchanged.

### Spatial queries

The committed decoration/message/procedural bounds have one lazy AABB tree. It is rebuilt when committed geometry identities or detail keys change, not when the camera rotates. Below 32 proxies, marker visibility uses the original linear path because measured small-scene benefits were inconsistent. The number 32 is a query-strategy threshold, NOT a supported decoration count.

For larger scenes, a marker remembers its last successful occluder. On the next query, the renderer tests that bound against the new ray. A previous result is never accepted without a fresh intersection check. A miss falls back to the tree. This is a positive cache only: a previously visible marker cannot remain visible just because it was visible last frame.

Active previews are tested separately. The committed proxy of each preview owner is excluded; the current preview transform is tested even when it lies outside the committed tree. A cached occluder resolves through the active preview or committed owner map. This preserves moved/cancelled-preview correctness without rebuilding the entire tree each pointer movement. Multiple preview owners are supported; the preview overlay costs O(k) for k previews, so large group gestures still need profiling.

Picking shares the candidate visitor, then retains the existing triangle narrow phase and closest-hit tests. Procedural/message geometry remains a conservative blocker when W2 has not supplied triangle descriptors. The index does not make collision, placement, support or design-validity decisions.

Both the ordinary scene index and the committed proxy index are released on invalidation/context loss/disposal. GPU resources remain owned by existing caches. No geometry or texture is duplicated for a marker query.

### What was deliberately not changed

Draw order and draw count, native shaders, lighting/materials, texture quality, normals, model dimensions, on-demand rendering, DPR policy, camera lens, pivot, fit algorithm and shared GPU caches remain intact. An initial tree-only prototype regressed dense mixes; the final version adds verified cached blockers and retains the small-scene path. There is no speculative instancing or visual-effects rewrite.

## Workspace interfaces

All Round 1 renderer interfaces remain compatible: `getCameraProjection`, `projectPoint`, `getPickingRay`, `getInstanceTransform`, `pick`, `pickDecoration`, `previewDecoration`, `clearDecorationPreview`, `setCameraInteractionEnabled`, `fitView`, `resetView`, `update` and `snapshot`.

Projection/picking use canvas-local CSS pixels and original cake units. Picking is not application selection. A preview does not commit state, validate placement, create history or change prices. W1 owns transaction start/update/commit/cancel, selection, pointer arbitration, one-entry undo/redo, DOM updates and deferred expensive work. W2 owns authored attachment data and precise procedural/message descriptors. W3 owns canonical validation and lossless persistence.

Use stable IDs, not array positions. During a drag, W1 should disable camera interaction, validate the proposed attachment with the shared placement rules, preview the valid pose, then either clear/cancel or commit one canonical state through the authoritative API. A committed renderer `update` supersedes previews. Do not retain references to internal `_sceneIndex`, `_committedProxyIndex`, `proxyIndex` or tree nodes; these are not public integration APIs.

Existing Fit is explicit: it includes tall/wide attachment bounds and keeps the current yaw, pitch and structural pivot. An ordinary attachment edit does not establish a new fit baseline. Do not call Fit on every drag or add. Existing lens-clearance safeguards remain, and the UI should retain an accessible Fit action when a composition exceeds the current frame.

The Round 1 warning remains: the supplied `Builder.snapshot()` calls renderer `update()`, so exports must wait for a transaction to finish or cancel rather than silently discarding its preview.

## Capacity boundary

Read `docs/decoration-capacity-policy.md`. The production ceiling remains the inherited 20. It is not newly certified as lossless across all workflows: the supplied cart drops editable state even at low counts. Tests of 200 pearls or any synthetic stress scene are not permission to advertise 200-piece support.

`integration-proposals/workspace-1/decoration-capacity.js` is an unenabled, tested count-guard proposal. Nothing loads it in production. W1/W3 must adopt a common policy and guard all mutation/import boundaries before removing truncation. The renderer must never become the authoritative count validator. `cart-store.js` item-quantity limits are unrelated and remain untouched.

## Local verification commands

Run from the candidate project root. These commands do not stage, commit or publish anything.

```sh
node --test tests/*.test.cjs
node tests/renderer-compatibility.cjs /path/to/exact-round1-reference compatibility.json
node tests/renderer-picking-parity.cjs /path/to/exact-round1-reference picking-parity.json
node --expose-gc tests/renderer-scale-profile.cjs . stress.json
node --expose-gc tests/renderer-scale-profile.cjs . valid.json tests/fixtures/renderer-placement-designs.json
node tests/renderer-spatial-counts.cjs . counts.json
node tests/renderer-valid-designs.cjs . placement-check.json
node tests/build-renderer-inventory.cjs . inventory-check.json
node tests/renderer-capacity-probe.cjs . capacity-check.json
python3 -m http.server 8000 --bind 127.0.0.1
```

Open `http://127.0.0.1:8000/tests/renderer-scalability.html` in an allowed browser. The browser harness accepts a same-origin renderer source query, for example `?renderer=tests/reference-cake-renderer.js`, when the exact baseline renderer has been copied into that isolated local test path. Do not load an external script or compare different assets. Use the same browser/device/viewport/DPR, close unrelated activity, record cache state, run both versions repeatedly, and keep raw results. The optional baseline copy is not part of production or this patch.

The capacity probe reuses the provided Node application's mock host without altering its file: test registration is disabled and actual catalog/placement scripts are installed in the host before Builder mounting. It deliberately fails when its known host hook is absent; adapt it after receiving a newer integrated baseline rather than treating old results as current. It runs actual add/duplicate/save/load/share/cart handlers in a mock environment, not browser end-to-end workflows.

## Acceptance still required

The new browser harness is syntax-checked only. Chromium navigation is administrator-blocked in this environment; no workaround or browser success is claimed. Physical-device testing, GPU timings/memory, screenshots and visual acceptance remain unavailable.

On the approved integrated baseline, W1/W3 must test add, duplicate, select, mouse/touch drag, cancel, undo/redo, named save/reload, lossless JSON import/export, share-or-file fallback, image/design-sheet export and cart/quotation round-trip at each proposed ceiling and one above it. Include malformed/oversized input, storage failures, Unicode/private notes, reordered and deleted IDs, texture failures, context recovery and repeated loads. Compare the complete canonical state after each lossless operation. No quotation should be reported sent without the real successful transport path.

Review lighting, normal maps, seams, depth/contact shading, texture filtering, text, edge aliasing, transitions and consistent material appearance on desktop and a representative physical phone. Preserve camera predictability and reject silent clipping/truncation of saved data. No release, deployment or increased limit is authorized by this candidate.

## Student explanation and ownership

The underlying idea is to avoid asking every box about every marker. A tree rejects whole groups of boxes, and the last blocker often remains useful while the camera moves slightly. Correctness comes from retesting that blocker and resolving it by stable ID, not assuming it is still there. The exhaustive oracle, preview cancellation tests and draw-command parity checks are intended to make these choices inspectable and explainable.

This patch and test scaffolding were prepared with AI assistance and must be acknowledged according to the supplied instructor requirements. The team should review, explain and independently integrate the code, particularly cache invalidation and transaction ownership. No business facts, prices, quotations, device results or contributor claims were invented.
