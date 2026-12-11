# Workspace 2 verification record

Date: 11 December 2026. Test host: Node v22.16.0, Python 3.13.5; available browser Chromium 144.0.7559.96 on Debian 13. Runtime dependencies added: none.

| Check | Result | Evidence/qualification |
| --- | --- | --- |
| Supplied baseline: `node --test tests/*.test.cjs` | 147 total, 146 pass, 1 skip, 0 fail | `evidence/baseline-tests.tap` |
| Scoped implementation: `node --test tests/*.test.cjs` | 160 total, 159 pass, 1 skip, 0 fail | `evidence/final-regression.tap`; includes 13 new tests. |
| `node --test tests/workspace2-proposed-integration.cjs` | 4 pass, 0 fail | `evidence/proposed-integration-tests.tap`; shared owner proposals evaluated in isolated VMs only, not merged. |
| `node tests/build-workspace2-metadata.cjs --check` | 101 variants, reproducible output; 48 packed variants have nonzero limits | Sidecar and compact runtime data checked. |
| `node tests/workspace2-inventory.cjs ...` | 57 entries / 101 variants inspected | `evidence/asset-inventory.json`; 15 flowers, 43 fruit, 20 toppers/candles, 14 ornaments, 9 piping. |
| Syntax checks | Pass | Four modified JavaScript files, new JS/CJS utilities and both proposed owner-source variants. |
| Original archive comparison | Only four authorized existing files changed | `evidence/scope-and-hashes.json`. Original GLBs, runtime meshes, original metadata and shared source retained byte-for-byte. |
| Scoped patch recreation | Verified against a fresh baseline subset | `evidence/patch-verification.json`; no owner proposal applied. |
| Browser navigation | BLOCKED, not passed | `evidence/browser-status.json`; `net::ERR_BLOCKED_BY_ADMINISTRATOR` opening the local Builder. |
| New manual visual harness | Authored and syntax/path checked; NOT run in a browser | `tests/workspace2-preview.html`. No image/visual claim. |

The existing skipped test is `extended supplied catalog filters and adds inquiry items without missing or mismatched photographs`. It was already skipped in the baseline and was not edited or enabled by this patch.

## New regression coverage

The 13 new tests inspect every actual source GLB and runtime mesh; generated metadata/anchors; every permitted packed integer tilt; lean endpoints on top/advertised sides on both cake shapes; pure successful/rejected pose proposals; upright insertion anchors and scale; missing-tier preflight and no scale fitting; legacy message layouts across both shapes, all five tiers and three styles; movable/rotated/fixed-size message geometry; invalid/message surface bounds; plaque/piped/outlined standing text; tiny support geometry containment; and mathematical contrast across all 256 grayscale backgrounds.

The four separate owner-proposal tests check actual moved-message collision rather than the legacy center, rejected message edits without mutation, an enclosing-upper-tier collision that corner-only testing misses, and generated contact-data parity. These tests deliberately are not named `*.test.cjs` so the ordinary regression count does not imply the owner proposals are active production code.

## Evidence limits

Structural GLB/runtime comparison is more extensive than header checks but is not full glTF conformance validation, material equivalence, visual review or engine certification. DOM/canvas/WebGL mocks in the Node suite do not prove browser appearance, memory consumption, FPS, accessibility compliance, mobile gestures or integration across unmerged workspace branches. Mathematical contact/contrast tests do not prove physical cake construction or safe real-world support.

No independently movable message UI/state/serialization feature, generalized alternate fruit pose, branch-aware collision, rear-mounted piping correction, or automatic structural rejection is declared complete. See the handoff for precise ownership dependencies. No unauthorized shared file, asset geometry, price or quotation behavior was changed.
