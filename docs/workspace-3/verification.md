# Workspace 3 verification report

## Baseline and scope

Source: the supplied `Crazy-Cake-Lady-Post-Phase-1-Workspace-2.zip`, SHA-256:
`e08f2f24b755a3a115da0dc140df1afd379dea4df14f5d56ed8c475297d61612`.
The handoff identifies base commit `5c73d7e` plus the packaged latest local changes;
the archive, not that commit alone, is the baseline.

Read `HANDOFF.md`, `docs/jehna.md`, `CCL_Builder_Audit_and_Roadmap.md`, and the
instructor PDF. Rechecked the audit against actual code: `normalizeState` still
sliced incoming decorations to 20, and legacy sharing still emitted unchecked
hashes while its decoder rejected lengths above 14,000. The changes address these
persistence defects without increasing production capacity or editing placement.

The own-file copy contains additions only. A separate candidate applies the
reviewable Workspace 1 and page-owner hooks for integration testing. No other
workspace patch was incorporated. No Git staging, commit, merge, push, deployment
or publication was performed.

## Freshly executed checks

| Command / check | Result | Evidence scope |
| --- | --- | --- |
| Baseline: `node --test tests/*.test.cjs` | 147 total; 146 passed, 0 failed, 1 skipped | Supplied original suite |
| Candidate: `node --test tests/builder-persistence.test.cjs` | 60 passed, 0 failed, 0 skipped | New persistence/integration cases |
| Candidate: `node --test tests/*.test.cjs` | 207 total; 206 passed, 0 failed, 1 skipped | Original suite plus 60 new cases |
| `node --check` on three new runtime scripts and browser harness JS | Passed | Syntax only |
| Chromium 144.0.7559.96, actual `builder.html` | BLOCKED before navigation | `net::ERR_BLOCKED_BY_ADMINISTRATOR` on local HTTP server |

Node version: v22.16.0. The existing skipped test is the extended supplied catalog
inquiry/photo-matching test; it was not enabled, removed or rewritten. Raw outputs
are included in the delivery's evidence folder. The supplied original tests remain
unchanged. The new helper reuses their real application host with mocked DOM/WebGL.
No test count is presented as browser, physical-device or frame-rate evidence.

## Exactness, preservation and rejection coverage

New tests exercise the actual Builder schema and actual catalog IDs, not the earlier
provisional fixture schema. There are exact transport round trips at 0, 20, 50,
100 and 200 pieces, including ten repeated generations. A registry-driven test
covers every one of the 57 entries and 101 variants and verifies referenced GLB,
runtime mesh and metadata files exist.

At the actual 20-piece limit, imports preserve authored state, price information,
itemized price rows and camera view in the application host. A successful change
emits once; repeating an identical state is a no-op. Existing named save/load and
undo handlers are exercised. Tests cover malformed IDs, assets, variants, fields,
scales, attachment references/coordinates, angles, messages, versions and colors;
JSON ambiguity/resource limits; invalid UTF-8; stale async file reads; quota/security
failures; invalid/corrupt storage; and synchronous refresh failure rollback. Rejected
imports are checked for unchanged design/events/history/pricing as applicable.

Transport accepts supported data up to 200, but the application refuses 21, 50,
100 and 200 pieces before mutation. A 201-piece transport document is explicitly
rejected. No test raises the production cap. Larger layouts are not assertions of
renderability, collision validity, usability or capacity readiness.

Legacy v1/v2/v3 links, real aliases, candle defaults, procedural pearls, omitted
follow-top tier, old recipe/price semantics and legacy named-save records are
covered. Original legacy storage remains unchanged on read and new save. Existing
lists above ten records are not sliced; further creation is blocked. Private notes
are excluded from public compact links, legacy public restoration and public-file
fallbacks, while local files and saves retain them.

## Size measurements, not performance measurements

One deterministic actual-schema/registry fixture, using
`https://example.test/builder.html` only as a test URL:

| Pieces | Local JSON UTF-8 bytes | Raw legacy hash characters | New full URL characters | New share result |
| --- | ---: | ---: | ---: | --- |
| 20 | 4,339 | 6,831 | 3,394 | Link |
| 50 | 9,098 | 14,590 | 7,019 | Link, transport-only test |
| 100 | 18,323 | 29,503 | 14,327 | Complete public JSON file |
| 200 | 36,160 | 58,302 | 28,402 | Complete public JSON file |

Every row passed exact round-trip comparison. Raw legacy sizes above 14,000 are
measurements, not links now offered by the guarded encoder. Actual values vary
with content. A 50-piece token fitting the URL budget does not bypass the live
20-piece import gate. Tests also cover the precise 8,000/8,001 full-URL boundary
and valid old links above the new budget but within their legacy read limit.

## Browser gate and known limits

The fresh Chromium attempt was blocked at navigation. No browser assertions,
real WebGL interaction, file-picker/download, clipboard, real quota exhaustion,
mobile touch or compatibility check completed. Existing historical Phase 1 browser
results do not substitute for this change's browser acceptance.

A dependency-free harness is supplied at `tests/builder-persistence-browser.html`.
After reviewing/applying all three patches, serve the development copy over HTTP
and run it in a clean local profile. It loads the actual Builder in an iframe,
checks native File/storage handling and a WebGL snapshot, and exposes a separate
public JSON download button. Check actual downloaded-file readback manually.
The harness replaces/restores its test design and creates/removes one named test
save; do not run it against real customer data. It is supplied but not run here.

Synchronous refresh rollback is tested; asynchronous asset/network/GPU failure
handling remains the renderer/transaction owner's concern. localStorage save-count
and legacy-list deletion are not cross-tab transactions. Corrupt records are
retained and reported, but currently block the combined saved-design list. These
limits are documented rather than concealed by fallback success.

## Acceptance disposition

The persistence implementation and scoped integration proposals are ready for team
review against this exact baseline. Automated schema, migration, capacity, privacy
and non-destructive rejection gates pass. Final browser acceptance is still open.
Workspace 1 must reconcile the hooks with its committed-state transaction changes;
Workspace 2 must agree on any new message/group/arrangement fields before changing
the schema. Do not mark cart scene preservation (CCL-11), independent message
positioning (CCL-12), higher rendering capacity or another workspace's work complete.
