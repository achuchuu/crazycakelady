# Kate: Phase Tasks, Crazy Cake Lady

> **How to use:** paste this whole file into your AI assistant, then say which phase and step you're on (see A10). Part A is the project rules everyone shares. Part B is your own step-by-step work.

## Your role: Business content, Home, About, Gallery, documentation
You write the business profile, choose and prepare images, build the **Home**, **About** and **Gallery** pages (with the lightbox), make the builder's decoration artwork and option text, and put together the final documentation.

**Files you own:** `index.html` (content), `about.html` (content), `gallery.html` (content), `js/lightbox.js`, the "Gallery and lightbox" section of `css/components.css`, `images/` (except cake photos Stacey adds), `images/decorations/*.svg`, `docs/business-profile.md`, `docs/design-decisions.md`, `docs/credits.md`, `docs/builder-copy.md`, and the final documentation.
**Demo topics you must explain:** the business profile and why the business needs a website, the design choices (colors, fonts, layout), and the gallery lightbox (open/close, arrow keys, focus).
**Others depend on you for:** images (everyone), filling and decoration text plus decoration SVGs (Jehna and Stacey), and collecting everyone's documentation.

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

### Phase 1: Planning (business profile, the preliminary submission)
1. **Write `docs/business-profile.md`** using PRD §3–5:
   - Business name, category, description (the quoted tagline), location, online presence (Facebook with follower count **and the date you checked**, plus the Google Form).
   - What's not public yet (phone, hours, prices).
   - "Why the business would benefit from a website" (a short paragraph).
   - Target audience (customers, owner) and website objectives.
2. **Collect the verified facts.** Screenshot the Facebook page header and About section as evidence (save in `docs/evidence/`, dated). Note what kinds of cakes appear in their posts (describe them; **don't download their photos** until Danielle gets permission).
3. **Never write** "since 20XX", "award-winning", "best in Iloilo", reviews or prices unless the owner confirms them.

**Done when:**
- [ ] `docs/business-profile.md` is complete and every claim in it can be traced to a source

### Phase 2: Foundation (fonts, palette, images)
1. **Fonts and palette.** Confirm the A5 choices with Shanti, then write `docs/design-decisions.md`:
   - **Why Cormorant Garamond** (elegant, matches the "fine art" studio feel) and **Inter** (easy to read on phones).
   - **The palette:** cream and blush (soft, bakery), orange (from their Facebook page), chocolate text (warm, high contrast).
   - **Contrast check:** use the WebAIM Contrast Checker and record the ratios (text on cream, white on `--color-accent-strong`).
   - **The layout idea** (cards, generous spacing, a neutral builder backdrop).
2. **Images:**
   - Use owner photos only with permission. Otherwise use your own photos or AI-generated placeholders, with captions that say "AI placeholder" or "Sample photo".
   - Convert them to WebP with **Squoosh** (squoosh.app): hero max 1600 px wide, cards 800 px, gallery thumbs 400 px. Each file should be **under 200 KB**.
   - Names are lowercase-with-dashes, e.g. `images/hero-cake.webp`, `images/gallery/blush-tier-cake.webp`.
3. **Start `docs/credits.md`:** a table with file, source, license, and creator or AI tool. Add the Google Fonts (SIL Open Font License).

**Done when:**
- [ ] The images are in `images/`, each under 200 KB, and each one is listed in `docs/credits.md`

### Phase 3: Home and About (required pages)
Use the shells Shanti made. Don't change the header or footer.

1. **`index.html` sections** (each a `<section>` with a heading):
   - **Hero:**
     - `<h1>Design the cake you imagine</h1>` and the tagline (A3).
     - Two buttons: `<a class="btn btn-primary" href="builder.html">Design Your Cake</a>` and `<a class="btn btn-secondary" href="cakes.html">See Cakes</a>`.
     - A hero image with `width`, `height` and `fetchpriority="high"`. **Not** lazy, because it's at the top.
   - **What we offer:** 3 cards (Custom cakes, Celebration cakes, Freebies demo) that link to builder, cakes and freebies. Don't claim anything that isn't verified.
   - **Featured cakes:** 3 cards linking to `cakes.html?category=birthday` / `wedding` / `christening`. Prices say "Sample" or are left out.
   - **How it works:** an `<ol>` with 3 steps: **Design** (use the builder), **Review** (check your cart), **Inquire** (send the message through Messenger or the order form yourself).
   - **Closing banner:** a link to Contact and the Facebook page.
2. **`about.html`:**
   - `<h1>About Crazy Cake Lady</h1>`.
   - **Story:** use the tagline as a quote, and describe the "fine art cake studio" approach as *their stated approach*, with no made-up history.
   - **What makes them different:** three short points built from their own words: thoughtfully designed, delicately made, inspired by you.
   - **Location and service area:** Iloilo City, with a map link. **Don't** claim delivery unless the owner confirms it.
   - **Find them online:** Facebook and Reels links, with the follower count and the date it was checked.
   - Photos are labeled if they're placeholders.
3. **Responsive check:** 375, 768 and 1200 px with no horizontal scroll, and images resize. Every image below the hero has `loading="lazy"`.

**Done when:**
- [ ] Home and About are merged and live, every link works, and no unverified claims remain

### Phase 4: Builder text
1. **In `js/builder-data.js`** (Stacey's file; edit **only** the `name` and `description` text):
   - Replace every "TODO Kate" in `FILLINGS` with a short description (max 80 characters, e.g. "Rich dark chocolate ganache between moist layers").
   - Give the colors friendly names (Blush, Cream, Sage, Lavender…).
   - If the owner hasn't confirmed the flavors, ask Jehna to show "(sample menu)" on the filling step.
2. **Write `docs/builder-copy.md`** for Jehna: a title plus one helper sentence for each of the 6 steps (e.g. "Step 4 · Decorations: Tap a decoration to add it, then use the arrows to move it."), the empty and error messages, and the button labels.

### Phase 5: Decoration artwork
Make **original SVG files** in `images/decorations/`:
`candle.svg`, `star-topper.svg`, `heart-topper.svg`, `strawberry.svg`, `sprinkles.svg`, `flower.svg`, `macaron.svg`, `happy-birthday-topper.svg`.

Rules for every file:
- Use `viewBox="0 0 100 100"`, and draw it **standing upright with its base at the bottom center**, because Jehna places decorations by their bottom edge.
- Use simple flat shapes with colors from the palette, and keep each file under 5 KB.
- Draw them in code (an AI can help write simple SVG paths), Inkscape or Figma (free). Open each file in the browser to check it.
- Tell Stacey the final file names so `DECORATIONS` matches, and add them to `docs/credits.md`.

**Done when:**
- [ ] All 8 SVGs show correctly in Jehna's decoration step

### Phase 6: Gallery and lightbox
1. **`gallery.html`:**
   - `<h1>Gallery</h1>` and an intro (say the photos are samples or placeholders if they are).
   - `<ul class="gallery-grid">` with 9–12 items, each `<li><figure><button class="gallery-item" type="button" data-full="images/gallery/x.webp" data-caption="Caption"><img src="images/gallery/x-thumb.webp" alt="Describe the cake" width="400" height="400" loading="lazy"></button><figcaption>Caption</figcaption></figure></li>`.
   - Optional: a link to their Reels on Facebook.
   - **Grid and lightbox CSS** go in your own `/* === Gallery and lightbox (Kate) === */` section of `css/components.css`:
     - Grid: `grid-template-columns: repeat(auto-fill, minmax(160px, 1fr))`, with square images (`aspect-ratio: 1; object-fit: cover`).
     - Lightbox: `.lightbox::backdrop` dark and semi-transparent, the image `max-height: 80vh`, and the buttons at least 44 px.
   - The lightbox markup at the end of `<main>`:
     ```html
     <dialog class="lightbox" aria-label="Photo viewer">
       <button class="lightbox-close" type="button" aria-label="Close">×</button>
       <img class="lightbox-img" src="" alt="">
       <p class="lightbox-caption"></p>
       <p class="lightbox-counter"></p>
       <button class="lightbox-prev" type="button" aria-label="Previous photo">‹</button>
       <button class="lightbox-next" type="button" aria-label="Next photo">›</button>
     </dialog>
     ```
2. **`js/lightbox.js`** (one IIFE):
   - `const items = [...document.querySelectorAll(".gallery-item")]; let current = 0; let lastTrigger = null;`
   - `show(index)`: wrap around with `(index + items.length) % items.length`. Set the image `src` from `data-full`, the `alt` from the thumbnail's `alt`, the caption, and the counter "3 of 12". Preload the next image with `new Image().src = ...`.
   - Clicking an item: `lastTrigger = button; show(i); dialog.showModal();`
   - Prev and next buttons. `keydown` on the dialog: ArrowLeft and ArrowRight navigate. Esc closes natively with `<dialog>`.
   - Clicking the dark backdrop closes it (`if (e.target === dialog) dialog.close();`).
   - On the dialog's `close` event: `lastTrigger.focus()`, so keyboard users don't lose their place.

**Done when:**
- [ ] The lightbox opens, navigates with the buttons and arrow keys, closes with Esc, the X button or a backdrop click, and focus returns to the photo

### Phase 7: Documentation and QA
1. **Compile the final documentation** (`docs/final-documentation.md`, then export it to PDF if the instructor wants a file), following PRD §14:
   1. Business profile, 2. Website rationale, 3. Target audience, 4. Design decisions (palette, typography, layout), 5. Site structure (the 8 pages + a sitemap), 6. JavaScript features (one part per member, copied from `docs/<name>.md`), 7. Technologies used, 8. Testing (Danielle's `docs/qa-checklist.md`), 9. Deployment (Shanti's steps + the live URL), 10. References and acknowledgments (`docs/credits.md`, fonts, **everyone's AI-assistance logs**), 11. Screenshots (Stacey's `docs/screenshots/`).
   - Set a deadline for everyone's `docs/<name>.md` at least 3 days before submission.
2. **QA the Builder** (you didn't build it):
   - Try every option in every step. The price changes as expected (check one result by hand using the formula in `builder-data.js`).
   - Decorations, message, undo, duplicate, save/load and export all work.
   - Try it at 375 px and with only the keyboard.
   - Report bugs as GitHub Issues to Jehna (builder) or Shanti (tools).
3. Write `docs/kate.md`: the business research, design decisions, Home/About/Gallery, how the lightbox works, the problems you hit and how you solved them, and your AI-assistance log.

**Example prompt:** "Using Part A, do Phase 6 step 2: write js/lightbox.js with a native <dialog>. Explain how focus goes back to the photo when it closes, in simple words for my demo."
