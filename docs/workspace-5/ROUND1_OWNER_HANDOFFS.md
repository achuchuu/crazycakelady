# Integrated Round 1 owner handoffs

> The findings below record the earlier source. See the [local checkout update](ROUND1_INTEGRATED_QA.md#local-checkout-update) for the verified cart and browser results.


No shared-code fix was applied. Scope was read-only outside W5 presentation/test/docs. Reproductions below use the supplied integrated source, not the old Phase 1 ZIP. All command outputs are retained in the delivery evidence directory.

## W5-QA-01 / CART-04 - malformed cart data overwritten (high, data preservation)

**Owner:** Stacey (`js/cart-store.js`, per file header and README), coordinated with Workspace 3 storage/serialization. **Evidence:** fresh FAIL-HOST in `cart-inquiry-diagnostics.json` plus source inspection. No real customer data was used.

`cart-store.js` lines8-23 converts JSON parse errors, non-array values and read exceptions to `[]`. `addItem` lines44-56 cannot distinguish unreadable storage from a genuinely empty cart, so it calls `write` with a new list. `addDesign` lines69-111 reports success if that write succeeds.

Reproduce with an isolated test origin/store: set `ccl-cart` to `{"retainedCustomerData":"DO-NOT-ERASE",BROKEN`, then add a valid design through the actual store. Expected: failure/recovery guidance and original raw bytes preserved. Observed: true return; raw content replaced by a fresh one-item array. The separate quota-failure path passes and does not fix this parse/read path.

**Smallest owner change:** distinguish missing/valid/unreadable storage at mutation boundaries; reject non-destructive adds/quantity/removal writes against unreadable data, provide explicit recover/export/reset guidance, and do not silently reset it. Keep existing valid row compatibility and quotation semantics. Do not silently claim a cart is empty merely because access failed.

**Close when:** parse-error, non-array and read-denied fixtures cannot overwrite existing bytes; valid-cart and empty-cart flows still work; UI failure is understandable and focus remains usable; optional reset is explicit; shared cart regression plus real reload/cross-page tests pass. No automatic backup/delete strategy is approved by this report.

## W5-QA-02 / CART-02 / audit CCL-11 - editable scene missing from cart (medium, required handoff gap)

**Owner:** Workspace 3 + Stacey, with Workspace 1's committed revision/snapshot contract. **Evidence:** fresh real Builder add-cart and CartStore diagnostic with a valid stable-ID rose.

`cart-store.js` lines102-106 constructs custom rows from name, price, quantity, image, readable details and priceKind. A generated cart row ID is not a decoration ID. The returned row contains no canonical design document and no `qa-stable-rose` identity. This matches the current integrated HANDOFF warning. A thumbnail/readable summary is not a restorable scene.

**Smallest owner change:** extend only custom rows with the versioned validated committed design representation; retain compatible legacy summary-only rows. Use the shared codec rather than a new parallel format, respect20, and ensure the exact capture revision matches thumbnail/pricing. Preserve private local notes intentionally for the cart/recipient; public shares must still exclude them. Distinguish an editable saved composition from a manually sent inquiry.

**Close when:** Builder -> cart -> reload -> edit restores exact stable IDs, requested scales, attachments, interiors/colors/message/notes and prices; legacy rows remain readable; active drafts/revision races/invalid schemas/quota/corrupt storage fail atomically; no silent truncation; no fictional order submission.

## W5-QA-03 - direct manipulation remains unintegrated (open feature, not a new regression)

**Owner:** Workspace 1 behavior, Workspace 4 renderer/picking, Workspace 2 contact metadata. Renderer ray/picking/camera hooks and transactions are supporting contracts, not a completed customer tool. Wire only real supported selection/drag through the shared validator and draft/commit/cancel flow. Preserve keyboard list/position controls and page scrolling. Close with round/square/multiple-tier top/side dragging, invalid final samples, rapid cancel/delete/shape changes, native pointer/touch and screen-reader-compatible alternate controls. No substitute camera-only interaction counts as decoration dragging.

## W5-QA-04 - message/group/arrangement/border scope remains open

**Owner:** Workspace 2, coordinated with 1/3/4. The current registry provides individual piping and message modes; optional message geometry/proposals are not authoritative movable-message or persistent group implementations. No real independent foliage category is registered. Require actual licensed assets for new foliage, versioned canonical group metadata, shared per-piece validation,20-piece atomic capacity handling and exact save/share/undo. This review does not implement speculative UI for those features. Source currently rejects unsupported group/message-placement document fields rather than pretending to restore them.

## W5-QA-05 - browser/device acceptance environment blocker

**Owner:** W5/owner QA with W1/W4 for gestures and W3 for native file/storage checks. Browser navigation is denied before the local app loads. Required evidence: screenshots of this exact candidate at all declared sizes; real tab/shift-tab/enter/space/escape; focus after delete/import errors; slow/failed loads/Retry; WebGL context recovery; touch scrolling vs preview; valid20-piece customer journey; local save/reload, private JSON export/import and public share, design sheet and cart/inquiry. Capture build hash, browser/device, dimensions and errors. Historical screenshots/Lighthouse do not close this gate. Do not lower security controls to bypass the host policy.

## W5-QA-06 - academic evidence gaps

**Owner:** business/contact owner Danielle, credits/assets owner Kate + W2, member documentation owners and final reviewer. `docs/final-documentation.md` leaves phone/general hours confirmation pending. `docs/credits.md` leaves photo permission proof pending; its builder-asset section lists earlier SVGs, not complete provenance/rights for every new 3D pack. Obtain and link actual confirmations rather than inventing them. The assistant's bounded code scan cannot prove originality, author ownership or substantial independent student implementation. Students must explain and maintain their contribution and disclose this assistance honestly.

## Closed/rechecked items (not new owner tickets)

- CCL-06 silent state/import truncation: no longer reproduced; >20 is atomically rejected. Do not raise the cap.
- CCL-09 selection/Undo coupling: no longer reproduced; 40 selections preserve history and revision.
- CCL-10 public sharing limit/privacy: current c4 and full-URL fallback retain complete supported design; notes/query omitted. Native opening/download remains a browser gate.
- Visible Redo: scoped W5 native button now uses W1's existing action/availability. No state rewrite.

No defect was fixed by changing another owner's code, weakening validation, raising capacity or suppressing a failed check.
