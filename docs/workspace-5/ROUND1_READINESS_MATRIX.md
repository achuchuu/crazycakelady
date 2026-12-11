# Integrated Round 1 requirements traceability

> The findings below record the earlier source. See the [local checkout update](ROUND1_INTEGRATED_QA.md#local-checkout-update) for the verified cart and browser results.


Source is the supplied Integrated Round 1 ZIP, not the earlier post-Phase-1 source. Latest owner direction fixes production capacity at 20. See `ROUND1_INTEGRATED_QA.md` for evidence definitions and the release decision. Evidence files named below are in the delivery package's `evidence/` folder. Test-family names refer to actual files in `tests/`.

## Functional customer journey

| ID / requirement | Current source and actual evidence | Result and remaining acceptance | Owner |
|---|---|---|---|
| F01 Shape, size, height, tiers, interior | `builder-interactions`, `cake-renderer`, `builder-persistence` suites exercise native controls, canonical fields and undo context; required handlers are present. | PASS-HOST for exercised state paths; full visible round/square, 1-5 tiers and interior inspection BLOCKED. Not every visual combination certified. | W1/W4 |
| F02 Finishes, global/tier/custom colors | Per-tier color selection and transforms remain stable in interaction tests; strict codec validates fields. | PASS-HOST; rendered material/contrast and picker usability BLOCKED. | W1/W4/W5 |
| F03 All registered categories/variants | Fresh inventory 57 entries/101 variants; metadata check; actual-registry codec tests preserve IDs, attachment and requested transforms. | PASS-SOURCE/HOST, not 101 real visual selections. Independent foliage has zero registered variants. | W2 |
| F04 Intelligent add and duplicate | Phase 1 placement plus interaction tests; duplicate one undoable operation restores identical copied ID. | PASS-HOST for covered shapes/surfaces; dense mixed real-view arrangement BLOCKED. | W1/W2 |
| F05 Direct selection/surface dragging | W4 ray/pick interfaces exist; HANDOFF and current UI do not wire object drag through W1. | OPEN for direct dragging; list/marker handlers covered, native hit accuracy BLOCKED. Do not relabel camera orbit as object drag. | W1 + W4 |
| F06 Rotation, scale, tilt, attachment | Placement/interaction/geometry tests, including exact side u/v undo/cancel; 48 bounded-tilt packed variants. | PASS-HOST for registered capabilities; free unsupported transforms not promised; visual embed/floating acceptance BLOCKED. | W1/W2 |
| F07 Natural overlap/invalid placement | Placement validator and atomic preview/commit rejection tests retain last committed state. | PASS-HOST for existing validator policy; natural-overlap appearance and dense placement usability BLOCKED. | W1/W2 |
| F08 Messages/topper coexistence | Existing message modes and geometry regression paths; strict codec rejects unimplemented message-placement fields. | PASS-HOST geometry/source scope; visible coexistence BLOCKED. Independent message movement OPEN. | W2 + W1/W3/W4 |
| F09 Foliage/advanced arrangements | Registry has no independent foliage; W2 proposals are explicitly not production. | OPEN/NOT SUPPLIED; no fake asset or enabled tool added. | W2 |
| F10 Grouping, round/square piping borders | Individual piping assets exist; no production persistent group/border schema/UI. | OPEN, not a passed feature. Individual piping asset checks do not verify procedural borders. | W2 + W1/W3 |
| F11 Undo/Redo/cancel | New `workspace5-integrated-qa` tests plus W1 interaction suite; real existing redo listener bound once to new native button. | PASS-HOST for exact state, availability, branch preservation, cancellation and text-input guards. Native keyboard/tab focus BLOCKED. | W1/W5 |
| F12 Approved capacity | 20 validator-placed pearls on round/1 tier and square/3 tiers survive exact JSON/history; 21 state/import rejected atomically. | PASS-HOST; cap stays 20. No 50/100/200 production capacity approval. Mixed-design browser performance BLOCKED. | W1/W3/W4 |
| F13 Local saving/loading | Actual named persistence and storage failure suite; actual Workspace Save handler quota failure. | PASS-HOST; origin-specific real browser storage/permissions/reload BLOCKED. | W3 |
| F14 JSON export/import | Exact full private document, stable IDs/transforms/prices; dynamic import handler rejects invalid file with unchanged state; stale async import rejected after edit then Undo. | PASS-HOST; native picker/file download bytes/reload BLOCKED. | W3 |
| F15 Share privacy and fallback | Actual `showShare`: no notes/query/selectedId, cake text remains public with explanation; long full URL yields complete public JSON. | PASS-HOST; browser address bar/clipboard and opening another real device BLOCKED. | W3/W5 |
| F16 Design sheet | Existing renderer/customization tests cover revision/draft guards and truthful fallback paths. | PASS-HOST guards; actual PNG pixels, legibility, clipping, correct cake thumbnail and native download BLOCKED. | W3/W4 |
| F17 Pricing/review | Existing price catalog/calculation tests; real Builder-cart diagnostic row matches current price and price kind. | PASS-HOST calculation for covered fixtures; no new business prices invented. Visual totals/quote labels BLOCKED. | W1/cart owner |
| F18 Complete cart handoff | Actual add-cart handler invokes actual CartStore; row has preview/details/price, no canonical scene or stable decoration ID. | FAIL-HOST (CART-02). Readable inquiry summary works but editable composition is lost. | W3 + Stacey |
| F19 Inquiry | Actual cart form rejects blank required fields; valid input makes plain text with price basis and no transmission; clipboard-unavailable fallback. | PASS-HOST (INQUIRY-01/02/03); native validation focus/copy/return journey BLOCKED. | Stacey |
| F20 Structural/rapid edits | Existing interaction suite covers tier/shape changes, variants, old tokens, rapid samples, selection churn and cancellation. | PASS-HOST covered cases; round/square dense mixed design stress in browser BLOCKED. | W1/W2/W4 |

## Reliability, interface and accessibility

| ID / requirement | Evidence | Result / limit | Owner |
|---|---|---|---|
| U01 Viewport/step/catalog/inspector hierarchy | Existing W5 source preserves six steps; inspector/search adapter tests. | PASS-SOURCE/HOST; final rendered hierarchy BLOCKED. | W5 |
| U02 Branding, typography, buttons, spacing | Existing tokens/fonts/assets unchanged; targeted redo wrapping and minimum CSS dimensions. | PASS-SOURCE preservation; visual consistency and all computed states BLOCKED. | W5 |
| U03 Search, categories, variants, thumbnails | Real registry + W5 DOM-host tests preserve original Add handlers, price labels and hidden categories; no-result/clear/thumb failure. | PASS-HOST; visual image checks BLOCKED. | W5/W2 |
| U04 Discoverable selection/delete/duplicate/transforms | Original inspector and focus adapter tests; no unsupported drag/group buttons. | PASS-HOST/source; native focus after deletion BLOCKED. | W5/W1 |
| U05 Loading/error/empty/invalid feedback | Existing model status/Retry, search empty states, invalid import, save quota and failed cart diagnostics. | PASS-HOST for described strings/unchanged-state outcomes; real loading and screen-reader announcement timing BLOCKED. | Owner per error/W5 |
| U06 Camera and orientation | Existing W4 input/pick/preview lifecycle tests; no new orientation widget. | PASS-HOST existing contracts; camera feel, occlusion, physical pinch and real projection BLOCKED. | W4 |
| U07 Responsive overflow/overlap | Source breakpoints and wrapping, explicit desktop grid rows; no computed layout available. | BLOCKED at all six acceptance viewports below. | W5 |
| U08 Page scroll vs preview gestures | CSS layout retained; no touch-action/state/camera interception changed. | BLOCKED physical test; not claimed fixed by layout alone. | W1/W4, W5 presentation |
| U09 Keyboard names/focus/touch/contrast | Static labels/IDs, native buttons, 3px focus CSS, brand-pair arithmetic tests, 44 px target rules; mock focus routing. | PASS-SOURCE/HOST limited scope; native tab order, high contrast/zoom, screen reader and actual hit boxes BLOCKED. | W5 |
| U10 Console/network | Navigation denied before app initialization. | BLOCKED; no clean-console claim. | W4/owner per error |
| U11 Broken assets | 282 local references resolved; 101 variant inventory paths and metadata check; 8 HTTP pages. | PASS-SOURCE/HTTP, not driver decode, dynamic external link or visual material acceptance. | W2/W4 |
| U12 Slow/failed loads/context loss | Existing renderer host tests exercise failure, recovery and stale completion. | PASS-HOST; real network throttling, GPU context loss/recovery BLOCKED. | W4 |
| U13 Storage failure/corruption | Save quota rejection and cart quota feedback pass; malformed cart add overwrites raw key. | Mixed: PASS-HOST quota handling; FAIL-HOST CART-04 data preservation. | W3/Stacey |
| U14 Performance/memory | 1/10/20 repeated/mixed mocked renderer command probe; no GPU. | PASS-HOST instrumentation only. No device budget, FPS, heap or higher capacity established. | W4 |
| U15 Existing pages/navigation | 8 actual HTTP 200 pages, local links/anchors resolve; original nav unchanged. | PASS-HTTP/SOURCE; interactive mobile menu/contact validation/gallery/freebies browser smoke BLOCKED. | Shared owners |

### Responsive and native-accessibility acceptance matrix

Each scenario must include all six steps, expanded camera/help, selected inspector, 20 pieces, long text, loading/error messages and review/cart access. These are planned acceptance inputs, not screenshots or observations.

| Viewport | Required observation | Actual result |
|---|---|---|
| 1440 x 1000 desktop | Side-by-side regions; footer visible; redo/undo and inspector not clipped | BLOCKED: browser navigation denied |
| 1024 x 768 compact desktop/tablet landscape | Short-height scrolling reaches controls without overlays | BLOCKED |
| 768 x 1024 tablet portrait | In-flow preview/options; no horizontal overflow | BLOCKED |
| 390 x 844 mobile | Touch-size controls, wrapped actions, full catalog/review access | BLOCKED |
| 320 x 740 narrow mobile | No lateral scroll with long names/error text; visible focus | BLOCKED |
| 844 x 390 landscape phone | Short viewport still allows page scroll and exits preview gestures | BLOCKED |

Also NOT RUN: physical Android/iOS pinch/scroll, cross-browser Firefox/Safari, keyboard-only end-to-end, screen-reader live messages, 200% zoom/reflow and forced colors. The prior W5 browser harness exists under `tests/builder-interface.html`; running it would still not replace manual/device checks.

## Instructor PDF traceability (original page numbers)

| Requirement | PDF | Exact project evidence | Assessment |
|---|---|---|---|
| Real local business; accurate supplied facts/prices | p2, p4 | `docs/business-profile.md`, `docs/credits.md`, price-guide evidence; documented unresolved phone/general hours in `docs/final-documentation.md` | PARTIAL: source references exist, owner confirmation still required; no external fact certification performed |
| HTML5/CSS3/vanilla JS; no prohibited frameworks/libs/backend/templates | p3 | 8 doctypes, 31 local scripts, 11 local styles, no external script imports/targeted signatures; native WebGL context | PASS-SOURCE for inspected stack; originality/template history cannot be certified by signature scan |
| Four distinct mandatory pages | p4 | `index.html`, `about.html`, `cakes.html`, `contact.html` actual HTTP 200; plus four extra pages | PASS-HTTP/SOURCE content structure; full interactive rendering BLOCKED |
| Working mobile navigation and validated form | p4 | `js/nav.js`, `js/validation.js`, `cart.js`; inquiry host validation passes | PARTIAL: actual website navigation/contact form browser acceptance BLOCKED |
| At least two additional genuine interactions | p4 | Builder/search/history/persistence, product filter, gallery, freebies source/handlers | PARTIAL: implemented; live whole-site usability still BLOCKED |
| Honest demo/inquiry feedback, no false sent message | p4 | Contact copy and validation source; cart form plaintext generation with no send call, fresh handler diagnostic | PASS-SOURCE/HOST scope; no real message sent |
| Responsive, coherent brand and accessible controls | p5 | Existing tokens/labels/focus, new Redo; matrix above | PARTIAL: source/host evidence only; no WCAG certification |
| Performance and optimized resources | p5 | Asset inventory, existing renderer/resource tests, bounded command probe | PARTIAL; no device/GPU/heap measurement |
| Static Vercel deployment and working public site | p5 | Static file tree, .vercelignore, local HTTP; existing URL in README/docs | Local compatibility PASS-HTTP. Deployed version/links NOT RUN; no deployment authorized or attempted |
| Documentation, desktop/mobile screenshots, references and AI disclosure | p6 | Existing docs plus this scoped review; genuine new screenshots unavailable | INCOMPLETE: screenshots/device QA/permission evidence remain required |
| Originality, substantial independent work and explainable code | p3, p7 | Existing member logs; new maintenance explanation and explicit AI-assistance note | OWNER/STUDENT VERIFICATION REQUIRED; not certified and no contributions invented |
| Final submission/demo checklist | p7-p8 | New owner/demo checklist, unresolved issues routed | HOLD until actual acceptance evidence and owner approval |
