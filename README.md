# Crazy Cake Lady

A website for **Crazy Cake Lady**, a fine art cake studio in Alta Tierra Village, Jaro, Iloilo City. Customers can browse cakes, design their own cake in a 3D Cake Builder, pick freebies from a pastry-shop scene, collect everything in a cart and prepare an inquiry for the studio.

**Live site:** https://crazycakelady.vercel.app/

Final project for **Web Design and Development**, built with plain HTML5, CSS3 and vanilla JavaScript. It uses no frameworks, no libraries and no backend.

> **Note:** this is a student project. Nothing on this site places an order. Customers send their inquiry through the studio's Messenger, Facebook page or Google Form. "Starting price" amounts come from the studio's October 2025 price guide; "Sample price" amounts are placeholders.

## Features

- **3D Cake Builder:** choose tiers, flavor, finish, colors, decorations and a message, and see the cake in live 3D (native WebGL). It has a live price, undo, save and load, a downloadable design sheet, and add to cart.
- **Cakes catalog:** filter by category, share filtered links (`cakes.html?category=...`) and add cakes to the cart.
- **Cart with a receipt summary:** change quantities, remove items, see a receipt-style estimate, and generate an inquiry message for the studio. The cart is saved in the browser.
- **Freebies:** pick pastries from a pastry case by clicking or by drag and drop, up to a set limit, then claim them.
- **Gallery:** photos of the studio's work, with category filters and a lightbox that works with the keyboard.
- **Home:** an occasion picker (Birthday, Wedding, Christening) and a "Look closer" photo zoom.
- **Contact:** a validated contact form, plus the studio's location and contact details.
- **Accessible and responsive:** works from 375px phones to desktop and can be used with a keyboard only. In our November 2026 Lighthouse mobile audit, all 8 pages scored 100 for Accessibility, Best Practices and SEO.

## Team

| Member | Role and work |
|---|---|
| **Shanti** | Team lead. GitHub repo and Vercel deployment, shared styles (`css/base.css`, `css/layout.css`), the header, navigation and footer (`js/nav.js`), the cart page redesign and receipt (`css/cart.css`), reviews and merges, QA and Lighthouse checks, and this README |
| **Kate** | Home, About and Gallery pages (`js/home.js`, `js/gallery.js`, `js/lightbox.js`), photos, the business profile, design decisions, credits, decoration SVGs and the final documentation |
| **Stacey** | Cakes and Cart pages (`js/filter.js`, `js/cart-store.js`, `js/cart.js`) and the builder's menu and price data (`js/builder-data.js`) |
| **Danielle** | Contact and Freebies pages (`js/validation.js`, `js/freebies.js`, `css/contact.css`, `css/freebies.css`) |
| **Jehna** | The 3D Cake Builder (`builder.html`, `css/builder.css`, `js/builder*.js`, `js/cake-*.js`), the 3D cake models and the test suite |

Each member's tasks are in [tasks/](tasks/), and their own write-up is in [docs/](docs/) (for example, [docs/shanti.md](docs/shanti.md)).

## Pages

| Page | File | Owner |
|---|---|---|
| Home | `index.html` | Kate |
| About | `about.html` | Kate |
| Cakes | `cakes.html` | Stacey |
| Design a Cake | `builder.html` | Jehna |
| Freebies | `freebies.html` | Danielle |
| Gallery | `gallery.html` | Kate |
| Cart | `cart.html` | Stacey (page redesign by Shanti) |
| Contact | `contact.html` | Danielle |

## Documentation

- [docs/final-documentation.md](docs/final-documentation.md): the full project documentation (the PDF version will be added to `docs/`)
- [docs/business-profile.md](docs/business-profile.md): facts about the studio and their sources
- [docs/design-decisions.md](docs/design-decisions.md): colors, typography and layout choices
- [docs/credits.md](docs/credits.md): photos, fonts, icons and AI-assistance credits
- [PRD.md](PRD.md): the original project plan

## Run it locally

No install or build step is needed.

- **Quickest:** double-click `index.html` to open it in a browser.
- **Recommended:** in VS Code, install the **Live Server** extension, right-click `index.html` and choose **Open with Live Server**.

To run the builder and cart tests (needs [Node.js](https://nodejs.org/)):

```
node --test tests/cake-renderer.test.cjs
```

## Folder structure

```
index.html  about.html  cakes.html  builder.html
freebies.html  gallery.html  cart.html  contact.html
css/
  base.css          design tokens (colors, fonts, spacing), reset, typography
  layout.css        header, navigation, footer, grid
  components.css    buttons, cards, badges, forms
  pages.css, about.css, contact.css, freebies.css, cart.css, builder.css
js/
  nav.js            menu, active page, cart badge, back-to-top (every page)
  cart-store.js     shared cart saved in localStorage (every page)
  cart.js           Cart page and receipt
  filter.js         Cakes filter
  home.js           occasion picker and photo zoom
  gallery.js        Gallery filter
  lightbox.js       Gallery lightbox
  validation.js     Contact form
  freebies.js       Freebies pastry case
  builder*.js       Cake Builder: data, controls, workspace, design sheet
  cake-*.js         Cake Builder: WebGL renderer, 3D models, details
images/             photos, cake models, freebies icons, decorations, favicon
docs/               project documentation and each member's report
tasks/              each member's phase tasks
tests/              builder and cart tests
```

## How we work

1. `git checkout main`, then `git pull`.
2. Make a branch: `git checkout -b yourname/short-task`.
3. Change only your own files, and ask the owner before touching a shared file.
4. Push and open a pull request to `main`. Shanti reviews and merges it.
5. Check your page on the live site after it's merged.

## Deployment

Hosted on **Vercel** and connected to this GitHub repo. Every merge to `main` redeploys the site automatically (framework preset "Other", no build command, root output directory). `.vercelignore` keeps `tests/` and the raw 3D model files out of the deployment.

## Credits

Fonts: [Cormorant Garamond](https://fonts.google.com/specimen/Cormorant+Garamond) and [Inter](https://fonts.google.com/specimen/Inter) from Google Fonts. Business information and photos come from the [Crazy Cake Lady Facebook page](https://www.facebook.com/crazycakeladyiloilo), used with the owner's permission. Full credits for images, icons and AI assistance are in [docs/credits.md](docs/credits.md).
