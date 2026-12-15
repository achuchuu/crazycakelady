# Demonstration and student maintenance guide - integrated Round 1

> The findings below record the earlier source. See the [local checkout update](ROUND1_INTEGRATED_QA.md#local-checkout-update) for the verified cart and browser results.


This is a rehearsal/verification checklist, not a record that the demonstration passed. Use the exact approved source hash and clean test storage. Keep personal/private notes out of public screenshots. Do not send a real business inquiry during QA.

## Explain the implemented change

A native HTML button is enough because Workspace 1 already registers `redo-btn` when it exists. The listener calls authoritative history; W5 does not maintain a second history stack. Availability is refreshed by Builder change/interaction events. During a draft, undo/redo first cancels that draft and only a subsequent action traverses committed history. The new help tells the customer this. A disabled button is deliberate when neither cancellation nor redo is available; an unsupported placeholder would be wrong.

The wrapping/minimum-size rules are CSS presentation only. They do not change pointer capture, touch-action, placement, requestAnimationFrame, saved documents, asset scale or prices. A 44 px CSS minimum is not proof of the computed physical touch box; render it before accepting.

The earlier static test forbade Redo because its baseline had no implementation. The combined source now provides it, so the test was updated to require an actual native control and the new tests execute that handler. New QA helpers are development-only; production HTML never imports Node, vm, Playwright, lxml or a framework.

## Trace three important data paths

**Edit/history:** control -> W1 begin/preview -> shared placement validation -> commit or cancel -> committed revision/history -> renderer/feedback. Selection is transient and must not consume a design undo step. Explain why a late change event after Escape must not recommit a cancelled value.

**Persistence/privacy:** committed snapshot -> strict JSON parser/codec -> versioned document -> capacity/apply boundary. Exported local JSON deliberately keeps private notes; public c4 links/public fallback files omit notes and transient selection but retain cake message text. URL length checks cover the full URL. An async file read must compare revision, not merely current authored values, because edit-then-Undo can return to equal values with a newer history.

**Cart/inquiry:** capture stable committed revision/price/preview -> actual CartStore -> local summary row -> inquiry form -> manually copied plaintext. A successful local add is not an order. The two current defects are that the row lacks editable composition and a corrupt store can be overwritten. Students should explain the difference between read fallback for display and safe mutation against unreadable storage before an owner implements the fix.

## Rehearsal and acceptance sequence

| Step | Demonstrate / assert | Current status |
|---|---|---|
| 1 | Home, About, Cakes, Contact and the four additional pages; mobile nav open/close/Escape, working links | HTTP/source pass; native demo NOT RUN |
| 2 | Round/square, single/multiple tiers, size/height/interiors/finish/tier/custom colors; price basis understood | Host tests pass for covered cases; real visual demo NOT RUN |
| 3 | Search every actual category; no-result guidance; add/variant/selected inspector; duplicate/remove; requested size unchanged | Host/source pass; browser demo NOT RUN |
| 4 | Rotate/scale/tilt/side position through supported controls; attempt invalid placement and observe unchanged committed design | Host pass; native interaction NOT RUN; do not demonstrate nonexistent object drag/group/border tools |
| 5 | Make one continuous numeric/text edit, Undo then Redo; 40 selections should not consume history; cancel draft once before redo | Host pass; native keyboard/focus NOT RUN |
| 6 | Valid20-piece round and square designs;21st action clearly rejected without losing pieces | Host pass; dense visual/touch demo NOT RUN |
| 7 | Save/load; private JSON export/import; invalid/stale import rejected; note-free public link/file with public cake text warning | Host pass; native downloads/reload/other-device link NOT RUN |
| 8 | Design sheet shows actual current design and labels; then add cart, reload, prepare manually copied inquiry | Host guard/summary passes; editable cart FAIL; real pixels/customer journey NOT RUN |
| 9 | Simulate quota/corrupt storage with disposable profile; show recoverable error and preserved data | Quota host pass; corrupt cart overwrite FAIL; fix required before showing as successful |
| 10 | At all 6 viewports: long content,20-pieces, expanded camera controls, errors, visible focus, no overlap/overflow; screen reader and physical touch | BLOCKED/NOT RUN; capture genuine screenshots only when performed |

Prepare screenshots at 1440 x 1000 and 390 x 844 minimum, plus failures at any other acceptance widths. Include viewport, browser/device, source hash, step/state and capture date in captions. Never use a generated mockup, a historical image or the browser denial screen as proof of the candidate's responsive design.

## Commands students should understand

From the extracted project:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
node --test tests/*.test.cjs
node --test tests/workspace5-integrated-qa.test.cjs
node tests/build-workspace2-metadata.cjs --check
```

Use the delivery tools for independent cart diagnostics and bounded renderer probes; their comments explain the test doubles. The app has no npm-install/build requirement. Native test passes do not replace browser tests at `tests/builder-interface.html` and `tests/builder-persistence-browser.html`, nor physical-device checks. Browser harnesses may render fixtures; distinguish intentionally injected error text from a real network/storage failure.

## Academic review and assistance disclosure

The instructor permits brainstorming/explanation/debugging but requires understanding and substantial independent student implementation (PDF p3). This review supplied an AI-assisted HTML/CSS refinement, automated test code and documentation/diagnosis. Students must inspect, run, explain and independently maintain what they adopt, and accurately update their own contribution/AI-use records. This is not a claimed student reflection, originality certificate, proof of legal asset rights or instructor approval.

Before final owner sign-off, resolve the actual cart defects, obtain source/permission confirmations, complete device/accessibility screenshots and the accurate final documentation. Do not stage, commit, merge, push or deploy as part of this local QA task.
