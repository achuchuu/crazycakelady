# Workspace 5 - accessibility findings and browser acceptance

> **Integrated Round 1 update - 11 December 2026.** This file below records the earlier standalone Phase 1-based interface work. For the supplied combined Workspaces 1-5 source and this review, use [Integrated QA](ROUND1_INTEGRATED_QA.md), [readiness matrix](ROUND1_READINESS_MATRIX.md) and [owner handoffs](ROUND1_OWNER_HANDOFFS.md). Selection is now outside history; W1 implements Redo and this W5 patch supplies the real visible button. Exact JSON, c4 public sharing and capacity rejection are integrated. Statements below about absent Redo, selection/history coupling or a not-yet-supplied combined baseline are historical, not current findings. The [local checkout update](ROUND1_INTEGRATED_QA.md#local-checkout-update) records newer browser and cart verification. The production cap stays at 20.

## Historical standalone record

## Evidence boundary

**Freshly executed:** native Node tests; actual registry and placement fixture checks; source/asset hashes; HTML reference and CSS parsing; specified CSS color-pair calculations.

**Blocked:** real local-page navigation. Chromium 144.0.7559.96 returned `net::ERR_BLOCKED_BY_ADMINISTRATOR` before the Builder loaded. Therefore no new viewport screenshots, tab-order recordings, screen-reader results, touch results, Lighthouse/axe score, GPU measurements or browser layout pass is claimed. Historical Phase 1 screenshots in the source archive are not Workspace 5 evidence.

**Supplied but not run:** the optional browser harness and live comparison viewer. Explicit error-text fixtures test presentation only; they are not evidence of reproducing storage/network/model failures.

## Findings and treatments

| Finding from supplied source | Treatment | Verification level / remainder |
|---|---|---|
| Selected controls follow a long catalog. | Inspector comes before catalog; real preview selection shortcut focuses it. | Mock DOM and source checks pass; native focus/scroll pending. |
| No catalog text search; variant availability is hard to discover. | Category-scoped normalized search, result counts, empty-state guidance, actual variant counts and explicit Add cue. | Real registry plus mock DOM verified; visual density and assistive-tech announcements pending. |
| Removal can hide the focused control. | Captures focus before original deletion; moves focus to remaining list button or search after deletion. Never auto-selects. | Mock event ordering passes; native browser keyboard test pending. |
| Loading status is visually hidden; model status sits in Decorations. | Visible preview loading/error/status and original Retry across steps. | Source bindings preserved; genuine slow/failed loads and screen-reader timing pending. |
| Mobile fixed footer/sticky areas compete with content and viewport gestures. | In-flow preview/footer below 960 px; responsive wrapping and jump controls. | CSS/source checks only; physical scroll/keyboard interaction pending. Canvas capture itself is unchanged. |
| Expanded view controls can cover adjacent UI. | Camera/help disclosures participate in layout. | Source check only; actual overlap checks pending. |
| Viewport uses a long application-role label. | Named region, short label and associated keyboard/gesture help; native keyboard handlers retained. | Semantic source check only; screen-reader browse/focus modes and arrow behavior pending. |
| Selection relies heavily on visual styling. | Existing pressed semantics retained; explicit selected text, thumbnail and inspector heading. | Source/mock DOM checks; actual screen-reader verbosity pending. |
| Supporting text can sit on the dark edge of a gradient. | Gradient limited to canvas; textual preview footer uses paper. | Color arithmetic verified for specified pairs; rendered/composited text and other page states remain to audit. |
| Small or inconsistent control dimensions and weak form boundaries. | 44 px minimums on targeted controls, darker existing muted-token field borders, visible 3 px focus and narrow-screen wrapping. | CSS contract only; actual touch boxes, zoom and native form menus pending. |

### Calculated color pairs

The source brand document defines the contrast method/threshold used here. Values below are freshly calculated from the actual CSS hex tokens; they are not screenshot sampling or a full conformance audit.

| Text / background | Ratio | Interpretation |
|---|---:|---|
| Chocolate `#3B2418` / paper `#FFFCF8` | 14.145:1 | Above 4.5:1 for this pair. |
| Muted `#7A6458` / paper `#FFFCF8` | 5.415:1 | Above 4.5:1 for this pair. |
| Dark orange `#A24F14` / paper `#FFFCF8` | 5.602:1 | Above 4.5:1 for this pair. |
| Error `#B3261E` / paper `#FFFCF8` | 6.391:1 | Above 4.5:1 for this pair. |
| Muted / selected `#FCF0E6` | 4.944:1 | Above 4.5:1 for this pair. |
| Muted / old preview edge `#EEE0D3` | 4.283:1 | Below 4.5:1; no longer used for surrounding preview text. |
| Dark orange / old preview edge `#EEE0D3` | 4.431:1 | Below 4.5:1; no longer used for surrounding preview text. |

Shared decorative orange and page-wide styles were not independently recolored. Disabled controls, images, selection markers, shared site navigation and all computed hover/focus backgrounds still need rendered inspection. No WCAG certification is asserted.

## Responsive comparison matrix

These are specified acceptance scenarios, **not observed passes**.

| Viewport | Source-level change to compare | Live result |
|---|---|---|
| 1440 x 1000 | Side-by-side preview/options, explicit desktop rows, one options scroller, selected inspector before catalog. | NOT RUN - blocked |
| 1024 x 768 | Tighter desktop columns; wrapping controls and expanded camera disclosure must remain usable. | NOT RUN - blocked |
| 768 x 1024 | Single-column document flow, step picker, Back to preview, no fixed footer. | NOT RUN - blocked |
| 390 x 844 | Two-column small catalog, wrapping toolbar, visible status, readable price/quote footer. | NOT RUN - blocked |
| 320 x 740 | Stacked step picker and transform fields, narrow content wrapping. | NOT RUN - blocked |
| 844 x 390 | Short landscape layout, page scrolling and no fixed-control obstruction. | NOT RUN - blocked |

The comparison viewer can show selected before/after widths with identical assets. It deliberately allows its outer review area to scroll when a chosen test frame exceeds the reviewer's screen; that is separate from overflow inside the Builder.

## Required browser and device acceptance

Run `node --test tests/*.test.cjs` first. Serve the patched project over local HTTP, then open `tests/builder-interface.html` and run its checks. Save the exported JSON with browser/version/date; inspect every failure rather than treating the harness as a screenshot or accessibility scanner. Its overlap/target checks cover named control groups, not every element on the site.

Complete these manual checks in at least one desktop browser plus actual touch hardware, then repeat relevant behavior on the team's target browsers:

1. **Keyboard:** Skip link; all six steps; category/search/Clear; add/select/variant/duplicate/remove; Undo; native selects; disclosures; save/share/review. Tab and Shift+Tab must move predictably with visible, unobscured focus. Confirm Ctrl/Cmd+Z and Ctrl/Cmd+D keep text-field behavior. Delete via the inspector must not strand focus.
2. **Assistive technology:** Meaningful names, current step, pressed selection, headings, preview description, result count and failure/recovery messages. Check that live-region duplication or hidden-to-visible transitions do not swallow or over-announce important changes. A region role does not itself prove usable arrow interaction with a screen reader.
3. **Responsive stress:** Six target sizes; 200% and 400% browser zoom; large text; long names/notes/messages; twenty pieces; all open disclosures; starter choices; onscreen keyboard; portrait/landscape. No horizontal overflow, obscured footer/action, unreadable truncation or control overlap should remain.
4. **Touch:** Drag/pinch inside preview, swipe outside, tap selection markers, then move through steps. Current inside-preview capture is expected; verify an accessible route to scroll and controls. Record physical device/browser; synthetic pointer events do not establish physical pinch behavior.
5. **Real errors:** Controlled slow/failed thumbnail/model fetch, retry, WebGL unavailability/context events, failed or full local storage, invalid placement and share failure. Distinguish real failures from the harness's text-only fixtures. Invalid actions must retain state/history/price according to owner contracts.
6. **Commercial flow:** Known sample price, quote-required addition, review, named save/restore, share, PNG sheet and studio-inquiry/cart wording. Do not send an actual inquiry just to test UI. Do not interpret a cart/demo confirmation as transmission.

Capture real before/after screenshots for the same design, size, step, camera and browser. Include empty, selected, many-piece, expanded-help and failure states. Record console/network findings alongside screenshots. Do not substitute generated artwork or the historical Phase 1 rose comparison.

## Requirements traceability

| Workspace 5 requirement | Delivered status |
|---|---|
| 1. Viewport, steps, catalog and selected controls | Implemented in presentation; browser acceptance pending. |
| 2. Hierarchy, spacing, typography, feedback | Implemented with existing brand tokens; rendered verification pending. |
| 3. Categories, variants, thumbnails, searching | Implemented within existing actions; pre-add variant behavior is an owner dependency. |
| 4. Select/remove/duplicate/transform discoverability | Existing controls reorganized; no new transform semantics. Native keyboard pending. |
| 5. Direct/advanced manipulation areas | Inspector/history integration locations prepared. Advanced tools intentionally absent until supported. |
| 6. Undo/redo and selection feedback | Undo/selection presentation improved. Redo and selection/history architecture remain WS1 work. |
| 7. Loading/error/invalid/empty states | Existing statuses surfaced; search/image fallbacks added. Real failure rendering pending. |
| 8. Camera and inspection | Existing controls clarified, accessible help/disclosures added. Live orientation indicator/renderer work remains WS4. |
| 9. Desktop/tablet/mobile usability | Responsive source updated; six live viewport checks NOT RUN. No no-overflow guarantee. |
| 10. Page-scroll/viewport gestures | In-flow layout and truthful guidance implemented. Canvas touch arbitration remains WS1/WS4. |
| 11. Labels/focus/contrast/touch targets | Structural/unit/color checks pass. Screen reader, computed layout and physical target checks pending. |
| 12. Brand and navigation | Source tokens, logo/assets and destinations preserved. Visual comparison pending. |
| 13. Design/review/pricing/inquiry clarity | Existing behavior preserved with clarified copy. End-to-end live commercial-flow verification pending. |
