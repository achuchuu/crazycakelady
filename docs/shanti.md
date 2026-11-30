# Shanti: Documentation, Crazy Cake Lady

**Role:** team lead, shared foundation, navigation, reviews and merges, QA, deployment.
**Live site:** https://crazycakelady.vercel.app/
**Files I own:** `css/base.css`, `css/layout.css`, `js/nav.js`, `js/builder-tools.js`, `README.md`, the shared header and footer on all 8 pages, `images/favicon.svg`, `.vercelignore`. I also created `css/cart.css` for Stacey's Cart page.

## Task progress

| Phase | Task | Status |
|---|---|---|
| 1 | Repo folders, `.gitignore`, collaborators, Vercel project | Done |
| 2 | `base.css` (tokens, reset, type), `layout.css` (header, nav, footer, grid), 8 page shells, `nav.js` | Done (PRs #1–#4) |
| 3 | Review and merge the required pages, write `README.md` | Done (PRs #6, #7, #14) |
| 4 | Builder contract with Jehna, `builder-tools.js` listener | Done (PR #8) |
| 5 | Undo, duplicate, save/load, PNG export | Built by Jehna in `builder-workspace.js` and `builder-design-sheet.js`. I reviewed and integrated them (PR #13). My `builder-tools.js` stays a listener stub. |
| 6 | Lighthouse on every page, zero console errors, support teammates | Done: all 8 pages score 100 (PRs #16, #17) |
| 7 | Final deploy, QA of Cart and Freebies, `docs/shanti.md` | QA done, README refreshed, PDF drafted, screenshots added; tag `v1.0` once the last teammate work is merged |

## What I built

### Shared foundation (Phase 2)
- **`css/base.css`:** the design tokens every page uses (cream, blush, orange, chocolate, fonts, spacing, radius, shadow), a small reset, the type scale with `clamp()`, visible keyboard focus, the skip link, `.visually-hidden`, and a `prefers-reduced-motion` rule that turns off all transitions.
- **`css/layout.css`:** container, sticky header, navigation, footer, section spacing, and the 1/2/3-column grid.
- **Page shells:** all 8 pages started from the same template, so the header, footer and script order are identical everywhere.
- **`js/nav.js`** (one IIFE, no globals): mobile menu toggle with `aria-expanded`, the current-page link (`aria-current="page"`, matching with or without `.html` because Vercel serves `/about`), and the back-to-top button.

### Navigation redesign (PR #18)
- The header lines up with the page content: logo with a cake mark and a "Fine art cake studio" tagline, then the links, then **Design a Cake** as the call to action.
- **Cart moved out of the menu**, so it stays visible on phones: a bag icon with a count badge. `cart-store.js` writes the number, and `nav.js` styles the badge (quiet at 0, a short pop when it changes).
- **Desktop:** an underline that grows from the center on hover and stays under the current page.
- **Sticky header:** the same height before and after scrolling (no layout jump). After scrolling it gets a shadow and a frosted blur, with a solid fallback.
- **Mobile:** a hamburger that turns into an ✕. The menu drops **over** the page with 48 px rows, and closes on Escape (focus returns to the button), a link click, or a click outside. `visibility: hidden` keeps closed links out of the Tab order.

### Site-wide fixes and polish
- **Color contrast (PR #16):** the orange text color `#B85A17` was 4.4:1 on cream and 3.7:1 on blush. Darkening it to `#A24F14` passes everywhere (5.4:1, 4.6:1, 5.7:1 under white text). This one token fix took every page to Lighthouse Accessibility 100.
- **Sticky footer (PR #17):** `body` is a flex column at least one screen tall, and `main` grows, so the footer sits at the bottom of short pages like an empty cart.
- **Favicon (PR #15):** a small two-tier cake SVG in the site colors. It also fixed a `favicon.ico` 404 on every page.

### Help on teammates' pages (with their files' owners informed)
- **Contact and Freebies buttons (PR #11):** added `btn-primary` and `btn-secondary`, plus a temporary shared button style until Stacey's `.btn` styles were merged.
- **Contact inquiry form redesign (PR #12):** two columns with a "How it works" card, section titles, pill-style options and a photo drop zone. This also fixed a bug where `display: grid` beat the `hidden` attribute, so the form stayed visible after a valid submit.
- **Cart receipt (PRs #19, #20):** a receipt-style "Your sweet list" beside the cart, labeled "Inquiry summary · not an order", with a "sweet moment" line that fills in from the event date and time.
- **Cart page redesign (PR #22):** compact cart cards (serif names, the price in accent, a small joined − 2 + stepper, Remove as a quiet text action), numbered steps ("1 Your cakes", "2 Inquiry message"), the inquiry form in a card with date and time side by side, and a friendlier empty state. I moved the cart-only styles out of the shared `components.css` into a new `css/cart.css` that only the Cart page loads (like `contact.css` and `freebies.css`), so the redesign cannot affect other pages. `cart.js` only gained class names; the stored data, pricing, focus handling and message generation are unchanged.
- **Cakes page lace look (PR #28):** a vintage pâtisserie-menu style: cream and pink candy stripes, a white lace "menu card" header with a scalloped doily edge, a dotted lace line, a ribbon bow and a heart divider, and doily-framed cake cards. The styles are in `css/cakes.css`, loaded only by `cakes.html`, and the filter and cart selectors are unchanged.
- **Builder integration (PR #13):** Jehna's branch also contained edited copies of Stacey's files. I rebuilt it on top of Stacey's branch so Stacey's Cakes page and photos were kept, kept only the cart changes the builder needs, and added `.vercelignore` so 4.3 MB of raw 3D model files are not deployed.

## Team lead work
- **Reviewed every pull request** against the checklist in Part A: header and footer unchanged, tokens instead of raw colors, relative lowercase paths, no libraries, images with alt/width/height, no `console.log`, no invented facts.
- **Tested in a real browser before merging:** filters, lightbox, the cart flow, the inquiry form, the builder.
- **Kept the task files current:** when the team decided not to wait for the owner's reply, I updated the rule in all 5 task files (PR #10).
- **Cleaned up branches** after merging, and kept `main` deployable.

## Final submission work (Nov 25 – Dec 1)
- **Reviewed Kate's documentation branch** and fixed what the review found on a branch of my own (PR #24): the decoration SVGs are design assets, not used by the 3D builder; the PDF became a required task; a missing evidence link; the favicon credit. Then merged her work into `main` (PR #25).
- **README (PR #26):** rewrote it for the instructor's requirement: features, team roles, page owners, documentation links, the test command and an updated folder structure. It also corrected an old line that credited me with the builder tools, which Jehna built.
- **Lighthouse again (Nov 29):** after the navbar and cart redesigns, all 8 live pages still score 100 for Accessibility, Best Practices and SEO on mobile.
- **Documentation PDF (PR #27):** rendered `docs/final-documentation.md` to `docs/final-documentation.pdf` in the site's fonts and colors.
- **Screenshots (Dec 1):** desktop (1280 × 800) and mobile (375 × 812) screenshots of all 8 live pages in `docs/screenshots/`, added to section 11 of the final documentation. This was Stacey's checklist item; I took it over so the PDF would not be blocked.

## Deployment (Vercel)
1. On vercel.com: **Add New → Project → Import** the GitHub repo `crazycakelady`.
2. **Framework Preset: Other.** Build command: empty. Output directory: empty (the repo root). It is a static site, so Vercel serves the files as they are.
3. Every merge into `main` deploys automatically, in about 30 seconds.
4. **`.vercelignore`** keeps `tests/` and `images/cake-bases/*.json` off the live site.
5. After each merge I opened the live URL and checked the changed page.

**Gotcha we hit:** pull requests from teammates showed a red "Vercel" check, because their GitHub accounts were not members of the Vercel project, so Vercel refused to build **previews**. Production was not affected: I merged with a normal merge commit, which is authored by me, so the production deploy ran. (A squash merge would be authored by the teammate and would be blocked.) The proper fix is to add teammates to the Vercel project.

## QA results (live site, Nov 22–23)

| Area | Result |
|---|---|
| Lighthouse (mobile), all 8 pages | Accessibility, Best Practices and SEO all **100** |
| Cakes: `?category=` link, filters, photos, add the same cake twice | Pass (one row, quantity 2) |
| Builder: 2 tiers → Review → Add to cart | Pass (Starting price ₱15,000, 3D thumbnail) |
| Freebies, keyboard only: pick, the 3-item limit, claim, Escape, claim twice | Pass (no doubled freebies) |
| Cart: + and − by keyboard, max 20, reload keeps items, Remove, Clear | Pass (focus stays in place) |
| Cart inquiry: errors, valid message, never says "sent" | Pass |
| All 8 pages at 375 px | No horizontal scroll, menu and cart reachable |
| Console | No errors on any page |
| Jehna's test suite (`node --test tests/cake-renderer.test.cjs`) | 130 pass, 0 fail, 1 skipped |

Tested in Chrome on desktop and with phone emulation. A real-phone test is on Danielle's list.

## Problems and solutions

| Problem | Cause | Solution |
|---|---|---|
| Pages had a 404 for `cart-store.js` before Stacey's file existed | The shared script order loads it on every page | Harmless until her PR merged (noted in the task file) |
| Teammates pushed straight to `main`, and one PR was never opened | Unclear workflow early on | Reviewed after the fact, asked for branches and PRs, and recommended branch protection |
| Kate's branches were stacked (about contained home and gallery) | Each branch started from the previous one | Merged once from `kate/about` |
| Jehna's branch removed Stacey's cake photos and edited her cart files | It was built on a copy of Stacey's work | Rebuilt on top of Stacey's branch, kept Stacey's page, and kept only the needed cart changes (PR #13) |
| Two of Jehna's tests broke after merging Stacey's focus fix | The test's fake page had no `activeElement` or `dataset` | Added them to the test's fake page. The site itself was fine. |
| My navbar update broke one shared-navigation test | `nav.js` looked for links inside `.site-header`, which the test page lacks | Collect the nav links and the cart link directly (PR #19) |
| Lighthouse Accessibility was 92–96 | One orange token was just under 4.5:1 contrast | Darkened the token (PR #16) |
| The inquiry form stayed visible after a valid submit | `display: grid` overrides the `hidden` attribute | `#inquiry-form[hidden] { display: none; }` |
| The cart receipt was not sticky, just pushed down 97 px | A later `position: relative` rule overrode `sticky` | Moved the desktop rule after the base rule |
| The receipt's torn edge pointed up | The zigzag mask was anchored at the top | Anchored it at the bottom (PR #20) |
| The receipt showed "Estimate ₱0" when every cake was priced on inquiry | `total()` skips inquiry items, so it was 0 | Show "On inquiry" when the total is 0 and some items are on inquiry (PR #20) |
| New cart form styles would have hidden the red error border, and the fields stayed white | The shared form rules are more specific than plain class selectors | Scoped the cart field rules to `#inquiry-form` and re-applied the error border there (PR #22) |
| Cart styles in the shared `components.css` could leak into other pages | Page-only styles lived in a shared file | Moved them to `css/cart.css`, loaded only by `cart.html` (PR #22) |
| The Cakes menu card's lace edge curved inward | A grid of circles behind the card left gaps that read as scoops | Drew one row of half-circles on each side so the bumps point outward (PR #28) |

## AI assistance

**Tool:** Claude Code (Anthropic), in VS Code. I gave it the task file (Part A and Part B) and the repo.

| Date | What I asked | What I kept or changed |
|---|---|---|
| Nov 5–7 | Foundation from my task file: `base.css`, `layout.css`, the 8 page shells, `nav.js`, the shared decorations and the README (PRs #1–#6). I wrote some parts myself and used Claude Code for others. | Kept what worked and merged each step as its own PR (#1–#6) |
| Nov 14 | Asked Claude Code what tasks were left in the project, and tried UI ideas from reference images | Used the task list to plan the next steps |
| Nov 21 | "Check my tasks and the codebase and tell me what to do next" | Used its status summary to plan reviews |
| Nov 21 | Review Kate's and Danielle's work against the checklist, and write a group chat message | Merged Kate's PR after a browser check. Sent the message after removing the owner-reply line (the team decided not to wait). |
| Nov 21 | Create the `builder-tools.js` listener stub and push it | Kept (PR #8) |
| Nov 22 | Review Stacey's branch | Stacey added her own cake photos. I closed the AI's photo-matching PR. |
| Nov 22 | Update the owner rule in all task files | Kept (PR #10) |
| Nov 22 | Design Danielle's unstyled buttons, then redesign the inquiry form | Kept (PRs #11, #12). The AI caught its own invisible "Go to cart" text before merging. |
| Nov 22 | Fit Jehna's builder together with Stacey's branch | Kept (PR #13). I decided the merge order. |
| Nov 22 | Favicon, branch cleanup, Lighthouse on all pages | Kept (PRs #15, #16). Merges to `main` needed my explicit OK. |
| Nov 22 | Sticky footer, navbar redesign | Kept (PRs #17, #18) |
| Nov 23 | Full QA of the live site, and a QA message for Danielle | Used the results table here and in Danielle's checklist |
| Nov 23 | A receipt UI beside the cart (from a reference screenshot), then fix its upside-down edge | Kept our own design rather than copying the reference shop's look (PRs #19, #20) |
| Nov 23 | Redesign the existing cart page without breaking any features | Kept (PR #22). Checked desktop, tablet and phone, and every cart action, before merging. |
| Nov 23 | Draft this file, then update it with the cart redesign | Reviewed and edited before merging |
| Nov 25 | Review Kate's branch, then make the fixes and open the PRs | Kept (PRs #24, #25). I asked for the fixes to be done on our side instead of waiting. |
| Nov 25 | Update the README | Kept (PR #26) |
| Nov 29 | Rerun Lighthouse and make a draft PDF | Kept (PR #27). All 8 pages still 100. |
| Nov 29 | A lace and candy-stripe look for the Cakes page, from reference images | Kept (PR #28). I spotted that the scallops curved the wrong way and had it fixed before merging. |
| Dec 1 | Take the page screenshots and record them in the docs | Kept (PR #29) |

**How I used it:** the AI wrote code and PRs on branches, and tested them in a browser. I chose what to build, read the PRs, decided what to merge, and checked the live site. Everything it changed is visible in the PR history.
