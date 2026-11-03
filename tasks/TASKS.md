# Phase Tasks: Crazy Cake Lady

Based on [PRD.md](PRD.md) §18 (Delivery Plan). Each member owns their own pages and features, so everyone can explain their part in the demo (PRD §19).

**Detailed step-by-step files (paste the whole file into an AI assistant):** [Shanti](tasks/shanti.md) · [Jehna](tasks/jehna.md) · [Stacey](tasks/stacey.md) · [Danielle](tasks/danielle.md) · [Kate](tasks/kate.md)

## Who owns what

| Member | Owns | Main JS feature(s) to explain in the demo |
|---|---|---|
| **Shanti** | Repo, Vercel, shared CSS, nav/footer, builder tools (undo, save, export), final deploy | Navigation + mobile menu, back-to-top, builder undo/save/export |
| **Kate** | Home, About, Gallery, business profile + documentation | Gallery lightbox |
| **Stacey** | Cakes page, Cart page | Product filter, cart (localStorage) |
| **Danielle** | Contact page, Freebies page, owner contact | Form validation, freebies pastry case |
| **Jehna** | 3D Cake Builder (cake, options, price) | CSS 3D cake, rotate/zoom, live price |

---

## Phase 1: Planning

| Member | Tasks |
|---|---|
| Shanti | - [ ] Create GitHub repo and folder structure (PRD §7)<br>- [ ] Add all members and the instructor<br>- [ ] Create the Vercel project and deploy an empty `index.html` |
| Kate | - [ ] Write the business profile and "why a website" text (PRD §3) for the preliminary submission<br>- [ ] Collect verified facts from the Facebook page |
| Stacey | - [ ] List cake categories and offerings for the Cakes page<br>- [ ] Prepare sample prices, clearly marked "Sample price" |
| Danielle | - [ ] Contact the owner: phone, hours, menu/prices, freebie rules, photo/reel permission (PRD §17.3)<br>- [ ] Ask the instructor whether Three.js is allowed (PRD §17.1) |
| Jehna | - [ ] Sketch the builder layout (preview left, steps right, summary strip)<br>- [ ] Prototype one CSS 3D cylinder that rotates on drag |

## Phase 2: Foundation

| Member | Tasks |
|---|---|
| Shanti | - [ ] `css/base.css`: colors, fonts, spacing as CSS custom properties<br>- [ ] Shared header, nav, footer HTML<br>- [ ] `js/nav.js`: active-page highlight + mobile menu toggle<br>- [ ] Back-to-top button<br>- [ ] Redeploy and test on the live URL |
| Kate | - [ ] Pick Google Fonts and the color palette with Shanti; record sources for documentation<br>- [ ] Gather/prepare images (compressed WebP/JPG, labeled placeholders) |
| Stacey | - [ ] `css/components.css`: buttons, cards, badges |
| Danielle | - [ ] Form styles in `css/components.css`: inputs, labels, error text, focus states |
| Jehna | - [ ] `css/builder.css` skeleton: perspective container, neutral backdrop<br>- [ ] Round cake made from DOM slices |

## Phase 3: Required Pages

| Member | Tasks |
|---|---|
| Shanti | - [ ] Review every page for shared-style consistency<br>- [ ] Redeploy after each page is merged |
| Kate | - [ ] `index.html`: headline, intro, CTAs, featured cakes, "how it works" (PRD §9.1)<br>- [ ] `about.html`: verified background, "fine art cake studio" story, location, socials (PRD §9.2) |
| Stacey | - [ ] `cakes.html`: product cards with image, description, price label (PRD §9.3)<br>- [ ] `js/filter.js`: category filter buttons<br>- [ ] "Customize in builder" and "Add to cart" buttons on each card |
| Danielle | - [ ] `contact.html`: address, Facebook, Google Form, map link (PRD §9.4)<br>- [ ] `js/validation.js`: all fields, formats, date not in past, inline errors, error summary (PRD §10.5)<br>- [ ] Honest success message: "validated", demo disclosure, never "message sent" |
| Jehna | - [ ] Square cake shape<br>- [ ] 1–3 tiers |

## Phase 4: Builder MVP

| Member | Tasks |
|---|---|
| Shanti | - [ ] Set up the builder's design state object with Jehna (one source of truth for all options) |
| Kate | - [ ] Write builder help text and option descriptions (filling names, descriptions) |
| Stacey | - [ ] Define the price table (shape, size, filling, add-ons) as sample values with Jehna |
| Danielle | - [ ] Test the builder on phone and tablet; report bugs to Jehna |
| Jehna | - [ ] `builder.html` layout (stacks on mobile)<br>- [ ] Steps 1–3: shape/size/weight, filling cards, frosting color swatches<br>- [ ] Drag to rotate, wheel/pinch zoom, rotate buttons (no-drag alternative)<br>- [ ] Live price and summary strip |

## Phase 5: Builder Complete

| Member | Tasks |
|---|---|
| Shanti | - [ ] Undo (Ctrl+Z) and duplicate (Ctrl+D)<br>- [ ] Save/load design in localStorage<br>- [ ] Export preview as PNG (Canvas) |
| Kate | - [ ] Prepare decoration artwork (toppers, toppings, candles), original or licensed |
| Stacey | - [ ] Step 6: notes + "Add to cart" sends the design to the cart |
| Danielle | - [ ] Keyboard test the whole builder (every control reachable, focus visible) |
| Jehna | - [ ] Step 4: decorations placed on the cake, with button placement for keyboard users<br>- [ ] Step 5: message text on the cake |

## Phase 6: Extras

| Member | Tasks |
|---|---|
| Shanti | - [ ] Help wherever a page is behind; keep deploying |
| Kate | - [ ] `gallery.html`: grid with captions (PRD §9.7)<br>- [ ] `js/lightbox.js`: open/close, next/prev, Esc and arrow keys |
| Stacey | - [ ] `cart.html` + `js/cart.js`: items, quantity, remove, total, empty state (PRD §9.8)<br>- [ ] Event date/time and name fields<br>- [ ] "Send inquiry" builds a pre-filled Messenger/email/Google Form link |
| Danielle | - [ ] `freebies.html` + `js/freebies.js`: display case, freebie box, register, pick limit, claim → cart (PRD §9.6)<br>- [ ] "Demonstration, not an active promotion" notice |
| Jehna | - [ ] Builder polish: performance, lazy-load scene, edge cases<br>- [ ] Optional: heart shape (stretch) |

## Phase 7: QA & Deploy

Everyone tests a page they did **not** build, so bugs are caught by fresh eyes.

| Member | Tasks |
|---|---|
| Shanti | - [ ] Final deploy; test the live URL in a private window<br>- [ ] Check paths/filename case, no unused files or secrets<br>- [ ] QA: Cart + Freebies |
| Kate | - [ ] Compile the documentation (PRD §14), including references and AI-use disclosure<br>- [ ] Collect each member's section<br>- [ ] QA: Builder |
| Stacey | - [ ] Desktop + mobile screenshots of every page<br>- [ ] QA: Home, About, Gallery |
| Danielle | - [ ] Run the PRD §13 checklist on the live site<br>- [ ] Spelling/grammar/fact check against owner info<br>- [ ] QA: Cakes |
| Jehna | - [ ] Plan the demo order and rehearse (≥4 JS interactions, responsive, code walk-through)<br>- [ ] QA: Contact + form validation |

**Everyone:** write your documentation section for the pages/features you own, and be ready to explain and change your code live.
