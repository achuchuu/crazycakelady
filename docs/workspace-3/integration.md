# Ownership and minimal integration handoff

## Workspace 3 owned additions

- `js/ccl-design-json.js`: strict bounded JSON transport.
- `js/builder-design-codec.js`: actual Builder schema, migrations, public encoding.
- `js/builder-persistence.js`: local saves, native JSON files, validated application and UI helpers.
- `tests/builder-persistence.test.cjs`, `tests/helpers/persistence-harness.cjs`:
  regression cases using real application code with the existing mocked DOM/WebGL host.
- `tests/builder-persistence-browser.html` and `.js`: manual native-browser checks.
- `docs/workspace-3/`: schema, migration, evidence and student explanation.

No pre-existing file is changed in the Workspace 3 own-file working copy.

## Separate Workspace 1 proposal

`patches/workspace-1-integration.patch` contains narrowly scoped changes to
`js/builder.js`, `js/builder-customization.js` and `js/builder-workspace.js`.
It is applied only to a separate integration-test copy, not the shared source.

Builder gets additive `normalizeDesign`, `applyDesign`, `getDesignCapacity` hooks.
`normalizeDesign` is the existing normalizer exposed as a pure migration adapter.
`applyDesign` validates a complete canonical document against the actual 20-piece
capacity and directly replaces the authored state, avoiding legacy projection or
rounding. `getState`, `setState`, pricing and snapshot signatures remain unchanged.
`setState` now explicitly rejects arrays over 20 before normalization instead of
silently slicing them. Existing Add/Duplicate placement rules are not edited.

A shared private `replaceState` refreshes the UI and dispatches the existing
`builder:change` event only after a successful synchronous refresh. A synchronous
render failure restores the previous design and attempts a previous-state refresh,
then rethrows. No import-specific history stack is introduced. Existing workspace
history captures the one successful change; identical restored states are no-ops.
Selection/history separation itself remains Workspace 1 work.

Customization delegates sharing and hash restoration to the new modules. The old
public encode/decode signatures remain available; legacy encoding is now bounded.
The workspace delegates named save/load/delete and mounts the JSON file actions.
The save action retains its synchronous boolean result. Error messages do not
claim a save, import, download completion or quotation submission succeeded.

The importer compares the current authored snapshot before and after async file
reading. A genuine intervening edit is rejected rather than overwritten. Selection
alone is excluded from that comparison. Workspace 1's later committed-state/preview
architecture must replace snapshot capture with its committed-state accessor and
route application through its final transaction interface. This patch does not
implement that other workspace's architectural changes.

## Separate page-owner proposal

`patches/page-script-integration.patch` adds three deferred classic-script includes
in `builder.html` before customization. No layout, CSS, camera or rendering code is
changed. Review this small dependency hook with the page/rendering owner. The
application's actual catalogs/geometry scripts must remain before the new codec.

## Workspace 2 coordination

The new schema preserves every current message field and all current category
fields/variants. Independent message attachments, groups, group transforms,
arrangement metadata or category fields not in this baseline require agreement on
field names, IDs/references, units, defaults, privacy, capacity counting and
migration. Until then, such fields are rejected, not dropped. Introduce a new
schema/wire version where necessary and add golden round-trip fixtures. Do not
merge another workspace's independent patch into this baseline implicitly.

## Boundaries that remain

The synchronous rollback is not an asynchronous resource-preparation transaction.
Validation checks the registry and supported geometry, not future network/GPU
availability. Referenced source assets were verified present; real browser mesh
loading/rendering still needs the supplied manual acceptance run. A post-commit
asynchronous renderer failure is not evidence that schema import failed, and is
not silently repaired here. Owner transaction work should stage resources when
its architecture requires that guarantee.

No cart-state persistence changes are included: audit CCL-11 is a separate scope.
No price data, quote success behavior, renderer, camera, GLB, runtime mesh, metadata,
contact table or placement algorithm is changed. Production capacity remains 20.

## Applying for review

In a separate copy of the exact supplied `crazycakelady/` baseline, first copy the
`files/` tree (or apply `workspace3-additions.patch`, not both). Review and apply the
Workspace 1 patch, then the page-script patch. All paths are relative to the project
root. Do not overwrite a newer teammate integration; rebase the small hooks manually
against that new shared baseline. Run `node --test tests/*.test.cjs` afterward.
The new integration tests intentionally require the owner hooks: installing the
codec alone does not activate application persistence.


## Current local integration with Workspace 1

The shared Builder now restores validated files through its existing committed
history. A restore is one undoable design change and bypasses legacy placement
normalization. Failed synchronous refreshes restore the prior design, revision,
selection, and pricing cache before another design can be saved. Asynchronous
WebGL failures keep their existing preview status and do not undo an import.

File tools read the committed snapshot and ask the user to finish an active
draft before saving, importing, or sharing. A file read discards its result if
the committed revision changed while it was pending, including an edit that
was subsequently undone. Selection changes do not invalidate a file read.

This section describes the combined local checkout. The owner patches in the
original delivery were written against the earlier Phase 1 baseline.
