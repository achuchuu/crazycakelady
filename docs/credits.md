# Credits and acknowledgements

Kate compiled the original photo and artwork credits. The [project credits](THIRD-PARTY.md) also cover the 3D assets and their permission records.

## Photos

All cake photos belong to **Crazy Cake Lady** and are used with the owner's permission.
They were saved from the studio's Facebook page (https://www.facebook.com/crazycakeladyiloilo)
on 2026-11-20, then resized and compressed by Kate. For the original lightbox and hero, Kate prepared
a large version of each photo (up to 1000px wide) and a cropped 400 × 500px thumbnail with the suffix `-thumb.jpg`.

The team reports permission to use the photos. Kate’s screenshot of the approval is still pending in [the evidence folder](evidence/).

Kate prepared these 37 photos for the original Gallery. Home and About still use the selections listed below. The [current Gallery](../cakes.html) uses Stacey’s [11 catalog photos](#cakes-page-photos).

| Files (in `images/gallery/`) | Also used on |
|---|---|
| `peach-flower-tall-cake.jpg`, `-thumb.jpg` | Home hero |
| `painted-landscape-cake.jpg`, `-thumb.jpg` | Home "The studio" |
| `hot-air-balloon-bunny-cake.jpg`, `-thumb.jpg` | Home picker (Birthday), Home photo fan |
| `white-orchid-tiered-cake.jpg`, `-thumb.jpg` | Home picker (Wedding) |
| `white-cross-peony-cake.jpg`, `-thumb.jpg` | Home picker (Christening), Home hero polaroid |
| `lemon-blue-flower-cake.jpg`, `-thumb.jpg` | Home hero polaroid |
| `pink-rose-cross-cake.jpg`, `-thumb.jpg` | Home photo fan |
| `sculpted-robot-cake.jpg`, `-thumb.jpg` | Home photo fan |
| `yellow-four-tier-cake.jpg`, `-thumb.jpg` | Home photo fan |
| `sunflower-vase-cake.jpg`, `-thumb.jpg` | About (shelf) |
| `dragon-pillar-cake.jpg`, `-thumb.jpg` | About (shelf) |
| `peacock-blossom-cake.jpg`, `-thumb.jpg` | About (shelf) |
| `orange-dahlia-cake.jpg`, `-thumb.jpg` | About (design section) |
| `draped-ivory-cake.jpg`, `-thumb.jpg` | |
| `biscuit-tower-cake.jpg`, `-thumb.jpg` | |
| `perfume-bottle-cake.jpg`, `-thumb.jpg` | |
| `blue-porcelain-cake.jpg`, `-thumb.jpg` | |
| `stone-block-cake.jpg`, `-thumb.jpg` | |
| `floral-skull-cake.jpg`, `-thumb.jpg` | |
| `golf-bag-cake.jpg`, `-thumb.jpg` | |
| `navy-painted-cake.jpg`, `-thumb.jpg` | |
| `magnolia-marble-cake.jpg`, `-thumb.jpg` | |
| `wildflower-tiered-cake.jpg`, `-thumb.jpg` | |
| `rustic-peony-cake.jpg`, `-thumb.jpg` | |
| `bark-peony-cake.jpg`, `-thumb.jpg` | |
| `tulip-vase-cake.jpg`, `-thumb.jpg` | |
| `brown-rose-cake.jpg`, `-thumb.jpg` | |
| `blue-blossom-cake.jpg`, `-thumb.jpg` | |
| `sage-gold-cake.jpg`, `-thumb.jpg` | |
| `green-marble-cake.jpg`, `-thumb.jpg` | |
| `woven-gold-cake.jpg`, `-thumb.jpg` | |
| `garden-rose-cake.jpg`, `-thumb.jpg` | |
| `camper-van-cake.jpg`, `-thumb.jpg` | |
| `golden-rose-cake.jpg`, `-thumb.jpg` | |
| `white-ballroom-cake.jpg`, `-thumb.jpg` | |
| `blue-yellow-drape-cake.jpg`, `-thumb.jpg` | |
| `painted-portrait-cake.jpg`, `-thumb.jpg` | |

All batches of photos were saved on 2026-11-20. Two photos from the folder were left out on purpose:
one showed a couple's names on the event backdrop, and one repeated the white orchid cake.
The founders' names (Sofia and Paul), shown on the About page, were provided by Kate on 2026-11-20.

**Logo:** `images/logo.png` is the studio's Facebook profile picture (a line drawing of a woman
holding a whisk), resized to 400x400. Used on the About page. Same permission as the photos.

The photos are credited here rather than under each picture on the pages.

## Cakes page photos

Stacey added the 11 Gallery photos in `images/cakes/` on 2026-11-23. Each one is from a
Crazy Cake Lady Facebook post, used with permission (confirmed by Stacey, 2026-11-23). The post
for each photo is listed in [the offerings list](offerings.md), in the same order. Each file is 800 x 600 `.webp`.

| File (in `images/cakes/`) | Cake |
|---|---|
| `birthday-blueberry-rectangular.webp` | 1. Rectangular blueberry floral birthday cake |
| `birthday-draped-floral.webp` | 2. Draped white floral birthday cake |
| `birthday-three-tier-sculpted.webp` | 3. Three-tier white birthday cake with sculpted wrap |
| `wedding-greenery-citrus.webp` | 4. Round white wedding cake with greenery and citrus |
| `wedding-two-tier-sheer.webp` | 5. Two-tier white wedding cake with sheer fabric look |
| `wedding-three-tier-tulips.webp` | 6. Three-tier cream wedding cake with tulips and mini cats |
| `christening-peonies-cross.webp` | 7. Christening cake with peonies and cross |
| `christening-wavy-fluted-cross.webp` | 8. Christening cake with wavy fluted tier and cross |
| `custom-moana.webp` | 9. Moana-themed custom cake |
| `custom-mech.webp` | 10. Mech-themed custom cake |
| `custom-star-wars.webp` | 11. Star Wars-themed three-tier custom cake |

The table keeps the original photo titles. For cake 6, the listing describes three tiers. The [builder](../js/builder/logic/gallery.js) counts two cake tiers and treats the tilted vase as a separate part.

Cakes 9 to 11 show characters owned by other companies (Moana, Star Wars). They are the studio's
own posted cakes; the owner should confirm she is fine with us showing them.

Stacey created `images/custom-cake.webp` with AI assistance as a placeholder illustration for the original cart.

## Builder decorations

Kate created these eight original SVG drawings with Claude on 2026-11-23 for the builder’s decoration step. They remain part of the team’s design work. Personalize uses the separate [3D decoration packs](THIRD-PARTY.md#visual-sources).

| File (in `images/decorations/`) |
|---|
| `candle.svg` |
| `star-topper.svg` |
| `heart-topper.svg` |
| `strawberry.svg` |
| `sprinkles.svg` |
| `flower.svg` |
| `macaron.svg` |
| `happy-birthday-topper.svg` |

## Other site images

| File | What it is | Source |
|---|---|---|
| `images/favicon.svg` | small two-tier cake icon | drawn by Shanti with AI help (Claude) |
| `images/cake-bases/` | Still previews of the earlier cake bases | Jehna’s earlier work included Blender exports and generated tiers. The current builder [generates standard tiers in JavaScript](../js/builder/viewer/cake.js). |
| `assets/models/cakes/` | Gallery cake models | Modeled in Blender by Jehna using the studio’s cake photographs as references. See [Jehna’s report](jehna.md#my-work-in-blender). |

## Freebies illustrations

SVG icons used on the Freebies page, added by Danielle.

| Icon | Source |
|---|---|
| cookie | https://www.svgrepo.com/svg/405024/cookie |
| cupcake | https://www.svgrepo.com/svg/484878/cupcake-illustration |
| macaron | https://www.svgrepo.com/svg/540500/macaron |
| brownie | https://allsvgicons.com/pack/iconito/#brownie |
| croissant | https://www.svgrepo.com/svg/405149/croissant |

## Fonts

| Font | Used for | Source | License |
|---|---|---|---|
| Cormorant Garamond | Headings | Google Fonts | SIL Open Font License |
| Inter | Body text | Google Fonts | SIL Open Font License |

## Business information

The business name, tagline, address, Facebook page, Messenger link and order form link come from
the Crazy Cake Lady Facebook page (https://www.facebook.com/crazycakeladyiloilo), checked 2026-11-03.
The map location (10.73823, 122.56608) is the pin on their Facebook page, checked 2026-11-20.

The "How it started" timeline on the About page, and the notes on stable ganache and
humidity-proof fondant, come from the owner's Facebook post of 2025-10-14
("Unfiltered Thoughts: We created a livelihood, but forgot to live."), copied by Kate on 2026-11-20.

These facts on the Home page come from the studio's own **pre-order form**
(https://forms.gle/98WqpED2pMQmi15fA), copied by Kate on 2026-11-20:
- two-person team, small-batch, limited number of orders; specializes in floral cake designs
- decorations handcrafted in sugar; white chocolate or chocolate ganache with rice paste fondant
- flavors: vanilla, chocolate, carrot; custom sketch available for a fee
- pickup between 1:00 PM and 5:00 PM; delivery subject to availability, with a fee
- the form is an inquiry; the date is reserved only once payment is made
- Instagram: https://www.instagram.com/crazycakeladyiloilo/

Prices and delivery rates come from the studio's own published guides, saved in `docs/evidence/`:
- `price-guide-intimate-2025-10.jpg`: Intimate Events price guide, dated October 2025
- `price-guide-big-events-2025-10.jpg`: Big Events price guide, dated October 2025
- `delivery-rates.jpg`: delivery rates (undated)

The studio’s guides give starting prices that may change without notice. Gallery listings are priced on inquiry. The [builder](jehna.md#details-that-mattered-to-me) separates known amounts, sample extras and choices that require a custom quote.

## AI assistance

Every member used AI and logged it in their own file, as the course requires:

| Member | Tool | Log |
|---|---|---|
| Kate | Claude | `docs/kate.md` |
| Shanti | Claude Code | `docs/shanti.md` |
| Stacey | AI assistant | `docs/stacey.md` |
| Danielle | Claude | `docs/danielle.md` |
| Jehna | ChatGPT, Codex and Claude | [Design a Cake](jehna.md#ai-assistance) |
