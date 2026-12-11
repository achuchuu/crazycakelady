# Explain and independently review the implementation

This is AI-assisted debugging and scoped implementation support, not proof that
students independently wrote or understood these changes. The instructor's Final
Project Details.pdf, page 3, requires understanding and substantial independent
implementation; page 7 asks for acknowledgment and the ability to explain/modify
code. Review and adapt the patches, record the actual student contributions, and
acknowledge assistance before submission. Do not submit this handoff as a claim of
instructor approval or independent authorship.

## A cake picture is not a cake design

The audit's CCL-11 problem was that the cart remembered a thumbnail and a truncated
summary but forgot the arrangement. A pixel cannot tell us a rose's stable ID,
variant, wall anchor, scale or rotation. The canonical JSON stores those values.
The image is just a useful illustration. The cart stores an immutable JSON string
and parses a fresh copy when needed, so editing cake B cannot mutate cake A.

Trace `BuilderDelivery.capture -> preview -> CartStore.addDesign -> addItem ->
mutate`. Capture first validates the whole design. It also verifies each price row
and that the totals agree. Preview may await files, during which the user can make
a change. assertCurrent catches that difference; it prevents a thumbnail of an old
cake being paired with the price or data for a new cake.

## Why the cart uses one write

The next cart array is completely prepared before setItem. A quota error leaves
no half-written custom item. Corrupt existing storage is not replaced with an
empty cart because that would silently destroy the only saved design. Read the
failure code and keep an exact JSON backup instead. A pre-write check helps detect
another tab, but it is not a full database transaction; explain that limit.

## Why there are two different quantities

A quotation row saying two strawberries at the existing sample unit price means
two pieces on **one cake**. A cart quantity of three means three copies of that
whole cake. Multiplying the piece array or row quantity again would change the
design or double-charge it. Tests separately check row multiplication and cart
line multiplication. Freebies retain quantity one; unknown prices stay null.

The repository's October 2025 starting bases and sample extras are inherited,
not newly verified bakery charges. The six guide-base regression cases are 6000,
10000, 15000, 25000, 40000 and 60000 PHP for the supported profiles/tier guide.
Unknown finishes, new unpriced assets and unsupported all-edible stacks require
inquiry. A known subtotal is not a final total. No deposit, sketch, delivery, or
other fee is automatically invented or added. Studio feasibility, availability
and final price must still be confirmed through the existing external channel.

## Why the sheet measures text first

A fixed image height clips long decoration lists and notes. CakeDesignSheet.draw
wraps and measures every line, calculates the final height, then draws. It refuses
an oversized canvas rather than cutting off the end. The complete HTML file also
contains readable text and the exact JSON. A PNG-only download cannot be imported
as an editable scene. Keeping the original standalone PNG create API avoids
breaking existing callers while the new complete-download button is clearer.

## Why export fitting belongs in a renderer hook

The renderer already knows geometry bounds. The proposed hook fits those bounds
for the screenshot, not by shrinking objects. finally restores the user's view
and fit baseline, including on encoding failure. WS3 owns the timeout/cancel
coordination; Workspace 4 owns camera math. Neither should duplicate the other's
placement or geometry rules.

## Why waiting for page readiness matters

A deferred script can run while document.readyState is already interactive but
before the later builder.js script exists. The initial cart-link handler therefore
waits for DOMContentLoaded when the Builder is unavailable. A direct function-call
test would miss this: the added startup test reproduces the actual script order.

## Independent exercises before presenting

Explain how a 20-piece mixed design is compared after saving, sharing, file import,
cart addition and reopening; show that public notes are omitted but local private
notes remain. Reproduce a quota failure without changing existing bytes. Add a new
negative test for an invalid variant without weakening validation. Trace which
workspace owns a future authored group field and propose a versioned migration.
In a real browser, export a tall-topper cake while zoomed in, reopen its JSON, and
show both restored transforms and the unchanged original cart item. Keep actual
screenshots/test logs and describe any failure honestly.
