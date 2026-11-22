# Danielle: Phase Tasks, Crazy Cake Lady

> **How to use:** paste this whole file into your AI assistant, then say which phase and step you're on (see A10). Part A is the project rules everyone shares. Part B is your own step-by-step work.

## Your role: Owner contact, Contact page and validation, Freebies page, final QA checklist
You talk to the bakery owner and the instructor, build the **Contact** page with full form validation (a required course feature), build the interactive **Freebies** pastry-shop page, and run the final quality checklist.

**Files you own:** `contact.html` (content), `freebies.html` (content), `js/validation.js`, `js/freebies.js`, `css/freebies.css`, the "Forms" section of `css/components.css`, and `docs/owner-info.md`.
**Demo topics you must explain:** form validation (the rules, inline errors, the error summary, why the success message doesn't say "sent"), and the freebies pick limit and claim-to-cart.
**Others depend on you for:** owner answers (prices, hours, photo permission) and form styles (Stacey's cart form reuses them).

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
- Operating hours: 9:00 AM to 5:00 PM
- Phone: +639613292717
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
1. **Message the owner** on Facebook Messenger (https://m.me/crazycakeladyiloilo). Be polite and short. Say it's a student project and ask:
   - Phone and/or email for customers, and opening hours.
   - Cake categories, sizes and starting prices (or permission to show "Price on inquiry").
   - Fillings and flavors they offer.
   - Whether they run a freebie promo, and its rules (what, how many, when).
   - Permission to use their photos and Reels with credit.
   - Their preferred order channel: the Google Form or Messenger?
2. **Record every answer** in `docs/owner-info.md` with the date. If there's no reply after 5 days, follow up once. If there's still no reply, we only use the public facts in A3 and keep the samples labeled.
3. **Ask the instructor:** Is Three.js allowed (we plan to use none)? Are 8 pages fine? Record the answers in the same file.
4. Share the answers with the group. Stacey needs prices, Kate needs photo permission, Jehna needs fillings.

**Done when:**
- [ ] The messages are sent, and `docs/owner-info.md` exists (even if it says "waiting for reply")

### Phase 2: Foundation (form styles)
Write your section of `css/components.css`, starting with `/* === Forms (Danielle) === */`. Use only A5 tokens.
- **`.form-field`:** label above the input, `gap: var(--space-1)`, `margin-bottom: var(--space-3)`.
- **Inputs, selects and textareas:** `width: 100%`, `min-height: 44px`, padding `var(--space-2)`, a 1px `--color-muted` border, `var(--radius-sm)`, `font: inherit`. Keep the focus outline.
- **`fieldset`** for radio and checkbox groups, with a `legend`. Options line up in a row at ≥ 768 px.
- **`.hint`:** small muted text.
- **`.field-error`:** `--color-error` color, small text.
- **`[aria-invalid="true"]`:** a 2px `--color-error` border.
- **`.error-summary`:** error-colored border and a light background, with a list of links to the fields.
- **`.form-success`:** success-colored border, cream background.

**Done when:**
- [ ] A sample form looks right at 375 px and 1200 px, and the error state is visible without relying on color alone (the text says what's wrong)

### Phase 3: Contact page and validation (a required feature)
1. **`contact.html`:**
   - `<h1>Contact & Inquiries</h1>`.
   - **Contact info section:**
     - Address (A3).
     - Facebook, Messenger and the Google Form link.
     - Map link: `https://www.google.com/maps/search/?api=1&query=Alta+Tierra+Village+Jaro+Iloilo+City`.
     - Phone and hours: show "To be confirmed" until the owner answers.
   - **Form** `<form id="inquiry-form" novalidate>` with an empty `<div class="error-summary" tabindex="-1" hidden>` at the top. Fields (every one has a `<label>`, an `id`, and a `<p class="field-error" id="<id>-error" hidden>`; link each input with `aria-describedby="<id>-error"`):
     - First name, Last name (`autocomplete="given-name"` / `"family-name"`)
     - Email (`type="email"`, `autocomplete="email"`)
     - Phone (`type="tel"`, hint "e.g. 0917 123 4567")
     - Preferred date (`type="date"`), Preferred time (`type="time"`)
     - Occasion: radio buttons in a fieldset: Birthday, Wedding, Christening, Anniversary, Other
     - Cake type: `<select>` with an empty first option "Choose…", then Birthday, Wedding, Christening, Custom, "My own design from the builder"
     - Add-ons: checkboxes for Candles, Cake topper, Message on cake, labeled "(ask about availability)"
     - Message: `<textarea>`
     - Reference photo: `type="file" accept="image/*"`, optional
     - **No password field.**
2. **`js/validation.js`** (one IIFE):
   - A `rules` object with one function per field. Each returns an error message, or `""` if the value is fine:
     - **First and last name:** required; `/^[A-Za-zÀ-ÿñÑ' -]{2,50}$/`, so Filipino names with ñ pass.
     - **Email:** required; `/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/`.
     - **Phone:** remove spaces and dashes first, then match `/^(09|\+639)\d{9}$/`. Error: "Enter a PH mobile number like 0917 123 4567".
     - **Date:** required and **not in the past**. Build today's date as a local `YYYY-MM-DD` string (`getFullYear`, `getMonth() + 1`, `getDate`, padded). Don't use `toISOString()`, because it's UTC and wrong before 8 AM in the Philippines. Compare it with the input's value as text.
     - **Time:** required.
     - **Occasion:** one radio checked. **Cake type:** not `""`.
     - **Message:** required, 10–1000 characters.
     - **Photo:** optional. If a file is chosen, it must be an image (`file.type.startsWith("image/")`) and ≤ 5 MB (`const MAX_PHOTO_BYTES = 5 * 1024 * 1024;`).
   - `showError(field, msg)` / `clearError(field)` set the error text, the `hidden` attribute and `aria-invalid`.
   - **When to validate:** on `blur` for each field, and again on `input` once the field has shown an error (so the error clears as soon as it's fixed).
   - **On submit:** `preventDefault()` and validate everything.
     - **If there are errors:** fill `.error-summary` with "Please fix 3 problems:" and a list of links (`href="#email"`), un-hide it, then `.focus()` it.
     - **If it's valid:** hide the form and show `.form-success`:
       - "Thank you, Ana! Your details are complete."
       - **"Demo — this page does not send or store your message."**
       - A read-only summary text of what they entered.
       - Buttons: Copy summary, Open Messenger, Open order form, Start over.
     - **Never write "sent", "submitted" or "received".**
   - Build all user text with `textContent`, not `innerHTML`.
3. **Test cases** (write them in `docs/danielle.md` with pass/fail):
   - Empty submit: summary plus all errors.
   - Bad email `ana@`, phone `12345`, yesterday's date, a 3-character message, an 8 MB photo, a `.pdf` file.
   - All valid: the success state shows.
   - Keyboard only: Tab to every field, Space toggles radios and checkboxes, Enter submits.

**Done when:**
- [ ] Every test case passes on the live URL, on a phone and on a desktop

### Phase 4: Test the builder on devices
1. Open the live builder on a **real phone** and in Chrome DevTools at 375 and 768 px.
2. Check:
   - Drag rotates the cake, and pinch zooms.
   - The page doesn't scroll while you drag the cake.
   - The options are big enough to tap, and nothing overflows.
   - The price updates.
3. Report each bug as a GitHub Issue to Jehna with: title, steps, expected result, actual result, device and browser, and a screenshot.

### Phase 5: Keyboard test the builder
Use only the keyboard (no mouse):
- Tab reaches every step, option, view button, decoration button, the message, notes, and the save/undo/export tools.
- Focus is always visible, and you never get stuck (no keyboard trap).
- Arrow keys on the preview rotate the cake.
- You can add, move and remove a decoration with buttons only.
- Ctrl+Z and Ctrl+D work, and Ctrl+Z inside the message box undoes text normally.

Report problems to Jehna (builder) or Shanti (tools). Optional: try the free NVDA screen reader on one step.

### Phase 6: Freebies page
**Remember:** the freebie rules are placeholders until the owner confirms them.

1. **`freebies.html`:**
   - A **notice banner at the top:** "Demonstration only: this is not an active promotion. Freebie rules will be confirmed by Crazy Cake Lady."
   - `<h1>Pick Your Freebies</h1>`.
   - **The scene (your own art):**
     - **Display case:** a `<ul class="pastry-case">` of shelves. Each pastry is a `<button class="pastry" aria-pressed="false">` with a picture and a tag "FREE".
     - **Freebie box:** a `<section class="freebie-box" aria-label="Your freebie box">` showing the picked items, each with a Remove button.
     - **Register:** a display with **"₱0.00 FREE"** and `<p aria-live="polite">2 of 3 picked</p>`.
   - A **Claim** button, and a `<dialog class="claim-dialog">` confirmation card with the claimed items plus "Go to cart" and "Keep browsing" buttons.
2. **Art:** draw the pastries yourself as simple SVGs or CSS shapes (cookie, cupcake, macaron, brownie, croissant, ensaymada), or use AI placeholders labeled "AI placeholder" and listed in `docs/credits.md`. Don't copy the reference video's art.
3. **`css/freebies.css`:**
   - The case as wooden or glass shelves (CSS gradients), and the box as an open cake box.
   - A short "drop into box" animation, which turns off under `prefers-reduced-motion`.
   - Mobile: the case on top, then the box and the register, stacked.
4. **`js/freebies.js`** (one IIFE):
   - `const FREEBIE_LIMIT = 3; // placeholder until the owner confirms`
   - A `PASTRIES` array of `{ id, name, image, alt }`, and `let picked = [];`. Update it immutably: `[...picked, id]` / `picked.filter(...)`.
   - **Clicking a pastry** toggles it in the box. At the limit, don't add it, and say "You can pick 3. Remove one to swap."
   - **Drag and drop (optional extra):** `draggable="true"`, `dragstart` stores the id, and `drop` on the box adds it. Clicking must always work, because drag doesn't work on phones or with a keyboard.
   - Update the register text, `aria-pressed`, and the Claim button (disabled when nothing is picked).
   - **Claim:**
     - First remove any old freebies from the cart (`CartStore.getItems().filter(i => i.type === "freebie")`, then `removeItem` each).
     - Then `CartStore.addItem({ type: "freebie", name: "Free pastry: Cookie", price: 0, qty: 1, image, details: "Freebie (demo)" })` for each picked pastry.
     - Then `dialog.showModal()`.
   - When the dialog closes, return focus to the Claim button.

**Done when:**
- [ ] Picking, the limit, removing, the register, claim and the dialog all work with mouse, touch and keyboard
- [ ] Claiming twice doesn't double the freebies in the cart

### Phase 7: QA checklist and proofreading
1. Run the **PRD §13 checklist** on the **live URL**. Record pass/fail, who fixes each problem, and when, in `docs/qa-checklist.md`. Re-check after the fixes.
2. **Proofread every page:**
   - Spelling and grammar.
   - "Crazy Cake Lady" is written the same everywhere.
   - Prices are formatted like "₱1,200".
   - No invented facts. Compare against `docs/owner-info.md` and A3.
3. **QA the Cakes page** (you didn't build it):
   - Every filter works, and `?category=wedding` works.
   - Add to cart updates the count.
   - Cards look fine at 375 px, and every image has alt text.
   - Report bugs to Stacey.
4. Write `docs/danielle.md`: owner communication, validation rules and test results, how the freebies work, the problems you hit and how you solved them, and your AI-assistance log.

**Example prompt:** "Using Part A, do Phase 3 step 2: write js/validation.js with the rules listed. Explain why we compare dates as local YYYY-MM-DD strings, and why the success message says 'demo' instead of 'sent'."
