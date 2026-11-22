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
weight. The camera lens/distance are stable. Each frame rebuilds the matrix from
absolute view values rather than multiplying accumulating transforms. Drag input
locks to the dominant axis after a small dead zone, with conservative sensitivity
relative to the preview size. Up reveals the bottom; down reveals the top.
Both axes wrap through complete circles. Release stops input immediately; there
is no inertia, automatic turntable or clamped pitch.

Ordinary wheel scrolling is native page scrolling. Touch pinch and the browser's
trackpad-pinch `ctrl+wheel` gesture zoom; buttons/keys provide accessible alternatives.
Pointer-count changes reanchor the gesture to prevent jumps. Context loss,
offscreen/hidden-tab rendering and pointer cleanup are handled explicitly.

**Fit view is an explicit action.** It settles a pending transition, chooses the
current cake/attachment vertical center and fits its rotational bounds without
resetting yaw/pitch. That chosen pivot and zoom remain fixed through subsequent
rotation and option changes until another Fit or Reset. There is no automatic
camera follow or reframing. Reset restores the approved default view.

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
| `js/cake-models.js`, `images/cake-bases/*` | File-safe model package; original/extended sources and 12 plain static fallback images. |
| `js/builder-data.js` | Stacey's core tables and explicit dated group-format guide extension. |
| `cakes.html`, `cart.html`, `js/filter.js`, `js/cart-store.js`, `js/cart.js`, `css/components.css` | Reused member catalog/cart flow and narrow Builder handoff. |
| `tests/build-cake-models.cjs` | Optional development-only model generation; not needed to run the website. |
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
node --test tests/cake-renderer.test.cjs
node tests/build-cake-models.cjs  # only after deliberate source-model changes
```

The current regression suite covers 121 cases: existing contracts plus 12 model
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

Keep these notes honest: member research/assets remain credited to the group;
new parametric geometry is identified; automated mock/native graphics results and
unperformed browser/device checks are distinguished. Jehna and teammates should
review/rehearse the source and replace the temporary tools companion deliberately.
No publication or Git mutation is implied by this documentation.
