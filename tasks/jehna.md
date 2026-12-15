# Jehna: Phase Tasks, Crazy Cake Lady

> **How to use:** paste this whole file into your AI assistant, then say which phase and step you're on (see A10). Part A is the project rules everyone shares. Part B is your own step-by-step work.

## Your role: 3D Cake Builder (the main feature)
You build `builder.html`: a cake made with **CSS 3D transforms** (no Three.js, no libraries) that customers can rotate and zoom, with 6 steps of options and a live price.

**Files you own:** `builder.html` (page content), `css/builder.css`, `js/builder.js`.
**Demo topics you must explain:** how the CSS 3D cake is built (faces, `rotateY`, `translateZ`, `preserve-3d`), drag/wheel/pinch rotation and zoom, the state object and `render()`, and the live price.
**You depend on:** Stacey for `js/builder-data.js` (options + sample prices) and `CartStore.addDesign`; Kate for option text and decoration SVGs; Shanti for undo/save/export (`js/builder-tools.js`).
**Others depend on you for:** the `Builder` global and the `builder:change` event (A7). Keep that contract exactly as written.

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
**Goal:** a layout plan, and proof that a CSS 3D cylinder can rotate.

1. **Sketch the layout** (paper is fine; save a photo as `docs/builder-sketch.jpg`):
   - **Desktop (≥ 1200 px):** preview on the left (about 60%), step panel on the right (about 40%).
   - **Mobile:** preview on top, steps below.
   - A **summary strip** under the preview: Shape · Weight · Filling · Color · Price.
   - **6 steps:** 1 Size & shape, 2 Filling, 3 Color, 4 Decorations, 5 Message, 6 Notes & add to cart. Show step tabs plus Back/Next buttons.
2. **Prototype a 3D cylinder** in `prototype/cylinder.html` (delete it before the final deploy):
   - Scene: `.scene { perspective: 900px; }`. Cake: `.cake { position: relative; transform-style: preserve-3d; transform: rotateX(var(--tilt)) rotateY(var(--spin)); }`.
   - A cylinder is **N flat faces arranged in a ring**. With `const FACES = 24; const R = 120;`, each face width is `2 * R * Math.tan(Math.PI / FACES) + 1` (the +1 px hides gaps).
   - Face `i`: `transform: rotateY(${i * 360 / FACES}deg) translateZ(${R}px)`, positioned absolutely at the center.
   - Top: a circle `div` (`border-radius: 50%`, size `2R`) with `transform: rotateX(90deg) translateZ(${HEIGHT / 2}px)`.
   - Drag: on `pointerdown`, call `scene.setPointerCapture(e.pointerId)` and save `e.clientX`. On `pointermove`, add `dx * 0.4` to the spin and set `cake.style.setProperty("--spin", spin + "deg")`. Add `touch-action: none` on the scene so dragging works on phones.

**Done when:**
- [ ] The prototype cylinder looks round and turns smoothly when dragged with a mouse and on a phone

### Phase 2: Foundation (round cake)
**Goal:** a real round cake inside `builder.html`, styled by `css/builder.css`.

1. Use the `builder.html` shell Shanti created (don't change the header or footer). Link `css/builder.css`. Scripts, all with `defer`, in this order: `cart-store.js`, `nav.js`, `builder-data.js`, `builder.js`, `builder-tools.js`.
2. **`css/builder.css`:**
   - `.builder`: CSS grid with 1 column, changing to `3fr 2fr` at ≥ 1200 px.
   - `.cake-scene`: `aspect-ratio: 1`, a neutral backdrop (a soft light gray-cream gradient, so cake colors stand out), `perspective: 900px`, `touch-action: none`, `cursor: grab`.
   - `.cake`: `preserve-3d`, `transform: rotateX(var(--tilt, -20deg)) rotateY(var(--spin, 30deg)) scale(var(--zoom, 1))`. Also set `--frosting`, which every face uses as `background: var(--frosting)`.
   - `.tier`, `.tier-face`, `.tier-top` and `.plate` (a flat gray-white disk under the cake).
3. **In `js/builder.js`, write `buildRoundTier(radius, height)`.** It returns a `.tier` element with N faces plus a top. For simple lighting, give each face `filter: brightness(${0.8 + 0.2 * Math.cos(angleInRadians)})` so the sides look shaded.

**Done when:**
- [ ] A single round tier with a plate shows on `builder.html` and rotates when dragged

### Phase 3: Square shape and tiers
1. **`buildSquareTier(size, height)`:** 4 faces of width `size`, each `rotateY(i * 90deg) translateZ(size / 2)`, plus a square top.
2. **Tiers 1–3:** use radius factors `const TIER_SCALE = [1, 0.75, 0.55];`. Stack each tier higher with `translateY(-<total height of tiers below>px)`. Decorations and the message will attach to the **top face of the highest tier**.
3. **`render()` rule:** rebuild the cake's DOM only when `shape` or `tiers` changes. For a color change, just update the `--frosting` CSS variable (fast). Use `const FACES = window.innerWidth < 768 ? 16 : 24;` for phone performance.

**Done when:**
- [ ] Round and square shapes work with 1, 2 and 3 tiers, with no visible gaps while rotating

### Phase 4: Builder MVP
**Goal:** steps 1–3 work, the view can be rotated and zoomed in every way, and the price is live.

1. **Page layout in `builder.html`:**
   - **Preview column:** `.cake-scene` (`tabindex="0"`, `aria-label="Cake preview. Use arrow keys to rotate."`); view buttons for Rotate left, Rotate right, Tilt up, Tilt down, Zoom in, Zoom out and Reset view (each a `<button>` with a clear label); the summary strip as a `<dl>`; and `<p class="builder-price" aria-live="polite">`.
   - **Steps column:** step tabs (`<button>`s), 6 `<section class="step-panel">` elements (only the active one visible; use the `hidden` attribute), and Back/Next buttons.
   - **Shanti's tool elements** (she adds the behavior): `#undo-btn`, `#duplicate-btn`, `#export-btn`, `#save-name` with a `<label>`, `#save-btn`, `#saved-list`, `#tools-status` (`aria-live="polite"`), plus a note: "Keyboard shortcuts: Ctrl+Z undo, Ctrl+D duplicate".
2. **State and render** (follow A7 exactly):
   - One IIFE with `const DEFAULT_STATE = { shape: "round", tiers: 1, weight: "1kg", filling: FILLINGS[0].id, color: COLORS[0].hex, decorations: [], selectedId: null, message: "", notes: "" };`.
   - `setState(next, opts = {})`: set `state = next`, call `render()`, then `document.dispatchEvent(new CustomEvent("builder:change", { detail: { state: copy(state), fromHistory: !!opts.fromHistory } }))`.
   - **Never change `state` in place.** Always build a new object: `setState({ ...state, color: hex })`.
   - `render()` calls `renderCake()`, `renderSummary()`, `renderPrice()` and `renderControls()` (marks the selected options as checked).
   - At the end, expose the API: `window.Builder = { getState: () => copy(state), setState, getPrice: () => getPrice(state) };`, where `copy = s => JSON.parse(JSON.stringify(s))`.
3. **Steps 1–3**, generated from the `builder-data.js` globals (don't hard-code options):
   - **Step 1:** `<fieldset>` + `<legend>` with radio inputs for shape (`SHAPES`), tiers (1–3) and weight (`WEIGHTS`). Style the radio labels as cards.
   - **Step 2:** filling cards: radio inputs whose label shows the name, the description, and "Included" or "+₱X".
   - **Step 3:** color swatches: radio inputs whose label shows the color **and its name** (color alone isn't accessible).
   - On `change`, call `setState({ ...state, [key]: value })`.
4. **View controls.** Keep a separate `view = { spin: 30, tilt: -20, zoom: 1 }`. It is **not** part of the state, so view changes aren't saved or undone.
   - **Drag:** pointer events as in the prototype. Tilt is clamped from -60 to 0.
   - **Wheel:** `scene.addEventListener("wheel", fn, { passive: false })`, then `preventDefault()` and change the zoom, clamped between `MIN_ZOOM = 0.6` and `MAX_ZOOM = 1.6`.
   - **Pinch:** track active pointers in a `Map`. When there are 2, zoom by the ratio of the new to the old distance between them.
   - **Buttons:** `ROTATE_STEP = 15` degrees. **Keyboard:** arrow keys on the focused scene rotate and tilt.
5. **Price.** `getPrice(state)` follows the formula Stacey writes in `builder-data.js` (base price for the weight + extra tiers + square extra + filling extra + decorations). Format it with `new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", maximumFractionDigits: 0 })`. Always show it as **"Sample price: ₱1,500"**.

**Done when:**
- [ ] Every option in steps 1–3 updates the cake, the summary and the price right away
- [ ] Rotate and zoom work with mouse drag, wheel, two-finger pinch on a phone, buttons, and arrow keys
- [ ] The layout stacks without horizontal scroll at 375 px

### Phase 5: Builder complete
1. **Step 4, decorations:**
   - Show a palette of `<button>`s from `DECORATIONS` (Kate's SVG image, name and sample price). Clicking one adds `{ id: "d" + Date.now(), type, x: 50, y: 50 }` and selects it. Use `const MAX_DECORATIONS = 20;`.
   - Render each decoration as a `<button class="decoration" aria-label="Candle" aria-pressed>` inside the **top face**, positioned with `left: x%; top: y%`.
   - The top face lies flat, so stand each decoration upright with `transform: translate(-50%, -100%) rotateX(-90deg); transform-origin: bottom center;`.
   - Clicking a decoration selects it. Call `e.stopPropagation()` so it doesn't start a cake drag.
   - **Selected-decoration controls:** Move up/down/left/right buttons (`MOVE_STEP = 5`, in %) and a Remove button. Keep decorations on the cake: square = clamp x/y to 5–95; round = keep the distance from the center (50, 50) at 40 or less.
   - Dragging decorations directly is optional. **The buttons are required** (accessibility).
2. **Step 5, message:**
   - `<input maxlength="30">` with a label and a live "12 / 30" counter.
   - Show the message on a small "plaque" lying on the top face. Set it with `textContent`, **never** `innerHTML` (user text).
3. **Step 6, notes and add to cart:**
   - `<textarea maxlength="300">` for notes, plus a summary of all choices.
   - **Add to cart** button: `CartStore.addDesign(Builder.getState(), Builder.getPrice())` (Stacey writes this function). Then show "Added to cart" with a link to `cart.html`.

**Done when:**
- [ ] Decorations can be added, selected, moved with buttons, removed, and they stay on the cake
- [ ] The message shows on the cake, and the 30-character limit works
- [ ] Add to cart puts the design into the cart with a thumbnail

### Phase 6: Polish
1. **Lazy-load the scene.** Build the cake inside an `IntersectionObserver` callback (or right after the page loads) so the page shows quickly.
2. **Edge cases:**
   - Switching square to round moves decorations back inside the circle.
   - Changing the tiers keeps the decorations.
   - Write `normalizeState(s)`: fill missing or invalid fields from `DEFAULT_STATE`, so a broken saved design can't crash the page (Shanti's Load calls `setState` with old data).
3. **Reduced motion.** No automatic spinning. Keep transitions short.
4. **Optional stretch:** a heart shape (two circles and a rotated square for the top). Only do this if everything else works.
5. Remove `prototype/`.

### Phase 7: QA and demo
1. **Demo plan in `docs/demo-plan.md`** (about 10 minutes, on the live URL):
   - Kate: business and Home/About
   - Shanti: navigation, responsive layout, deployment
   - Stacey: Cakes filter and cart
   - **You: the builder**, with Shanti covering undo, save and export
   - Danielle: freebies and contact validation
   - Everyone: challenges and future improvements

   For each part, list who speaks, the clicks to make, and the code file to open. Rehearse twice and time it. Keep a screen recording only as a backup.
2. **QA Contact and form validation** (you didn't build it):
   - Submit the empty form (an error summary and inline errors should show).
   - Try a bad email, a phone like `12345`, and a past date.
   - Do the whole form with only the keyboard. Make sure the success message **doesn't** say "sent". Repeat at 375 px.
   - Report bugs to Danielle as GitHub Issues.
3. Write `docs/jehna.md`: how the 3D cake works (include a small diagram of the faces in a ring), the state/render pattern, the problems you hit and how you solved them, and your AI-assistance log.

**Example prompt:** "Using Part A, do Phase 3 step 1 (buildSquareTier) in js/builder.js. Explain the rotateY/translateZ math simply so I can draw it on the board in the demo."
