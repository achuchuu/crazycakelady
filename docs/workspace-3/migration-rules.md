# Legacy migration and storage compatibility

## Formats actually found in this baseline

1. Bare Builder state snapshots and existing saved-design `state` values.
2. Public URI-encoded JSON links: `#design=` followed by `{v:1|2|3,state:{...}}`.
3. Named local saves in `ccl-saved-designs`: an array of
   `{id,name,savedAt,state}` records.

No additional historical format is guessed. Unknown versions and unsupported
fields fail explicitly. New canonical files use `ccl.design` version 1; new public
links use the compact `c4` format documented in `design-schema.md`.

## Meaning-preserving rules

Validate supplied fields before normalization. Oversized arrays, unknown asset or
variant IDs, malformed coordinates/scales and inconsistent attachments must not
be made acceptable by clipping or dropping fields. Valid legacy input then passes
through the actual pure `Builder.normalizeDesign` hook, which invokes the existing
normalizer. This preserves established missing-field defaults, old surface
projection and pricing semantics. Canonical documents do not use this path.

The actual catalog aliases are `flower -> rose`, `star-topper -> star_topper`,
`heart-topper -> heart_topper`, and `happy-birthday-topper -> birthday_topper`.
The existing candle default resolves to `lit`; the procedural `pearl` remains
supported. The normalizer and registry are the authority for the resulting variant
and transform. Migration does not substitute unknown assets with similar ones.

Existing valid IDs are retained. This baseline's saved pieces already contain
IDs; missing or duplicate IDs are rejected rather than silently regenerated and
breaking references. An omitted tier keeps its follow-top meaning. The legacy
`unspecified` edibility and empty recipe selections remain as established, so old
sample pricing is not silently changed to a new guide-price configuration.

Local migration retains notes. Public legacy decoding removes notes before
application, even when a modified old link includes them. Public restore resets
selection and notes as the existing public-share path did. Local file/named restore
retains notes and resets selection.

## Existing link budgets

The existing decoder's limit is **14,000 hash characters**. Previously its encoder
did not check this. The legacy encoder now enforces the same limit before offering
a hash. Valid v1/v2/v3 links remain readable through that old budget, including
links larger than the new 8,000-character policy. New compact link creation checks
the full URL and offers a complete public JSON file when it will not fit.

Tests cover both boundaries, old links between the two budgets, malformed URI
encoding, unknown versions, exact variants/transforms and private-note exclusion.

## New named saves

New records use independent keys: `ccl-design:v1:<encoded id>`. Each key holds:

```text
format: ccl.named-design
version: 1
id, name, savedAt
 document: complete canonical envelope, including local notes
```

Save IDs use native cryptographic random bytes. Repeated names create independent
records, matching the previous behavior; they do not overwrite a different design.
The existing creation policy remains ten combined new/legacy records. A read
recovery budget of 100 records prevents silent slicing: an existing 11-record list
is retained and readable, while new creation reports the ten-save limit.

Reading or restoring a legacy record migrates it only in memory. Saving a new
design does not rewrite the original legacy list. Only an explicit legacy delete
rewrites that list after checking its observed value. Other storage keys, including
cart/quotation data, are untouched. New save/delete operations address one key.

Invalid records or ambiguous IDs cause a visible error and retain the originals.
The saved-design UI does not falsely say that corrupt storage is empty. A corrupt
record currently blocks the combined saved list until manually recovered; exporting
the live design to JSON remains available. The code does not clear storage, prune
old records, invent success or automatically evict saves on quota errors.

## Storage limitations

localStorage is a browser-local convenience, not a durable backup or encryption.
JSON export is the portable backup. Quota/security/unavailable-storage failures are
explicit and leave prior stored data intact under the native single-write contract.

The existing synchronous save API is preserved. Independent new keys avoid the
usual whole-list overwrite for new saves, but there is no strong cross-tab
transaction for the total-record count or a legacy array deletion. The re-read
check detects observed changes; it is not an atomic compare-and-swap across browser
processes. A future asynchronous Web Locks or transactional-store upgrade requires
coordinated UI/API ownership. Do not claim multi-tab transactional guarantees.
