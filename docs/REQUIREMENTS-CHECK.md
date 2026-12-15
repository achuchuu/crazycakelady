# Course requirements check

## Submission status

| Requirement | How it is met and where to check | Status |
| --- | --- | --- |
| Vanilla static site | Seven HTML entries, local CSS and ES modules. See builder.html 569–570. No package manifest, build system, server code, import map or remote JS. Only Google Fonts supplies an external stylesheet. | Met locally |
| Graphics and prohibited libraries | js/builder/viewer/preview.js 94 starts native WebGL, glb.js 5 reads models and reference.js 168 mounts Gallery geometry. No three.js, UI framework or third-party loader. | Met |
| Home, About, products, Contact | Main headings in index.html 69, about.html 67, cakes.html 69, contact.html 61. Extras in freebies.html 66, cart.html 61 and builder.html 74. | Met |
| Menu and navigation | js/shared/nav.js 14 setMenuOpen and 88 updateBackToTop. js/pages/home.js 15 showOccasion. | Passed |
| Form | js/pages/contact.js 134 validateField, 145 validateAll, 157 showSummary. contact.html 86 and 186 disclose local practice only. Lines 90 and 184 announce feedback. | Passed |
| Catalog and cart | js/pages/gallery.js 29 applyFilter, js/pages/freebies.js 84 togglePastry, js/shared/cart-store.js 242 updateQty and 247 removeItem. Demo disclosure in freebies.html 62. Inquiry limits in cart.html 98–107 and 144–150. | Passed |
| Builder | js/builder/state/store.js 155 setState, state/history.js 17 remember, ui/connect.js 54 subscribeViews, logic/pricing.js 111 calculatePrice and logic/serialize.js 305 share. | Ten matching designs and estimates |
| Responsive and accessible controls | css/base.css 70 focus ring, js/builder/ui/components/choices.js 5–30 radio groups and keyboard handling. Four widths and 48 states checked. See [testing](TESTING.md). | Automated checks passed |
| Static paths and assets | 1,152 references checked using exact case. All 29 GLBs used. No broken internal paths, 404s or unused website files found. | Passed |
| Maintainability | 70 lines in the builder entry and a dedicated module for each step. 43 functions still exceed 40 lines. The longest is the 73-line placement search. Some geometric and validation routines retain deeper nesting. | Partial |
| Business facts and attribution | See the inventory below and [credits](THIRD-PARTY.md). Confirm business facts, photo permission and asset licenses. | Owner review |
| Deployment | Clean clone served from the repository root without dependencies. No production deployment or external submission performed. | Live test pending |

The eleven files above 1 MiB are required by the Gallery. In `assets/models/cakes/` they are `birthday-blueberry-rectangular.glb`, `birthday-draped-floral.glb`, `birthday-three-tier-sculpted.glb`, `christening-wavy-fluted-cross.glb`, `custom-moana.glb`, `custom-star-wars.glb`, `sculpted-robot-cake.glb`, `tulip-vase-cake.glb`, `wedding-greenery-citrus.glb`, `wedding-two-tier-sheer.glb` and `white-cross-peony-cake.glb`. Each is selected on demand.

## Findings before cleanup

The local baseline is commit 4927c23 on polish. The tag before-polish marks the earlier starting commit f134af9. The two differ because the working copy already included the new builder and assets.

| Requirement | Evidence and check in the baseline | Result |
| --- | --- | --- |
| Static hosting | Seven root HTML files, linked CSS and deferred or end of body scripts. No package or lock files, node_modules, build config, preprocessor, TypeScript, server or vercel.json | Met locally |
| Allowed technology | HTML, CSS and browser APIs. The full text scan found plain words such as next and solid and locally defined dollar sign DOM lookups. No UI libraries, import maps, remote JS, framework class systems, eval, document.write or inline event handlers. The only remote stylesheet is Google Fonts | Met |
| Graphics | js/cake-renderer.js creates the WebGL program. js/studio-glb.js parses local binary assets and js/gallery-cakes.js imports reference-view.js. No three.js, OrbitControls or GLTFLoader | Met |
| Required pages | index.html 68, about.html 67, cakes.html 68 and contact.html 60. Also freebies.html 65, cart.html 60 and builder.html 72 | Met |
| Menu, page navigation | js/nav.js 21 setMenuOpen and updateBackToTop, js/home.js showOccasion. Opened and closed the menu, changed occasion and returned to top | Met |
| Form | js/validation.js 177–224 validateField, validateAll and showSummary. Empty, invalid phone and email, then valid local summary. contact.html 183–191 explicitly says nothing is sent or stored | Met |
| Catalog and inquiry | js/filter.js applyFilter, js/freebies.js 114 togglePastry, js/cart.js 50 makeRow. Filtered, added and changed quantity, removed a cake and picked three freebies | Met |
| Builder | js/builder.js 642 setState, 718 undo and 728 redo. Five steps and ten saved test cases including foliage and Gallery | Met |
| Usability | All seven pages and five steps at 320, 390, 820 and 1440 pixels. One main heading, logical headings, language, titles, viewport, landmarks, labels and image alt attributes, no duplicate IDs or horizontal overflow | Met in automated checks |
| Internal paths | Exact case membership check of 880 references including imports and generated model paths. No missing files or fragments. No console errors or warnings | Met |
| Delivery weight | 397 candidates for review, 31 live tree files over one MiB including unused binary copies. Development screenshots, sources and tests are mixed with website files | Cleanup needed |
| Data and permission | Contact, prices, business claims and photography need signoff. No private key or credential patterns found | Owner review |
| Deployment | Direct HTML URLs are supported by a basic static server. No production changes requested | Live check pending |

## Business review

The public statements are project inputs. The studio should check the claims, numbers and destinations before launch.

- Home line 221 lists the starting amount. Home introduces a fine art cake business in Iloilo and a starting price of ₱6,000. About lines 85–171 describe a November 2019 start, a home studio, long working days, founders Sofia and Paul, limited capacity, materials, process and a ₱600 custom sketch. The follower claim on line 252 is dated November 2026. Confirm those statements and the featured cake descriptions.
- The October 2025 guide in About lines 195–223 and js/builder/data/prices.js 1–17 lists one standard tier ₱6,000, tall ₱10,000, two ₱15,000, three ₱25,000, four ₱40,000 and five ₱60,000. Only the bottom tier is edible in the standard multi tier estimate. A custom quote is needed for an all edible stack. Confirm the guide and the ten servings per kg estimate.
- The sample amounts come from js/builder/data/prices.js and js/builder/data/options.js. The sample square surcharge is ₱100. Chocolate and vanilla fillings add zero. Ube, mocha and strawberry add ₱100 each. Smooth adds zero and other finishes need a quote. Sample piece prices are candle zero, star and heart ₱50 each, strawberry ₱30, sprinkles ₱20, flower ₱40, macaron ₱60 and birthday topper ₱80. Variants without a price require review. Greenery is included. Historical fallback values ₱800, ₱1,500, ₱2,200 and ₱500 per extra tier do not set the active guide.
- About lines 228–245 list pickup from 1 to 5 pm, delivery subject to availability, Iloilo from ₱300, Guimaras and Carles ₱4,000 each, Capiz ₱5,000, Aklan ₱6,000, Antique ₱7,000, Boracay ₱8,000 and outside Panay from ₱15,000. Check every rate and date with the owner.
- Contact lines 67–79 give Alta Tierra Village, Jaro, Iloilo City 5000, +639613292717 and 9 am to 5 pm. Confirm the number, hours, pickup distinction and Maps pin.
- Gallery shows examples for inquiry. Freebies are explicitly a three item demo at zero. The contact page checks input and prepares a copyable summary. The cart stores an inquiry locally and does not place an order or take payment.

## External destinations

Check the accounts, addresses and order form with the owner. Links come from the site footer and the About and Contact pages.

- <https://forms.gle/98WqpED2pMQmi15fA>
- <https://m.me/crazycakeladyiloilo>
- <https://www.facebook.com/crazycakeladyiloilo>
- <https://www.facebook.com/crazycakeladyiloilo/reels/>
- <https://www.google.com/maps/search/?api=1&query=10.73823,122.56608>
- <https://www.google.com/maps/search/?api=1&query=Alta+Tierra+Village+Jaro+Iloilo+City>
- <https://www.instagram.com/crazycakeladyiloilo/>
