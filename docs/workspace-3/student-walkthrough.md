# Student explanation and review checklist

This is focused assistance on an existing student-developed project. Review it
against the instructor's AI rules in `Final Project Details.pdf`, page 3: students
must understand and explain their submitted code and perform substantial independent
implementation. Record the assistance accurately in the team's process report;
do not claim the supplied changes were entirely written independently.

## The five ideas to explain

**A snapshot is data, not a rendered scene.** We store authored choices, stable
asset/instance IDs and attachment transforms. Meshes, GPU buffers, camera and price
results are derived elsewhere. This avoids saving the same design in inconsistent
formats or losing detail by using a thumbnail/summary as the only record.

**Validation and migration are different.** Validation says whether every field
and reference is supported. Migration gives an old supported record its established
meaning using the actual old normalizer. New canonical files skip that normalizer
so it cannot round angles, project coordinates again or silently drop pieces.

**Capacity is not a serialization limit.** The live Builder supports 20 pieces.
We exercise 50/100/200 only as data to test the format's ability to carry larger
future designs. Importing more than 20 still fails completely, leaving the live
state unchanged. Passing a transport test is not permission to render 200 objects.

**A bitmask is a presence checklist.** For a tuple, bit zero says whether field
zero is present, bit one means field one, and so on. Present values follow in a
fixed order. This saves repeated property names while keeping exact numbers and
the distinction between omitted tier and fixed tier. The order is part of the
wire version, so changing it without a new reader would corrupt meaning.

**Public sharing is an explicit projection.** Local files and named saves retain
notes. Public output is reconstructed from validated public fields only; it cannot
accidentally inherit notes or selection. Long designs get a complete public JSON
file instead of a broken URL. Cake message text is deliberately public.

## Trace these flows in code

Follow `importFile`: size check -> native file read -> fatal UTF-8 decode -> strict
JSON parse -> schema/migration -> stale-state check -> production-capacity validation
-> owner apply hook. Identify the point before which no live state can change.
Then inspect the synchronous rollback and explain its asynchronous-rendering limit.

Follow a legacy local save into `readAll`: parse -> metadata check -> legacy
migration -> detached canonical document. Observe that a read does not write the
legacy key. Explain why a new unique per-record key is safer than rewriting the
entire list, and why the implementation still does not promise a cross-tab transaction.

Before accepting the patch, run the new tests and explain a duplicate-ID failure,
a 21-piece import rejection, the old 14,000-character link limit, and why public
notes are absent after both a compact link and a file fallback. Then run the real
browser checklist on a development copy. Do not substitute mocked WebGL test
success for observed browser rendering or actual file download behavior.
