# Complete design, cart and quotation data

## Authority and compatibility

This change targets the supplied post-Phase-1 project plus Workspace 3's delivered
Round 1 hooks. A newer all-workspace integrated archive was not present. It is a
reviewable integration candidate, not proof of compatibility with unseen changes.
The instructor PDF, HANDOFF.md, docs/jehna.md and audit CCL-11 were inspected.

The authoritative design remains `ccl.design` version 1, schema `ccl.builder`
version 1. Read `docs/workspace-3/design-schema.md` and `migration-rules.md` for the
complete field definitions and legacy asset mappings. No new geometric fields or
asset aliases are invented here. Independent message transforms, groups and newer
arrangement fields need a coordinated schema version before they can be accepted.
Unknown fields fail explicitly; they are not discarded.

Production capacity remains **20** via `Builder.getDesignCapacity()`. Transport
serialization still allows synthetic 50/100/200-piece fixtures. Those fixtures are
not accepted into the live cart/Builder, rendered as production designs, or used to
raise placement capacity. Existing legacy imports keep their Round 1 meanings.

## Additive cart record

The `ccl-cart` storage key remains a JSON array. Existing `id`, `type`, `name`,
`price`, `qty`, `image`, `details` and `priceKind` fields remain usable. New custom
items add:

```js
{
  designSnapshot: {
    format: 'ccl.cart-design',
    version: 1,
    json: /* complete BuilderDesignCodec.serialize(document) string */
  },
  previewKind: 'rendered', // or 'reference': static cake-base illustration
  quotation: {
    format: 'ccl.quotation-reference', version: 1,
    currency: 'PHP', status: 'not-submitted',
    kind: 'starting', // 'sample' or 'inquiry' also supported
    total: /* number or null */, knownSubtotal: /* number or null */,
    guideDate: /* inherited source date or null */,
    note: /* inherited price explanation */,
    complete: true,
    rows: [{ label, quantity, unitPrice, amount }]
  }
}
```

`json` is intentionally a **canonical string**, not an ordinary nested object.
The outer cart can use JSON.stringify without changing canonical number spellings
(such as negative zero) or discarding any authored field. Parsing and validating
produce detached copies; two cart items never share a live object. IDs are unique
per cart item, while decoration IDs inside each independent scene stay unchanged.

The embedded design preserves every currently supported authored field, including
notes, all 20 pieces and their exact transforms. Selection and camera are not
part of the design record. Quantity means copies of the complete cake, not extra
decorations within its scene. Quotation row quantities are **per cake**; cart line
estimates multiply the whole cake estimate by cart quantity once.

The orchestrated path supplies complete itemization. The older two-argument
`CartStore.addDesign(state, price)` remains supported using the authoritative legacy
adapter for explicitly incomplete legacy states. Without supplied price rows it
records `complete: false`, rather than inventing an itemization. New direct
`addItem({type:'custom', ...})` calls must supply a canonical validated scene;
summary-only custom writes are deliberately rejected.

## Read, reopen and migrations

Legacy cart records are not rewritten on read. Their original summaries and
thumbnails still display. A row without `designSnapshot` is explicitly a legacy
picture/summary record: there is no truthful exact scene to reconstruct. It does
not get a fabricated reopen action. Unsupported snapshot versions retain their
stored bytes and fail reopening explicitly.

`CartStore.designStatus` reports envelope availability, not a deep validation
certificate on a possibly edited localStorage value. `getDesign` performs strict
canonical parsing and complete schema, asset and capacity validation. Reopening
then delegates to `BuilderPersistence.apply` and the authoritative `applyDesign`.
Malformed or unsupported scenes do not replace the current design.

`builder.html#cart=<id>` is a **same-browser, same-origin local reference**, not a
portable public share link. It contains neither notes nor serialized scene data.
On initial deferred-script loading, restoration waits until the Builder exists.
An absent cart ID on another device gives an understandable failure. Reopening
creates an editing copy; adding it again creates a new item, never silently edits
the existing cart. Reopening recomputes the live Builder's current reference price;
the saved cart quotation reference remains frozen and is not a confirmed quote.

## Exact files and privacy

The complete design-sheet download is a single offline HTML file. It contains the
native PNG sheet, readable configuration/itemization, and a download link carrying
the **exact canonical JSON**. It has no executable script, network dependency,
backend, or form submission. User text is escaped; embedded JSON is URL-encoded
non-executable data. The PNG is also separately downloadable from that file.

Local JSON, complete HTML sheets, PNG sheets and custom cart snapshots include
private baker notes. Their interfaces disclose this. The pre-existing public c4
share-link/file path continues to exclude private notes; visible cake message text
remains public. Public file fallbacks preserve every public piece and transform.
Do not use local private exports as public links without reviewing their content.
The PNG alone cannot reconstruct a design; the JSON can.

## Storage failure contract

Each cart mutation prepares and validates the entire next record array, enforces
a 4 MiB UTF-8 application budget, checks that the original raw value has not changed,
then makes **one** localStorage.setItem call. No success event is emitted before a
successful write. This guard is not a claim about a browser's available quota.
Actual quota/access errors are surfaced without truncating summaries, dropping
pieces, or partially adding an item. Existing custom thumbnails over 150,000
characters fall back to a clearly labeled static reference, not a shortened scene.

Malformed JSON, bad record identities, duplicate IDs or oversized stored carts
block mutation. Valid rows may still be shown where possible, with an error. A
recovery control downloads the original raw cart text, explicitly labeled as
private and potentially damaged; it is not presented as an importable design.
There is no automatic destructive reset. Quantity updates, removals and clearing
also report storage failures.

The optimistic raw-value check detects an intervening write, but localStorage has
no compare-and-swap primitive: simultaneous final writes in separate tabs can
still race. Browser eviction, user clearing and later device failure cannot be
prevented by this client-only application. Keep the exact downloaded JSON backup.
