# Workspace 2 Phase 7 verification

Date: 11 December 2026. Decision: **ready for owner review as isolated modules; not ready to declare integrated Phase 7 complete.**

## Sources and environment

The approved integrated Round 1 project was not present. Testing used the explicitly reconstructed local comparison baseline: the supplied post-Phase-1 source plus only Workspace 2's earlier changed-files package. Earlier owner proposals were not applied. No source from another workspace was inferred from chat summaries.

| Input | SHA-256 |
| --- | --- |
| `Crazy-Cake-Lady-Post-Phase-1-Workspace-2.zip` | `e08f2f24b755a3a115da0dc140df1afd379dea4df14f5d56ed8c475297d61612` |
| `CCL-Workspace-2-Phase-4-Patch.zip` | `9c9d287c1ae8abc71fcb68aca9e0ca388fbf7a239b990d480608cf70a62fa29b` |

Observed local tools: Node.js v22.16.0; Chromium 144.0.7559.96 on Debian GNU/Linux 13. Browser automation was attempted using the installed Playwright development tool. It is not included in or required by the website.

## Freshly executed checks

| Check / command | Result | Evidence boundary |
| --- | --- | --- |
| Original baseline: `node --test tests/*.test.cjs` | 147 total, 146 pass, 1 skip, 0 fail | Supplied post-Phase-1 archive, before any Round 1 overlay. |
| Local comparison baseline: same command | 160 total, 159 pass, 1 skip, 0 fail | Includes only prior Workspace 2 Round 1 files, not the integrated project. |
| `node --test tests/workspace2-arrangements.test.cjs` | 40 pass, 0 fail | Real geometry/catalog/shared-placement calls; reference-host tests for owner behavior. |
| Final `node --test tests/*.test.cjs` | **200 total, 199 pass, 1 existing skip, 0 fail** | Fresh full regression in this session. The existing skip was not removed or newly introduced. |
| Node syntax checks of new JS/CJS | Passed | Parses modules, tests and owner binding example. Not a browser execution result. |
| New HTML script-target existence | Passed | File/path check including the test page's base URL. Not a load/network proof. |
| Original-file checksums | All 816 comparison-baseline files unchanged | No existing production source, models, metadata or tests overwritten in this round. |
| Separate script-loading proposal: `patch --dry-run -p1` | Passed against inspected HTML | Proposal NOT applied; unseen integrated HTML may need rebasing. |
| Scoped new-file patch recreation | Passed; reconstructed new files match supplied bytes | This verifies packaging, not application integration. |
| Browser navigation | **Blocked before page load**: `net::ERR_BLOCKED_BY_ADMINISTRATOR` | Zero browser interaction assertions executed; no new screenshot generated. |

The packaged `evidence/` directory contains the TAP logs and exact browser error, syntax/path/integrity checks, manifest and patch-recreation record. Individual checks are not counted as new tests in addition to the reported 200-test total.

## Requirement-to-evidence matrix

| Requirement | Evidence | Status / remaining boundary |
| --- | --- | --- |
| Floral clusters | Hexagonal mixed-flower plans validated on round/square tiers | Implemented and numerically tested. Appearance unverified. |
| Cascading arrangements | Nine flowers distributed across three real sidewall tiers on both shapes; movement/duplication preserves tier IDs | Implemented and numerically tested. Cross-tier side rotation is deliberately rejected. |
| Flowers and foliage | Metadata/rights gate; missing-asset test; no catalog mutation | Blocked until suitable real standalone assets and rights are supplied. |
| Whole fruit, berries and slices | Six-piece mixed strawberry/blueberry/kiwi arrangement on both shapes | Implemented and numerically tested using real registry metadata. |
| Circular/symmetric/repeated placement | Closed-circle uniqueness, both directions, mirrored pair identity, repeated lines | Implemented and numerically tested. |
| Multi-selection/grouping | UI-only selection and strict membership tests | Modules tested; direct-picking/Builder integration absent. |
| Group movement/rotation/duplication | Distance/size/identity preservation, occupied-source duplicate rejection, distinct copies, U-seam side transforms | Pure proposals tested; actual Workspace 1 transaction binding absent. |
| Round and square top/ledge borders | Full and partial patterns, exact four corner samples, bisector angles, exposed lower ledges | Implemented and numerically tested. Full coverage is not a claim of continuous icing at 20 pieces. |
| Supported sidewall patterns | Both shapes/directions; V limits; U wrapping; unresolved asset mount gate | Implemented with explicit bow/scroll/swag restriction. Visual mounting still unverified. |
| Capacity | Exact-count rejection, natural-spacing border rejection, 19-piece mixed success, explicit 30-piece TEST approval seam | Default 20 retained. No actual higher-capacity approval or performance certification. |
| Shared placement | Instrumented real-validator calls; strict rejection if normalization would change requested scale/pose | Implemented; no shared placement contract rewritten. |
| Preview/cancel/one undo | Stable IDs across previews; cancellation; invalid re-preview; stale revision; one commit; no-op; failures | Reference-host contract tests pass. Real Builder undo/redo remains unverified. |
| Structural changes | Invalid removed fixed tier and too-small top reject; valid round-to-square and standard-to-tall preserve exact records | Preflight module and reference host tested. Must be integrated before real normalization. |
| Saving/restoration | Strict versioned envelope, individual-edit preservation, malformed/dangling membership rejection, fixture round trip | Envelope/reference fixture tested; canonical save/share/cart/export NOT integrated or claimed. |
| Message compatibility | Legacy centered blocker tested; independent attachment fails closed without reviewed shared collision readiness | Actual movable-message integration remains an owner gate. |
| Runtime technology and scope | New plain classic scripts; source integrity manifest | No external runtime libraries, asset replacements, price changes or quotation actions. |

## Browser attempt

Requested target: `http://127.0.0.1:8765/tests/workspace2-arrangements.html` served from the isolated working copy. Chromium stopped navigation with an administrator block. The runner therefore recorded `checks: []` and status `blocked`. It did not run native control clicks, draw the scene, inspect final contacts, or capture screenshots. The test harness still needs to be exercised in a permitted WebGL-capable browser.

Not verified: visual overlaps and materials, perceived flower/fruit arrangement quality, all piping appearances, actual square-corner contact from several camera angles, production selection/picking, screen-reader/keyboard/mobile usability, GPU cost, resource lifecycle under production previews, real transaction hooks, canonical save/load/share/cart/export or cross-browser/device behavior.

## Handoff acceptance

Keep the scoped new files separate from owner integrations. Supply the real integrated baseline and review the transaction, group schema, structural-remapping and capacity contracts first. Then bind and run the same numerical tests plus actual Builder browser flows. Do not upgrade the current status to 'Phase 7 complete' based solely on the independent algorithms or reference host.
