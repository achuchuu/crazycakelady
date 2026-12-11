# Canonical design format - version 1

## Authority and scope

This implementation is based on the supplied post-Phase-1 archive, not the older
audit snapshot. The authoritative fields come from `js/builder.js`,
`js/builder-catalog.js`, `js/cake-decoration-assets.js`, the actual decoration
registry, and `CakeGeometry` in `js/cake-models.js`. Geometry, pricing tables and
asset metadata are not modified. Runtime modules use classic vanilla JavaScript
and native browser APIs; no installation, backend or build tool is required.

The envelope is:

```json
{
  "format": "ccl.design",
  "version": 1,
  "schema": { "id": "ccl.builder", "version": 1 },
  "design": { "...": "all required authored fields below" },
  "privateData": { "notes": "optional local-only notes" }
}
```

The illustration is not itself a valid design. Every authored field is required
in a canonical file. `privateData` is optional; when present, its only field is
`notes`. Unknown fields, versions, assets or variants are errors, not data to drop.

## Authored field inventory

| Field(s) | Meaning and validation |
| --- | --- |
| `shape` | `round` or `square` |
| `tiers` | Integer 1 through the current catalog's `maxTiers` (5 in this baseline) |
| `weight` | Existing illustrative request: `1kg`, `2kg`, `3kg`; not a new physical measurement |
| `filling` | Actual `FILLINGS` ID |
| `color` | Existing three- or six-digit hex representation |
| `heightProfile` | Actual profile ID; tall profile requires exactly one tier |
| `edibility` | Actual option ID or `unspecified`, preserving legacy pricing meaning |
| `flavor`, `ganache`, `coating` | Actual catalog IDs or the existing empty legacy value |
| `frosting` | Actual appearance ID; no inferred finish price |
| `tierColors` | Exactly five bottom-to-top slots in this baseline; hex value or null for inheritance |
| `message` | Exact text, at most 30 UTF-16 code units, matching the existing input/normalizer |
| `messageStyle` | `plaque`, `topper`, `piped` |
| `messageLettering`, `messageColor` | Existing catalog options |
| `decorations` | Ordered list of exact instance records |
| `privateData.notes` | Exact local notes, at most 300 UTF-16 code units |

`selectedId` is transient and is not serialized. Restoration sets it to null, as
disclosed by the existing restore/share behavior. Camera, hover, GPU resources,
pricing results, quotation status and mesh data are not design fields.

The current baseline has no authored group records, arrangement parameters,
independent message position/transform, or per-tier interior recipe objects. This
version preserves everything that actually exists and **rejects unfamiliar future
fields** instead of losing them. Workspace 2 and Workspace 1 must agree on new
fields, defaults and migration before a later schema version supports them.

## Decoration records

The frozen field order in `PIECE_FIELDS` is:

```text
id, type, x, y, tier, surface, variant, u, v, scale, rotation, tilt, tint
```

`id` is unique, nonempty and at most 80 UTF-16 code units. `type` is the actual
canonical asset ID. `variant` must exist on that asset. The codec checks all 57
registered entries and 101 variants against the supplied registry, not a duplicate
invented list. The existing unregistered procedural `pearl` has an explicit legacy
compatibility rule.

`x` and `y` retain the Builder's 0-100 surface percentage coordinates, not world
coordinates. Optional `tier` is a fixed 1-based tier reference; **absence means
follow the current top**, so absence must not be replaced with a number. `surface`
is `top` or a variant-supported `side`. Side `u` is the existing perimeter fraction
in [0,1), and `v` is the supported wall-height fraction in [0.18,0.82]. Top records
must not carry unused `u`/`v` fields. The schema does not introduce board attachment.

Requested `scale` is preserved exactly within the variant's existing suggested
range. Rotation is an integer degree value 0-359. Tilt is an integer degree value
within the existing variant allowance. Tint is optional, six-digit hex, and allowed
only on a tintable variant. No blanket pose restriction is introduced here.

Canonical top anchors are checked with the existing surface projection function:
if a stored anchor is outside the supported/exposed tier surface, it is rejected,
not moved. The comparison tolerance is 1e-7 in percentage coordinates. Canonical
restoration bypasses the legacy normalizer, preserving coordinates and requested
sizes exactly. It does not call the placement search, repack layouts, shrink models
or newly reject intentional/legacy silhouette overlap. Attachment/collision policy
remains with its owning workspaces.

## Exactness and limits

The bounded parser rejects duplicate decoded keys, unsafe prototype keys, invalid
JSON/UTF-8, nonfinite or unsafe integer numbers, numeric underflow, and excessive
resource use. Serialization rejects values JSON would silently discard: undefined,
functions, symbols, accessors, hidden properties, sparse arrays and cycles.

For supported JSON data, scalar values, array order, optional-field presence and
floating-point values round-trip without application rounding. The transport also
preserves negative zero. Object key order is canonicalized; original whitespace,
external numeric spelling, object prototypes and arbitrary-precision decimals are
not part of the format. Builder's pre-existing snapshot copy may itself normalize
negative zero; the supported-state tests compare actual authored Builder snapshots.

Resource policy: 2 MiB UTF-8 JSON, depth 48, 100,000 values, 10,000 array entries,
2,048 keys per object, 65,536 UTF-16 code units per JSON string and 256 per key.
Schema-specific limits are stricter. The **transport ceiling is 200 pieces** for
serialization tests. The **production capacity remains 20**, obtained from the
Builder hook and checked before any import changes state. Neither limit truncates.

## Public compact format

New links use `#design=c4.<base64url-UTF8-JSON>`. The compact object contains `s`
(the root-field tuple) and `d` (decoration tuples). Each tuple starts with a presence
bitmask, followed by present values in the frozen field-table order. This reduces
repeated key text; it does not quantize floats, shorten IDs or omit meaningful
values. The `c4` wire version is distinct from the version-1 canonical envelope.
Changing tuple field order requires a new wire version and compatible reader.

Link emission checks the **complete URL** against an 8,000-character policy.
The compact hash encoder and reader also enforce 8,000 characters, so an offered
full link cannot contain a hash too long for its reader. This is an application
policy, not a universal browser/messaging limit. The prior legacy hash budget is
handled separately for compatibility. Query parameters and old fragments are
removed; callers must still use a public, nonprivate page path.

A too-long link returns a complete public JSON download alternative, never a
truncated link. A non-HTTP(S) or credentialed base address also uses a file fallback.
Public output contains neither privateData nor transient selection. Cake message
text and the rest of the design are public, not encrypted. Local JSON downloads
and named saves retain notes, and their UI labels explicitly say so.
