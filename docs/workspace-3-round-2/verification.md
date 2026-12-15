# Workspace 3 Round 2 verification and acceptance status

## Decision: conditional integration candidate

CCL-11's missing editable cart scene is fixed in this tested candidate. Exact data
flows, lossless files, independent copies, complete quotation references and
failure handling have executable Node evidence. Do **not** label the entire Phase
5 release accepted yet: the newer combined Round 1 baseline was not supplied, and
real-browser acceptance was blocked before navigation. Other workspace features
and deployment were not changed or certified.

## Sources actually inspected

The supplied `Crazy-Cake-Lady-Post-Phase-1-Workspace-2.zip`, HANDOFF.md,
docs/jehna.md, CCL_Builder_Audit_and_Roadmap.md (especially CCL-06/10/11 and Phase 5),
and Final Project Details.pdf were read. The instructor PDF's page 3 was rendered
and inspected. The actual runtime modules, full catalog, original GLBs, runtime
mesh data and tests were used. Earlier audit statements were checked against the
available source rather than presumed current.

Available Round 1 was reconstructed by applying the **previously delivered WS3
package's three patches** to a separate copy of the original supplied baseline.
It is not an assertion that unseen Workspace 1/2/4 work has been integrated.
Exact input hashes and comparisons are in evidence/source-integrity.json.

## Freshly executed results

Environment: Node v22.16.0. Native test runner, no installed test framework.

| Command/check | Result and evidence |
|---|---|
| Reconstructed Round 1: `node --test tests/*.test.cjs` | 207 total; **206 pass, 0 fail, 1 existing skip**; round1-baseline-tests.txt |
| Final integrated candidate: same command | 266 total; **265 pass, 0 fail, 1 existing skip**; final-regression.txt |
| `node --test tests/builder-delivery.test.cjs` | **54 pass**, 0 fail; delivery-tests-final.txt |
| `node --test tests/builder-export-framing.test.cjs` | **5 pass**, 0 fail; export-framing-fourth.txt |
| Native `node --check` for changed runtime scripts and harnesses | Passed; syntax-checks.txt |
| Replay all five scoped Round 2 patches onto a clean reconstructed reference | See patch-replay.json and replay-regression.txt; must match the candidate bytes and the same suite result |
| Original source checksum manifest | **800/800 match** in the pristine extracted source |
| Assets | **566 files unchanged**, including **101 original GLBs**; runtime meshes, metadata and textures retained |
| Pricing/placement/Round 1 codecs | Source comparison unchanged; builder.js proposal only changes snapshot orchestration |
| Sample exact JSON vs JSON embedded in diagnostic HTML | Byte-identical; public fixture has matching design and no privateData |

The single skip is inherited from the baseline; no existing assertions were
weakened or removed. The old renderer/cart test host now loads the same codecs as
the real Builder page. Early development failures exposed missing test-host
browser globals and a deferred-startup integration gap; the final logs above are
after fixes and new regression coverage. Test counts are not claims about unique
browser interactions.

### Framing evidence: numerical, not GPU

Two tests cover **108 cases**: both round and square cakes; tall one-tier plus
standard one through five tiers; tall-toppers, maximum-size fruit and mixed
20-piece layouts; landscape, portrait and square viewports at three camera
orientations. Original runtime mesh vertices are transformed by the real native
asset/renderer code. Generated text/label bounds are included. Across 3,370,608
point projections, no tested point leaves the clip volume. Maximum absolute
horizontal/vertical normalized coordinate was approximately 0.9184 (limit 1).

The tests also preserve the user's view/fit baseline and exercise cleanup after
PNG-encoding failure. Texture pixels, GL calls and Canvas2D are mocked: this does
**not** establish actual pixels, visual overlap, mobile performance, texture
loading fidelity, browser memory limits, or every possible camera/design pose.
The dense fixtures intentionally stress export bounds; they do not assert that
every overlap is a valid newly placed arrangement.

### Workflow and fault coverage

| Requirement | Executed coverage |
|---|---|
| Complete cart snapshots, readable summaries and independent records | Mixed 20-piece design through named save, public share, complete-sheet JSON, cart and reopening; second design/caller mutation cannot change the first |
| All current assets and transforms | All **101 registered variants** round-trip in capacity-limited batches; stable IDs, fixed/follow-top tiers, surfaces, side coordinates, scales, turns, tilts, tints and precise numbers retained |
| Capacity and payloads | Production >20 explicitly rejected; synthetic 50/100/200 serialize exactly; large summaries retained wholly or fail; UTF-8 cart budget and oversized stored data checked |
| Legacy/custom formats | Legacy picture/summary rows still display; no invented scene; corrupt/future canonical records never replace current Builder; future group/message fields fail rather than disappear |
| Privacy and messages | Max current message/notes lengths tested; local private notes retained; public links/files omit notes; HTML text escaped; URL contains only local cart ID |
| Export completion/failures | Native-API orchestration in mock host: fitted snapshot option, asset failure, invalid PNG, font/image stall, deadline, context-loss event, stale design, late promise completion, busy-button recovery and camera/size cleanup |
| Quantity/pricing integrity | Per-piece quantity vs whole-cake quantity, six inherited guide bases, sample additions, one base without weight/tier double-count, inquiry-null and known-subtotal handling, incorrect row math/totals rejected |
| Quotation honesty | Cart page local draft, per-cake and line references, manual exact-file attachment, explicit nothing-sent/ordered/paid text; no outbound send or backend added |
| Storage integrity | Injected quota/access failures for add/update/remove/clear; raw bytes unchanged; corrupted/duplicate/oversized data blocks mutation; optimistic conflict detected; raw-backup path present |
| Startup integration | Actual deferred script order reproduced: readyState interactive before Builder exists, then DOMContentLoaded reopens the cart correctly |

Current saved layouts preserve authored values without lossy re-normalization.
Exact comparison is against the canonical authored document, not camera/selection
or recreated GPU resources. Rejected imports/reopens leave the current design
unchanged. Synchronous authoritative rollback is covered by Round 1; transactional
allocation/rollback of asynchronous GPU resources is still an owner integration gate.

## Real-browser status: blocked, not passed

Chromium **144.0.7559.96** launched through the installed browser test tooling.
The final native harness URL was attempted over the ordinary local HTTP server.
Navigation failed with `net::ERR_BLOCKED_BY_ADMINISTRATOR` before the page loaded.
The original baseline probe failed in the same way. No navigation bypass was
attempted. See round2-browser-probe.json. No actual browser interaction, GPU
screenshot, native save dialog/download, clipboard success or quotation send is
claimed. The browser-probe Python file is test tooling only, not a site dependency.

The new `tests/builder-delivery-browser.html` and `.js` use actual Builder/cart
pages, native File/Canvas/WebGL/localStorage, complete JSON comparison and
separately labeled storage/stall fault injection. Syntax was checked, but this
native harness has **not executed successfully here**. Run it in a clean local
HTTP browser profile with an empty cart and no other tabs for the origin. It
restores its starting state/storage in finally and does not send anything.

Remaining manual/browser gates:
- Inspect fitted live images for tall toppers, large fruit, both shapes and
  multiple tiers while the interactive camera starts zoomed in; verify camera
  restoration and all texture/material/message visibility.
- Open a complete downloaded HTML file offline, download its PNG and exact JSON,
  re-import JSON and compare canonical bytes. Check local-file CSP/data-link
  downloads in target desktop/mobile browsers; retain direct Builder JSON export
  as the independent recovery path.
- Exercise genuine WebGL context loss/restoration and failed asset loads; verify
  retry controls and real quota/private-browsing behavior without customer data.
- Confirm no truncation on actual fonts/canvas, and acceptable memory use for a
  long full-capacity sheet. A timeout cannot preempt synchronous JS drawing or
  encoding; allocation limits differ by browser.
- Reconcile actual WS1 transactions/capacity and WS2 message/group schema, and have
  WS4/cart/page owners review their separate hooks against the combined baseline.

## Sample export evidence and limits

The package's samples contain actual validated JSON/cart/quotation fixtures and a
**diagnostic** sheet layout reconstructed from draw operations. Its PNG uses the
provided static five-tier base picture, clearly labeled not a rendering of the
mixed scene. That diagnostic layout was visually reviewed. It is not substituted
for a real GPU export; the sample README describes its exact provenance.

The stored guide date remains **October 2025**, taken from the supplied project's
price data. No new bakery price, charge, availability, order or successful message
submission has been asserted. localStorage's optimistic check is not cross-tab
transaction isolation, and later browser eviction is not preventable. Explicit
JSON backups remain the reliable portable record.

No staging, commit, merge, push or deployment was performed.
