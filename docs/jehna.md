# Jehna — native WebGL Cake Builder

Updated 22 November 2026. Local branch: `jehna/cake-builder`.
The team checkout is `/Users/jehnaeloisalagne/Desktop/WebDev/FINAL PROJECT/crazycakelady`.
This work extends the team's `8642c31` website and locally supplied member work.
It does not commit, stage, push, merge or deploy anything.

## Current functionality

The existing header, eight-page navigation, footer, typography, shared tokens,
Home, About, Gallery, Contact and Freebies remain the foundation. The Builder is
one open workspace with six steps, native dropdowns and complementary named swatches.
HTML, CSS, classic vanilla-JavaScript scripts and native WebGL are the only runtime
technologies. There is no Three.js, framework, npm install or required build step.

| Step | Implemented behavior |
| --- | --- |
| Size | Round/square, one through five visible tiers; separate standard/tall one-tier geometry; edible configuration and three illustrative edible-weight requests. |
| Inside | Group-provided vanilla/chocolate/carrot flavors, Stacey's five fillings and sample extras, white-chocolate/chocolate ganache; labeled illustrative slice. |
| Finish | Rice-paste-fondant specification, six appearance presets; whole-cake or five individual tier colors; native color menu and accessible swatches. |
| Details | All eight team decoration IDs; add/select/move/remove, duplicate, fixed tier or following top-tier anchors; maximum 20 pieces. Layered flower includes foliage. |
| Message | Up to 30 characters on a flat plaque or standing topper; text is a canvas texture, never HTML. |
| Review | Complete specification, notes up to 300 characters, itemized estimate, named local save/load, portrait design sheet, notes-free sharing and real cart handoff. |

Undo keeps up to 50 design states. Save/load keeps up to ten named designs in this
browser. Camera settings are deliberately outside design history. Native text undo
continues to work in inputs. The two simple starters and two photo-inspired starts
replace selections/notes as disclosed; Undo can restore the previous design.
A collection palette references the actual Blue porcelain photograph. These are
supported starting points, not exact replicas of the photographed studio work.

Five visible tiers do not mean five edible tiers or five kilograms. Two-to-five-tier
starting configurations in the group's About guide have an edible bottom tier and
decorated display tiers above. All-edible stacks remain selectable but need an
inquiry because that matching price is absent. Weight is a request; its gentle
uniform preview-size cue is illustrative, not a physical measurement or recipe.

## Data and pricing provenance

The user approved member-researched information as the project authority.

- Stacey's locally available `origin/stacey/cart-page` at `79f7de6` supplies the
  original data IDs, palette, fillings, sample extras, cart/store, catalog/filter
  and additive component styles. No branch merge was performed.
- About supplies standard/tall, one-to-five tiers, edible/display distinctions,
  flavors, ganache/coating and the **October 2025 starting-price guide**.
- Kate's existing gallery supplies photographs and reference numbers. Existing
  gallery files, records and lightbox code are unchanged.
- The user approved native WebGL and full horizontal/vertical inspection. Older
  task descriptions of CSS `preserve-3d` describe the superseded prototype.

The shared `PRICES.formats` table records guide bases of ₱6,000 standard one tier,
₱10,000 tall one tier, ₱15,000 two tiers, ₱25,000 three, ₱40,000 four and ₱60,000 five.
One calculation in `builder.js` supplies the UI, itemization, cart and export:

1. A supported guide configuration charges its complete base once. It does not
   also charge a weight base and per-tier fee.
2. Stacey's square, filling and decoration extras retain their Sample status.
   A guide base with nonzero sample extras is labeled a sample estimate.
3. Missing finish or all-edible-stack amounts produce `null`/Price on inquiry.
   Smooth adds zero. The other appearance presets have no invented finish fees.
4. Older designs without the new edible specification retain the original
   one-to-three-tier sample weight formula. An unspecified four/five-tier base
   is unknown; the old formula is not extrapolated into a studio price.
5. `getPriceInfo()` distinguishes `starting`, `sample` and `inquiry`, including the
   dated guide and known subtotal. No sketch/delivery fee is silently added.

The retired `builder-demo-data.js` remains only for legacy compatibility fixtures;
it is not loaded by the customer page. Filling descriptions still marked TODO in
member data are not displayed as customer copy, and no recipe claims are invented.

## Models and the rendering pipeline

The two original Blender-export JSON files remain byte-identical. Their board and
first three tier arrays are copied unchanged into the classic-script package.
The optional Node generator creates separate proportioned fourth/fifth tiers and
a tall one-tier piece, with fixed bevel widths, triangulated outward faces and
smooth normals. These additions are documented parametric geometry, **not newly
exported Blender assets**. Model units are illustrative.

```text
model positions + normals + indices          Builder's normalized design
              |                               | colors / finish / pieces
              v                               v
        cached GPU buffers ----------> shader uniforms and depth-tested drawing
                                              ^
fixed pivot + X/Y angles -> model matrix -> view -> projection -> canvas
```

`MVP = projection × view × model`. Mesh positions are translated by the fixed
pivot, rotated in a consistent X/Y order, then uniformly scaled for the requested
weight. The fitted distance follows the assembly size and relative zoom. Each frame rebuilds the matrix from
absolute view values rather than multiplying accumulating transforms. Drag input
locks to the dominant axis after a small dead zone, with conservative sensitivity
relative to the preview size. Up reveals the bottom; down reveals the top.
Both axes wrap through complete circles. Release stops input immediately; there
is no inertia, automatic turntable or clamped pitch.

Ordinary scrolling and ambiguous Control+wheel events stay with the browser.
Touch pinch and the preview buttons or focused keyboard shortcuts zoom the model.
Pointer-count and viewport changes reanchor a live gesture. Context loss,
offscreen rendering and pointer cancellation use the renderer's existing lifecycle.

**Phase 2A framing.** The center comes from the board and tier bounds. At a
structural change, a sphere measured from those vertices gives stable clearance
through both complete turns. The renderer expands the sphere for attached meshes
and lettering to fit and protect the depth range. Attachment edits never move
the pivot. Fit restores the baseline at the current yaw and pitch. Reset also
restores the default viewing angle and ends any active gesture. Resize and
structural changes preserve the multiplier relative to the fitted distance,
bounded by clearance from the cake. The perspective lens keeps the same
field of view on the shorter viewport axis.

Shape/profile changes use short opacity transitions without morphing vertices.
Retained tier buffers stay in place. Standard/tall profiles share their board
buffers, so that board remains stationary during the profile transition. Reduced
motion settles instantly; rapid changes resolve from the current transition.
Colors and finish appearances update uniforms, not cake geometry. Textures and
attachment meshes rebuild only when their relevant design inputs change.

Lighting converts colors to linear space, uses soft directional/ambient light,
then encodes the result for display. Small contact shading separates tiers and
board. Appearance presets vary grain/ridges/pattern/sheen in the shader; they do
not pretend to simulate every studio finishing technique.

## Decoration positioning and occlusion

Stored `x`/`y` remain percentages. Optional `tier` is one-based, bottom to top;
missing tier follows the top of the stack. The supported surface is `top`.
Fixed lower-tier anchors normalize onto the exposed rim rather than inside the
tier above. Reducing tiers safely reanchors pieces onto a remaining tier.

Direction buttons use the inverse of the current projected surface Jacobian, so
left/right/up/down follow the visible screen even after rotation. An invisible or
edge-on surface gives an explanatory message instead of an unstable jump.
Native meshes use depth testing. DOM selection markers project the same anchors,
check the cake/other attachments for occlusion and hide on the underside. The
accessible piece list stays usable when its projected marker is hidden.

The native details module batches petals/leaves by color, keeping one flower to a
small number of draw calls. It supports candles, star/heart toppers, strawberries,
sprinkles, flowers, macarons and the Happy Birthday topper. Legacy pearl IDs remain
supported by the renderer. Actual studio-specific orchids, drapes, branches,
gold leaf and piped side borders are future geometry, not additional offered IDs.

## State and integration contracts

`Builder.getState()`, `Builder.setState(next, { fromHistory })`, `Builder.getPrice()`
and `builder:change` retain their signatures. State and event snapshots are copies.
Identical normalized state does not emit another event. Unknown/old values normalize
safely, including legacy three-color designs.

The original nine fields remain. Additional fields are optional:

```js
{
  frosting: 'smooth',
  tierColors: [null, null, null, null, null], // bottom to top; null inherits color
  messageStyle: 'plaque',                  // plaque | topper
  heightProfile: 'standard',                // standard | tall (one tier only)
  edibility: 'bottom-only',                 // bottom-only | all-edible | unspecified
  flavor: 'vanilla',                        // empty means not specified in old data
  ganache: 'white-chocolate',
  coating: 'rice-paste-fondant'
}
// Optional fields on one existing decoration:
// { id, type, x, y, tier: 2, surface: 'top' }
```

Old designs do not silently acquire a newly priced edible configuration or recipe.
Current share links use version 2, accept supported version 1 designs, exclude
notes/selection and reject unsupported tier counts instead of silently shrinking
five tiers. The URL contains the design, so a hosted URL is needed across devices;
a localhost/file URL is only usable where that address/path exists.

Shanti's `js/builder-tools.js` stub is unchanged. The Builder-owned
`builder-workspace.js` companion implements the already documented IDs, events,
50-history/10-save limits and `ccl-saved-designs` record schema
`{id,name,savedAt,state}`. **Remove/replace this companion when Shanti's full tools
implementation is integrated; do not bind two implementations to these controls.**
It does not replace `BuilderTools.toImage` or claim to own Shanti's global API.

Stacey's `ccl-cart` list/schema remains the real cart. Compatible optional metadata
extends `CartStore.addDesign(state, price, {image,details,pricing,silent})`; old
two-argument calls still work. Live thumbnails are only 240px and bounded in size.
Notes and the complete specification go into the private cart/inquiry details.
Boolean false and thrown errors both fail honestly. A request lock prevents repeat
clicks; a state change during image preparation prevents submission of a stale pair.
Malformed stored quantities/prices normalize before counts/totals are displayed.

The catalog retains Stacey's 11 descriptions/categories. Their intended photograph
files were absent in the supplied branch. Missing image slots are replaced with
links to each original studio post, not unrelated Gallery photos. Supported base
links say which round/square tier start they create. Sculpted/rectangular/custom
references use the group's existing inquiry channel. Catalog prices stay inquiry.
Danielle/Kate's component stylesheet suffix is byte-identical; cart additions are
confined to Stacey's supplied prefix and narrow compatibility fixes.

## Phase 2B procedural geometry

The preview generates both shapes locally with one dimension profile. The standard
base is 2.50 units wide. Each additional tier is 20% narrower, with height-to-width
ratios of 0.46, 0.49, 0.52, 0.55 and 0.58. A tall single tier keeps the base width and
uses a 0.91 ratio. The board is 2.82 units wide and 0.105 units thick with 6.4%
overhang on each side. These are visualization units. The top and bottom cake rim
bevels are 1.4% and 1.1% of tier width, with five segments apiece. Round profiles
use 112 segments. Square profiles have four straight faces and 12 segments per
corner, with a corner radius of 4.1% of width. The board uses 0.9% and 0.8% rim
bevels and a 3.3% corner radius for the square profile.

The classic script caches each shape's descriptors and meshes. Each tier starts
at the exact elevation of the supporting top. Smooth rim normals meet flat caps,
and the square's sides retain planar faces. UVs are retained in the mesh data for
later materials. Side U follows perimeter distance with a duplicated seam, side V
is normalized height, and the caps use planar UVs. The current coating shader still
uses model coordinates. The renderer fits the measured vertices and keeps the
existing structural pivot and camera controls. GPU buffers are reused across
tier counts, with a shared board for standard and tall profiles. Historical exports
and static fallback images remain in `images/cake-bases/`.

```js
const geometry = window.CakeGeometry;
const [board, tier1, tier2] = geometry.getStack('square');
const flatCenter = geometry.top(tier1, 0, 0);
const side = geometry.side(tier1, 0.25, 0.5);
const region = geometry.regions(tier1, tier2);
const available = geometry.isTopExposed(tier1, tier2, 1.16, 0);
```

Tier IDs run from `tier_1` at the bottom to `tier_5` at the top, and
`getStack(shape, 'tall')` returns a board and one tier. The local origin lies at
the middle of the tier base, Y points up and X/Z span the cake. Frame queries
return both tier-local and assembly positions plus a right-handed normal,
tangent and bitangent. Top coordinates are signed X/Z distances and exclude the
bevel. The top tangent is +X. Side U starts on the +X edge, travels toward +Z
and wraps at one. Side V rises from the bottom rim to the top rim. Side positions
interpolate between the generated profile rings and tessellated perimeter,
and side normals interpolate the profile directions. The side tangent follows
increasing U. The bitangent completes the frame and points down on a vertical
side. `regions` describes the flat cap, contact footprint, wider occupied
projection, sidewall and both rims. Existing decoration percentages use the
same X/Z axes. Valid saved anchors stay in place, with the existing top-round
spacing. Occupied lower-tier anchors move to the nearest exposed ledge along
their original direction.

## Files and responsibilities

| Files | Responsibility |
| --- | --- |
| `builder.html`, `css/builder.css` | Existing team shell; scoped, responsive preview/six-step controls/review. |
| `js/builder.js` | Design owner, normalization, menus, estimate, summary, workflow and public API. |
| `js/builder-customization.js` | Tier colors, slice, details/message/notes UI, review, presets/share, sheet and cart actions. |
| `js/builder-catalog.js` | Capability/profile/material/reference adapter; no competing core pricebook. |
| `js/cake-renderer.js`, `js/cake-details.js` | Native GPU resources, matrices/input, transitions, materials, attachment/text geometry and snapshots. |
| `js/builder-workspace.js` | Compatible tools companion, storage/history and scoped responsive measurements. |
| `js/builder-design-sheet.js` | 1600px-wide portrait PNG with full specification, notes and itemized estimate. |
| `js/cake-models.js`, `images/cake-bases/*` | File-safe procedural geometry and surface queries; historical sources and 12 static fallback images. |
| `js/builder-data.js` | Stacey's core tables and explicit dated group-format guide extension. |
| `cakes.html`, `cart.html`, `js/filter.js`, `js/cart-store.js`, `js/cart.js`, `css/components.css` | Reused member catalog/cart flow and narrow Builder handoff. |
| `tests/build-cake-models.cjs` | Read-only mesh, stack, UV and surface validation. |
| `tests/cake-renderer.test.cjs`, `tests/cake-renderer.html` | Numerical/mock-host regression suite and separately runnable real-browser checks/checklist. |

Renderer disposal releases buffers/programs/textures, including shared boards once.
The renderer uses ResizeObserver, caps device pixel ratio at 2 and renders on demand.
If graphics are unavailable, the matching static blush sample is labeled and controls,
prices and specification-to-cart continue. That sample does not claim to show the
selected colors/decorations; a full live design-sheet export needs working graphics.

## Running and verification

Open the local preview at `http://127.0.0.1:5604/builder.html` while its server is
running. To restart from the repository root:

```sh
python3 -m http.server 5604 --bind 127.0.0.1
```

Double-clicking `builder.html` also loads model data through classic scripts;
localStorage behavior on file URLs can vary by browser. HTTP is preferred for the
full cart/save flow. No model `fetch()` or ES module server requirement exists.

Development checks:

```sh
node --test tests/cake-renderer.test.cjs tests/build-cake-models.cjs
```

The regression suites cover the existing contracts and all 12 model
configurations, manual framing through full turns, retained geometry, screen-relative
anchors, real store/cart scripts, price bases, false/full/corrupt storage, history,
references/slice/swatches, high-resolution source rendering and complete sheet layout.
These use a mocked DOM/GL host; they are not browser/device certification.
Native OpenGL replay also compiles the actual geometry/text shaders and draws 156
captured scenes from actual renderer buffers/matrices (12 configurations, finishes
and front/under/upside poses). This establishes native shader/mesh evidence, not
WebGL-browser conformance. Static fallbacks are captured from those plain scenes.

Open `tests/cake-renderer.html` for actual browser rendering/DOM/export checks and
the full visual/device checklist. Physical phone/trackpad, desktop responsive/text
zoom, final PNG/font appearance and browser recovery still need that manual pass.
No browser automation is available in this session; do not label these checks as run.
The task is not deployed or phase-7 release-certified.

## Demo segment

“I keep design state separate from camera state. A dropdown change normalizes one
state object, refreshes the specification and estimate, and sends the same design
to a native WebGL view. The GPU draws indexed triangle buffers using a model/view/
projection matrix; colors and finishes update uniforms without rebuilding the cake.
Pointer movement chooses one axis and rebuilds a fixed-pivot transform, so inspection
stops immediately and does not drift. The final cart and design sheet use the same
specification and price calculation, with private notes excluded from shared links.”

The proposed team demo sequence is in [demo-plan.md](demo-plan.md).
The accepted strategy and full inventory remain in [builder-strategy.md](builder-strategy.md)
and [builder-roadmap.md](builder-roadmap.md), with deferred features kept explicit.

## AI assistance

- 19–20 November 2026: Codex helped inspect the team website, compare phase assets,
  integrate native WebGL, fix axis/pointer/pivot behavior and preserve shared state
  interfaces. The user explicitly selected full inspection and pinch-only gestures.
- 20–21 November: Codex assisted with scoped layout cleanup, finishes/tier colors,
  messages/decorations/notes, snapshots/share and the requested native dropdowns.
  Earlier demo menus were temporary until team data became available.
- 22 November: Codex inspected the current clone/member branch and mentor/creative
  advice, documented adoption/defer decisions, integrated shared data/cart/catalog,
  extended geometry and compatible state, refined the workspace/attachments,
  implemented the tools companion/design sheet and expanded checks. Formatting
  used TypeScript tooling already bundled with VS Code as a development aid;
  it adds no website dependency. Runtime models were generated with native Node.

- Phase 2A: Codex audited the existing camera, implemented bounds-based fitting
  and depth limits, refined the preview controls and ran the camera and Builder
  regression checks. Texture, model and catalog work belong to separate phases.

Keep these notes honest: member research/assets remain credited to the group;
new parametric geometry is identified; automated mock/native graphics results and
unperformed browser/device checks are distinguished. Jehna and teammates should
review/rehearse the source and replace the temporary tools companion deliberately.
No publication or Git mutation is implied by this documentation.

## Phase 3A flower assets

The Decoration step uses the supplied 15 optimized exports, including Tulip V2.
Each folder under `assets/models/ccl-flowers/` contains the original metadata
JSON, optimized GLB and native mesh JSON under `models/`, and a transparent
thumbnail under `previews/`. Serve Builder over HTTP or HTTPS to load the native
mesh JSON. Direct file access can still show the cake and edit the design.

`js/decoration-catalog.js` defines stable product IDs and internal geometry
variants. Each variant records its export paths, metre dimensions, bounds, Y-up
outward axis, attachment origin, scale and tilt limits, material tint target,
and supplied placement and collision metadata. Additional categories appear
only when they offer an entry. Keep the registry data synchronized with future
exports. The mesh JSON supplies the actual material factors and per-vertex data.
Rose uses its lowercase `petal` material key. Tulips use the V2 tint mask with
its ivory endpoint, so fixed botanical regions retain their original color.

`js/cake-decoration-assets.js` adapts the optimized JSON, reuses parsed data
and keeps one shared vertex/index buffer pair per variant per WebGL context.
Each material draws an index range with the cake's lighting and its own pigment.
Each instance has its own transform and petal tint. Top and side anchors use
`CakeGeometry` surfaces. Top anchors on lower tiers use exposed ledges. The 28 cm reference base is a
visualization scale only. The placement phase below replaces the original
automatic fitting and adds category-specific collision checks.

Old `flower` entries normalize to `rose` with their existing instance IDs and
placement. Stored and shared designs retain variant, tier, surface, position,
size, turn, tilt and optional tint. Flowers use the existing inquiry pricing
path. The cart carries the preview and a readable flower specification. The
existing 20-piece limit applies to customer designs.

For validation, run `node --test tests/cake-flowers.test.cjs tests/build-cake-models.cjs tests/cake-renderer.test.cjs`.
Open `/tests/cake-flower-preview.html` on the local server to render all 15 models
at two angles and exercise state, responsiveness, and buffer reuse with
up to 50 instances in the development stress scene.

## Expanded decoration packs

The local preview adds 42 catalog entries with 86 variants from
`ccl-fruits 3` and the `ccl-decorations` pack. The original optimized GLBs,
native mesh JSON, metadata, thumbnails and referenced fruit maps are stored
under `assets/models/ccl-{fruits,toppers,ornaments,piping}/`.
`js/decoration-pack-data.js` indexes the supplied variant metadata for the
existing synchronous catalog. Select a placed decoration to change its variant.

The runtime loads the mesh JSON only when a variant is used. It handles both
flat and triangle-list indices, and shares fruit color, normal and roughness
maps across instances and variants using the existing WebGL renderer.
Legacy topper IDs resolve to the upgraded models. Equivalent default variants
keep the existing sample prices. Other variants require a studio quote.

Fruit and toppers attach to tier tops and exposed ledges. Compatible ornaments
and piping also attach to tier sides. Piping assets are individual pieces.
The blank topper is a fixed model. Custom lettering remains in the Message step.


## Audit phase 1: Decoration placement

`DecorationPlacement.find` searches the selected tier top, ledge or sidewall
before committing an addition or copy. Copies prefer nearby poses and consider
the original piece occupied. `DecorationPlacement.validate` checks a specific
pose for directional movement and changes to size, turn, tilt or variant.
Changing tier or surface searches near the previous pose. Add and move use
separate tier selectors so a piece that cannot move does not block new additions.

The placement service and renderer share one full-size model transform.
`tests/build-decoration-contact.cjs` extracts support samples from the authored
models into `js/decoration-contact-data.js`. Run it after changing model or
attachment data. Contact footprints, occupied bounds, and message bounds are
checked separately. Category-specific oriented boxes approximate the occupied
core. Petals and clustered fruit can overlap lightly without sharing the same
anchor. Topper stems can enter the icing by their authored depth. Side-mounted
ornaments use an actual rear bearing point.

Failed placement leaves the design, estimate and undo history unchanged.
Existing designs keep their stored pieces. A saved layout that relied on
automatic shrinking or already contained intersections may need manual
adjustment. Search uses finite sampling and conservative collision proxies.
