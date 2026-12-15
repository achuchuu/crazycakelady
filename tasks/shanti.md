# Shanti: Phase Tasks, Crazy Cake Lady

> **How to use:** paste this whole file into your AI assistant, then say which phase and step you're on (see A10). Part A is the project rules everyone shares. Part B is your own step-by-step work.

## Your role: Team lead, foundation, builder tools, deployment
You set up the repo and Vercel, build the shared look (CSS tokens, header, nav, footer), review and merge everyone's pull requests, build the builder's **undo, duplicate, save/load and PNG export**, and do the final deploy.

**Files you own:** `css/base.css`, `css/layout.css`, `js/nav.js`, `js/builder-tools.js`, `README.md`, the shared header/footer in all 8 pages, and the empty page shells.
**Demo topics you must explain:** navigation and mobile menu, active-page highlight, back-to-top, builder undo/save/export, and how we deployed to Vercel.
**Others depend on you for:** page shells (Phase 2) and merging their pull requests. **You depend on** Jehna for `Builder` (A7) and Stacey for `CartStore`.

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
**Goal:** everyone can push code, and a live URL exists from day one.

1. **Repo structure.** The repo `crazycakelady` already exists on `main`. Create the folders `css/`, `js/`, `images/`, `docs/` (put an empty `.gitkeep` file in each so Git tracks them). Add a `.gitignore` with `.DS_Store`, `Thumbs.db` and `.vscode/`.
2. **Access.** On GitHub, go to Settings > Collaborators and add Jehna, Stacey, Danielle, Kate and the instructor.
3. **Vercel.** On vercel.com, import the GitHub repo. Framework Preset: **Other**. Build command: empty. Output directory: empty (root). Deploy with a placeholder `index.html` that says "Coming soon". Post the live URL in the group chat and put it in `README.md`.
4. **Team rules.** Share Part A of this file with everyone. Everyone works on branches and opens pull requests (A9).

**Done when:**
- [ ] The live Vercel URL opens in a private window
- [ ] All 4 members and the instructor have repo access

### Phase 2: Foundation
**Goal:** shared styles and all 8 page shells exist, so nobody invents their own header.

1. **`css/base.css`**
   - The `:root` tokens from A5, exactly as written.
   - A small reset: `*, *::before, *::after { box-sizing: border-box; }`, `body` margin 0, `img { max-width: 100%; display: block; height: auto; }`.
   - `body`: `font-family: var(--font-body)`, `color: var(--color-text)`, `background: var(--color-cream)`, `line-height: 1.6`.
   - `h1–h3`: `font-family: var(--font-heading)`. Use a type scale with `clamp()`, e.g. `h1 { font-size: clamp(2rem, 5vw, 3.5rem); }`.
   - Links use `var(--color-accent-strong)`.
   - Focus: `:focus-visible { outline: 3px solid var(--color-accent-strong); outline-offset: 2px; }`.
   - `.skip-link`: hidden off-screen, visible on focus. Add a `.visually-hidden` utility class.
   - `@media (prefers-reduced-motion: reduce)` turns off transitions and smooth scrolling.
2. **`css/layout.css`**
   - `.container`: `max-width: var(--container)`, centered, side padding `var(--space-3)`.
   - `.site-header`: sticky top, cream background, shadow. Logo on the left.
   - **Mobile (< 1200 px):** `.nav-toggle` is visible, and `.site-nav` is hidden until it gets the class `is-open`, then shows as a vertical list. **Desktop (≥ 1200 px):** hide `.nav-toggle` and show the links in a row. 8 links need the room, so collapse until 1200 px.
   - `a[aria-current="page"]`: underline or accent color. `.nav-cta`: pill button style (orange-strong background, white text).
   - `.site-footer`: blush background, centered text.
   - Helpers: `.section { padding-block: var(--space-6); }` and `.grid { display: grid; gap: var(--space-4); }` with 1 column, then 2 at 768 px, then 3 at 1200 px.
   - `.back-to-top`: fixed bottom-right, round, at least 44 × 44 px.
3. **Page shells.** Create all 8 HTML files from the A6 template with the right `<title>`, a `<meta name="description">` and one `<h1>`. Owners fill in the content later. This keeps the header identical everywhere.
4. **`js/nav.js`** (one IIFE, no globals):
   - **Toggle:** clicking `.nav-toggle` toggles `is-open` on `#site-nav` and flips `aria-expanded` between `"true"` and `"false"`. Close on Escape (return focus to the toggle), close when a link is clicked, and close when the window grows to ≥ 1200 px.
   - **Active link:** `const current = location.pathname.split("/").pop() || "index.html";`. Compare with each link's `href`, also matching without `.html` because Vercel may serve `/about`. Set `aria-current="page"` on the match.
   - **Back to top:** `const SHOW_AFTER_PX = 600;`. On scroll, set `button.hidden = window.scrollY < SHOW_AFTER_PX`. On click, `window.scrollTo({ top: 0, behavior: "smooth" })` (use `"auto"` if the user prefers reduced motion).
   - Note: `js/cart-store.js` won't exist until Stacey adds it. The 404 for it is harmless until then.
5. **Test and deploy.** In Chrome DevTools, use the device toolbar (Ctrl+Shift+M) to check 375, 768 and 1200 px: no horizontal scroll, menu opens and closes, keyboard Tab shows focus. Merge and check the live URL.

**Done when:**
- [ ] All 8 pages load on the live URL with the same header and footer
- [ ] The mobile menu works with mouse, touch and keyboard
- [ ] The current page is highlighted
- [ ] Back-to-top appears after scrolling

### Phase 3: Required pages (review and merge)
**Goal:** Kate, Stacey and Danielle's pages get merged cleanly and stay consistent.

1. Review every pull request with this checklist before merging:
   - Header, footer and script order are unchanged from A6
   - Colors and spacing use tokens (A5), not raw hex values
   - Paths are relative, filenames are lowercase
   - No libraries, CDNs or frameworks
   - Images have `alt`, `width` and `height`
   - No invented prices or facts (A2, A3)
   - No `console.log` left in the code
2. Merge, then **redeploy and open the live URL** after each merge.
3. Write `README.md`: project description, live URL, team members and what each owns, how to run locally (open `index.html`, or use the VS Code "Live Server" extension), folder structure, and credits (linking to `docs/credits.md`).

**Done when:**
- [ ] Home, About, Cakes and Contact are live and look like one site
- [ ] README is complete

### Phase 4: Builder MVP (set up the contract with Jehna)
**Goal:** `builder.js` (Jehna) and `builder-tools.js` (you) can talk to each other before either is finished.

1. Sit with Jehna and confirm the **Builder** contract in A7: the state shape, `Builder.getState()`, `Builder.setState(next, { fromHistory })`, and the `builder:change` event with `detail: { state, fromHistory }`.
2. Agree on the element IDs Jehna will put in `builder.html` for your tools: `#undo-btn`, `#duplicate-btn`, `#export-btn`, `#save-name` (text input with a label), `#save-btn`, `#saved-list` (a `<ul>`), and `#tools-status` (a `<p aria-live="polite">`).
3. Check that the script order on `builder.html` is `cart-store.js`, `nav.js`, `builder-data.js`, `builder.js`, `builder-tools.js`, all with `defer`.
4. Create `js/builder-tools.js` as an IIFE that listens for `builder:change` and does nothing yet. This proves the connection works.

**Done when:**
- [ ] Changing an option in the builder fires `builder:change`, and your listener receives it (check with a temporary breakpoint, not `console.log`)

### Phase 5: Builder complete (your builder tools)
**Goal:** undo, duplicate, save/load and export all work, with mouse and keyboard.

1. **Undo (Ctrl+Z / Cmd+Z and `#undo-btn`)**
   - `const MAX_HISTORY = 50;` and `let history = [JSON.stringify(Builder.getState())];`
   - On `builder:change`: if `detail.fromHistory` is false, push `JSON.stringify(detail.state)` and drop the oldest entry when over the limit.
   - Undo: if `history.length > 1`, pop the current entry and call `Builder.setState(JSON.parse(history[history.length - 1]), { fromHistory: true })`.
   - Keyboard: listen to `keydown` on `document`. If `(e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z"`, call `preventDefault()` and undo. **Skip this when the focus is in an `input` or `textarea`**, so normal text undo still works.
   - Disable `#undo-btn` when there is nothing to undo.
2. **Duplicate (Ctrl+D and `#duplicate-btn`)**
   - Works on the selected decoration (`state.selectedId`). Copy it with a new id (`"d" + Date.now()`) and move it +5 on x and y, clamped to 0–100.
   - Build a **new** state object; don't change the old one: `{ ...state, decorations: [...state.decorations, copy], selectedId: copy.id }`.
   - Ctrl+D normally bookmarks the page, so call `preventDefault()`. Disable the button when nothing is selected.
3. **Save and load (localStorage key `ccl-saved-designs`)**
   - Saved item: `{ id, name, savedAt: new Date().toISOString(), state }`. Use `const MAX_SAVED = 10;`.
   - Save: the name is required (show an error in `#tools-status` if it's empty). Wrap `localStorage.setItem` in `try/catch` and show a friendly message if storage is full.
   - Render `#saved-list`: each saved design gets its name, date, a **Load** button and a **Delete** button. Build the list with `textContent`, never `innerHTML`, because names are typed by users.
   - Load calls `Builder.setState(saved.state)`, so the change is recorded and can be undone.
4. **`BuilderTools.toImage(state, size = 600, type = "image/png")`**, a 2D drawing on a `<canvas>`:
   - Cream background and a plate ellipse at the bottom.
   - Tiers from the bottom up. The bottom tier is 70% of the canvas width, and each tier above is 75% of the one below. **Round:** a rectangle plus an ellipse on top. **Square:** a rectangle plus a thin parallelogram on top. Fill with `state.color` and add a slightly darker outline.
   - Draw `state.message` centered on the top tier with `ctx.fillText` (max width = tier width).
   - Draw each decoration as its `emoji` from `DECORATIONS` (Stacey adds this field), placed on the top tier using x/y %.
   - Return `canvas.toDataURL(type, 0.85)`. Stacey uses `toImage(state, 160, "image/jpeg")` for small cart thumbnails.
5. **Export (`#export-btn`).** Create an `<a>` with `download="crazy-cake-design.png"` and `href = BuilderTools.toImage(Builder.getState())`, then call `.click()`. The button label should be honest: "Download picture (2D preview)".
6. Ask Jehna to show a small "Keyboard shortcuts: Ctrl+Z undo, Ctrl+D duplicate" note on the builder page.

**Done when:**
- [ ] Undo steps back through color, shape and decoration changes, and typing in the message box still uses normal text undo
- [ ] Ctrl+D duplicates the selected decoration and doesn't open the bookmark dialog
- [ ] Save, reload the page, Load works, and Delete works
- [ ] The downloaded PNG shows the right tiers, color, message and decorations

### Phase 6: Extras (support)
1. Ask each member what's behind schedule and pair with them.
2. Run **Lighthouse** in Chrome DevTools (Lighthouse tab, Mobile) on every page. Aim for Accessibility and Best Practices ≥ 90. Fix shared problems (header, fonts, contrast) yourself and send page problems to the page owner.
3. Open the Console on every page and make sure there are **zero errors**.
4. Keep merging and redeploying.

### Phase 7: QA and deploy
1. **Final deploy.** Merge everything, wait for Vercel, open the URL in a **private window**, and click every link on every page.
2. **Path check.** Run `git ls-files` and look for uppercase letters or spaces in filenames. Search the code for `/css`, `/js`, `C:\` and `localhost`.
3. **Cleanup.** Remove unused files, prototypes and `.gitkeep` files in folders that now have content. Make sure there are no secrets or personal files in the repo.
4. **QA Cart and Freebies** (you didn't build them):
   - Add a catalog cake, a custom design and freebies; change quantities; remove items; reload (the cart should persist); empty the cart (empty state shows).
   - Try to claim more than the freebie limit. Do the whole thing with only the keyboard. Repeat at 375 px.
   - Report bugs as GitHub Issues to Stacey or Danielle.
5. Tag the final version: `git tag v1.0` then `git push --tags`.
6. Write `docs/shanti.md`: what you built (foundation, nav, builder tools, deployment steps), the problems you hit and how you solved them, and your AI-assistance log.

**Done when:**
- [ ] Live URL passes the PRD §13 checklist (with Danielle)
- [ ] Your documentation section is in `docs/shanti.md`

**Example prompt:** "Using Part A, do Phase 5 step 1 (undo) in js/builder-tools.js. Keep it under 60 lines with comments, and explain how the history array works so I can present it."
