# Decoration capacity policy - Workspace 4 Round 2 proposal

## Decision

**Keep the inherited production ceiling at 20. No higher limit is enabled or approved.** The approved integrated Round 1 source and physical/browser acceptance are unavailable. The supplied baseline also fails lossless cart persistence at low counts, so 20 is a preserved ceiling, not a fresh end-to-end certification.

A count is supported only when all relevant operations preserve the complete canonical design and meet agreed real-device interaction/resource budgets. Rendering one 200-piece stress fixture is not proof of supported 200-piece editing, saving, sharing, image export or quotation. Object size, mesh/material diversity, texture working set and placement feasibility matter independently of count.

## Source-derived blockers, freshly probed

| Requested decorations | Retained by supplied Builder.setState | Raw encoded share hash characters | Raw decoder result |
|---:|---:|---:|---|
| 1 | 1 | 898 | Accepted |
| 10 | 10 | 3,153 | Accepted |
| 20 | 20 | 5,241 | Accepted |
| 21 | 20 | 5,971 | Accepted, but Builder would truncate |
| 50 | 20 | 13,304 | Accepted, but Builder would truncate |
| 100 | 20 | 25,902 | Rejected as too long |
| 200 | 20 | 51,200 | Rejected as too long |

These hash lengths describe this probe's exact fixtures; they are not universal thresholds. Private notes were excluded where decoding succeeded. Named save/load preserved the accepted state, which is already truncated above 20; that is NOT a successful oversized-design round trip. CartStore accepted the handoff but stored only summary/display fields, not the editable scene. Actual palette and duplicate handlers in the mocked host successfully reached 20 pearls and rejected another addition without changing state. None of these is a successful real quotation submission.

Additional inspected guards include the 14,000-character share decoder, the 250,000-character named-save read guard, 10 named saves and 50 history snapshots. The supplied sharing encoder does not enforce the decoder ceiling. These are separate serialization/storage budgets, not decoration-count policy. New W3 code may differ; it has not been supplied or assumed.

## Central authority and minimal owning-workspace integration

The unenabled proposal `integration-proposals/workspace-1/decoration-capacity.js` exposes one frozen policy plus `inspectCount`, `inspectDesign` and `assertDesign`. Its ceiling is 20 and `approvedIncrease` is null. The two new contract tests verify boundaries, malformed values, legacy omitted arrays and input immutability. This is a count validator only, not complete schema/asset validation.

W1 should move/adapt that module into its chosen shared production location and load it before Builder and W3 consumers, after reconciling the actual integrated interfaces. It must become the only decoration-count authority:

1. Run complete W3 validation and the common count guard before any authoritative replacement, import, saved-design restore, cart reopen, history replay or bulk action. Rejection must leave state, selection, history, price and renderer unchanged. Display a useful error through the existing status/live region using text, not HTML.
2. Remove `source.decorations.slice(0, MAX_DECORATIONS)` only after the pre-mutation guard exists. Iterate the entire validated array. Do not replace truncation with a partial application. Reject malformed/unknown/unsupported items explicitly rather than treating count validation as sufficient.
3. Make add, duplicate, grouping/border actions and the UI counter consume the same policy. Keep placement validation separate: an object can fail to fit below the ceiling. Do not shrink it or silently omit other pieces.
4. W3 must apply the same count policy and independently check serialized byte/link limits. A too-large public link must not be offered as valid. Offer a validated, lossless design-file alternative when supported, preserving private-note exclusion from public sharing. Storage failures and aggregate named-save limits need explicit feedback.

A suitable atomic entry-point order is: validate schema and supported assets, inspect count, produce the canonical copied state, then commit exactly once. The public `Builder.setState(next, options)` signature need not change for valid designs. Agree on a thrown or structured validation error with all callers before integration; the proposal's `assertDesign` throws a RangeError with an error code.

**The renderer patch does not perform these production integrations.** The supplied Builder still silently truncates oversized input until W1 adopts the coordinated fix. No proposed module is loaded by production HTML, and no teammate-owned implementation file was edited here.

## Candidate gates before any increase

Treat 50 as the first possible experimental gate above 20, not an approved capability. Test 1, 10, 20, 50, 100 and 200 in isolation, but enable only a count justified by the integrated result. For every proposed N, also test N-1, N+1, empty designs, highly textured mixtures, repeated tiny assets, tall toppers, wide arrangements and valid message combinations.

| Gate | Required evidence | Owner | This candidate |
|---|---|---|---|
| Baseline integration | Exact approved baseline and compatible interfaces | Owner/all workspaces | Missing |
| Interaction/state/history | Actual add, duplicate, drag, cancellation, selection, undo/redo; one entry per gesture | W1 | Integrated workflow not available |
| Placement/assets | Valid support/overlap at requested sizes; bounds/metadata consistent | W1/W2 | Existing Phase-1 placement fixtures rechecked; no W2 Round-1 integration claim |
| Renderer | Documented target-device frame/interaction traces, loads, repeated/unique assets, recovery, memory | W4 | Node CPU/accounting only; browser blocked |
| Persistence | Exact IDs, transforms, variants, messages and metadata survive named saves and JSON import/export | W3 | Supplied normalizer truncates above 20; new W3 code unavailable |
| Sharing | Successful supported links or explicit lossless file alternative; private notes remain private | W3 | Supplied raw 100/200 fixture links fail |
| Export/quotation | Actual image export plus lossless cart/quote state; honest submission status | W1/W3/shared owner | Supplied cart is lossy; real browser export/transport unverified |
| Approval | Recorded owner approval for the measured count and any device-specific policy | Owner | Not requested as passed; higher limit remains disabled |

Set and document performance budgets before judging a physical-device run. A nominal desktop frame target alone is insufficient: record median and tail frame/interaction latency, cold/warm loading, peak and recovered memory, thermal/battery conditions when relevant, device/browser/viewport/DPR, errors and a degraded-device fallback. No numeric mobile FPS or memory budget is certified here. Any adaptive quality strategy needs its own visual approval and must not silently change saved geometry.

The native renderer keeps shared geometry and textures and schedules frames on demand. Its spatial threshold of 32 proxies is unrelated to this count policy. The cart's `MAX_QTY = 20` limits the number of cart items of a kind; it is NOT a cake-decoration limit and must not be changed as part of capacity expansion.

## Physical fit is not software capacity

The unchanged Phase-1 search produced 200 single pearls on one round tier at scale 1 and every placement revalidated. The same deterministic procedure stopped at 14 roses and 30 pieces of the ordered textured sequence. These findings do not prove maximum packing: search order, geometry, surface, requested size and arrangement matter. Successful placement does not certify the later application or data workflows.

## Approval stop

Retain 20 and explicit unsupported-design feedback once the owning workspaces integrate validation. Do not enable 50, 100 or 200, advertise those counts, or alter quantity limits until the gates above pass on the approved shared baseline and the owner approves the increase. No staging, commit, merge, push or deployment is part of this handoff.
