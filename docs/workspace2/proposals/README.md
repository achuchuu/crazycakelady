# Owner proposals - NOT APPLIED

These files are review inputs for other workspaces against the supplied post-Phase-1 baseline. The Workspace 2 scoped patch only adds these documents; it does not apply their contents to production shared files.

- `workspace1-decoration-placement.patch`: use the optional transformed message body and add a validator that reuses existing Phase 1 tier/occupied-box checks. Workspace 1 must also integrate its state transactions and controls; those edits are not supplied here.
- `decoration-contact-data.js`: candidate regeneration using the unchanged Phase 1 generator in an isolated directory. Production contact data remains unchanged. No rear-mount or large alternate-pose transform is activated.
- `workspace4-cake-renderer.patch`: forward message attachment and actual tier pigment information to the owned geometry module. This does not replace Workspace 1/3 state and persistence work.

Run the proposal-only tests with `node --test tests/workspace2-proposed-integration.cjs`. These build proposed source in an isolated VM, not the production application. Re-review/rebase proposals after any new common baseline; do not overwrite another workspace's newer files. See `../HANDOFF.md` for interfaces, unresolved cases and acceptance gates.
