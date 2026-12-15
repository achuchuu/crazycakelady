# CCL - Workspace 5 interface handoff

> **Integrated Round 1 update - 11 December 2026.** This file below records the earlier standalone Phase 1-based interface work. For the supplied combined Workspaces 1-5 source and this review, use [Integrated QA](ROUND1_INTEGRATED_QA.md), [readiness matrix](ROUND1_READINESS_MATRIX.md) and [owner handoffs](ROUND1_OWNER_HANDOFFS.md). Selection is now outside history; W1 implements Redo and this W5 patch supplies the real visible button. Exact JSON, c4 public sharing and capacity rejection are integrated. Statements below about absent Redo, selection/history coupling or a not-yet-supplied combined baseline are historical, not current findings. The [local checkout update](ROUND1_INTEGRATED_QA.md#local-checkout-update) records newer browser and cart verification. The production cap stays at 20.

## Historical standalone record

**Date:** 11 December 2026. **Decision:** scoped implementation and native regression checks complete; real-browser acceptance remains blocked. This is not a claim that all of Phase 8 is complete.

## 1. Source of truth and scope

Work used `Crazy-Cake-Lady-Post-Phase-1-Workspace-2.zip`, SHA-256:

```
e08f2f24b755a3a115da0dc140df1afd379dea4df14f5d56ed8c475297d61612
```

The archive's Workspace 2 name did not change the assigned Workspace 5 scope. Its `HANDOFF.md` describes a snapshot of base commit `5c73d7e` plus local changes; that is supplied provenance, not a fresh checkout or a claim that the base commit alone reproduces the snapshot.

Read the actual `HANDOFF.md`, `docs/jehna.md`, `CCL_Builder_Audit_and_Roadmap.md`, `docs/design-decisions.md`, shared CSS and `Final Project Details.pdf`. The PDF was extracted and all eight pages rendered for inspection. Planning documents were treated as context, not proof that proposed features exist.

An intact baseline was retained for comparison. Four existing production files changed, and one isolated production module was added. The other **797 original files are byte-identical**, including all **101 original GLBs**, runtime meshes, catalog/contact data, state, persistence, pricing and rendering modules. No source file was deleted. Test and handoff files were added separately. No staging, commit, merge, push or deployment was performed.

## 2. What changed

| File | Change |
|---|---|
| `builder.html` | Reorganizes existing controls and status nodes; places the inspector before the catalog; adds search/selection presentation hooks and truthful help. Preserves every original element ID and navigation destination. |
| `css/builder.css` | Comment-only clarification of the existing viewport gesture contract; no gesture behavior changed. |
| `css/builder-studio.css` | Responsive flow, explicit desktop grid rows, wrapping, visible feedback, catalog/inspector styles, touch dimensions and contrast treatment. |
| `js/builder-studio.js` | Moves existing nodes into the presentation layout, adds Back to preview, and removes obsolete measurements for the fixed mobile footer. Existing design bindings remain unchanged. |
| `js/builder-interface.js` | New presentation adapter: search, real variant counts, selected thumbnail, existing-step navigation, error-image fallback, feedback visibility and delete-focus recovery. No design writes, storage calls or renderer input handlers. |
| `tests/builder-interface.test.cjs` | 18 native Node unit/source-contract checks using a small, explicitly mocked DOM and the real catalog. |
| `tests/builder-interface.html`, `tests/builder-interface-browser.js` | Optional native browser harness. Supplied and syntax-checked, but not executed in a real page here. |
| `docs/workspace-5/` | This handoff, integration contract and acceptance/accessibility findings. |

### Beginner-oriented workflow

The viewport stays the preview area; the six existing customization steps remain the navigation model. On smaller layouts, **Customize cake** and **Back to preview** move focus between the existing areas without altering the design. On desktop, preview and controls remain side by side when space permits. On narrow or short layouts, controls and the pricing/step footer stay in document flow rather than covering content.

Within Decorations, the selected-piece inspector comes before the catalog. Duplicate, Remove, tier, variant, surface, color, size, turn, tilt and position controls are the original controls with their original handlers. Unsupported controls still follow the core module's visibility rules. The selected thumbnail follows the real registered variant. The existing piece list is under **Your pieces**; selection has a text cue as well as color.

Category browsing retains the original category controls. Search matches literal, case/diacritic-normalized words against the real item and variant names **within the current category**. Result counts and no-results text explain that scope. A card shows its real variant count and an explicit Add cue; variants are still chosen after adding because the existing Add action does not accept a preselected variant. Price text and original click handlers remain intact.

Loading/model errors and Retry now sit with the preview, so they are not hidden in the Decorations step. Existing placement/save/share messages are displayed above the options area. Messages are not invented, rewritten into success, or treated as proof that a quotation was sent. Missing thumbnails have a text fallback without disabling the real Add action.

### Visual decisions

Preserved Cormorant Garamond headings, Inter controls/body text, shared cream/chocolate/dark-orange tokens, existing logo, website navigation and original assets. No replacement identity, imported template, framework or runtime dependency was introduced. Controls use consistent spacing, wrapping, visible focus and a clear selected inspector rather than a general-purpose modeling toolbar.

The preview gradient now applies to the canvas area only. Supporting text sits on the existing paper color. This removes two weak calculated text/gradient-edge combinations without changing the shared brand palette. See the accessibility report for the measured pairs and limitations.

## 3. Audit reconciliation

The earlier audit predates Phase 1. Current source and tests show deterministic Add/Duplicate placement, requested-size preservation and failed-placement invariants; those implementations were not replaced. The current registry has 57 entries and 101 variants.

The current code still lacks object dragging, redo, a live orientation compass, independent message positioning and general arrangement/group tools. Selection/history coupling described in CCL-09 remains an owner dependency. The older sharing/cart limitations in CCL-10/11 are not fixed by this UI patch. CCL-07 control restrictions remain governed by the asset/state owners. No enabled or disabled placeholder buttons pretend those capabilities exist.

CCL-16 remains an explicit gate: passing mocked/native tests does not establish live usability. The new browser attempt was independently blocked before page load, as described below.

## 4. Verification performed

| Check | Fresh result | What it establishes |
|---|---|---|
| Baseline `node --test tests/*.test.cjs` | 147 total; 146 pass; 0 fail; 1 skip | Supplied baseline regression status in this environment. |
| Final `node --test tests/*.test.cjs` | **165 total; 164 pass; 0 fail; 1 skip** | Existing suite plus 18 new UI unit/source-contract checks. |
| `node --test tests/builder-interface.test.cjs` | 18 pass; 0 fail | Search/category isolation, registry/handler preservation, selection/thumbnail updates, failure fallbacks, deletion focus, long content, cleanup, source contracts, contrast and desktop grid-row contracts. |
| JavaScript syntax | Pass for changed/new production JS and browser-check JS | Parseability, not browser behavior. |
| HTML/CSS source inspection | IDs unique; original IDs preserved; label/reference targets present; CSS parser has no syntax errors | Structural checks, not computed style or layout. |
| Twenty-piece fixture | 20 real single pearls placed and each validated through the actual Phase 1 API with a 30-character message footprint | Valid fixture construction, not live viewport appearance. |
| Source/asset comparison | 4 original files modified; 797 originals unchanged; all 101 GLBs unchanged | Ownership and artifact integrity. |

The unchanged skip is `extended supplied catalog filters and adds inquiry items without missing or mismatched photographs` in the existing renderer suite. It is not counted as a pass. The earlier intermediate full run had 161 passes; final evidence supersedes that intermediate count.

**Browser attempt:** Python Playwright launched local Chromium 144.0.7559.96. Navigation to the local baseline server failed with `Page.goto: net::ERR_BLOCKED_BY_ADMINISTRATOR`. No app page, WebGL interaction, responsive screenshot or runtime accessibility result was obtained. No alternative route was used to bypass this restriction. The browser harness and comparison viewer are deliverables awaiting execution, not completed evidence.

Evidence logs and machine-readable scope/contrast checks are in the delivery package's `evidence/` directory. Read `ACCESSIBILITY_AND_BROWSER_ACCEPTANCE.md` for exact pending gates.

## 5. Responsive comparison

The package includes a read-only comparison server and exact original copies of the four changed baseline files. All unchanged assets and modules are served from the selected patched project, so the viewer compares real before/after application source rather than mock screenshots.

From the delivery package's `comparison/` folder:

```sh
python3 serve_comparison.py --project /absolute/path/to/crazycakelady --port 8016
```

Open the loopback address printed by the tool. Choose a viewport width and Size, Empty decorations, One selected rose or Review. Review the isolated Workspace 5 patch before combining other workspaces; otherwise unchanged dependencies will reflect that newer baseline. The two frames share the comparison origin's storage, so do not use Save or Cart in a visual comparison session.

A separate real-browser harness is included at `tests/builder-interface.html`. It exercises all six steps at 1440 x 1000, 1024 x 768, 768 x 1024, 390 x 844, 320 x 740 and 844 x 390; search/empty states; a valid 20-piece scene; selection/deletion focus; open camera controls; long content and explicitly labeled error-text fixtures. It downloads JSON results only when run. Manual keyboard, screen-reader and physical-touch checks are still needed even if it passes.

## 6. Student walkthrough and integrity

The instructor requires original work, acknowledgment of AI assistance and the ability to explain and modify the implementation. This patch was AI-assisted implementation/debugging work; do not describe it as independently authored or instructor-approved. Students should review and adapt it before submission, make their own documented integration decisions, and record who actually tested it. No personal reflection or team-contribution record is supplied on anyone's behalf.

Key code to understand and defend:

1. `filterCards()` adds an independent visibility attribute. It does not overwrite the core category's `hidden` flag or recreate an Add button, preserving category semantics and its original listener.
2. `refreshSelection()` reads the existing Builder state and catalog. It changes text/image/visibility only, so browsing and focus do not create undo entries through this adapter.
3. Delete focus is captured before the original handler runs, then recovered in a microtask after the original controls have hidden. Focusing the next list button does not select it or mutate history.
4. The bounded desktop layout explicitly assigns four grid rows. Hidden feedback must not cause automatic placement to put the footer in the options' flexible row.
5. Touch behavior is intentionally not rewritten in CSS. The existing renderer captures canvas gestures; coordinating a real interaction-mode change requires its owners.

Before presenting, trace one search, one real Add, one selected variant change, one failed placement, one removal and one review action through the actual handlers. Explain which module owns each change and distinguish the fresh Node evidence from the pending browser evidence.

## 7. Integration decision

**Suitable for local review against this exact baseline; not yet accepted for release.** Apply either the patch or the changed-file overlay, not both. Run the full Node suite, then the real-browser harness and manual acceptance matrix. Preserve the separate workspace patches until a newly approved shared baseline exists. See `INTEGRATION_SPEC.md` for specific owner dependencies; do not independently rewrite state, assets, serialization or rendering to close them.
