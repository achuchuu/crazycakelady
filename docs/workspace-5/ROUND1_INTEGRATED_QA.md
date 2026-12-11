# Workspace 5 - Integrated Round 1 readiness review

## Local checkout update

11 December 2026.

The visible Redo button is integrated with Workspace 1 history. Its controls
fit the six tested viewports from 320 to 1440 CSS pixels. Chrome verified
Tab and visible focus, native Space and Enter activation, and the Ctrl+Z
and Ctrl+Shift+Z shortcuts. The responsive harness also checks the history
controls across all six steps. The combined suite passed 414 tests, with
one existing skip.

Workspace 3 Round 2 has since resolved both cart findings below. The updated
cart diagnostic passed all seven checks, including reopening the exact
canonical scene with stable decoration IDs. A separate Chrome check confirmed
that the Add to cart action rejects malformed storage, keeps the original
bytes, and presents the raw backup option on the cart page.

This update covers the local checkout. Screen-reader announcements,
physical touch, cross-browser behavior, and business and asset-permission
confirmation remain outside these checks. Phase 9 release sign-off stays open.
The production limit is still 20 decorations.

## Original Round 1 review


**Decision: HOLD - not ready for final release sign-off.** The combined baseline is now supplied and verified; missing integration is no longer the blocker. A small interface fix and source-level integration checks pass. Two cart defects remain, important advanced interactions are not wired in this Round 1 source, and genuine browser/device acceptance is blocked by the execution environment.

Review date: 11 December 2026. Source: `Crazy-Cake-Lady-Integrated-Round-1.zip`, extracted `crazycakelady/`, SHA-256 `20de4b1721baf4c29d40d061e8a83454a1fb42bcac87cd0f41d51018b7f666ff`. `HANDOFF.md` identifies this as the combined local Workspaces 1-5 snapshot at base commit `5c73d7e` plus integrated changes; no checkout of that commit was substituted. Owner approval applies to this supplied baseline, not to a deployment or this patch's final acceptance.

## Evidence and boundaries

Read the exact `HANDOFF.md`, `docs/jehna.md`, comprehensive audit, separate roadmap, brand decisions and owner handoffs listed in `HANDOFF.md`. The instructor's eight-page PDF was extracted and all eight rendered pages inspected. Older handoff statements were rechecked against executable source, not accepted as current facts.

The available Chromium 144.0.7559.96 launched, but navigation to `http://127.0.0.1:8000/builder.html` failed with `net::ERR_BLOCKED_BY_ADMINISTRATOR` before application load. A local Python HTTP server did serve the site successfully to the HTTP client. Browser policy was not bypassed. There are no new application screenshots. Empty console-error arrays from a failed navigation are **not** clean-console evidence.

Evidence labels throughout this review:
- **PASS-SOURCE / PASS-HTTP:** inspected code/files or actual HTTP response, not rendered usability.
- **PASS-HOST:** production modules executed with explicit DOM, storage, canvas/WebGL or download test doubles; not a real browser/device run.
- **FAIL-HOST:** a defect reproduced through those real modules at the stated boundary.
- **OPEN:** source explicitly lacks the requested integration; it is not an environment failure.
- **BLOCKED:** test could not reach the application in the browser; not passed.
- **NOT RUN:** not executed, including deployed-site checks and physical devices.

## Changes in this review

Only `builder.html` and `css/builder-studio.css` are production edits. A native **Redo** button now sits beside Undo, starts disabled, advertises the real shortcuts, and binds to the existing optional `redo-btn` listener in `js/builder-workspace.js`. Its disabled state comes from authoritative history availability, including cancellation of a live edit. Help explains that the first Undo/Redo during an unfinished edit cancels it; the next command traverses history. The history group wraps and its buttons have a 44 px CSS minimum in both dimensions. Native focus order, computed size and clipping remain browser gates.

No shared state, placement, rendering, camera, persistence, catalog, pricing, assets, cart or unrelated website code changed. The 20-decoration production cap is unchanged. No placeholder group/drag tools were added. Native text-field undo/redo is preserved by the existing Workspace 1 guard, with new integration tests.

One old interface source assertion was updated: it previously prohibited a Redo button because the standalone baseline had no handler. This combined baseline has that handler. The updated assertion requires a real disabled native button and still rejects inert drag/group controls. New tests verify binding, state transitions and draft cancellation; the unsupported-function safeguard was not removed.

## Fresh verification

| Command/check | Actual result | Scope |
|---|---|---|
| Untouched combined source: `node --test tests/*.test.cjs` | 292 tests: **291 pass, 0 fail, 1 skip** | Integrated regression baseline, not separate workspace totals |
| Candidate: same full command | 306 tests: **305 pass, 0 fail, 1 skip** | Includes 14 new integrated checks; 29.38 s runner duration is not application performance |
| `node --test tests/workspace5-integrated-qa.test.cjs` | **14 pass, 0 fail** | Subset of the full result, not extra coverage |
| Independent cart/inquiry diagnostics | **5 pass, 2 fail** | Real cart/store/customer handlers, explicit host boundaries; failures are not hidden by the green regression suite |
| Static page/reference + local HTTP checks | **8/8 pages HTTP 200**, exact disk-byte matches; **282** local references checked, **0** unresolved targets | No browser layout or external-link acceptance |
| Loaded production JavaScript syntax | **31 files pass** `node --check` | Parse check only |
| Registry/asset inventory | **57 entries, 101 variants**; source paths inspected | 15 flower, 43 fruit, 20 topper, 14 ornament, 9 piping variants; no independent foliage variants |
| `node tests/build-workspace2-metadata.cjs --check` | Deterministic metadata passes for 101 variants; 48 packed variants tiltable | Metadata contract, not rendered fit/appearance |
| Native/browser acceptance | **BLOCKED** before application load | No new responsive screenshots, device gestures, screen reader, native downloads or GPU timings |

The one unchanged skipped regression is `extended supplied catalog filters and adds inquiry items without missing or mismatched photographs`. It is not counted as passed. An early new test-host assembly loaded placement before its asset dependency; two fixture checks failed. The helper was corrected to mirror production dependency order, without changing production code, and the focused and complete suites were rerun. That debugging log is retained separately and is not a product finding.

## Important earlier findings rechecked

**Silent incoming truncation:** fixed at the integrated production boundary. A 21-record direct state or JSON import throws `CAPACITY_EXCEEDED` before state, price, revision or history change. Transport tests at 50/100/200 remain transport and rejection tests, not approval to use those counts. The approved production count stays **20**.

**Selection consumes Undo:** fixed in the supplied integration. Forty selection-only changes preserve revision, undo depth and the redo branch. Canonical state excludes transient selection and drafts. The visible Redo gap is fixed by this scoped patch; native interaction still needs a browser pass.

**Public sharing:** current c4 links strip the incoming URL query and omit private notes/selection. Cake message text intentionally remains public and the actual share handler says so. Local JSON retains notes. Long full URLs fall back to a complete public JSON document rather than dropping pieces. A public JSON share fallback is different from a private local JSON export.

**Cart editable design:** still missing. Builder-to-cart stores preview/readable details/price, not the versioned editable composition or stable decoration IDs. A second, distinct data-preservation defect is newly reproduced: malformed `ccl-cart` storage is read as empty, and a successful subsequent add overwrites it.

## Release gates and ownership

See `ROUND1_OWNER_HANDOFFS.md` for exact reproductions and closure criteria. Cart data loss is routed to the shared cart owner (Stacey), coordinated with Workspace 3; canonical cart-scene retention is Workspace 3 plus the cart owner and Workspace 1's committed snapshot contract. No shared fix was applied here.

Direct canvas dragging, full picking acceptance, independently movable messages, persistent grouping and procedural piping borders are not production-ready simply because supporting APIs/proposals exist. They remain owner work, separate from this small UI change. Independent foliage needs suitable real licensed assets and a registry integration. A higher production limit is not an outstanding requirement for this release: the latest owner instruction explicitly keeps 20.

Browser/device verification remains a release gate: desktop/tablet/mobile layout and clipping, native keyboard navigation/focus visibility, screen-reader feedback, canvas/page scrolling and pinch, real load failures/context loss, design-sheet pixels and downloads, cart/reload/inquiry and real GPU/memory behavior. Existing historical screenshots and Lighthouse records do not close these gates for this exact source.

## Academic and hosting assessment

The inspected imports use ordinary HTML/CSS/JavaScript, and `js/cake-renderer.js:313` requests a native WebGL context. All eight top-level pages declare HTML5, each has one h1, and the static scan found no duplicate IDs, unresolved label/id references, missing `alt` attributes or unnamed static form controls. The bounded runtime scan found no external JavaScript imports or targeted prohibited-library/framework signatures across 31 scripts and 11 stylesheets. This is not proof of originality, adequate alt text, a complete dependency security audit or full accessibility conformance.

The mandatory Home, About, Products (`cakes.html`) and Contact pages, plus Builder, Cart, Gallery and Freebies, serve locally. Runtime customer-form/navigation behavior still needs browser verification. Contact's demonstration text and cart's inquiry preparation do not claim a message was sent. The diagnostic produced text locally and did not contact the business.

`docs/credits.md` includes fonts, photos, icons and AI assistance, but proof of photo permission is still marked pending and the checked acknowledgments do not fully establish provenance/usage rights for every integrated 3D pack. `docs/final-documentation.md` still lists confirmation of Contact's phone/general opening hours as pending. These are evidence gaps, not a declaration that the business facts or asset uses are false. Students must supply approval/provenance and explain substantial independent implementation; code inspection cannot certify authorship or award a grade.

Static HTTP compatibility passed. `.vercelignore` excludes tests and raw cake-base JSON but does not exclude the registered decoration runtime assets. README/final documentation already name a deployed site; that existing URL was **not tested** during this local-only review, and there is no evidence it contains this exact ZIP or candidate patch. No deployment was attempted.

## Owner review decision

Accept this patch only as a scoped Redo presentation refinement and expanded, reproducible QA evidence. Do not mark Phase 9 complete. Close the owner-routed defects and browser/device gates before final sign-off. No staging, commit, merge, push or deployment occurred.
