# Stacey: Documentation, Crazy Cake Lady

Only covers my tasks from `tasks/stacey.md`.

## Task progress

| Phase | Task | Status |
|---|---|---|
| 1 | `docs/offerings.md` | **Done (2026-11-21)**: 11 cakes, all "Price on inquiry". Questions for the owner are in the file, to give to Danielle. |
| 2 | Buttons, cards, badges in `css/components.css` | **Done (2026-11-21)**, checked at 375 and 1200 px |
| 3 | `cakes.html` + `js/filter.js` | **Done (2026-11-21)**, tested in a browser. Photos still missing. |
| 3 | `js/cart-store.js` | **Done (2026-11-21)**, tested through the Cakes page |
| 4 | `js/builder-data.js` | **Done (2026-11-21)**, prices still to be agreed with Jehna |
| 5 | `addDesign()` in `js/cart-store.js` | **Done (2026-11-21)**, tested alone. Needs Jehna's button to test it for real. |
| 6 | `cart.html` + `js/cart.js` | **Done (2026-11-21)**, tested in a browser at 375 and 1200 px |
| 7 | Screenshots | **Not done yet**: needs the live Vercel URL (see "Screenshots to take" below) |
| 7 | QA of Home, About, Gallery | **Done (2026-11-21)**, 3 issues to report to Kate (below) |
| 7 | This file's final sections | **Done (2026-11-21)**: filter, cart storage, inquiry message, problems and AI log are all in this file |

## Change log

**2026-11-23: Real cake photos (`images/cakes/`, `cakes.html` alt text)**
- Replaced the 11 placeholder drawings with the photos I saved from the studio's Facebook posts (`01` to `11`, numbered like the table in `docs/offerings.md`). The file names are the same, so no paths changed.
- **Fitting the photos to the 4:3 card:** most cakes are tall, so a 4:3 crop would cut off flowers, tiers or the base. Ten photos are shown **whole**, centered over a blurred copy of the same photo that fills the rest of the frame. Only photo 01 (the wide rectangular cake) is cropped to 4:3, with nothing important cut. The card CSS didn't change.
- All 11 files are 800 x 600 `.webp`, 16 to 50 KB (limit 200 KB).
- **`cakes.html`:** only the 11 `alt` texts changed. "Placeholder image: ..." is gone, and each `alt` now describes what the photo actually shows.
- `images/custom-cake.webp` (the cart picture for builder designs when Shanti's `toImage` isn't there) is still a labeled drawing, because it isn't a photo of a real cake.
- **Photo permission:** the team has permission to use the cake photos (confirmed by Stacey, 2026-11-23). `docs/owner-info.md` and `docs/credits.md` still need that recorded (Danielle and Kate own those files).
- **Credits for Kate (`docs/credits.md` is hers):** each photo's source is the Facebook post in `docs/offerings.md` (photo 1 to 11, same order). The posts are by Crazy Cake Lady: https://www.facebook.com/crazycakeladyiloilo

**2026-11-22: Placeholder cake pictures (`images/cakes/`, `images/custom-cake.webp`, `cakes.html` alt text)**
- **Problem:** `cakes.html` points to 11 pictures in `images/cakes/`, but the folder didn't exist, so every card showed a broken image. `images/custom-cake.webp` (the cart picture used by `addDesign()` when Shanti's `toImage` isn't there yet) was also missing. The real photos come from the owner's Facebook posts, and she hasn't given photo permission yet (A3), so I can't use them.
- **Fix (A2 rule 3, labeled placeholder photos):** drew 11 simple cake pictures with the exact file names the page already uses, in the project colors, each with a "SAMPLE PHOTO" label and its category. Added `images/custom-cake.webp` (400 x 300) the same way. Every file is 800 x 600 `.webp` (the cart picture is 400 x 300), under 8 KB.
- **`cakes.html`:** only the 11 `alt` texts changed, from the description of the real cake to "Placeholder image: ...", because a screen reader would otherwise describe a photo that isn't there. Nothing else in the page changed.
- **To swap in a real photo later:** save it with the same file name, then delete "Placeholder image: " from that card's `alt`.
- These pictures are code-drawn illustrations made with AI help, not the bakery's cakes. They are disclosed in the AI log below, and the bakery's cakes are not shown.

**2026-11-22: Cart keyboard focus fix (`js/cart.js` only), requested after the merge**
- **Problem:** pressing +, − or Remove with the keyboard made focus jump to the top of the page, because `render()` deletes every row and draws them again, so the focused button no longer existed.
- **Fix:**
  - Every row control gets a `data-key` made of its kind and row position (`minus-0`, `plus-1`, `remove-2`, `qty-0`).
  - `render()` reads the `data-key` of the focused element before it redraws, and the new function `putFocusBack(key)` focuses the control with the same key afterwards.
  - Because the key uses the row position, Remove lands on the Remove button of the next row (which moved up into the same position).
  - If the last row was removed, focus goes to the new last row's Remove button. If the cart is now empty, focus goes to the "Browse cakes" link.
  - If focus was not on a cart control (for example, while typing in the inquiry form), nothing is moved.
- **Two related fixes in the same file:** Clear cart now moves focus to the "Browse cakes" link (the Clear button is hidden once the cart is empty), and typing a quantity then pressing Tab no longer drops focus (the quantity update waits one tick with `setTimeout(..., 0)` so Tab can finish moving focus first).
- **Not changed:** `cart.html`, `cart-store.js` and all CSS. No other member's files were touched.
- Tested with the keyboard in a browser (Enter and Space on + and −, Remove on the first, middle, last and only row, typed quantities, Clear cart, and typing in the form while the cart changes), plus the full cart test from Phase 6. No JavaScript errors.

**2026-11-21: Phase 7: QA and `docs/stacey.md`**
- Only this file changed. I did not edit Home, About or Gallery (they are Kate's). Problems go to her as GitHub Issues (below).
- Screenshots were **not** made: the task needs the live Vercel URL at 375 and 1200 px for all 8 pages, and the AI can't open it. The steps are in "Screenshots to take".
- QA of `index.html`, `about.html` and `gallery.html` ran in a real browser on the latest project files, at 375 and 1200 px. Details are in "QA of Home, About and Gallery".
- Added the sections "Inquiry message (for the demo)", "Screenshots to take" and "QA of Home, About and Gallery".

**2026-11-21: Phase 6: `cart.html` + `js/cart.js` (new file) + cart styles**
- `cart.html` (inside `<main>` only, header, footer and the shared scripts are untouched): `<h1>Your Cart</h1>`, the hidden `.cart-empty` box with links to Cakes and the Builder, then `.cart-full` holding `ul.cart-list`, `p.cart-total`, the note "All prices are samples until confirmed by Crazy Cake Lady.", the Clear cart button, the inquiry form (name, event date, event time, optional notes, each with a `<label>` and an error `<p>`) and the hidden `.inquiry-result`. Added `<script src="js/cart.js" defer>` after `nav.js`.
- The form reuses Danielle's `.form-field` and `.field-error` classes, so I did not touch her Forms section.
- `js/cart.js` (one IIFE):
  - `render()` redraws everything from `CartStore.getItems()` and runs again on every `cart:change`. Rows are built with `createElement` and `textContent`, never `innerHTML`.
  - Each row has a picture with alt text, the name, the details and the price ("Price on inquiry", "FREE" for freebies, or price x quantity). Normal items get − and + buttons and a number input labeled "Quantity for ..." (1 to 20). Freebies have no quantity controls. Every row has a Remove button.
  - The total uses `Intl.NumberFormat("en-PH", ...)` and adds "+ 1 item priced on inquiry" when some prices are `null`. This number counts cart rows, not quantities.
  - With an empty cart, the list, total and form are hidden and `.cart-empty` shows.
  - Clear cart asks `confirm(...)` first, then calls `CartStore.clear()`.
  - The form checks the name, the date (not in the past, compared as `YYYY-MM-DD` text built from the **local** date) and the time. All wrong fields show their error at once and focus goes to the first one.
  - A valid form builds the inquiry text in a read-only textarea. Copy message uses `navigator.clipboard.writeText`; if that is missing or fails, the text is selected and the page says "Press Ctrl+C to copy". Open Messenger and Open order form are links with `target="_blank" rel="noopener"`.
  - The page says: "Nothing is sent from this website. Paste this message in Messenger or the order form to send it yourself." Nothing else says a message was sent or an order was placed.
- `css/components.css` (my section only): added `.cart-list`, `.cart-item`, `.cart-item img`, `.cart-info`, `.cart-actions`, `.cart-total`, `.clear-cart` and `.inquiry-result .btn`, using only A5 tokens. Danielle's Forms section and Kate's Gallery section are unchanged.
- Two small choices beyond the task text: the old inquiry message is hidden again when the cart changes (so it never lists items that are no longer in the cart), and the quantity box also accepts typing (0 becomes 1, 99 becomes 20, both through `updateQty`).
- Tested at 375 and 1200 px with the real header, footer and the other pages' scripts: a cart with catalog, inquiry, custom and freebie items, +, − and typed quantities (0 and 99), Remove, Clear, the empty state, reload, the empty form errors, a past date, today's date, the message text, the two links, no HTML injection through `details`, no sideways scrolling, and the header count on the Cakes page. No JavaScript errors.

**2026-11-21: Phase 3, step 3: `js/cart-store.js` (new file)**
- Follows the A7 contract: `localStorage` key `ccl-cart`, global `CartStore`, one IIFE.
- Has: `getItems`, `addItem`, `updateQty`, `removeItem`, `clear`, `total`.
- `addDesign` was left out of this first version on purpose. It belongs to Phase 5 (added below).
- Every change goes through one `write()` function: save, update every `.cart-count`, fire `cart:change`.
- Arrays are never changed in place (`[...items, newItem]`, `map`, `filter`).
- Also listens to the `storage` event so other open tabs stay in sync.

**2026-11-21: Phase 5: `addDesign(state, price)` in `js/cart-store.js`**
- Added `addDesign` (and `nameOf`, a small helper) to `cart-store.js` and to `window.CartStore`. `addDesign` was left out of the first version on purpose because it needs `builder-data.js`.
- `details` is built from the names in `builder-data.js`, for example `Round · 2 tiers · 2 kg · Chocolate · Blush · 3 decorations · Message: Happy 7th!`, with `· Notes: …` added when there are notes. It says "1 tier" and "1 decoration" for a single one, and shows the raw hex code if a color isn't in `COLORS`.
- `image`: `window.BuilderTools.toImage(state, 160, "image/jpeg")` if Shanti's tool exists, otherwise `images/custom-cake.webp`.
- It then calls `addItem` with `type: "custom"`, name "Custom cake design", quantity 1. Custom items are never merged, so two designs stay two items, even identical ones.
- The save is inside `try/catch`. If the browser storage is full, it shows an `alert` with a friendly message and returns `false` (it returns `true` when saved), so Jehna can choose to show her own message.
- Tested with a fake browser and a real one: the exact example line, two designs as two items with their own thumbnails, `toImage` called with `(state, 160, "image/jpeg")`, totals and header count, and a really full localStorage (alert shown, cart unchanged). The 15 earlier cart checks still pass.
- Still to do together with Jehna: her "Add to cart" button must call `CartStore.addDesign(Builder.getState(), Builder.getPrice())`. Her page must load `builder-data.js` before it. `images/custom-cake.webp` now exists as a labeled placeholder (2026-11-22).

**2026-11-21: Phase 3: `cakes.html` + `js/filter.js`**
- `cakes.html`: h1, intro, filter group (All, Birthday, Wedding, Christening, Custom), `aria-live` status, and 11 cards from `docs/offerings.md`, plus the hidden "No cakes in this category yet." message. Every card has `data-price=""` and the text "Price on inquiry". Added the `filter.js` script tag.
- `js/filter.js` (one IIFE, about 44 lines of code): filter buttons set `aria-pressed` and hide cards with `card.hidden`; the status says "Showing N cakes"; the empty message shows at 0; `?category=wedding` works on page load; "Add to cart" calls `CartStore.addItem` and says "Added … to your cart" in the status.
- `css/components.css` (my section): added `.filter-buttons` (a wrapping row, the pressed button is filled orange) and a blush background on `.card img` so a missing photo still looks tidy.
- Small deviations from the task's markup: the filter buttons also have `class="btn btn-secondary"` so they reuse my button styles, and an unknown `?category=` shows all cakes instead of an empty page.
- Image paths are `images/cakes/birthday-blueberry-rectangular.webp`, etc. They hold the real cake photos from the studio's Facebook posts (added 2026-11-23, see the change log). The team has permission to use these cake photos (confirmed by Stacey, 2026-11-23). Each file is 800 x 600 and under 200 KB.
- Tested at 375, 768 and 1200 px with a local server: all five filters, `?category=wedding` (also capital letters and nonsense), the empty message, keyboard Enter on a filter button, adding the same cake twice (one row, quantity 2), and the header count on the Cakes, Freebies and Contact pages and after a reload. No horizontal scrolling and no JavaScript errors.

**2026-11-21: Phase 1: `docs/offerings.md` (new file)**
- 11 cakes from the Facebook posts I chose: 3 Birthday, 3 Wedding, 2 Christening, 3 Custom (within the 8–12 target). Every one has a category, a plain name, a description, the post link and a price status.
- All prices are "Price on inquiry" (my choice). On the Cakes page these cards will use `data-price=""`.
- Descriptions only use what I saw in the posts. Wording was shortened to one sentence per cake, and typos fixed (Tatooine, Millennium, homestead).
- Added a "Questions for the owner" list for Danielle (sizes, real fillings, builder options, photo permission for these 11 posts, themed cakes). It only asks what her 11/10 message didn't already cover.
- Notes: my text file said 12 cakes but listed 11. Cake 10's link has no `/p/`, so it needs checking. Cakes 9 to 11 show characters owned by other companies.

**2026-11-21: Phase 4: `js/builder-data.js` (new file)**
- Starts with the required `SAMPLE DATA` comment. Plain global constants, no functions.
- `SHAPES` (2), `WEIGHTS` (3), `FILLINGS` (5, descriptions say `TODO Kate`), `COLORS` (8, including White and Chocolate), `DECORATIONS` (8, matching Kate's SVG names) and `PRICES`.
- Sample prices are round numbers: base 1 kg ₱800 / 2 kg ₱1,500 / 3 kg ₱2,200, extra tier ₱500, square ₱100, some fillings +₱100, decorations ₱0–80. They need to be agreed with Jehna.
- Example with the A7 formula: square, 2 tiers, 2 kg, Ube, Flower = 1500 + 500 + 100 + 100 + 40 = ₱2,240.
- The builder page must show "Sample price" on screen (Jehna's page). This file only has the comment.

**2026-11-21: Phase 2: Buttons, cards, badges (`css/components.css`)**
- Added my section at the top of the file, starting with `/* === Buttons, cards, badges (Stacey) === */`. Danielle's Forms section is untouched.
- Added `.btn`, `.btn-primary`, `.btn-secondary`, `.btn:disabled`, `.card`, `.card img`, `.card-body`, `.badge`, `.badge-sample` and `.price`, using only A5 tokens.
- Two small extras beyond the task text: `.badge` resets to the body font (it sits inside `.price`), and `.card-body .btn` has a top margin so wrapped buttons don't touch.
- Tested on a temporary page (deleted afterwards): buttons are 46 px tall, card photos are 4:3, the keyboard focus outline still shows, and nothing scrolls sideways at 375 or 1200 px.

## Cart storage (for the demo)

The cart is a list saved in the browser's `localStorage` under the key `ccl-cart`. `localStorage` can only keep text, so `JSON.stringify` turns the list into text when saving, and `JSON.parse` turns it back into a list when reading. If the saved text is broken, `read()` catches the error and uses an empty list instead of crashing.

```
localStorage["ccl-cart"] = [
  { id: "c-1730600000000-ab12", type: "catalog", name: "Floral Birthday Cake",
    price: 1200, qty: 2, image: "images/cakes/floral.webp", details: "birthday" },
  { id: "c-1730600005000-9xk2", type: "catalog", name: "Wedding Cake",
    price: null, qty: 1, ... }          // null = "Price on inquiry"
]
```

- **Danielle's freebies:** `freebies.js` calls `getItems`, `removeItem` and `addItem` with `type: "freebie"`, price 0 and quantity 1. Freebies never merge, so each pastry gets its own cart row.
- **Designs:** `addDesign(state, price)` turns Jehna's builder state into a readable line using the names from `builder-data.js`, then saves it as a `custom` item that is never merged.
- **Adding:** the same catalog cake only raises its `qty` (maximum 20). Other items get a new unique `id`.
- **Total:** adds up `price * qty` and skips items where `price` is `null`.
- **Why `write()`:** one place saves, updates the header count and fires `cart:change`, so other pages (like the Cart page) can redraw themselves.

## Cakes page (for the demo)

Each card carries its own facts in `data-*` attributes (category, name, price). `filter.js` never keeps a separate list: it reads the cards that are already in the page. Clicking a filter button hides every card whose `data-category` doesn't match by setting `card.hidden`, then updates the status line, which has `aria-live="polite"` so screen readers announce the count. "Add to cart" reads the same `data-*` values and sends them to `CartStore.addItem`. Because `data-price` is empty, the price is saved as `null`, which the cart shows as "Price on inquiry".

## Cart page (for the demo)

`cart.js` never keeps its own copy of the cart. `render()` reads `CartStore.getItems()` and draws every row again, and it runs on every `cart:change` event, so any change (a + button, Remove, another tab) updates the page. The **total** is `CartStore.total()`, which adds up `price * qty` and skips items with `price: null`, formatted as pesos with `Intl.NumberFormat`. The **inquiry message** is built line by line from the cart items plus the name, date and time, then shown in a text box. The website does **not** send it, because it is a static site with no backend (project rule A2). The customer copies it and sends it from Messenger or the order form.

## Inquiry message (for the demo)

`buildMessage()` in `cart.js` starts with a greeting line, adds one line per cart item, then the event date and time, the name, and the notes (only if there are any). Example:

```
Hi Crazy Cake Lady! I'd like to inquire about:
- 1 × Floral Cake (birthday) – Sample price ₱1,200
- 1 × Wedding Cake (wedding) – Price on inquiry
- 1 × Custom cake design (Round · 2 tiers · 2 kg · Chocolate · Blush · 3 decorations · Message: Happy 7th!) – Sample price ₱1,800
- 1 × Free pastry: Cookie
Event: 2026-12-20, 3:00 PM
Name: Ana
Notes: No nuts please
```

**Why the site doesn't send it:** the project is a static site with no backend, so there is nowhere to send a message to, and rule A2 says forms must never claim "message sent" or "order placed". The page says so, and gives the customer a Copy button plus links to Messenger and the order form, so the customer sends it themselves.

## Screenshots to take

Still to do by me, from the **live Vercel URL** (Chrome DevTools, device toolbar, then the ⋮ menu, then "Capture full size screenshot"). Save as `docs/screenshots/<page>-mobile.png` (375 px) and `<page>-desktop.png` (1200 px), for `index`, `about`, `cakes`, `builder` (with a decorated cake), `freebies`, `gallery`, `cart` (with items in it) and `contact`.

## QA of Home, About and Gallery

Checked in a browser at 375 and 1200 px.

**Works:**
- Every local link, image and `#anchor` on the three pages exists. No broken images (all 81 files in `images/` are under 200 KB).
- Every image has an `alt` (empty only on the decoration photos and on the lightbox image before it opens). One `h1` per page.
- No sideways scrolling at 375 or 1200 px. No JavaScript errors on any of the three pages.
- Gallery lightbox: opens with Enter, the arrow keys move between photos (and wrap around), Esc and the × button close it, and focus returns to the photo that was opened. The style filter works and the lightbox only goes through the filtered photos.
- Home: the occasion tabs switch panels, and "See birthday / wedding / christening cakes" open `cakes.html?category=...` with the right filter pressed and the right count (3, 3 and 2).

**Issues to report to Kate (GitHub Issues):**
1. **Prices on About aren't labeled.** About shows cake starting prices (₱6,000 to ₱60,000), delivery prices and a ₱600 sketch fee, with no "Sample price" or "Price on inquiry" label. These aren't in the verified facts (A3), and the owner hasn't replied yet (`docs/owner-info.md` says "waiting for reply"). If they come from the studio's October 2025 price guide, add the source link to `docs/credits.md` and label them. Also, the Cakes page says "Price on inquiry" for every cake, so the two pages disagree.
2. **Other business facts have no source on file.** The About page says Sofia and Paul, "Since 2019", pickup from 1:00 PM to 5:00 PM and the cake flavors. Its HTML comment says "sources are in docs/credits.md", but `docs/credits.md` only lists the freebie icons. Please add the Facebook post links.
3. **Photo permission isn't recorded.** The permission for the **cake** photos is now confirmed (2026-11-23). The Home and Gallery photos still need checking. The comments in `index.html` and `gallery.html` say "photos used with permission, see docs/credits.md", but `docs/credits.md` has no photo entry and the owner hasn't answered the photo question yet. Please confirm permission, or label the photos "Sample photo" and credit the studio until she does.

## Problems and solutions

- *Focus jumped to the top after +, − or Remove:* the page redraws every row, which removes the focused button. `putFocusBack()` in `cart.js` focuses the same position again (see the 2026-11-22 entry).
- *The date check could be a day off:* `toISOString()` gives the UTC date, which is wrong for the Philippines in the morning. `cart.js` builds today's date from `getFullYear()`, `getMonth()` and `getDate()` instead.
- *An old message could list items that were removed:* `render()` hides the message box on every cart change, so the person has to make it again.
- *Copying can fail* (no clipboard permission, or the page opened from a file): the text is selected and the page says "Press Ctrl+C to copy".
- *A wrong `?category=` in the link (like `?category=cake`)* would have hidden every cake. `filter.js` checks that a button with that filter exists and shows all cakes if not.
- *Missing photos:* the `images/cakes/` folder didn't exist (no photo permission), so the cards showed broken images. I gave `.card img` a blush background, added labeled placeholder drawings with the exact file names (2026-11-22), and then replaced them with the real photos (2026-11-23), so no HTML paths had to change.
- *Tall cakes didn't fit the 4:3 card:* a plain crop cut off the tops and bases of most cakes, so they are shown whole on a blurred copy of the photo (see the 2026-11-23 entry).
- *Badge looked too heavy inside the price:* `.badge` is placed inside `.price`, so it inherited the bold heading font. I set the badge's own font so it stays small and readable.
- *Quantity typed as empty or 0 in the number box:* `updateQty` turns it into 1 (and never above 20), so the cart can't show a broken number.

## AI assistance

(Nov 23, 2026)
- I saved the 11 photos from the Facebook posts and asked AI to convert them to 800 x 600 `.webp` under 200 KB, fit the tall cakes without cutting them off, and write the alt texts. I checked the result on the Cakes page myself.

(Nov 22, 2026)
- AI drew the placeholder cake pictures (`images/cakes/*.webp` and `images/custom-cake.webp`) with a small Python script. They are generic labeled illustrations, not photos of the bakery's cakes, and they stay until the owner permits the real photos.
- A teammate reported that keyboard focus jumps to the top of the cart page after +, − or Remove. Asked AI to fix it in `cart.js` only. Kept it, and checked it myself with the Tab key.

(Nov 21, 2026)
- Asked AI to do Phase 7: check Home, About and Gallery in a browser and update this file. Kept all of it. AI could not open the live site, so the screenshots, and checking that the About facts match the Facebook posts, are still mine to do.
- Asked AI to write `cart.html`, `js/cart.js` and the cart styles (Phase 6) in simple beginner-style code with few lines, and to test them in a browser. Kept all of it. I still need to check the real photos' alt text and try the Copy button on the live site.
- Asked AI to check my progress against `tasks/stacey.md`. It listed which files and tasks were missing.
- Asked AI to write `js/cart-store.js` (Phase 3, step 3) in simple beginner-style JavaScript with few lines and comments, following A7.
- Asked AI to write the Buttons, cards, badges section of `components.css` (Phase 2), keeping it short and beginner-style. Kept all of it, plus the two small extras listed in the change log.
- Asked AI to add `addDesign()` to `js/cart-store.js` (Phase 5) in simple beginner-style code and to test it. Kept all of it. Still to test with Jehna's real builder button.
- Asked AI to write `cakes.html` and `js/filter.js` (Phase 3) from `docs/offerings.md`, in simple beginner-style code, and to test them in a browser. Kept all of it. The card text, alt texts and planned image file names come from my offerings list, so I need to check the alt texts against the real photos.
- Asked AI to write `docs/offerings.md` (Phase 1) from my own list of 11 cakes, links and descriptions. Kept all 11 cakes, the links and my "Price on inquiry" choice. AI shortened and fixed the wording, and wrote the owner questions. AI could not open the Facebook posts, so I need to check the links and descriptions against them.
- Asked AI to write `js/builder-data.js` (Phase 4) with short beginner-style code. Kept all of it. The filling names, color list and sample prices are placeholders I still need to agree with Jehna.
- Kept all of `cart-store.js`. AI also tested it with a fake browser (15 checks: merge, clamp, total, broken data, tab sync). I still need to test it in a real browser.
