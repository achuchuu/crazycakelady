# Crazy Cake Lady — consolidated Builder strategy

22 November 2026. This is the implementation strategy following the user's
approval to base project content on the group's research, the mentor review,
the Creative Direction document, and the existing 51-item change inventory.

Implementation update — 22 November 2026: the accepted scoped passes are now
implemented in the local Builder: one-to-five tiers/tall profiles, shared data/cart,
tools, refined controls, tier attachments, supported finishes/references and the
portrait design sheet. See [the current owner handoff](jehna.md) for files, state,
pricing and verification. The global redesign and future geometry remain deferred.
Browser/device release checks are still pending; native/mock checks are separate.

## 1. The direction we will build

**A calm studio workspace inside the team's existing website.** Make the cake
the focal point, with clear choices beside it and a useful specification that
grows as the customer works. The result should help the customer explain a cake
to the studio, not imply that the website can produce every sculpted design or
confirm an order.

Use the Quiet Room's restraint and photography-led hierarchy. Borrow Line to
Sugar's clear annotation/specification idea for review and export. Use Not Cake's
material observations as possible finish references, not as a second visual theme.
Do not combine the three directions' fonts, palettes or interaction systems.

The Creative Direction explicitly describes its brand reading as interpretation.
Its full-site redesign is a proposal, not a command to remove teammates' work.
The existing shared header, eight-page navigation, footer, required functionality
and visual tokens remain the foundation of the upcoming Builder implementation.

## 2. Group research is the project content authority

The user confirmed that member-supplied information is researched and should be
used as the project's source of truth. Do not block this work by repeatedly
requesting external confirmation of those same facts. Preserve their source,
date, wording and existing qualifications where supplied.

| Subject | Source to use | Application |
| --- | --- | --- |
| Studio background, format range, standard/tall, semi/all-edible information | Kate's About page and the group's supporting notes | Build the product specification around this information. |
| Shared option IDs, palette, fillings, sample calculations, cart storage and catalog | Stacey's provided files | Use one shared data/price source; retire competing Jehna demo values as the corresponding team data is integrated. |
| Photos, artwork, captions, gallery IDs and style groups | Kate's supplied assets and gallery | Reuse the actual assets and captions; preserve identifiers and truthful photo-to-preset mappings. |
| Contact, inquiry fields and Freebies behavior | Danielle's supplied pages and logic | Keep the established flow and disclosures; do not add new delivery fees or a backend. |
| Header, navigation, shared tokens and tools contracts | Shanti's provided code/task contracts | Extend compatible interfaces and hand off related changes explicitly. |
| Renderer and Builder interaction | The user's approved behavior and Jehna's assets | Preserve the working native WebGL foundation. |

An amount the group explicitly marks Sample stays Sample. A dated starting-price
guide stays a dated starting-price guide. Treating research as authoritative does
not mean relabeling those two different kinds of amount as the same calculation.
New creative suggestions do not become invented studio menu items or fees.

## 3. Business specification before more visual options

### Supported cake structures

The target should reflect the About page: round/square cakes with **one through
five visible tiers**, with standard/tall profiles where the group specifies them.
The original models supported one through three tiers. The current extension
adds separate fourth/fifth pieces and a tall one-tier mesh for each shape; the
original Blender arrays remain unchanged. The paragraphs below retain the
implementation constraints that guided this extension.

Prepare correctly proportioned additional tier pieces and a tall one-tier profile;
keep the original assets unchanged as reference. Use known piece heights and
centers to stack them. Never stretch the three-tier model to simulate five.
Do not invent physical dimensions, serving counts or kilograms from a photograph.

### Four separate concepts

- **Visible tiers:** the number of levels in the silhouette.
- **Edible configuration:** which levels contain cake and which are display tiers.
  About describes its two-to-five-tier starting configurations as bottom-tier-only
  edible, with all-edible as a separate choice.
- **Weight:** an edible-cake specification, not the visible-tier count. Preserve
  clearly labeled illustrative sizing until a group-provided size mapping exists.
- **Height profile:** standard versus tall, where supported; separate from tier count.

The state, controls, review, saved design and inquiry must express these distinctions.
Do not default old designs to a newly invented edible configuration. Retain an
explicit unspecified/legacy value where necessary, with readable review text.

### Inside versus outside

Cake flavor/sponge, filling, ganache and outer coating are separate from finish
texture. Use the group-described vanilla/chocolate/carrot cake flavors, Stacey's
filling menu, and the About material information in their proper roles. A shader
called Fine ridges is an appearance choice, not a different sponge or filling.

Keep the filling slice as an inexpensive labeled illustration. It should explain
the chosen edible-cake specification, not pretend to be a cross-section of a
decorated display tier.

## 4. One pricebook and one estimate calculation

Stacey's structured data becomes the shared pricebook. Remove the earlier
Jehna core-menu/price fallback once its team replacement is installed and tested.
Keep any additional preview-only choices visibly separate from priced studio
options; do not silently charge our old demo finish fees beside team prices.

Use these rules:

1. During the existing three-tier integration, use Stacey's sample table as written
   and keep its sample labels. The same calculation supplies the footer, itemized
   review, cart amount and exported estimate.
2. For the expanded format system, represent the group's About starting-price
   configurations explicitly in that shared pricebook, including standard/tall
   and edible-mode applicability. Do not silently extrapolate the three-tier
   weight formula to a five-tier studio configuration.
3. Charge a selected complete base configuration once. Do not add both a guide
   price for an entire tier stack and another weight-base/per-tier charge.
4. Apply an extra only where the shared table defines its price and applicability.
   A visual interpretation of bark or porcelain is not an invented priced service.
5. Use Price on inquiry for combinations without a supplied amount, such as an
   all-edible configuration whose matching rate is absent. Preserve the design
   rather than forcing a false numeric total.
6. Keep price basis clear: Sample estimate, Starting price, or Price on inquiry.
   Record dated-guide context once, without repeating long caveats at each field.
7. Distinguish the known subtotal from options requiring inquiry. The final bakery
   confirmation remains outside this static website.

All pricing logic lives in one calculation path. Itemization is a view of that
result, not a second independent formula. Existing getPrice remains compatible;
optional estimate metadata can explain starting/sample/inquiry status to the cart.

## 5. Builder layout and visual language

### Desktop

Keep the already selected **controls alongside the preview** arrangement, roughly
60% preview and 40% choices. Use one continuous workspace, not nested floating cards.
The cake, active step and estimate should have a clear reading order.

Use a quiet backdrop, one soft key light, gentle fill and contact shading. Improve
the model's readable silhouette and material separation before adding decorative
stage objects. The existing board remains attached and visually anchored.

Use the team's existing Cormorant Garamond/Inter typography and shared colors in
this pass. Reduce decorative noise within the Builder through spacing, alignment
and consistent labels. A site-wide greige/ochre palette or Instrument Serif/Archivo
font replacement belongs to a coordinated team theme pass, not an isolated Builder
override that makes it look like a different website.

### Mobile

Provide a compact sticky preview beneath the existing header, with room to read
and operate the form. Start around a quarter to a third of usable screen height
for the stage, then test real devices rather than enforcing the brief's 55vh.
Use normal document flow for short windows/onscreen keyboard, handle the expanded
mobile menu, and keep focused controls/headings clear of the pinned preview.

Use readable body/input text around 16px, clear labels, visible keyboard focus and
44px controls/hit areas. Small museum-style text is an accent, not the entire form.
Keep all option names available as text and allow reflow/zoom without clipping.

### Photos and identity

The gallery has 37 entries in the supplied four groups: 17 floral, 10 painted,
7 sculpted and 3 kids. Retain the numbering, photographs and caption vocabulary.
Actual image ratios vary: for example Peach flowers is 1000×1333 and Blue porcelain
is 1000×1279. Preserve whole cakes and natural proportions instead of treating
every file as exactly 4:5. Avoid masks or feathering that erase petals/branches.

Promote the existing logo/wordmark in suitable places such as the design sheet.
Do not generate replacement cake photos or redraw all 37 silhouettes for this pass.
Use precise, welcoming copy. The brief's deadpan Cake caption is an optional team
editorial choice, not mandatory wording on every control or inquiry.

## 6. Keep the six-step workflow

| Step | Content |
| --- | --- |
| 1 Structure | Shape, supported tier count, height profile, edible configuration and applicable weight. Use grouped/progressive fields rather than a wall of options. |
| 2 Inside | Flavor, filling and applicable ganache choices, with readable descriptions and an illustrative slice. |
| 3 Finish & color | Supported coating/appearance, named whole-cake or tier colors, and swatches beside the chosen native dropdown. |
| 4 Details | Add/select/move/remove supported pieces, choose a tier/surface when implemented, duplicate a selected piece and see its price effect. |
| 5 Message | Clear text, placement, supported color/style choices and live character count. |
| 6 Review | Complete specification, private notes, itemized estimate, save/load, download/share and Add to cart. |

Keep completed selections visible in a concise summary and allow reopening a step.
Preserve the native dropdown mechanism requested by the user. Named swatches can
complement the color menu; there is no need to replace the entire form with cards
or the brief's underlined-word/numeral controls.

## 7. Preserve the approved 3D inspection

- Native WebGL and the original proportioned geometry stay.
- Full 360° horizontal/vertical inspection, axis precision, a stable center and
  immediate stopping on release remain the governing interaction.
- Ordinary scrolling moves the page. Pinch and accessible buttons/keys control zoom.
- Retain the approved default inspection pose. Do not simply change pitch to 5°:
  a nearly level view can hide the upper surface needed for decoration placement.
- Use the explicit **Fit view** action to center/fit the current rotational bounds
  without resetting orientation. Its chosen center stays fixed until another Fit/Reset.
  Do not automatically move the camera as the customer rotates or changes options.
- The brief's 70–78% stage-fill target cannot be guaranteed for every tier count
  while retaining one fixed camera distance. Treat it as a manual fitting goal,
  not a promise requiring hidden automatic reframing.
- Keep short, restrained transitions; no distorted mesh morphs, idle turntable,
  inertia, tilt clamp, scroll-jacking or mandatory scroll-drawn sequences.
- Continue render-on-demand, offscreen/hidden-tab pausing, bounded pixel resolution,
  reduced-motion support, graphics recovery and the static-image fallback.

## 8. Decoration, material and message strategy

First make current placement dependable: screen-relative direction buttons,
touch-visible handles, usable selected states and honest guidance when a surface
cannot be seen. Preserve x/y percentages in saved data. Direct dragging can follow
after button placement works, with pointer capture and separate rotation gestures.

Extend anchors for tier and surface while preserving old top-tier designs. Actual
meshes use depth testing; DOM selection aids use the same projection and disappear
when behind the cake. The accessible piece list remains usable even when a handle
is hidden.

Build a small visual library well, in this order:

1. A convincing sugar-flower family and foliage, plus existing simple pieces.
2. The missing piece types in Stacey's provided menu, with agreed assets and names.
3. Tier-specific floral arrangements/branches and a deliberate off-axis gesture.
4. Drapes, gold accents and ribbon/piped borders where supporting geometry exists.
5. Optional marble/watercolor/bark appearance presets tied to group references.

Only offer pieces that render correctly. Keep future ideas in the roadmap rather
than pretending unsupported menu IDs have working artwork. Do not inflate a demo
flower into a library of differently named identical blobs.

Messages use the team's visual language with legible texture resolution, wrapping/
fitting and tested plaque/topper scale. Gold/chocolate text and side piping are
later supported options, not new unexplained charges. Retain input bounds and
plain-text handling. Notes remain separate from the decorative cake message.

## 9. Tools, cart, sharing and export

Complete the inquiry journey before optional spectacle:

- Reuse Stacey's cart store, cart page, cart script and additive styles. Preserve
  Danielle's and Kate's existing stylesheet sections. Document the narrow thumbnail/
  specification integration instead of creating a competing cart/storage system.
- Keep the pending-request lock. Treat false results and exceptions as failures;
  avoid stale images, duplicate additions and success text before storage succeeds.
- Integrate undo, duplicate and named save/load through the existing Builder events
  and agreed storage schema. Preserve Shanti's file and document the ownership/
  removal plan for any temporary companion so only one tools implementation runs.
- Keep camera settings outside design history. Native text undo must continue to
  work in inputs. Test storage failure/corruption, limits, reload and cross-tab changes.
- Keep cart thumbnails small. Export a genuinely higher-resolution **portrait
  design sheet** separately: logo/wordmark, cake, complete specification, notes and
  itemized estimate. Aim for the gallery-like proportion, but allow height to grow
  so long notes and prices stay readable rather than being cropped or squeezed.
- Label the export as a design guide, not an order. Clearly say that downloaded
  sheets/local saved designs include notes; shared links exclude them.
- Share links remain bounded/versioned. A preset or catalog link loads a valid
  supported state without inventing sculpted geometry or silently reducing tiers.
- Reuse the group's official inquiry destinations. Supply copyable specifications
  and the existing Messenger/order-form links; do not assume unsupported prefill
  URLs or claim that the static site sends an order.

## 10. Presets and the rest of the website

Use gallery-inspired starters only for models that can faithfully begin them.
Keep the real photograph beside an Inspired by description, with a clear preview
of the supported approximation. A dragon, skull or golf bag belongs in the existing
custom-inquiry route, not a round cylinder claiming to reproduce the photo.

Keep occasion-based browsing on Cakes and style-based browsing in Gallery; they
answer different customer questions. Preserve existing IDs, category filters and
lightbox keyboard behavior. Map shared assets carefully: Stacey's 11 catalog
offerings and Kate's 37 gallery records are not automatically the same products.

Keep the required pages and navigation, including Freebies and its existing
demonstration labels. No unilateral removal of Home artwork, navigation items,
page content or teammates' components. Possible coordinated site-wide refinements
can reduce competing ornament, feature real cakes and unify the shared theme.
They do not require five full-height scrolling walls or a complete gallery rebuild.

## 11. Architecture and implementation boundaries

Builder remains the single design-state owner. Preserve getState, setState,
getPrice and builder:change. Renderer owns drawing and view; it reads normalized
state and does not own prices, notes, storage or order submission.

Use a small number of clear classic-script modules: shared data, Builder state/
controls, renderer, attachment geometry, tools/storage companion where necessary,
and export. Expand dense code into named functions with short comments explaining
the matrices, coordinate mapping, caching, state transitions and error paths.
Do not add a framework, Three.js, runtime dependencies, duplicated menu/price tables,
or a second cart implementation.

Make supported shape/tier/profile capabilities data-driven rather than scattering
new five-tier constants. Keep file:// model loading, older saved-state defaults
and versioned sharing compatible. New source assets are tested/generated once;
color/finish changes stay uniform/material updates without geometry rebuilds.

Work primarily in Builder files and narrow renderer/assets/tests/owner docs.
Related team-data/cart changes must be explicit, minimal and reviewable against
the member's provided files. Do not overwrite newer team work with an older ZIP.
All changes stay local on jehna/cake-builder until the user approves publishing.

## 12. Build order and definition of done

| Pass | Deliverable | Evidence required |
| --- | --- | --- |
| 1 — Complete the current flow | Readable code; shared data/cart; tools; itemized price; large design sheet | Existing 101 regressions remain green, new real-store/false-result/storage/export/history cases pass, no unrelated file loss. |
| 2 — Extend the base specification | Correct one-to-five-tier/profile assets; edible-mode fields; coherent shared pricebook; state migration | All ten base configurations plus supported profiles, unknown-price paths, saved links and fallbacks pass. Unsupported combinations are not advertised. |
| 3 — Refine the workspace | Calm stage, manual Fit view, compact mobile preview, dropdown-plus-swatch controls, clear handles/screen-relative placement | Actual desktop/phone/keyboard/text-zoom checks, correct focus under sticky UI and precise approved 360° behavior. |
| 4 — Add visual character | One polished floral/foliage system, supported team pieces and carefully mapped starters | Readable silhouettes/materials, depth/occlusion correctness, bounded resources and truthful photo-to-preview descriptions. |
| 5 — Finalize and hand off | Group-consistent content, screenshots, demo documentation and remaining scoped polish | Complete local inquiry journey, regression and browser/device evidence, member review, then explicit user approval before any commit/push/merge/deploy. |

Do not count a prepared draft as installed, or a mocked DOM test as a browser pass.
Use 320/375/768/960/1200px layouts, short screens and 200% text zoom; test actual
mouse/touch/pinch, both full axes, no wheel zoom, rapid option changes, reduced
motion, context loss, old/new states, long text and unavailable/full storage.

Deferred: sparkles, Surprise me, all-37 silhouette drawings, giant material-name
pages, animated wall changes, a full shared-theme replacement and any unsupported
sculpted geometry. These are optional future work, not prerequisites for finals.

## Sources and relationship to the inventory

- Group files in the current checkout and locally available member branches,
  including About, PRD/task contracts, Gallery, shared styles and Stacey's data/cart.
- User-provided Creative Direction, dated 22 November 2026. Its A/B/C alternatives
  are interpreted design proposals; adoption decisions are recorded above.
- Mentor feedback and the user's approved interaction/layout/local-only decisions.
- [The 51-item inventory](builder-roadmap.md) retains every candidate and its
  dependencies. This strategy determines order and adoption; the inventory is
  not an instruction to implement every optional idea at once.
