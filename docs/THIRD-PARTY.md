# Credits and permissions

## How the 3D preview works

Jehna modeled the replacement Gallery cakes in Blender. The website loads each Gallery design from a GLB file that stores its shapes and materials. The custom builder creates standard tiers in JavaScript from the visitor’s selections. Both use the browser’s native WebGL API to draw the preview. The controls use HTML, CSS and JavaScript. The site runs without Three.js or a third-party interface library. The [GLB reader](../js/builder/viewer/glb.js) handles the models used in this project.

## Visual sources

| Asset | Source and permission record |
| --- | --- |
| Heading and body fonts | Google Fonts supplies [Cormorant Garamond](https://fonts.google.com/specimen/Cormorant+Garamond) and [Inter](https://fonts.google.com/specimen/Inter). Project credits identify both as SIL Open Font License 1.1. Browser fallback fonts are available. |
| Studio photography and logo | [Crazy Cake Lady on Facebook](https://www.facebook.com/crazycakeladyiloilo) supplied the source photos in `images/gallery/`, the eleven Gallery pictures in `images/cakes/` and the profile artwork in `images/logo.png`. Team records report permission. Obtain and retain written owner approval for public display. The earlier credits marked proof as pending. Check the character-themed examples separately. |
| Site artwork | The project credits Shanti for the cake favicon and Kate for the eight decoration SVGs, both with AI assistance. Navigation and builder icons use local SVG and CSS. No icon kit is loaded. |
| Pastry illustrations | [Cookie](https://www.svgrepo.com/svg/405024/cookie), [cupcake](https://www.svgrepo.com/svg/484878/cupcake-illustration), [macaron](https://www.svgrepo.com/svg/540500/macaron) and [croissant](https://www.svgrepo.com/svg/405149/croissant) come from SVG Repo. [Brownie](https://allsvgicons.com/pack/iconito/#brownie) comes from the Iconito collection. Verify the license and credit terms for each illustration before publication. |
| Builder pictures | The twelve stills in `images/cake-bases/` show the original round and square cake bases. The six WebP samples in `images/builder-studio/` show the builder’s own finishes. The material images in `images/builder-finishes/` double as fallback samples. The eight pictures in `assets/flavors/` belong to the local project pack. Confirm the underlying art permissions. |
| Gallery cakes | Jehna modeled the 11 replacement cakes using the studio’s photographs as references. The [Gallery files](../assets/models/cakes/) match the supplied web exports. The [catalog](../js/builder/data/gallery.js) identifies the parts visitors can recolor. |
| Greenery | The supplied foliage pack contains six families with eighteen model variants, thumbnails and placement data. The models are under `assets/models/foliage/`. |
| Other decorations | The local flower, fruit, ornament, piping and topper packs include shape data, textures and thumbnails in `assets/models/`. The project records do not establish a general redistribution license. The team needs to retain permission records for these packs and the Gallery designs. |

The [Gallery post list](offerings.md) records the source of each listing. The [evidence folder](evidence/) contains the studio’s price and delivery guides.

## AI disclosure for the submission

Each member’s name links to their account of the work they did and the assistance they used.

| Team member | What we worked on | Where AI helped |
|---|---|---|
| [Kate](kate.md#ai-assistance) | Planned Home and About, checked the studio information, chose the photographs and reviewed the original gallery layout. | Claude wrote parts of the page code and gallery interactions, helped prepare the decoration illustrations and drafted sections of the documentation. |
| [Shanti](shanti.md#ai-assistance) | Chose the navigation and cart layouts, reviewed pull requests, decided what to merge and checked the live site. | Claude Code helped implement the shared styles and navigation, prepare pull requests and run browser tests. |
| [Stacey](stacey.md#ai-assistance) | Collected the 11 cake listings and photos, reviewed the catalog and checked keyboard focus after a cart item changed. | An AI assistant helped write the cake filter and cart code, resize images, draft alt text and test the cart. |
| [Danielle](danielle.md#ai-assistance) | Chose the pastries for Freebies, integrated the selection controls and checked the contact form with different inputs. | Claude suggested layouts, wrote parts of the form validation and pastry selection code, and helped organize test cases. |
| [Jehna](jehna.md#ai-assistance) | Chose the cake references, modeled the replacement cakes in Blender and specified how visitors should recolor parts and move decorations. | ChatGPT and Codex assisted with early 3D prototypes. Codex helped write and debug the viewer and automate browser tests. Claude helped draft the cleanup instructions, and ChatGPT helped edit the documentation. |

The [team credits](credits.md) list the sources for photographs, illustrations, fonts and icons.

Codex also assisted with code review, the JavaScript module refactor, the final layout checks, documentation and GitHub integration. The [cleanup results](TESTING.md) record the scope of the automated tests.
