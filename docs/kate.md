# Kate: Documentation, Crazy Cake Lady

**Role:** Business research and content development, Home, About and Gallery pages, image preparation, builder decorations, credits and final documentation.  
**Live site:** https://crazycakelady.vercel.app/  
**Files owned:** `index.html`, `about.html`, `gallery.html`, `css/pages.css`, `css/about.css`, the Gallery section of `css/components.css`, `js/home.js`, `js/gallery.js`, `js/lightbox.js`, `images/gallery/`, `images/decorations/`, `images/logo.png`, and the documentation assigned under Phase 7.

## Task progress

| Phase | Task | Status |
|---|---|---|
| 1 | Business research, verified information and business profile | Completed (`docs/business-profile.md`) |
| 2 | Design rationale, image preparation and asset credits | Completed (`docs/design-decisions.md`, `docs/credits.md`; 37 gallery images prepared) |
| 3 | Home and About pages | Completed and merged |
| 4 | Builder option names and descriptions | Coordination with Jehna; the Builder currently contains its own option text |
| 5 | Builder decoration artwork | Completed (8 SVG files in `images/decorations/`) |
| 6 | Gallery and lightbox | Completed and merged |
| 7 | Final documentation and Builder QA | Documentation drafted; evidence screenshots and the consolidated QA checklist remain pending, as does Builder QA |

## Work completed

### Business research and content development

- Compiled the business profile using the studio's Facebook page, pre-order form, published price guides, delivery information and the owner's post describing the studio's background.
- Recorded the business description, location, products and services, ordering process, target audience and website objectives in `docs/business-profile.md`.
- Prepared `docs/design-decisions.md` to document the rationale for the typography, color palette, responsive layout, image treatment and accessibility considerations.
- Organized the business information and image sources in `docs/credits.md`, distinguishing verified information from details that were not confirmed by the available sources.

### Home page

- Developed the page structure and visual direction around the identity of Crazy Cake Lady as a fine art cake studio.
- Incorporated a hero section featuring the studio's cake photography, supporting image elements and a bakery-inspired awning treatment.
- Organized the studio's offerings into a menu-board section and presented the inquiry process through a three-step sequence.
- Implemented the featured-cake interaction through the occasion selector for Birthday, Wedding and Christening, together with the image-zoom interaction in `js/home.js`.
- Added a price callout using the published starting-price information.

### About page

- Developed an editorial-style presentation of the studio's background, including a timeline based on the owner's published account.
- Prepared the founders' and team section using the information collected during the business research.
- Presented the studio's design approach, cake construction, available sizes and published starting prices, together with the available delivery information.
- Used supporting cake photographs and structured visual sections to distinguish the About page from the Home page.

### Gallery and lightbox

- Prepared a collection of 37 cake photographs, organized into an exhibition-style gallery with individual labels.
- Implemented category filters for Floral, Painted & Textured, Sculpted, and Kids & Christening cakes through `js/gallery.js`.
- Implemented the lightbox using the HTML `<dialog>` element in `js/lightbox.js`, with previous and next controls, keyboard navigation, Escape-to-close behavior, wraparound navigation and focus restoration to the selected image.
- Adjusted hover-dependent presentation for touch devices so that interaction does not remain in a hover state after tapping.

### Image preparation and builder decorations

- Prepared large image versions for the hero and lightbox, alongside 400 × 500 px thumbnails for gallery display. Image files were optimized to remain below the project's 200 KB limit.
- Selected and organized the studio photographs for use across the Home, About and Gallery pages. Images containing identifiable event names and duplicate photographs were excluded.
- Created eight SVG decoration assets for the Cake Builder: candle, star, heart, strawberry, sprinkles, flower, macaron and Happy Birthday topper.
- Organized image sources and acknowledgements in `docs/credits.md`.

### Documentation

Prepared the following project documentation:

- `docs/business-profile.md` — business background, verified information, audience and website objectives.
- `docs/design-decisions.md` — rationale for the visual system, layout, image use and accessibility decisions.
- `docs/credits.md` — image, font, business-information and other asset acknowledgements.
- `docs/final-documentation.md` — consolidated project documentation.

## Testing and verification

The Home, About and Gallery pages were reviewed at viewport widths of 375 px, 768 px and 1280 px. The checks covered responsive layout, horizontal overflow, image loading and the main page interactions.

| Area | Verification |
|---|---|
| Responsive layout | Reviewed at 375 px, 768 px and 1280 px |
| Images | Checked image loading and prepared image variants |
| Home page | Checked the occasion selector and image-zoom interaction |
| Gallery | Checked category filters and displayed image labels |
| Lightbox | Checked previous/next controls, keyboard navigation, Escape-to-close and focus restoration |
| Touch interaction | Reviewed gallery behavior on phone-sized layouts |

## Problems and solutions

| Issue encountered | Resolution |
|---|---|
| Initial page layouts did not sufficiently reflect the studio's identity | Revised the visual direction to incorporate bakery-inspired details and an editorial presentation of the cake photographs |
| Studio photographs were unavailable before permission was obtained | Used placeholder illustrations during the initial design stage and incorporated the studio photographs after permission was granted |
| Several image files had incorrect labels or filenames | Cross-checked the affected images, corrected their names and reviewed the corresponding gallery entries |
| The Home page contained more information than necessary | Prioritized the main offerings and inquiry process on Home, moving supporting business information to About |
| The About page lacked a distinct purpose in relation to Home | Reorganized its content around the studio's background, team, design approach, cake details and delivery information |
| Hover effects were not suitable for touch-based interaction | Restricted hover-specific effects to devices that support hover and adjusted the lightbox interaction for touch use |
| A merge conflict occurred because `credits.md` had also been edited by another member | Consolidated the relevant acknowledgements into the shared credits document |

## AI assistance

**Tool used:** Claude (Anthropic), through VS Code. The project brief, PRD and assigned task file were provided as context during development.

I first established the intended organization and direction of my assigned pages by identifying their content, sections, key features and visual approach. I then used AI as a development assistant to help translate that plan into working code, refine the layouts, address implementation issues and prepare supporting assets and documentation. AI generated substantial portions of the code and some initial drafts; I reviewed the outputs, requested revisions where needed and decided which changes to retain.

| Phase / area | Assistance requested | Review and contribution |
|---|---|---|
| Home page | Technical assistance implementing the planned sections, visual elements and interactive features | Defined the page's content priorities and intended direction, then reviewed the generated implementation and requested adjustments to better match the planned layout. |
| About page | Assistance translating the planned content sections into the page layout and styling | Identified the business information to present, organized it around the studio's background, team, cake details and delivery information, and reviewed the resulting page. |
| Gallery and lightbox | Assistance implementing the gallery, category filters, responsive behavior and lightbox interactions | Determined the gallery's exhibition-style presentation and required interactions, then reviewed the implementation, including its behavior on smaller screens and keyboard navigation. |
| Business research and image use | Assistance organizing collected information and incorporating selected photographs | Gathered and checked information from the studio's public materials, selected photographs for the pages and documented their sources and attribution. |
| Builder decorations | Assistance preparing the eight SVG decoration assets | Identified the decoration assets needed for the Builder, reviewed the generated SVGs and organized the final files for integration. |
| Project documentation and Git | Assistance refining documentation and resolving the duplicated `credits.md` content | Organized the documentation according to the project requirements, reviewed the consolidated credits and managed the project changes. |

**Use of AI:** My work began with planning the structure, content requirements, features and visual direction for the assigned pages. I then consulted AI for technical assistance in implementing and refining those plans. AI contributed substantially to the code and initial drafts, while I provided the project-specific direction, gathered and checked business information, selected and prepared images, evaluated the suggested implementations, requested revisions and reviewed the pages and supporting documentation before retaining the results.
## Outstanding tasks

- [ ] Add the screenshot documenting the owner's photo permission to `docs/evidence/`.
- [ ] Coordinate with Jehna on the integration of the eight decoration SVGs into the Cake Builder.
- [ ] Complete the Cake Builder QA.
- [ ] Collect the remaining team screenshots and QA checklist for the final documentation.
