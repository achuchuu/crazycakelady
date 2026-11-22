# Crazy Cake Lady — Builder change inventory

Reviewed 22 November 2026. This inventory records the user's decisions, the
mentor's review, the current team pages and locally available branch data.
It is a planning record, not a claim that every feature below is implemented.

**Updated project decision:** the user confirmed the group's member-researched
information is the project content authority. Use that material with its supplied
dates and Sample/Starting price labels. Do not treat older pending-confirmation
wording as a new requirement to re-verify the team's research before proceeding.
The [consolidated strategy](builder-strategy.md) now governs adoption and build order;
this inventory preserves the full set of ideas and dependencies.


## Implementation checkpoint — 22 November 2026

The historical analysis below records the pre-implementation state. This checkpoint
is the current status and supersedes its Prepared/Planned wording where listed.

- Implemented: A01–A08 and A10; B01–B05, B07–B08 and B10; C01–C04, C10, C12–C13;
  D01, D04–D10. They include the reused catalog/cart/data, compatible tools, five-tier/
  tall assets, recipe/edibility fields, six appearances, screen-relative tier anchors,
  real thumbnails and large design-sheet export.
- Partly implemented: A09 removes TODO copy and broken photo slots without inventing
  descriptions/photos; filling copy and the 11 missing catalog photographs remain a
  member handoff. C05 provides one layered flower family; additional named botanical
  species are future geometry. C06 supplies flower foliage; long branches remain
  future work. B04 uses contact shading and a restrained backdrop, without an arch.
- Deferred alternatives: B06 filling cards, B09 direct piece dragging, C07–C09 and
  C11 drapes/gold/borders/scatters, D02–D03 additional text colors/side piping.
  These are not advertised as implemented options.
- E01–E07 retain their defer/do-not-add decisions. E08 native WebGL is retained.
- Current numerical/mock-host suite: 121 checks. Native shader/geometry replay:
  156 scenes. Real browser/mobile/text-zoom/PNG appearance QA remains pending;
  use the browser checklist. No commits, pushes, merges or deployment occurred.

See [jehna.md](jehna.md) for current architecture, pricing, state migration, file
responsibilities and the temporary tools ownership boundary. The full inventory
stays below so future ideas and rejected interaction changes are not lost.

## 1. Five tiers: original discrepancy and its consequences

The [About page's size section](../about.html#sizes-title) lists:

| Page option | Starting amount currently written on About |
| --- | --- |
| Standard one tier | ₱6,000 |
| Tall one tier | ₱10,000 |
| Standard two tiers | ₱15,000 |
| Three tiers | ₱25,000 |
| Four tiers | ₱40,000 |
| Five tiers | ₱60,000 |

The same page says these are from an October 2025 price guide. It describes the
two-to-five-tier prices as **semi-edible: only the bottom tier is real cake**;
all-edible cakes are a separate order-form choice. The Home and Gallery also show
four-tier examples. Therefore the user's five-tier observation has a source in
the actual website. This was unimplemented at the initial audit; see the current
implementation checkpoint above.

The [PRD, section 9.5](../PRD.md), all task-sheet state contracts and the current
Builder still specify **one to three tiers**. Both Blender exports contain exactly
one board and three tier meshes. The renderer validates that structure; the state
clamps tiers to three; tier colors have three slots. A Phase 5 milestone is also
distinct from a five-tier cake.

The About amounts are not the same data as Stacey's explicitly sample,
weight-based Builder prices. The user has confirmed that the team's researched
content is our project authority. Bring the group's starting-price configurations
into the shared pricebook with their date, basis and applicable edible/height
profile; do not combine a whole-stack starting price with another weight base
and per-tier charge. Preserve Sample labels on Stacey's sample calculations.
Older owner-contact/credit notes remain team provenance records, not an additional
approval barrier for using the member-provided project information.

### Work required for a genuine four/five-tier extension

1. Target four/five tiers as part of the expanded Builder capability, using the
   group-provided format information and the shared pricebook. Keep the supported range honest until those exist.
2. Prepare correctly proportioned round and square four/five-tier geometry.
   Export appropriate source pieces and their known heights; retain the existing
   assets as the baseline. Do not stretch three tiers or duplicate equal-size
   tiers to imitate five. Standard and tall one-tier cakes need distinct profiles.
3. Replace scattered hard-coded three-tier limits with one supported-capabilities
   table consumed by state validation, selectors, renderer validation and tests.
4. Extend per-tier colors, top-tier lookup, decoration anchors, occlusion/contact
   shading, transitions and fallback images. Round/square × five counts makes
   ten base configurations, before height profiles or edible-mode variations.
5. Separate **visible tiers**, **edible tiers**, **weight** and **height profile**.
   Five visible tiers do not imply five edible tiers, five kilograms, five servings
   or five equal charges. Current uniform weight sizing is explicitly illustrative.
   In a semi-edible cake, weight changes should not silently be treated as extra
   edible volume in the display tiers.
6. Agree a sample or verified pricing model for standard/tall and semi-edible/
   all-edible options. Avoid adding the About starting price and the old demo
   weight/tier formula together. Unknown amounts remain Price on inquiry.
7. Add optional, documented state fields for height/edibility if supported, with
   safe defaults for older designs. Preserve Builder methods/events and copied
   state. Five-tier designs must survive save/load, undo, duplicate, sharing,
   thumbnails, the review and the baker's design sheet.
8. Version shared/saved designs when necessary. An older three-tier client must
   not silently turn a five-tier design into a three-tier order specification.
9. Test every new base, extreme pose and viewport, weight, visible tier color,
   edible-mode price, attachment, rapid transition, export and graphics fallback.
   Keep manual Fit view separate from automatic reframing.

## 2. Information that must be distinguished

| Concept | Existing evidence | Builder implication |
| --- | --- | --- |
| Cake flavor/sponge | About lists vanilla, chocolate and carrot | This is separate from filling. Use the group-provided flavor choices in their own field. |
| Filling | Stacey's sample menu lists Chocolate, Ube, Vanilla, Mocha, Strawberry | Use her IDs and amounts; descriptions are still TODO Kate. The current demo list has four choices and different amounts. |
| Ganache | About describes white-chocolate or chocolate ganache beneath icing | Keep this separate from filling and shader finish; use the group-provided choices where applicable. |
| Outer coating | About describes rice-paste fondant | Distinguish coating material/type from Smooth/Rustic/Fine-ridges appearance presets. |
| Flowers | About describes handmade sugar petals/leaves | Better floral geometry supports the visual identity; a demo primitive is not an exact studio flower. |
| Size | About distinguishes standard/tall and up to five tiers | Tier count alone is insufficient for the eventual model/schema. |
| Pricing | About guide, Stacey sample table, Jehna demo table | These are three distinct sources; choose an explicit source rather than mixing totals. |
| Sketch | About mentions a ₱600 custom sketch | It is not a Builder fee and must not be automatically added to our estimate. |
| Pickup/delivery | About contains pickup hours, regions and delivery amounts | Keep fulfillment in the team's inquiry/cart flow. Do not automatically add fees without confirmed data. |
| Occasion/theme | About asks for occasion, theme, colors and flowers | These can inform future presets or notes, not new mandatory fields without a clear purpose. |
| Sculpted/themed cakes | Gallery/offerings include unusual shapes and character cakes | Describe inspired presets honestly; the round/square Builder cannot reproduce every photo. |

The existing About page also contains founders, founding date, business-story,
pickup and photo-permission statements. Stacey has recorded sourcing discrepancies
in her branch documentation. These are team content-verification tasks, not a
reason to rewrite Kate's page during Builder work.

## 3. Current installed baseline versus prepared work

The source-of-truth checkout is
`/Users/jehnaeloisalagne/Desktop/WebDev/FINAL PROJECT/crazycakelady`, local branch
`jehna/cake-builder`, based on team main `8642c31`. Nothing has been committed,
pushed or merged. The branch's ahead-eight count comes from existing team commits.

The installed baseline has six one-to-three-tier bases; approved 360° controls;
pinch-only gesture zoom; illustrative weight sizing; three demo finishes;
whole-cake/per-tier colors; filling/slice; three primitive decorations with depth
handling; plaque/topper text; notes; small PNG snapshot; starters/share links;
and the tested pending-cart-request lock. Its existing 101 regression checks passed.

Mentor improvements are **prepared separately in the Codex workspace**, not installed
in this checkout at this audit checkpoint. They include Fit view, screen-relative
placement, swatches alongside dropdowns, compact mobile preview, an itemized estimate,
larger design sheet, tools companion and Stacey cart/data dependencies. These drafts
still need completion, updated regressions and real-browser review. In particular,
the first draft run reports 100/101 passing: the old placement assertion still
expects model-relative coordinates. It must be replaced with screen-direction
checks and the new behavior validated; the failure must not be called a QA pass.
Readability cleanup and handoff documentation are also unfinished in that draft.

## 4. Full improvement inventory

Status: **Installed** means present in the checkout; **Prepared** means an unfinished
workspace draft; **Planned** means approved direction not yet implemented;
**Candidate** needs a later scope/data decision; **Preserve** is a user constraint.

### A. Completion, data and tools

| ID | Item | Status and dependency |
| --- | --- | --- |
| A01 | Use Stacey's actual cart store, Builder data, cart page and cart script | Prepared from `origin/stacey/cart-page` at `79f7de6`; not a Git merge. Keep author code and provenance. |
| A02 | Real WebGL thumbnail in the stored custom cart item | Prepared minimal optional metadata extension; keep the two-argument addDesign contract working. |
| A03 | Correct cart success/failure | Installed request lock; prepared handling of Stacey's boolean false result. Check storage-full, retry and rapid edits. |
| A04 | Full design specification in cart/inquiry | Prepared metadata for finish, tier colors, message and notes; later include flavor, height and edibility if added. |
| A05 | Undo, duplicate, save/load | Shanti file is an installed event-listener stub. Prepared Builder-owned companion follows his IDs/event/storage contracts; coordinate replacement to avoid two tools implementations binding the same controls. |
| A06 | Keyboard shortcuts and history | Planned validation of Ctrl/Cmd+Z and Ctrl/Cmd+D, native text undo, 50-history cap, no camera history, piece count/position bounds. |
| A07 | Named local saved designs | Prepared ten-design limit and `ccl-saved-designs`; test corrupt/blocked/full storage, reload, delete/load and old states. Notes are local/private. |
| A08 | Catalog and filter completion | Stacey has separate completed files on her branch; this is team-owned, outside the narrow Builder/cart import draft. Check integration later. |
| A09 | Replace TODO filling copy and map real photos | Kate/Stacey handoff; no invented bakery descriptions or mislabeled photo/model matches. |
| A10 | Keep incomplete data honest | Missing prices are unknown, not free. Explicit demo finishes must be labeled if added beside team core data. |

### B. Interface and interaction

| ID | Item | Status and dependency |
| --- | --- | --- |
| B01 | Readable customization/attachment code | Planned: expand dense statements, clearer helper functions and short demo explanations; preserve behavior/geometry. |
| B02 | Larger, intentional preview composition | Prepared explicit Fit view. Verify all six existing bases, portrait screens, toppers and future taller stacks. |
| B03 | Compact sticky mobile preview | Prepared; must leave form space, respect sticky header/mobile menu, keyboard-shortened windows and focused headings. |
| B04 | Gentle stage/backdrop/contact shadow | Existing tier contact shading; prepared subtle backdrop. Consider a restrained arch/floor treatment only if it fits the team branding and free inspection. |
| B05 | Named dropdowns plus optional color swatches | Dropdowns are user-approved and installed; complementary accessible swatches are prepared. Do not restore a large card-based form. |
| B06 | Filling cards | Mentor/old PRD suggestion; current dropdown, description and slice already convey the choice. Record as an alternative, not an instruction to replace the approved mechanism. |
| B07 | Visible decoration handles | Prepared touch-visible selection markers; retain 44px hit areas and distinct selected/focus states. |
| B08 | Movement follows the visible screen | Prepared inverse-projection movement; validate at multiple yaw/pitch angles and clamped edges. Give useful guidance when the top cannot be seen. |
| B09 | Direct decoration dragging | Candidate after button placement works; ray/plane mapping, pointer capture, occlusion and drag-versus-rotate separation are required. Buttons remain available. |
| B10 | Coherent headings, actions and disclosure text | Existing six-step review layout; keep footer price/navigation together and avoid duplicate explanations. Test keyboard focus and 200% text zoom. |

### C. Models, materials and decoration

| ID | Item | Status and dependency |
| --- | --- | --- |
| C01 | Four/five visible tiers and tall profile | Planned target from group content; follow section 1 before offering the new configurations. |
| C02 | Semi-edible versus all-edible specification | Planned schema/data/pricing distinction; do not infer edible weight from visual tiers. |
| C03 | Cake flavor, ganache and coating type | Use group-supplied choices in separate fields; any missing option-specific charge stays an inquiry amount. |
| C04 | Team decoration compatibility | Team lists Candle, Star topper, Heart topper, Strawberry, Sprinkles, Flower, Macaron and Happy Birthday topper. Current native renderer supports only candle/flower/pearl; unsupported types must not be displayed as working options. |
| C05 | Better sugar peony, dahlia and orchid | Candidate, add one convincing flower family first with agreed assets/proportions and affordable geometry. |
| C06 | Trailing branches and leaves | Candidate; requires anchors beyond the top tier, orientation, occlusion and bounds. |
| C07 | Fabric-like drapes | Candidate; new geometry and tier attachment rather than stretching the cake mesh. |
| C08 | Gold-leaf bands | Candidate surface material/overlay; distinguish from the cake's base color and avoid depth flicker. |
| C09 | Ribbon and piped side borders | Candidate; round and square paths require different placement geometry. |
| C10 | Decorations on any tier | Candidate optional tier/surface anchor fields with defaults preserving old x/y percentage designs. |
| C11 | Scatter/cascades | Candidate after per-tier anchors; deterministic placement, count/price updates and undo as one action. |
| C12 | Marble, watercolor and bark finishes | Candidate material parameters/textures. Existing Smooth/Rustic/Fine-ridges must remain available and data-driven. |
| C13 | Projection and occlusion correctness | Installed for top-tier handles/geometry; re-test after every new shape, tier and attachment type. |

### D. Message, presets, sharing and export

| ID | Item | Status and dependency |
| --- | --- | --- |
| D01 | Larger readable message/topper | Planned inspection across sizes/zoom and long strings; retain 30-character bound and proper depth behavior. |
| D02 | Script typography and gold/chocolate message colors | Candidate; use approved font assets, readable contrast and texture parameters, not HTML text injection. |
| D03 | Piped side messages | Candidate: different surface anchor/UV orientation and occlusion from flat plaques/topper fronts. |
| D04 | Notes UI and privacy | Installed 300-character notes. Shares exclude notes; local saves and downloaded design sheet may include them with clear disclosure. |
| D05 | Large branded design-sheet PNG | Prepared 1600px-wide layout and genuine higher-resolution WebGL rendering, specification, notes, sample estimate and non-order disclaimer. |
| D06 | Small cart thumbnail remains small | Installed snapshot API; prepared actual cart metadata. Never store the large design sheet in localStorage. |
| D07 | Itemized price | Prepared one calculation for estimate/total/export: base, extra tiers, square shape, filling, finish and decoration quantities. |
| D08 | Gallery-inspired starter row | Candidate; use permitted existing imagery, accurate captions and only capabilities the renderer can represent. A four-tier photo cannot be presented as an exact three-tier preset. |
| D09 | Customize from Cakes | Candidate cross-page integration with Stacey; map catalog entries to valid states and distinguish inspired custom designs from exact product replicas. |
| D10 | Share links and starter behavior | Installed notes-free versioned links and two simple starters. Preserve older links, chosen view and clearly disclosed replacement behavior. |

### E. Optional effects and retained decisions

| ID | Item | Decision |
| --- | --- | --- |
| E01 | Add-flower sparkle | Defer; not necessary for usability. Any later effect respects reduced motion. |
| E02 | Surprise me | Defer until supported combinations, readable outcomes, undo and pricing are reliable. |
| E03 | Idle turntable | Do not add under current user instructions. |
| E04 | Drag inertia or heavy damping | Do not add; release must stop immediately. |
| E05 | Vertical tilt clamp | Do not add; preserve full 360° horizontal/vertical inspection. |
| E06 | Automatic reframing during interaction/configuration | Do not add under current consistent-framing preference. Explicit Fit view is the accepted alternative. |
| E07 | Ordinary wheel-scroll zoom | Do not add; scrolling moves the page. Pinch gestures and accessible view controls remain. |
| E08 | Native WebGL | Keep. User confirmed acceptance. Record any instructor sign-off in demo documentation without treating old CSS-3D task text as a request to rewrite the renderer. |

## 5. Team integration details that need deliberate decisions

- Stacey's data supplies five sample fillings, eight colors, eight decorations and
  different base/tier/square amounts from our demo. Importing it changes choices
  and estimates; record that change rather than silently blending two menus.
- Her original cart store accepts `(state, price)`, ignores a third thumbnail
  argument, and returns false on failed storage. A draft minimal extension accepts
  optional image/specification metadata while preserving the existing methods and
  localStorage schema. This extension must be documented and integration-tested.
- Only Candle and Flower among her eight entries currently have a matching native
  implementation. Star/heart toppers, Strawberry, Sprinkles, Macaron and Happy
  Birthday topper need assets/renderers. Her table contains no frosting-finish
  catalog. The proposed finish extension is explicitly a demo, not bakery data.
- Her cart page/style/script imports are separate from her Cakes/filter changes.
  Preserve Danielle's Forms and Kate's Gallery CSS sections when bringing in her
  additive component styles; do not replace unrelated pages wholesale.
- The proposed tools companion must have a single implementation owner. Keep
  Shanti's original file intact and document how to remove/replace the companion
  when his complete module is ready. Do not bind two undo/save handlers.
- No message, Git commit, push, merge or deploy is authorized by this inventory.
  Continue local work and obtain the user's explicit approval for publication.

## 6. Proposed sequence and release evidence

1. **Reconcile scope/data:** record the five-tier, tall-profile, edible-mode,
   flavor/material and price discrepancies with the team. Keep the existing
   three-tier product honest while those decisions/assets are pending.
2. **Finish the current practical pass:** readability; real cart/data compatibility;
   tool companion handoff; manual Fit view; screen-relative controls/visible
   handles; compact mobile preview; complementary swatches; itemized estimate;
   larger design-sheet export. Complete regression/browser checks before applying.
3. **Extend the base system if selected:** proper four/five-tier and tall assets,
   capabilities/state migration, edible-mode specification, coherent sample pricing,
   all new fallback images and tests.
4. **Increase visual capability:** one improved flower, then foliage, tier-specific
   placement, drapes/bands/borders and material finishes. Add gallery starters and
   catalog customization only once supported results can match the descriptions.
5. **Release QA:** actual mouse/touch/pinch; both full axes; no scroll zoom; sticky
   mobile menu and onscreen keyboard; 320/375/768/960/1200px and 200% text zoom;
   graphic context loss; reduced motion; rapid edits; real saved designs, undo,
   duplicate and cart reload; false/throwing storage paths; correct thumbnails,
   design-sheet pixels/text, share privacy and all supported model combinations.
6. **Documentation/demo:** explain native WebGL, buffers/matrices/depth, state/data
   boundaries, price calculation, storage and inquiry flow. Include AI-use notes,
   real screenshots, source confirmation and remaining team dependencies. Final
   approval precedes any commit/push/merge/deploy.

## Sources inspected for this inventory

- Current checkout: `PRD.md`, `README.md`, `tasks/TASKS.md`, individual task sheets,
  `about.html`, `index.html`, `gallery.html`, Builder HTML/CSS/JS, source model JSON,
  `docs/jehna.md`, `docs/credits.md`, `docs/owner-info.md`.
- Locally available `origin/stacey/cart-page` at `79f7de6`: `docs/offerings.md`,
  `docs/stacey.md`, `js/builder-data.js`, cart/store/catalog scripts, cart/catalog
  HTML and component-style differences. No network fetch or merge was performed.
- Mentor advice supplied by the user in the 22 November pasted attachment.
- Earlier user decisions in this chat, particularly native WebGL, full 360°,
  immediate stopping, pinch-only gestures, fixed framing, native dropdowns,
  preserving teammates' work and local-only changes until final approval.

This audit did not independently browse the group's Facebook sources or price
guide. The latest user instruction accepts member research as project authority;
the remaining work is to make its representation, pricing basis and implementation
consistent. Preserve supplied dates and sample qualifiers without inventing new
business facts or repeatedly reopening that source decision.
