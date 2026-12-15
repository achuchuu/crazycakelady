# CCL - Workspace 2 scoped Phase 4 handoff

Date: 11 December 2026. Status: scoped implementation and numerical verification complete; Phase 4 is **not fully accepted**. Browser visual verification and cross-workspace integrations remain open.

## Baseline and ownership

Source of truth: `Crazy-Cake-Lady-Post-Phase-1-Workspace-2.zip`, extracted as `crazycakelady/`. Archive SHA-256: `e08f2f24b755a3a115da0dc140df1afd379dea4df14f5d56ed8c475297d61612`.

The supplied handoff reports base commit `5c73d7e` plus local changes. The archive, not an inferred clean commit, was used for every comparison. Read: root `HANDOFF.md`, `docs/jehna.md`, `CCL_Builder_Audit_and_Roadmap.md`, `Final Project Details.pdf`; additional implementation context came from the actual source and tests. Earlier audit observations were checked against this code. Both the blanket packed-variant tilt restriction and fixed message pipeline remained present.

Only four existing files were edited:

| File | Changes |
| --- | --- |
| `js/decoration-catalog.js` | Add a frozen, consistent behavior record to every variant. Replace blanket packed-variant zero tilt with geometry-checked, category-specific limits. Preserve original placement fields, IDs, defaults, price-source mapping and source asset paths. |
| `js/decoration-pack-data.js` | Append generated behavior data from actual runtime vertices and original source anchor metadata. Keep the original pack index intact. |
| `js/cake-decoration-assets.js` | Add pure pose-proposal and structural-preflight interfaces. Existing normalization, attachment transform, loading, caching and rendering scale remain unchanged. |
| `js/cake-details.js` | Fix plaque/piped-message contrast, add a standing-text outline, expose optional independent message geometry, preserve legacy centered layout, include transformed support bounds, and identify the message's actual tier. |

New files are the behavior sidecar, offline inspection/generation utilities, tests, manual harness and this handoff. The **production** placement/contact data, authoritative state, serialization, renderer, camera, pricing, cart, quote handling and customer HTML/CSS were not edited. All 101 original GLBs, runtime JSON meshes and original metadata remain byte-identical to the archive. There are no new runtime dependencies or external libraries. No Git operation, merge, publication or deployment was performed.

## Implemented behavior versus remaining work

| Area | Implemented or preserved | Not yet established |
| --- | --- | --- |
| Flowers (15 variants) | Authored origins, tilt limits, contact profiles and existing Phase 1 soft-petal core policy preserved and described. | Visual contact/overlap acceptance after this patch. No claim of a new narrow-phase solver. |
| Fruit (43 variants) | Exact dimensions/anchors retained. All 43 receive bounded positive tilt, using the existing transform and validator. Existing cluster geometry and distinct placement anchors are preserved. | General flat/upright alternative-pose switching. Some source cut-face/alternate anchors need pose-specific contact profiles and owner integration. |
| Toppers/candles (20 variants) | Upright restriction deliberately retained; exact insertion bearing and uniform requested scale checked at several yaws. | Live visual review of insertion and readability. |
| Ornaments (14 variants) | Role-specific metadata; chocolate curls, macaron and pearls allow bounded lean (5 variants total). Existing supported side placement remains. | Arbitrary free tilt for surface-applied plaques/ornaments is intentionally not enabled. |
| Piping (9 variants) | Existing attachment path retained; orientation/contact/proxy metadata inventoried. | `bow`, `scroll`, `swag` have rear-contact orientation concerns. Proposed -Z rear mounting is recorded, **not enabled**, until Workspace 1 accepts corresponding support profiles and a visual check. Border distribution is not in this patch. |
| Foliage | Leaf/stem/branch material bounds recorded for existing fruit assemblies; rigid stem versus soft foliage roles identified. | No standalone foliage/eucalyptus asset exists. Branch-aware collision is explicitly `false`, not silently claimed. |
| Messages | Live contrast correction; optional position, tier, yaw, scale and fixed dimensions in owned geometry module; transformed text/support bounds and contact checks; legacy defaults retained. | Builder still drops `messageAttachment`, renderer still does not forward it, and current placement still reserves the centered message. Independent message editing and persistence are **not live features yet**. |
| Cake changes | Existing full-size decoration attachment preserved. Pure preflight reports missing fixed tiers/invalid retained decorations without mutation. Explicit message dimensions are not re-fit to new tiers. | Workspace 1 must call preflight before normalization and enforce its reject/reposition policy; current state code can still clamp a removed fixed tier. |

**CCL-07:** the blanket restriction is addressed in the owned catalog, but general alternative attachment poses and visual acceptance remain open. **CCL-12:** contrast is fixed and the geometry/interface is ready; end-to-end independently positionable messages remain pending shared integration. Do not mark either whole audit finding closed based on this package alone.

## Metadata and why the tilt policy is conservative

Each `variant.behavior` has `version`, `role`, `localFrame`, `bounds`, `intendedDimensions`, `scaleRange`, `supportedSurfaces`, `anchors`, `insertionDepth`, `rotationDegrees`, `tiltDegrees`, `maximumSeatingDepth`, `measuredMaximumPenetration`, `collisionProxy`, `overlap`, and `posePresets`.

The local asset frame uses the supplied meter-based geometry, Y outward, and the original authored origin. The live renderer still maps the reference 0.28 m cake width into scene units; this is not a claim that the customer's illustrative weight accurately determines physical cake dimensions. `tier_ledge` describes a top attachment to an exposed lower tier, not a new serialized surface enum. Existing runtime pieces still use `surface: 'top'` with a fixed tier.

For packed objects eligible to lean, the generator rotates every runtime vertex about the original anchor, checking every integer angle in both directions. It stops before the lowest vertex exceeds 0.0018 m seating depth, inside the existing Phase 1 0.002 m non-flower tolerance. The minimum resulting positive cap is 2 degrees and the maximum is 30 degrees; there are 48 such variants. This is a bounded compatibility policy, **not** a physics/stability simulation or permission to skip placement validation. A particular tilt can still be rejected near a cake boundary, upper tier or another decoration.

No new universal positional offset, pivot recentering, vertex rescale or source-model rewrite was introduced. Upright supports, surface-applied motifs and other restricted roles retain zero tilt. Flowers keep the authored limits and their existing Phase 1 validation.

`assets/models/ccl-decoration-behavior.json` is the full review sidecar, including original alternate anchors, material-level botanical bounds, per-variant mesh checksums and explicitly pending rear mounts. Runtime data is a compact generated block in `decoration-pack-data.js`.

```sh
# Verify deterministic outputs, without changing files:
node tests/build-workspace2-metadata.cjs --check

# Rebuild only Workspace 2 metadata after an authorized source-metadata change:
node tests/build-workspace2-metadata.cjs

# Inspect all supplied GLBs and runtime meshes, writing a fresh inventory:
node tests/workspace2-inventory.cjs /tmp/ccl-workspace2-inventory.json
```

The native GLB inspector checks the subset actually used here: header/chunk lengths, embedded buffer ranges, accessors/strides, finite attributes, triangle indices, scene-node transforms, geometry bounds and GLB/runtime vertex correspondence. It is **not** the full Khronos validator and does not certify material appearance or visual quality.

## Integration interfaces

### Workspace 1: validated pose proposals

```js
const result = CakeDecorationAssets.proposePose(state, piece, 'lean-right', { options });
if (result.piece) {
  // Owner's transaction replaces this piece by stable ID, then commits once.
  // Do not create a second state store here.
} else {
  // Keep design, requested size, history and pricing unchanged.
  // Show DecorationPlacement.explain(result.reason).
}
```

Presets are `authored`, and where permitted `lean-left`/`lean-right`. They only produce existing `tilt` values. The API calls the existing `DecorationPlacement.validate` with `exceptId: piece.id`; no new pose field or placement algorithm is introduced. Live tilt controls already read the catalog limits. A dedicated preset UI is not supplied.

### Workspace 1: structural preflight before normalization

```js
const proposed = { ...committedState, shape: nextShape, tiers: nextTierCount };
const check = CakeDecorationAssets.validateRetainedDecorations(proposed, { options });
if (!check.valid) {
  // Reject or enter an explicit user-confirmed reposition workflow.
  // Never normalize/clamp tiers first, drop pieces or silently reduce their scale.
}
```

Returns `{ valid, issues: [{ id, reason, tier? }] }`. It is pure and checks retained decorations through Phase 1. It does not validate the independent message or mutate authoritative state. Validate a message separately after integrating the owner proposal below. Apply this to shape, tier, height-profile and relevant size changes, including imported designs; do not assume a previously valid layout remains valid.

### Workspace 1 and 3: message attachment contract

Owned static helpers:

- `CakeDetails.createMessageAttachment(state, optionalSurfaces)` snapshots the current legacy dimensions once.
- `CakeDetails.normalizeMessageAttachment(input)` returns a normalized copy, returns `null` for absent legacy data, and throws for invalid input.
- `CakeDetails.messageGeometry(state, optionalSurfaces)` returns text/support geometry, an oriented collision body, contacts, background pigment and a reason. It returns `null` for an empty message. A null reason means surface/contact checks passed, **not** that all other objects were checked.

```js
const attachment = CakeDetails.createMessageAttachment(state);
const nextAttachment = { ...attachment, x: 62, y: 35, rotation: 25 };
// Owner validates candidate against tiers and decorations, previews, then commits.
```

Schema:

```js
{
  version: 1,
  surface: 'top',       // side text is not implemented
  tier: null,           // follows top; a positive integer fixes a tier
  x: 50, y: 50,         // existing percent-to-local top coordinates
  rotation: 0,          // normalized yaw in degrees
  scale: 1,            // allowed 0.25 through 4
  widthM: 0.10,         // example only; createMessageAttachment derives actual values
  heightM: 0.032,
  supportM: 0.0055
}
```

`widthM`/`heightM` are required finite values from 0.001 through 1, and `supportM` from 0 through 1. These permissive syntax limits are **not fit limits**; Phase 1 must reject an oversized placement. A missing fixed tier is reported rather than rewritten. For diagnostic previews, geometry may target the visible top while retaining `reason: 'missing-tier'` and the original requested tier; the owner must not commit that fallback silently.

Legacy state with no attachment retains its original centered, adaptive sizing. To preserve compatibility, it is not automatically migrated on load. After the first explicit position/size edit, retain the captured dimensions across cake changes. When switching message style, decide explicitly whether to preserve those dimensions or offer a resize; do not silently regenerate them.

Workspace 1 must preserve/clone `messageAttachment` in committed state, preview it through its transaction interface, validate all message edits and relevant structure changes, and give the message selection/picking controls. Workspace 3 must preserve it through `BuilderCustomization.normalize`, save/load, share/decode, cart and design-sheet paths, validating malformed fields and retaining old versions' centered semantics. Existing `normalize` drops the field; merely adding it to encoded JSON is insufficient. Schema-version decisions and new round-trip fixtures belong to Workspace 3. No serialization changes are applied here.

### Workspace 1: proposed shared collision integration, not applied

`docs/workspace2/proposals/workspace1-decoration-placement.patch` contains the smallest tested message collision proposal against this exact baseline:

1. Use the actual message geometry body in `makeScene` instead of an additional centered blocker, with the old fallback for callers without CakeDetails.
2. Add `DecorationPlacement.validateMessage(state, attachment, { options })`, reusing existing tier intersection and occupied-box checks.
3. Return `{ attachment }` on success or `{ reason }` on failure. **Check property presence**: a successful legacy attachment is `null`.

```js
// After Workspace 1 reviews/applies its proposal only:
const validation = DecorationPlacement.validateMessage(candidate, nextAttachment, { options });
if (Object.hasOwn(validation, 'attachment')) {
  // Authoritative owner may commit; null is a valid legacy attachment.
}
```

The isolated tests include a large flat message whose four corners are exposed but whose interior encloses an upper tier; existing tier/body collision rejects it. Checking message corners alone is insufficient.

`proposals/decoration-contact-data.js` was produced with the unchanged Phase 1 generator **in an isolated staging copy**. It supplies low-point arrays for the newly tiltable pieces. Production `js/decoration-contact-data.js` is untouched. Parity checks cover packed variants at zero and lean endpoints on advertised top/side surfaces on both cake shapes. Workspace 1 should review/regenerate this data on the next common baseline, particularly before allowing larger alternative poses. This candidate does not activate pending rear mounts or alternate fruit anchors.

### Workspace 4: proposed renderer forwarding, not applied

`docs/workspace2/proposals/workspace4-cake-renderer.patch` forwards only `messageAttachment`, normalized `tierColors` and overall `color` to CakeDetails. No camera, WebGL program or render-loop rewrite is proposed. Owner review must verify opacity/focus, bounds/framing, context recovery, exports and actual on-screen readability. The changed CakeDetails already sets the message/support tier identifiers and rotates support mesh normals with its frame.

The proposal is syntax-checked, not browser-verified. Applying this forwarding alone will not fix the state/serialization/collision gaps.

## Message contrast decisions

An opaque plaque's visible background is the plaque's ivory texture, not the cake underneath. Piped text uses the actual selected-tier pigment where provided. Theme ink is retained only when its calculated contrast meets 4.5:1; some mid-tone backgrounds need a pure black/white fallback because both themed colors fail. Tests cover every grayscale byte value. These are mathematical color checks, not a declaration of complete accessibility conformance under all lighting/materials.

A transparent standing label has no one camera-independent background. It therefore uses opposing fill/outline rather than pretending the cake's global pigment is always behind it. Actual readability, antialiasing, decorative fonts, two-line text, patterned finishes, backside viewing and exported previews still need browser inspection.

## Verification and manual review

See `VERIFICATION.md` and the packaged `evidence/` logs. Requested regression: **160 tests, 159 passed, one existing skip, zero failures**. Four proposal-only tests pass separately; they must not be counted as merged app behavior. All 101 original GLBs match their corresponding runtime geometry in the custom structural inspection.

A fresh Chromium attempt to open the local Builder failed before page load with `net::ERR_BLOCKED_BY_ADMINISTRATOR`. No screenshot, live interaction, GPU quality/performance, browser compatibility or mobile-touch result is claimed. Supplied Phase 1 screenshots remain historical evidence, not verification of this patch.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
# Open http://127.0.0.1:8000/tests/workspace2-preview.html
# Also inspect the actual builder.html and existing cake-flower-preview.html.
```

The new harness selects every registered variant, round/square cake, top/side/exposed lower ledge, allowed lean, requested scale, yaw and legacy message style. It uses `DecorationPlacement.find` and does not touch saved designs, pricing, quotes or persistent storage. It deliberately does not fake the missing movable-message integration. A rejected placement retains the previous view and requested size.

Required manual acceptance after local access is available: inspect opposite/top views; flowers touching with soft petals but not hard-core clipping; whole fruit/berry clustering; slice lean; upright insertion; all side-supported ornaments and piping; existing leaves/stems; plaque text on dark cake and piped text on light/mid/dark tiers; standing text silhouette; shape/height/tier transitions; undo/redo, save/share/cart/export and no size/ID loss. Test supported mobile and desktop input. Record actual screenshots and console/network errors, not inferred passes.

## Student implementation and explanation

This is an AI-assisted debugging/implementation patch, not evidence of a student's independent contribution or instructor approval. The instructor's requirements still apply. Students should review and adapt each change and independently implement/defend their assigned integration work. Useful explanation checkpoints: why the original anchor is preserved; how the vertex-based tilt envelope is calculated; why a valid proxy is not a physics simulation; why a plaque and piped text have different backgrounds; why an attachment is normalized without being committed; and why a failed change must leave design/history/pricing unchanged. No business data, price, successful quotation or personal contribution was invented.
