# PRD: Crazy Cake Lady — Cake Customization Website

**Course:** Web Design and Development — Final Project
**Stack:** HTML5, CSS3, Vanilla JavaScript — static site, no backend, deployed on Vercel
**Client:** Crazy Cake Lady, Iloilo City
**Status:** Draft v2 (revised to follow the Final Project instructions)

---

## 1. Overview

A customer-focused website for Crazy Cake Lady where customers can explore cake designs, personalize their orders, and create cakes tailored to their preferences, occasions, and celebrations.

The centerpiece is a **3D Cake Builder**: customers design a cake (shape, size, filling, frosting color, decorations, message), rotate it, see the price update, and send the design to the bakery as an inquiry. A **Freebies** page adds a playful pastry-case experience.

**Inspiration only (not to be copied):** Tafa Lab's builder (tafalab.com/en/builder), CakeNote (app.cakenote.com), and a pastry-shop web design video. The course requires an original layout and original assets, so we reuse the *ideas* (preview + step options + live price; display case + register) but design and build our own.

## 2. Problem & Purpose

Customers who want a custom cake struggle to describe what they imagine. Bakers get vague messages and have to guess, causing back-and-forth and mismatched expectations. Crazy Cake Lady currently takes orders through a Google Form and Facebook.

**Purpose:** let customers *see* the cake they envision, and give the bakery a clear visual and complete spec for each inquiry — while giving the business a professional online presence.

## 3. Business Profile (required preliminary output)

Source: the business's Facebook page, checked 2026-11-03.

| Item | Detail |
|---|---|
| Business name | Crazy Cake Lady |
| Category | Bakery — custom cakes |
| Description | "A fine art cake studio in Iloilo City. Thoughtfully designed, delicately made, inspired by you." |
| Location | Alta Tierra Village, Jaro, Iloilo City 5000 (within Iloilo City ✔) |
| Online presence | Facebook (facebook.com/crazycakeladyiloilo, ~5.1K followers, 2 reviews, many Reels); Google Form for orders (forms.gle/98WqpED2pMQmi15fA) |
| Phone, hours, prices, menu | **Not public — must be obtained from the owner** |

**Why the business would benefit from a website:** orders currently depend on a Google Form and social posts, with no way to preview a design, browse a structured menu, or see prices and policies in one place. A website gives a branded home, reduces repeated clarification messages, and lets customers visualize custom cakes before ordering.

**Branding to study:** "fine art" positioning (elegant, delicate, hand-designed), warm orange 🧡 accent on the page, video-heavy presence.

**Information integrity rule (course requirement):** we do **not** invent business claims, prices, testimonials, certifications, or hours. Anything unverified is either left out, or clearly marked "sample" until the owner confirms. Reviews/testimonials are only used if real and permitted.

## 4. Target Audience

| Persona | Needs |
|---|---|
| **Customer (primary)** — people ordering cakes for birthdays, weddings, christenings and other celebrations who like personalized designs | See the idea before ordering, understand options and price, inquire easily, from a phone |
| **Business owner (secondary)** — Crazy Cake Lady and similar cake/pastry owners | Receive clear specs and a design image, showcase work, cut repeated clarification |

## 5. Website Objectives

1. Present the business professionally and accurately.
2. Let customers design and visualize a custom cake without help (< 3 minutes for a first-time user).
3. Make inquiring easy (builder → cart → inquiry link/form).
4. Work well on desktop, tablet and mobile.
5. Meet every requirement and rubric item of the Final Project.

## 6. Scope

**In scope:** 8 static pages; vanilla-JS builder, cart, freebies, filter, lightbox and form validation; localStorage for the cart and saved designs; deployment on Vercel; source on GitHub; documentation, screenshots and demo.

**Out of scope:** backend, database, accounts, real payments, real-time inventory, admin panel.

## 7. Technical Constraints (from the course)

| Rule | What it means for us |
|---|---|
| HTML5 / CSS3 / Vanilla JS only | Written from scratch; no template as a base |
| No React/Vue/Angular/etc. | None used |
| No Bootstrap/Tailwind/etc. | Own CSS, with CSS custom properties |
| No JS libraries for UI (jQuery "and similar") | **Three.js and similar are treated as prohibited.** The 3D builder uses CSS 3D transforms (plus Canvas/DOM) written by us. Native WebGL (browser API, no library) is a stretch option only. Confirm with the instructor before using any library |
| No backend/database | Forms validate only and **must not claim to have sent or stored anything** — see §10.5 |
| Fonts/icons/images | Properly licensed (e.g., Google Fonts); sources acknowledged |
| AI use | Allowed for brainstorming/debugging/placeholders; every member must be able to explain and modify all code; all AI use and AI-generated images disclosed in the documentation |

**Project structure**

```
crazy-cake-lady/
├── index.html
├── about.html
├── cakes.html
├── builder.html
├── freebies.html
├── gallery.html
├── cart.html
├── contact.html
├── css/        (base, layout, components, builder)
├── js/         (nav, validation, filter, lightbox, builder, cart, freebies)
├── images/
└── README.md
```

## 8. Site Map

| # | Page | File | Course status |
|---|---|---|---|
| 1 | Home | `index.html` | Required |
| 2 | About | `about.html` | Required |
| 3 | Cakes (Products/Services) | `cakes.html` | Required |
| 4 | Contact | `contact.html` | Required |
| 5 | **3D Cake Builder** | `builder.html` | Additional (core feature) |
| 6 | **Freebies** | `freebies.html` | Additional (promotions) |
| 7 | Gallery | `gallery.html` | Additional |
| 8 | Cart / Order Summary | `cart.html` | Additional |

The course requires at least four pages and allows more where the business needs them; each extra page below is justified by a business need. Navigation: Home · Cakes · Cake Builder · Freebies · Gallery · About · Contact · Cart. "Design a Cake" is the highlighted CTA.

## 9. Page Requirements

### 9.1 Home *(required)*
Business name/logo; a clear headline ("Design the cake you imagine"); short intro to what the studio offers; relevant images; prominent CTAs ("Design Your Cake", "See Cakes"); nav to all pages; featured cakes and 3-step "how it works" (Design → Review → Inquire).

### 9.2 About *(required)*
Business background (only verified facts from the Facebook page/owner); mission, values or unique selling point (the "fine art cake studio" angle); credibility info (location, service area, real social presence); real photos or clearly labeled placeholders.

### 9.3 Cakes — Products/Services *(required)*
Cards for each offering with image, description and **verified** price (or "Price on inquiry" / "Sample price" until confirmed); filter by category (Birthday, Wedding, Custom, etc.); each card has an action: "Customize in builder" and "Inquire/Add to cart".

### 9.4 Contact *(required)*
Verified address (Alta Tierra Village, Jaro, Iloilo City), phone and opening hours *(once obtained)*, Facebook link, the Google Form link, and a map/directions link. Contact/inquiry form with client-side validation (see §10.5).

### 9.5 3D Cake Builder *(additional — core)*
Layout: preview on the left, step options on the right, summary strip below the preview (Shape · Weight · Filling · Color · Price); stacked on mobile.

Steps: (1) size & shape (round/square, 1–3 tiers, weight), (2) filling cards with name, description, "Included" or "+₱", (3) color/frosting swatches, (4) decorations (toppings, toppers, candles) placed on the cake, (5) message text, (6) notes + add to cart.

Behavior: drag to rotate, wheel/pinch to zoom, **buttons as a non-drag alternative for rotation and placement** (accessibility), live price, undo (Ctrl+Z), duplicate (Ctrl+D), save/load design (localStorage), export preview as PNG.

3D approach: CSS 3D transforms — cake layers built from DOM slices/faces inside a perspective container, rotated with JS pointer events; decorations as positioned elements. Heart shape is optional/stretch. Prices shown are **sample values** until confirmed by the owner.

### 9.6 Freebies *(additional — promotions)*
An interactive pastry-shop scene inspired by the reference video, redesigned with our own art: illustrated display case with tagged pastries, a freebie box/tray, and a register showing ₱0.00 FREE with a "2 of 3 picked" counter. Click (or drag) pastries into the box; limit enforced in JS; "Claim" shows a confirmation card and adds the freebies to the cart.
**Rules are placeholders until the owner confirms** (what freebie, how many, under what condition). Until then the page states clearly that this is a demonstration of the feature, not an active promotion.

### 9.7 Gallery *(additional)*
Uniform grid with captions and a lightbox (keyboard accessible: Esc closes, arrows navigate); only photos the owner permits, or labeled AI placeholders; optional links to Reels.

### 9.8 Cart / Order Summary *(additional)*
Items (catalog cakes, custom designs with preview thumbnail and spec, claimed freebies), quantity/remove, running total, event date/time and contact name. "Send inquiry" opens a **pre-filled Messenger/email/Google Form link** the customer sends themselves — the site never claims the order was submitted. Persists in localStorage; clear empty state.

## 10. Functional Requirements

The course needs ≥4 working interactions; the first two are mandatory.

| # | Feature | Notes |
|---|---|---|
| 1 | **Interactive navigation** *(mandatory)* | Working links across all pages, active-page highlight, **mobile menu toggle** |
| 2 | **Form validation** *(mandatory)* | See §10.5 |
| 3 | 3D Cake Builder | rotate, options, live price, save, export |
| 4 | Cart | add/remove/quantity, total, persistence |
| 5 | Freebies pastry case | pick up to limit, register total, claim |
| 6 | Product filter | category buttons on Cakes |
| 7 | Gallery lightbox | open/close/next/prev |
| 8 | Back-to-top button | small extra |

Every control must actually work; non-working buttons don't count.

### 10.5 Contact form and validation
Fields (all labeled): first name, last name, email, phone (PH format), preferred date, preferred time, occasion (radio), cake type (select), add-ons (checkboxes), message (textarea), optional reference photo. **No password field** (not needed, and bad practice for a contact form).
Validation: required fields, email/phone formats, date not in the past, inline error text tied to each field (`aria-describedby`), error summary, success state.
**Honest feedback:** with no backend, the success message says the form was **validated** and offers a button to send via Messenger/email/Google Form, labeled "Demo — this page does not send or store your message." It never says "message sent".

## 11. Design & UX Requirements

- **Responsive:** desktop, tablet, mobile (≈375 / 768 / 1200 px); no horizontal scroll or overlapping elements
- **Consistency:** shared colors, type scale, spacing, buttons, layout via CSS custom properties
- **Direction:** elegant "fine art" bakery — soft cream/blush neutrals, an orange 🧡 accent from the brand, dark chocolate text, rounded cards, a refined display font for headings with a clean body font; neutral backdrop in the builder so cake colors stand out
- **Accessibility:** meaningful `alt` text, visible keyboard focus, labeled fields, sufficient contrast, semantic HTML (header, nav, main, section, article, aside, footer), controls usable without dragging
- **Performance:** compressed images (WebP/optimized JPG), no unnecessary large files or scripts, lazy-load below-the-fold images and the builder scene
- **Originality:** our own layout and artwork; nothing copied from the reference sites

## 12. Deployment (Vercel)

1. Verify local links and asset paths (use relative paths; filenames and case must match, since Vercel is case-sensitive).
2. Push source to a GitHub repo and give the instructor access.
3. Import the repo into Vercel as a static site (no build step, no framework preset); no custom domain needed.
4. Open the live URL and test every page, link, image, feature and layout; redeploy and re-verify after any change.

Rules: no login needed to view; home page loads from the URL; stays online through evaluation; screenshots or video do not replace the deployment. No secrets in the repo.

## 13. Testing & QA Checklist

- [ ] All required pages complete; extra pages complete
- [ ] Nav and internal links work, including the mobile menu
- [ ] Images, fonts and assets load on the live site
- [ ] Layout checked on mobile, tablet, desktop; no horizontal overflow or overlap
- [ ] Builder, cart, freebies, filter, lightbox work (mouse, touch, keyboard)
- [ ] Form validation and feedback correct; demo disclosure present
- [ ] No spelling/grammar/factual errors; business info verified; no invented prices or claims
- [ ] Keyboard focus visible; alt text and labels present
- [ ] Source organized; no unused files or exposed secrets
- [ ] Vercel URL works in a private window

## 14. Submission Deliverables

| Deliverable | Plan |
|---|---|
| Live website URL | Vercel deployment link |
| GitHub repository | Full source, instructor given access |
| Project documentation | Business profile, rationale, audience, design decisions (palette, typography, layout), site structure, JS features, stack, testing and deployment, references and acknowledgments (images, fonts, icons, AI assistance) |
| Screenshots | Desktop and mobile of each page, including the builder |
| Demonstration | Live demo on the deployed site: ≥4 JS interactions, responsive behavior, selected code walk-through, challenges and future improvements |

## 15. Grading Alignment (100 pts)

| Criteria | Pts | How this PRD addresses it |
|---|---|---|
| Business analysis & planning | 10 | §3–5: profile, audience, objectives, benefit statement |
| Visual design & UX | 20 | §11, original builder and freebies experiences |
| HTML & CSS implementation | 15 | Semantic HTML, organized CSS files, custom properties |
| Responsive design | 10 | Mobile-first, tested at 3 sizes |
| JavaScript functionality | 15 | §10: 8 working features, validation and error handling |
| Content & business relevance | 5 | Verified facts only, no fabricated claims |
| Deployment & testing | 10 | §12–13 |
| Documentation & source code | 5 | §14, README, readable code, acknowledgments |
| Presentation & demonstration | 10 | Everyone can explain HTML, CSS and JS, including the 3D builder |

**Risk to watch:** a flashy builder with broken features scores lower than a simpler one that works. Build the MVP first.

## 16. Academic Integrity

Original, student-developed code; no template, framework, library or website builder; external assets and AI help acknowledged; business information verified and permission obtained for photos/reels; no private or copyrighted material without authorization; every member can explain and modify the code live.

## 17. Open Questions

1. **3D approach:** CSS 3D (recommended, safe) vs raw WebGL vs a library like Three.js. Ask the instructor whether Three.js counts as a prohibited "JavaScript library for interface development".
2. **Extra pages:** confirm 8 pages is fine (course: "at least four").
3. **Owner contact:** get phone, hours, real menu/prices, freebie rules, and permission to use photos/reels (the course recommends contacting the owner).
4. **Order channel:** keep the Google Form as the official intake, or add Messenger/email handoff?
5. **Group:** who owns which pages (assign so everyone can explain their part in the demo).

## 18. Delivery Plan

| Phase | Work |
|---|---|
| 1. Planning | Owner contact, content, preliminary submission, repo + Vercel project set up early |
| 2. Foundation | CSS tokens, nav + mobile toggle, footer, shared layout |
| 3. Required pages | Home, About, Cakes (+filter), Contact (+validation) |
| 4. Builder MVP | CSS 3D cake, shape/size/color/filling, live price |
| 5. Builder complete | Decorations, message, undo/duplicate, save, export |
| 6. Extras | Cart, Freebies, Gallery + lightbox |
| 7. QA & deploy | Responsive/accessibility pass, deploy, test live URL, screenshots, documentation, demo rehearsal |

Deploy a basic version in phase 2–3 so deployment problems surface early; redeploy as pages are added.

## 19. Risks

| Risk | Mitigation |
|---|---|
| CSS-3D builder is hard | Ship round + square MVP first; heart and advanced décor later |
| Library rule is stricter than expected | We use none by default |
| Owner doesn't reply | Use only public Facebook facts; mark samples; avoid inventing |
| No real photos | Labeled AI placeholders; replace when permitted |
| Group members can't explain the 3D code | Split pages so each person owns and can explain a part; keep code simple and commented |
| Vercel path/case bugs | Test on the live URL early and often |
