# Stacey: Phase Tasks, Crazy Cake Lady

> **How to use:** paste this whole file into your AI assistant, then say which phase and step you're on (see A10). Part A is the project rules everyone shares. Part B is your own step-by-step work.

## Your role: Cakes page, cart, and builder data
You build the **Cakes** page with its category filter, the shared **cart storage** used by every page, the **Cart** page with the inquiry message, and the builder's option and sample-price data.

**Files you own:** `cakes.html` (content), `cart.html` (content), `js/filter.js`, `js/cart-store.js`, `js/cart.js`, `js/builder-data.js` (Kate edits only its names and descriptions), and the "Buttons, cards, badges" section of `css/components.css`.
**Demo topics you must explain:** the product filter, how the cart saves to localStorage, how the total is calculated, and how the inquiry message is built (and why the site doesn't send it).
**Others depend on you for:** `CartStore` (Jehna and Danielle call it, and every page loads it), `builder-data.js` (Jehna), and button/card styles (everyone).

## Part A: Project fundamentals (same in every member's file)

### A1. What we are building
A website for **Crazy Cake Lady**, a real "fine art cake studio" in Alta Tierra Village, Jaro, Iloilo City. It's a school final project (Web Design and Development). Customers can browse cakes, **design their own cake in a 3D Cake Builder**, pick freebies in a pastry-shop scene, collect everything in a cart, and send an inquiry to the bakery themselves.

Full spec: `PRD.md` in the repo. If this file and the PRD disagree, the PRD wins. Ask Shanti if something is unclear.

### A2. Hard rules (breaking these loses points)
1. **HTML5, CSS3 and vanilla JavaScript only.** No React/Vue/Angular, no Bootstrap/Tailwind, no jQuery, **no Three.js**, no npm packages, no CDN scripts. Google Fonts is allowed.
2. **Static site, no backend.** Nothing is sent or stored on a server. Forms must **never** say "message sent" or "order placed".
3. **No invented business facts.** Don't make up prices, hours, phone numbers, reviews, awards or menu items. Unconfirmed prices are labeled **"Sample price"** or **"Price on inquiry"**. Placeholder photos are labeled **"Sample photo"** or **"AI placeholder"**.
4. **Original work.** Don't copy layouts or art from tafalab.com, CakeNote or any template.
5. **Every member must be able to explain and change their own code live** in the demo. Code must be simple, readable and commented.
6. **AI use must be disclosed.** Keep a short log of what you asked AI and what you used (see A10).

### A3. Business facts we may use (verified from Facebook, 2026-11-03)
- Name: Crazy Cake Lady
- Tagline: "A fine art cake studio in Iloilo City. Thoughtfully designed, delicately made, inspired by you."
- Location: Alta Tierra Village, Jaro, Iloilo City 5000
- Facebook: https://www.facebook.com/crazycakeladyiloilo (about 5.1K followers as of Nov 2026)
- Order form (Google Form): https://forms.gle/98WqpED2pMQmi15fA
- Messenger link: https://m.me/crazycakeladyiloilo
- **Update 2026-11-22: we no longer wait for the owner's reply.** Use the prices and photos posted on the Crazy Cake Lady Facebook page, and credit them in `docs/credits.md`. Still don't invent facts that aren't posted anywhere (phone, email, opening hours): leave those out.

### A4. Folder and file structure (use these exact names, all lowercase)
```
index.html  about.html  cakes.html  builder.html
freebies.html  gallery.html  cart.html  contact.html
css/base.css          tokens, reset, typography (owner: Shanti)
css/layout.css        header, nav, footer, container, grid (owner: Shanti)
css/components.css    buttons, cards, badges (Stacey) + forms (Danielle) + gallery/lightbox (Kate), each in its own section
css/builder.css       3D builder (owner: Jehna)
css/freebies.css      pastry-shop scene (owner: Danielle)
js/cart-store.js      shared cart storage + header cart count (owner: Stacey) - loaded on EVERY page
js/nav.js             mobile menu, active link, back-to-top (owner: Shanti) - loaded on EVERY page
js/filter.js          Cakes filter (Stacey)
js/validation.js      Contact form (Danielle)
js/lightbox.js        Gallery lightbox (Kate)
js/builder-data.js    builder options + sample prices (Stacey creates; Kate writes names/descriptions)
js/builder.js         3D cake, options, price (Jehna)
js/builder-tools.js   undo, duplicate, save/load, PNG export (Shanti)
js/cart.js            Cart page (Stacey)
js/freebies.js        Freebies page (Danielle)
images/               lowercase-with-dashes.webp or .jpg, under 200 KB each
images/decorations/   builder decoration SVGs (Kate)
docs/                 documentation; each member writes docs/<name>.md
README.md
```
Vercel is **case-sensitive**: `Images/Cake.JPG` and `images/cake.jpg` are different files. Always use relative paths (`css/base.css`, never `/css/base.css` or `C:\...`).

### A5. Design tokens (defined in css/base.css; use the variables, never raw colors)
```css
:root {
  --color-cream: #FFF8F0;          /* page background */
  --color-blush: #F6E1DC;          /* soft section background */
  --color-accent: #E8833A;         /* brand orange: decoration, borders, icons */
  --color-accent-strong: #B85A17;  /* orange for buttons and links with text (passes contrast) */
  --color-text: #3B2418;           /* dark chocolate body text */
  --color-muted: #7A6458;          /* secondary text */
  --color-white: #FFFFFF;
  --color-error: #B3261E;
  --color-success: #2E7D32;

  --font-heading: "Cormorant Garamond", Georgia, serif;
  --font-body: "Inter", Arial, sans-serif;

  --space-1: 4px; --space-2: 8px; --space-3: 16px;
  --space-4: 24px; --space-5: 32px; --space-6: 48px;
  --radius: 16px; --radius-sm: 8px;
  --shadow: 0 4px 16px rgba(59, 36, 24, 0.10);
  --container: 1200px;
}
```
- **Mobile-first CSS.** Base styles are for phones (375 px). Add `@media (min-width: 768px)` for tablet and `@media (min-width: 1200px)` for desktop. No horizontal scrolling at any width.
- Only Shanti changes token values. Ask Shanti if you need a new token.
- Class names are lowercase-with-dashes and simple, e.g. `.cake-card`, `.filter-buttons`.

### A6. Page template (every page starts from this)
```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>PAGE NAME | Crazy Cake Lady</title>
  <meta name="description" content="ONE SENTENCE ABOUT THIS PAGE">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;700&family=Inter:wght@400;600&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="css/base.css">
  <link rel="stylesheet" href="css/layout.css">
  <link rel="stylesheet" href="css/components.css">
  <!-- page-specific CSS here, e.g. css/builder.css -->
</head>
<body>
  <a class="skip-link" href="#main">Skip to content</a>

  <header class="site-header">
    <a class="logo" href="index.html">Crazy Cake Lady</a>
    <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav">Menu</button>
    <nav id="site-nav" class="site-nav" aria-label="Main">
      <ul>
        <li><a href="index.html">Home</a></li>
        <li><a href="cakes.html">Cakes</a></li>
        <li><a href="builder.html" class="nav-cta">Design a Cake</a></li>
        <li><a href="freebies.html">Freebies</a></li>
        <li><a href="gallery.html">Gallery</a></li>
        <li><a href="about.html">About</a></li>
        <li><a href="contact.html">Contact</a></li>
        <li><a href="cart.html">Cart (<span class="cart-count">0</span>)</a></li>
      </ul>
    </nav>
  </header>

  <main id="main">
    <!-- page content: use <section>, <article>, <aside> with headings -->
  </main>

  <footer class="site-footer">
    <p>Crazy Cake Lady, Alta Tierra Village, Jaro, Iloilo City</p>
    <p><a href="https://www.facebook.com/crazycakeladyiloilo">Facebook</a> · <a href="https://forms.gle/98WqpED2pMQmi15fA">Order form</a></p>
    <p>Student project for Web Design and Development. Prices marked "Sample" are not final.</p>
  </footer>

  <button class="back-to-top" type="button" aria-label="Back to top" hidden>↑</button>

  <script src="js/cart-store.js" defer></script>
  <script src="js/nav.js" defer></script>
  <!-- page-specific JS here, also with defer -->
</body>
</html>
```
Don't change the header, footer or script order on your own. Ask Shanti, because all 8 pages must match.

### A7. Shared JavaScript contracts (so our files work together)
All scripts are plain `<script defer>` files, not modules, so pages also work when opened by double-click. Each file shares only the one global object named below.

**Cart (js/cart-store.js, owner Stacey).** localStorage key `ccl-cart`, value is a JSON array of items:
```js
{
  id: "c-1730600000000-ab12",   // unique string
  type: "catalog" | "custom" | "freebie",
  name: "Floral Birthday Cake",
  price: 1200,                  // number in pesos; 0 for freebies; null = "Price on inquiry"
  qty: 1,
  image: "images/cakes/floral.webp", // path, or small data URL for custom designs
  details: "Round · 2 tiers · Ube filling" // one-line spec shown in the cart
}
```
Global API: `CartStore.getItems()`, `CartStore.addItem(item)` (creates `id`, merges qty for the same catalog item), `CartStore.addDesign(state, price)` (adds a builder design with a thumbnail), `CartStore.updateQty(id, qty)`, `CartStore.removeItem(id)`, `CartStore.clear()`, `CartStore.total()`. Every change saves to localStorage, updates every `.cart-count` on the page, and fires `document.dispatchEvent(new CustomEvent("cart:change"))`.

**Builder (js/builder.js, owner Jehna).** One state object is the single source of truth:
```js
{
  shape: "round" | "square",
  tiers: 1 | 2 | 3,
  weight: "1kg" | "2kg" | "3kg",
  filling: "chocolate",          // id from FILLINGS in builder-data.js
  color: "#F6E1DC",              // frosting color
  decorations: [ { id: "d1", type: "candle", x: 50, y: 50 } ], // x/y = % on the top of the cake
  selectedId: null,              // currently selected decoration id
  message: "",                   // max 30 characters
  notes: ""                      // max 300 characters
}
```
Global API: `Builder.getState()` returns a copy. `Builder.setState(newState, { fromHistory })` replaces the state and re-renders. `Builder.getPrice()` returns a number. After every change, builder.js fires `document.dispatchEvent(new CustomEvent("builder:change", { detail: { state, fromHistory } }))`. `fromHistory` is `true` only when the change came from undo, so undo doesn't record itself.

**Builder tools (js/builder-tools.js, owner Shanti).** Global `BuilderTools.toImage(state, size)` returns a PNG data URL of a 2D drawing of the design (used for export and cart thumbnails).

**Builder data (js/builder-data.js, owner Stacey).** Globals `SHAPES`, `WEIGHTS`, `FILLINGS`, `COLORS`, `DECORATIONS` and `PRICES`. All prices in this file are **sample values** and must say so in a comment and on screen.

**localStorage keys:** `ccl-cart` (cart) and `ccl-saved-designs` (saved builder designs). Always wrap `JSON.parse` in `try/catch` and fall back to an empty array if the data is broken.

### A8. Accessibility checklist (applies to everything you build)
- Use semantic tags: `header`, `nav`, `main`, `section`, `article`, `aside`, `footer`, with one `h1` per page.
- Every image has meaningful `alt` text, or `alt=""` if it's only decoration.
- Every form field has a `<label>`.
- Every clickable thing is a real `<button>` or `<a>`, never a `div` with onclick.
- Keyboard focus is visible (`:focus-visible` outline). Never use `outline: none` without a replacement.
- Anything you can drag, you can also do with buttons.
- Text contrast is at least 4.5:1. Use `--color-accent-strong` for text on orange, not `--color-accent`.

### A9. Git workflow
1. Before you start: `git checkout main` then `git pull`.
2. Make a branch: `git checkout -b yourname/short-task`, e.g. `stacey/cakes-filter`.
3. Change **only your own files**. To change a shared file (base.css, layout.css, page header/footer, someone else's JS), ask its owner first.
4. Commit small steps: `git commit -m "feat: add cake filter buttons"` (types: feat, fix, style, docs, chore).
5. Push and open a Pull Request to `main`. Shanti reviews, merges and redeploys.
6. After merging, check your page on the live Vercel URL, not just on your laptop.

### A10. How to use this file with an AI assistant
Paste this **whole file** into the AI, then add a line like:
> "We are in Phase 3. Do step 3.2 only. Explain the code so I can present it."

Ask the AI to follow these rules:
- Follow Part A exactly: file names, class names, tokens, global objects and localStorage keys.
- Use no libraries or frameworks. Write plain HTML/CSS/JS with short comments explaining *why*.
- Do one step at a time. After each step, list the files changed, how to test them, and a 3–5 sentence explanation I can say in the demo.
- If a step needs a business fact we don't have, use a clearly labeled placeholder instead of inventing one.
- Don't edit files owned by other members. Instead, tell me what to ask them for.

Log your AI use in `docs/<yourname>.md` under "AI assistance": the date, what you asked, and what you kept or changed.

---

## Part B: Your phase tasks

### Phase 1: Planning
1. **Write `docs/offerings.md`:**
   - Categories: **Birthday, Wedding, Christening, Custom** (add others only if you see them on the Facebook page).
   - For each category, list 2–3 cakes **you actually see in their Facebook posts**. Use a plain descriptive name (e.g. "Floral buttercream birthday cake") and the post link as the source.
   - Aim for **8–12 cakes** in total.
2. **Sample prices.** Add a price column. Until Danielle gets real prices from the owner, every price is either a round placeholder number marked **"Sample price"**, or **"Price on inquiry"**.
3. Give Danielle your questions for the owner (real menu, prices, sizes).

**Done when:**
- [ ] `docs/offerings.md` lists 8–12 cakes with a category, description, source link and price status

### Phase 2: Foundation (components)
Write your section of `css/components.css`, starting with `/* === Buttons, cards, badges (Stacey) === */`. Use only A5 tokens.
- **`.btn`:** inline-flex, `min-height: 44px` (finger-sized), padding `var(--space-2) var(--space-4)`, `border-radius: 999px`, `font-weight: 600`, no underline, `cursor: pointer`.
- **`.btn-primary`:** `--color-accent-strong` background, white text. On hover, slightly darker (`filter: brightness(0.92)`).
- **`.btn-secondary`:** transparent, with a 2px `--color-accent-strong` border and text.
- **`.btn:disabled`:** `opacity: 0.5; cursor: not-allowed;`. Keep the global focus outline from base.css.
- **`.card`:** white background, `var(--radius)`, `var(--shadow)`, `overflow: hidden`. `.card img`: `aspect-ratio: 4 / 3; object-fit: cover; width: 100%`. `.card-body`: padding `var(--space-3)`.
- **`.badge`:** small pill with `--color-blush` background and `0.8rem` text. `.badge-sample` is the same with an orange border.
- **`.price`:** heading font, bold.

**Done when:**
- [ ] Buttons and cards look right on a test page at 375 and 1200 px, and the focus outline shows when tabbing

### Phase 3: Cakes page, filter and cart storage
1. **`cakes.html`** (inside `<main>`):
   - `<h1>Our Cakes</h1>` and a short intro.
   - Filter group: `<div class="filter-buttons" role="group" aria-label="Filter cakes by category">` with `<button type="button" data-filter="all" aria-pressed="true">All</button>`, then Birthday, Wedding, Christening, Custom (`data-filter` in lowercase).
   - `<p class="filter-status" aria-live="polite">Showing 10 cakes</p>`.
   - A `.grid` of cards, one per cake from `docs/offerings.md`:
     ```html
     <article class="card cake-card" data-category="birthday" data-name="Floral Birthday Cake" data-price="1200">
       <img src="images/cakes/floral-birthday.webp" alt="Round cake with pink buttercream flowers" width="800" height="600" loading="lazy">
       <div class="card-body">
         <h2>Floral Birthday Cake</h2>
         <p>Short description.</p>
         <p class="price">₱1,200 <span class="badge badge-sample">Sample price</span></p>
         <a class="btn btn-secondary" href="builder.html">Customize in builder</a>
         <button class="btn btn-primary add-to-cart" type="button">Add to cart</button>
       </div>
     </article>
     ```
     For "Price on inquiry", leave `data-price=""` and show the text "Price on inquiry".
   - `<p class="filter-empty" hidden>No cakes in this category yet.</p>`
2. **`js/filter.js`** (this is the Cakes page script, one IIFE):
   - On a filter button click: set `aria-pressed="true"` on it and `"false"` on the others. Set `card.hidden = !(filter === "all" || card.dataset.category === filter)`. Update the status ("Showing 3 cakes"), and show `.filter-empty` when the count is 0.
   - On page load, read `new URLSearchParams(location.search).get("category")` and apply it, so Kate's Home page can link to `cakes.html?category=wedding`.
   - **Add to cart** buttons: call `CartStore.addItem({ type: "catalog", name, price, qty: 1, image, details: category })` with values from the card's `data-*`. `data-price=""` becomes `null`. Then say "Added Floral Birthday Cake to your cart" in the status region.
3. **`js/cart-store.js`** (shared, loaded on every page; follow A7 exactly):
   - IIFE, then `window.CartStore = { getItems, addItem, addDesign, updateQty, removeItem, clear, total };`.
   - `const KEY = "ccl-cart"; const MAX_QTY = 20;`
   - `read()`: `try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }`. Also check that the result is an array.
   - `write(items)`: save, update every `.cart-count` with the total quantity, then `document.dispatchEvent(new CustomEvent("cart:change"))`.
   - **Don't change arrays in place.** Build new ones: `[...items, newItem]`, `items.map(...)`, `items.filter(...)`.
   - `addItem(item)`: for a `catalog` item with the same name, increase `qty` (max `MAX_QTY`). Otherwise add it with `id: "c-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6)`.
   - `updateQty(id, qty)`: clamp to 1–`MAX_QTY`. `removeItem(id)`. `clear()`.
   - `total()`: the sum of `price * qty` for items where `price` is a number.
   - When the script loads, update `.cart-count`. Also listen to `window` `"storage"` events so other open tabs stay in sync.

**Done when:**
- [ ] Every filter button works, and `?category=wedding` works
- [ ] Add to cart increases the header count on every page, and the count survives a reload

### Phase 4: Builder data
Create **`js/builder-data.js`** (plain global constants, loaded before `builder.js`). Start with this comment: `// SAMPLE DATA: prices and menu are placeholders until Crazy Cake Lady confirms them.`
```js
const SHAPES = [ { id: "round", name: "Round" }, { id: "square", name: "Square" } ];
const WEIGHTS = [ { id: "1kg", name: "1 kg" }, { id: "2kg", name: "2 kg" }, { id: "3kg", name: "3 kg" } ];
const FILLINGS = [ { id: "chocolate", name: "Chocolate", description: "TODO Kate", extra: 0 } /* 4–6 items */ ];
const COLORS = [ { name: "Blush", hex: "#F6E1DC" } /* 8 colors, include white and chocolate */ ];
const DECORATIONS = [
  { type: "candle", name: "Candle", image: "images/decorations/candle.svg", emoji: "🕯️", price: 0 }
  /* match Kate's SVG files: star-topper, heart-topper, strawberry, sprinkles, flower, macaron, happy-birthday-topper */
];
const PRICES = { base: { "1kg": 0, "2kg": 0, "3kg": 0 }, extraTier: 0, square: 0 };
// Price formula (used by Jehna's getPrice):
// base[weight] + (tiers - 1) * extraTier + (shape === "square" ? square : 0)
//   + filling.extra + sum of decoration prices
```
Fill in round sample numbers and agree on them with Jehna. Kate will replace the `TODO Kate` text with real names and descriptions.

**Done when:**
- [ ] Jehna's builder loads all its options from this file, and the price changes when options change

### Phase 5: Builder add to cart
Add **`addDesign(state, price)`** to `js/cart-store.js`. Jehna's "Add to cart" button calls it.
- `details`: a readable line built from `builder-data.js` names, e.g. `"Round · 2 tiers · 2 kg · Chocolate · Blush · 3 decorations · Message: Happy 7th!"`. Include the notes if there are any.
- `image`: if `window.BuilderTools` exists, use `BuilderTools.toImage(state, 160, "image/jpeg")` (a small thumbnail, so localStorage doesn't fill up). Otherwise use `"images/custom-cake.webp"`.
- Then call `addItem({ type: "custom", name: "Custom cake design", price, qty: 1, image, details })`. Custom designs are never merged.
- Wrap the save in `try/catch`. If storage is full, `alert` a friendly message.

**Done when:**
- [ ] Two different designs show up as two separate cart items, each with its thumbnail and spec

### Phase 6: Cart page
1. **`cart.html`:**
   - `<h1>Your Cart</h1>` and `<ul class="cart-list">`.
   - The total area: `<p class="cart-total">`, a note "All prices are samples until confirmed by Crazy Cake Lady.", and a Clear cart button.
   - An empty state, `<div class="cart-empty" hidden>`, with links to Cakes and the Builder.
   - An inquiry form with name, event date, event time and optional notes, all with labels and error `<p>`s. Reuse Danielle's form classes.
   - An inquiry result area (hidden until the form is valid).
2. **`js/cart.js`:**
   - **`render()`** builds each item with `document.createElement` and `textContent` (not `innerHTML`, since details include user text):
     - Thumbnail `img` with alt text, name, details.
     - Price, "Price on inquiry" or **"FREE"** for freebies.
     - Quantity: − and + buttons with a number input (`min=1 max=20`, labeled "Quantity for X"). Freebies stay at qty 1 with no controls.
     - A Remove button.
   - Re-render on `cart:change`.
   - **Total:** format with `Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", maximumFractionDigits: 0 })`. If some items are "Price on inquiry", add "+ 2 items priced on inquiry".
   - **Empty state:** when there are no items, hide the list, total and form, and show `.cart-empty`.
   - **Clear cart:** `if (confirm("Remove everything from your cart?")) CartStore.clear();`
   - **Inquiry:** validate name (required), date (required, not in the past; compare `YYYY-MM-DD` strings built from the **local** date, because `toISOString()` is UTC and can be a day off in the Philippines) and time (required). Then build the text:
     ```
     Hi Crazy Cake Lady! I'd like to inquire about:
     - 1 × Custom cake design (Round · 2 tiers · ...) – Sample price ₱1,800
     - 3 × Free pastry: Cookie
     Event: 2026-12-20, 3:00 PM
     Name: Ana
     Notes: ...
     ```
   - Show it in a read-only `<textarea>`, with buttons:
     - **Copy message:** `navigator.clipboard.writeText(text)`. If that fails, select the textarea and show "Press Ctrl+C to copy".
     - **Open Messenger:** a link to `https://m.me/crazycakeladyiloilo`.
     - **Open order form:** a link to `https://forms.gle/98WqpED2pMQmi15fA`. Both links use `target="_blank" rel="noopener"`.
   - Show the line: **"Nothing is sent from this website. Paste this message in Messenger or the order form to send it yourself."**

**Done when:**
- [ ] Quantity, remove, total, clear and the empty state all work, and everything survives a reload
- [ ] The inquiry text includes every item, and nothing on the page says "sent" or "ordered"

### Phase 7: QA and screenshots
1. **Screenshots** of all 8 pages at **375 px (mobile)** and **1200 px (desktop)** from the **live URL**. In Chrome DevTools, use the device toolbar, then the ⋮ menu, then "Capture full size screenshot". Include the builder with a decorated cake. Save as `docs/screenshots/<page>-mobile.png` and `<page>-desktop.png`.
2. **QA Home, About and Gallery** (you didn't build them):
   - Every link and button works, and images load.
   - Alt text is present, nothing overflows at 375 px, and no facts are invented.
   - The lightbox opens and closes, the arrow keys work, Esc closes it, and focus returns to the photo.
   - Report bugs to Kate as GitHub Issues.
3. Write `docs/stacey.md`: the filter, cart storage (with a sketch of the data shape), the inquiry message, the problems you hit and how you solved them, and your AI-assistance log.

**Example prompt:** "Using Part A, do Phase 3 step 3: write js/cart-store.js exactly to the A7 contract, with no in-place array changes. Then explain localStorage and JSON.parse/stringify in 4 sentences for my demo."
