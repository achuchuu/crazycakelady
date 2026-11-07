# Crazy Cake Lady

A website for **Crazy Cake Lady**, a fine art cake studio in Alta Tierra Village, Jaro, Iloilo City. Customers can browse cakes, design their own cake in a 3D Cake Builder, pick freebies in a pastry-shop scene, collect everything in a cart, and send an inquiry to the bakery themselves.

Final project for **Web Design and Development**. Built with plain HTML5, CSS3 and JavaScript: no frameworks, libraries or backend.

**Live site:** https://crazycakelady.vercel.app/

> This is a student project. Prices marked "Sample price" are not the bakery's real prices, and photos marked "Sample photo" or "AI placeholder" are not the bakery's own work. Nothing on this site places an order; customers send their inquiry through Messenger, Facebook or the bakery's Google Form.

## Team

| Member | Owns |
|---|---|
| **Shanti** (team lead) | Repo and Vercel deploy, shared styles (`css/base.css`, `css/layout.css`), header/nav/footer, `js/nav.js`, builder tools (`js/builder-tools.js`: undo, duplicate, save/load, PNG export), this README |
| **Kate** | Home, About and Gallery pages, gallery lightbox (`js/lightbox.js`), images, business profile and documentation |
| **Stacey** | Cakes and Cart pages, product filter (`js/filter.js`), cart storage (`js/cart-store.js`, `js/cart.js`), builder options and sample prices (`js/builder-data.js`) |
| **Danielle** | Contact and Freebies pages, form validation (`js/validation.js`), freebies pastry case (`js/freebies.js`), owner contact |
| **Jehna** | 3D Cake Builder page (`builder.html`, `css/builder.css`, `js/builder.js`): CSS 3D cake, options and live price |

Each member's step-by-step tasks are in [tasks/](tasks/). The full spec is in [PRD.md](PRD.md).

## Pages

| Page | File |
|---|---|
| Home | `index.html` |
| About | `about.html` |
| Cakes | `cakes.html` |
| Design a Cake (3D builder) | `builder.html` |
| Freebies | `freebies.html` |
| Gallery | `gallery.html` |
| Cart | `cart.html` |
| Contact | `contact.html` |

## Run it locally

No install or build step is needed.

- **Quickest:** double-click `index.html` to open it in your browser.
- **Recommended:** in VS Code, install the **Live Server** extension, right-click `index.html` and choose **Open with Live Server**. The page reloads every time you save.

## Folder structure

```
index.html  about.html  cakes.html  builder.html
freebies.html  gallery.html  cart.html  contact.html
css/
  base.css          design tokens, reset, typography
  layout.css        header, nav, footer, grid, shared decorations
  components.css    buttons, cards, badges, forms, gallery
  builder.css       3D builder
  freebies.css      pastry-shop scene
js/
  nav.js            mobile menu, active link, back-to-top (every page)
  cart-store.js     shared cart storage + header cart count (every page)
  filter.js         Cakes filter
  validation.js     Contact form
  lightbox.js       Gallery lightbox
  builder-data.js   builder options + sample prices
  builder.js        3D cake, options, price
  builder-tools.js  undo, duplicate, save/load, PNG export
  cart.js           Cart page
  freebies.js       Freebies page
images/             photos and builder decorations
docs/               project documentation, one file per member
tasks/              each member's phase tasks
```

## How we work

1. `git checkout main`, then `git pull`.
2. Make a branch: `git checkout -b yourname/short-task`.
3. Change only your own files. Ask the owner before touching a shared file.
4. Push and open a pull request to `main`. Shanti reviews and merges, and Vercel redeploys automatically.
5. Check your page on the live URL after it's merged.

## Deployment

Hosted on **Vercel**, connected to this GitHub repo. Every merge to `main` redeploys the site automatically (Framework Preset: Other, no build command, root output directory).

## Credits

Fonts: [Cormorant Garamond](https://fonts.google.com/specimen/Cormorant+Garamond) and [Inter](https://fonts.google.com/specimen/Inter) from Google Fonts. Business information comes from the [Crazy Cake Lady Facebook page](https://www.facebook.com/crazycakeladyiloilo).

Full credits for images, icons and AI assistance are in [docs/credits.md](docs/credits.md) (written by Kate).
