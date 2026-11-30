# Crazy Cake Lady Website: Final Project Documentation

**Course:** Web Design and Development — Final Project  
**Project:** Crazy Cake Lady Website  
**Team:** Shanti (Team Lead), Kate, Stacey, Danielle, and Jehna  
**Deployed Website:** https://crazycakelady.vercel.app/  
**Source Repository:** https://github.com/achuchuu/crazycakelady  
**Documentation Compiler:** Kate Panique  
**Documentation Basis:** Consolidated from the team's individual contribution reports and project reference documents in the `docs/` directory.

---

## 1. Business Background and Profile

Crazy Cake Lady is a fine-art cake studio located in Alta Tierra Village, Jaro, Iloilo City. The studio is operated by Sofia and Paul. According to the owner's Facebook post dated October 14, 2025, the business was established in November 2019 and initially operated from a corner of the founders' home before transferring to a larger studio.

The studio specializes in custom floral cake designs, including decorations handcrafted from sugar. Its stated brand description is:

> “A fine art cake studio in Iloilo City. Thoughtfully designed, delicately made, inspired by you.”

The project research identified the following operational and business information:

| Category | Information |
|---|---|
| Digital channels | Facebook, Instagram, Messenger, and a Google Form for order inquiries |
| Ordering procedure | Customers submit an inquiry through the studio's order form. A date is reserved only after payment. |
| Published starting prices | The October 2025 price guides list starting prices from ₱6,000. These are dated reference prices; final prices are provided through quotation. |
| Pickup schedule | 1:00 PM–5:00 PM, as stated in the pre-order form |
| Delivery | Subject to availability. The published rate for Iloilo City and the province starts at ₱300. |

The complete research record, including source references and details requiring confirmation, is maintained in `docs/business-profile.md`.

## 2. Project Rationale and Objectives

The business primarily presents its products through social media and receives order inquiries through a Google Form. The project addresses the need for a centralized digital platform through which prospective customers can access business information, examine cake designs, review available options, and prepare an order inquiry.

The website integrates informational pages with interactive features. Its Cake Builder enables users to configure and preview a cake design before adding the configuration to the cart and proceeding to the studio's inquiry channel. This workflow is intended to help customers communicate their design preferences more clearly. These statements describe the project's intended functionality and objectives; they do not represent measured improvements in the business's existing operations.

The principal project objectives are to:

1. Develop a centralized website presenting the studio's profile, products, gallery, contact information, and ordering guidance.
2. Implement an interactive cake-customization interface that allows users to configure and preview design options.
3. Provide a cart-based workflow for organizing selected products or cake configurations before generating an inquiry.
4. Implement responsive page layouts and interaction patterns for desktop and mobile viewport sizes.
5. Apply usability and accessibility considerations to navigation, forms, interactive controls, and visual presentation.

## 3. Intended Users and Requirements

The website is designed for two principal user groups:

| User group | Description | Primary requirements |
|---|---|---|
| **Primary users: Prospective customers** | Individuals seeking custom cakes for weddings, birthdays, christenings, anniversaries, and other celebrations, including users accessing the site through mobile devices | Browse cake designs, review product information and starting prices, examine pickup and delivery details, configure a cake design, and submit an inquiry |
| **Secondary users: Business owners** | Sofia and Paul, who operate the cake studio | Present the studio's products and business information consistently and receive inquiries that communicate customers' design preferences |

These requirements informed the website's information architecture, page content, responsive layouts, and interactive functionality.

## 4. Visual Design and Interface Decisions

The visual system combines an editorial presentation with visual references associated with a specialty cake studio. The design decisions were applied across the website to maintain consistency while allowing each page to serve a distinct function.

### 4.1 Typography

The website uses **Cormorant Garamond** for headings and selected labels to establish an editorial visual hierarchy. **Inter** is used for body text, buttons, and form controls to support legibility across different viewport sizes. The fonts are loaded through Google Fonts.

### 4.2 Color System

The palette uses cream and blush for page and section backgrounds, dark chocolate for primary text, and orange for selected accents and interactive elements. Shared color and typography tokens are maintained in `css/base.css`.

The documented contrast checks distinguish combinations suitable for text from those intended for decorative use. The lighter orange is not used for normal-sized text on the cream background because it does not meet the documented contrast requirement. The darker orange (`#A24F14`) is used for text and buttons in the combinations identified as passing the checks. Refer to `docs/design-decisions.md` for the recorded color values and contrast results.

### 4.3 Layout and Responsive Behavior

The pages follow a mobile-first layout approach. The team recorded viewport checks at widths of 375 px, 768 px, and 1280 px. Layout adjustments account for available screen width, navigation behavior, image presentation, and the placement of interactive elements.

### 4.4 Page-Level Visual Treatment

- **Home page:** Uses bakery-inspired CSS illustrations and decorative components, including an awning, menu board, hanging price tag, and illustrated process steps.
- **About page:** Presents the studio's background and service information through a shop-window shelf, timeline, design brief, cake cross-section, cake-size presentation, and delivery-area illustrations.
- **Cakes page:** Presented as a vintage pâtisserie menu: a candy-stripe background, a scalloped lace "menu card" header with a ribbon bow, and doily-framed cake cards.
- **Gallery page:** Uses an exhibition-style image layout with descriptive labels accompanying the cake photographs.
- **Cake Builder:** Uses a comparatively neutral interface background to maintain visual emphasis on the cake preview and customization controls.

### 4.5 Accessibility Considerations

The documented interface decisions include semantic heading and control structures, visible keyboard-focus indicators, interaction support beyond pointer hover where applicable, and reduced-motion considerations. These measures were included to improve the accessibility and usability of the interface. The complete design rationale, specifications, and recorded contrast checks are provided in `docs/design-decisions.md`.

## 5. Information Architecture and Site Structure

The website is organized into eight pages. The page structure combines informational content, product browsing, interactive customization, and inquiry-related functions.

| Page | HTML file | Assigned member |
|---|---|---|
| Home | `index.html` | Kate |
| About | `about.html` | Kate |
| Cakes | `cakes.html` | Stacey |
| Contact | `contact.html` | Danielle |
| Design a Cake (3D Builder) | `builder.html` | Jehna |
| Freebies | `freebies.html` | Danielle |
| Gallery | `gallery.html` | Kate |
| Cart | `cart.html` | Stacey |

### 5.1 Navigation Structure

```text
Home
├── Cakes
├── Design a Cake
├── Freebies
├── Gallery
├── About
├── Contact
└── Cart
    └── Continue inquiry through the studio's order form or Messenger
```

The pages share common header and footer elements. The header contains the site logo, primary navigation, and cart indicator. The “Design a Cake” link is visually emphasized as a primary call to action.

## 6. Implemented Interactive Functionality

The website uses JavaScript to implement navigation behavior, product filtering, cart management, form validation, cake customization, and gallery interactions. The following table summarizes the principal functions recorded in the team's individual reports.

| Feature | Implementation file(s) | Assigned member | Technical description |
|---|---|---|---|
| Navigation | `js/nav.js` | Shanti | Implements the mobile navigation menu, current-page indication, and back-to-top control. The menu supports dismissal through the Escape key, an outside click, or selection of a navigation link. |
| Cake filtering | `js/filter.js` | Stacey | Implements category-based filtering, `?category=` query-parameter links, result-count status updates, and add-to-cart behavior. |
| Cart data management | `js/cart-store.js` | Stacey | Uses browser `localStorage` to persist cart data, update the header cart count, and accommodate designs added from the Cake Builder. |
| Cart interface | `js/cart.js` | Stacey | Implements quantity updates, item removal, cart clearing, total calculation, a receipt-style order summary beside the item list, and inquiry-message generation. The interface does not directly submit an order. |
| Contact form validation | `js/validation.js` | Danielle | Validates form fields, including date inputs, presents validation feedback, and displays a demonstration confirmation that clarifies that no message has been sent. |
| Freebies interaction | `js/freebies.js` | Danielle | Implements pastry selection with a selection limit, drag-and-drop interaction, a claim dialog, and add-to-cart functionality. |
| 3D Cake Builder | `js/builder.js` and related files | Jehna | Implements a native WebGL-based cake configurator with tier, flavor, finish, color, decoration, and message options. Additional functions include live price updates, undo, save/load, design-sheet generation, and add-to-cart behavior. |
| Home page interactions | `js/home.js` | Kate | Implements the Birthday, Wedding, and Christening occasion selector and the “Look closer” photo-zoom interaction. |
| Gallery filtering | `js/gallery.js` | Kate | Implements filtering across Floral, Painted & Textured, Sculpted, and Kids & Christening categories, including category counts. |
| Gallery lightbox | `js/lightbox.js` | Kate | Uses the native HTML `<dialog>` element to display an enlarged image. Supports previous/next navigation, keyboard arrow controls, Escape-to-close behavior, wrap-around navigation, and focus return to the selected image. |

The project implements more than the four JavaScript interactions specified in the project brief. Individual task ownership and contribution details are documented in:

- `docs/shanti.md`
- `docs/stacey.md`
- `docs/danielle.md`
- `docs/jehna.md`
- `docs/kate.md`

## 7. Development Technologies and Tools

The project was implemented using the following technologies and development tools:

| Technology or tool | Application in the project |
|---|---|
| **HTML5** | Defines the page structure and semantic content. |
| **CSS3** | Implements layout, typography, color tokens, responsive behavior, and visual components. |
| **Vanilla JavaScript** | Implements client-side interactions and interface behavior without a front-end framework. |
| **Native WebGL** | Provides the rendering technology for the 3D Cake Builder. The project does not use Three.js. |
| **Web Storage API (`localStorage`)** | Persists cart contents and saved designs in the user's browser. The project does not use a backend service or database. |
| **Google Fonts** | Supplies the Cormorant Garamond and Inter typefaces. |
| **Git and GitHub** | Support source-code version control and team collaboration through branches and pull requests. |
| **Vercel** | Hosts the deployed static website. |
| **Visual Studio Code and Live Server** | Support local development and browser-based testing. |
| **AI-assisted tools** | Were used by team members for selected development and documentation tasks. Individual disclosures are included in each member's report and summarized in `docs/credits.md`. |

## 8. Testing and Quality Assurance

Testing activities recorded in the team's QA notes were conducted on November 22–23, 2026. The notes identify Shanti as the tester for the live website using Chrome on desktop and mobile-device emulation.

### 8.1 Recorded Test Results

| Test area | Recorded result |
|---|---|
| Lighthouse mobile audits across all eight pages | Accessibility, Best Practices, and SEO scores were recorded as 100 for each tested page. |
| Responsive layout at 375 px | No horizontal overflow was recorded; navigation and cart access remained available. |
| Cakes page | Category filters, `?category=` links, and repeated addition of the same cake to the cart were tested successfully. |
| Cake Builder | A two-tier cake configuration, review, and add-to-cart workflow were tested. The displayed starting price was ₱15,000, and a 3D thumbnail was generated. |
| Freebies keyboard interaction | Pastry selection, the three-item limit, claim dialog, and Escape-key behavior were tested. |
| Cart functionality | Keyboard operation of quantity controls, a maximum quantity of 20, persistence after page reload, item removal, and cart clearing were tested. |
| Cart inquiry workflow | Validation errors and inquiry-message generation were tested. The interface does not indicate that an order has been submitted. |
| Browser console | No errors were recorded on the tested pages. |
| Cake Builder test suite | 130 tests passed, 0 failed, and 1 was skipped. |

Kate's individual QA notes additionally record checks of the Home, About, and Gallery pages at viewport widths of 375 px, 768 px, and 1280 px. These checks covered horizontal overflow, image loading, the occasion selector, photo zoom, gallery filtering, lightbox behavior, and hover behavior on touch devices.

### 8.2 Outstanding Verification Items

The following items were still identified as pending in the project records at the time this document was compiled:

- Testing on a physical mobile device.
- Completion of Danielle's QA checklist, if required for submission.
- Completion of the Cake Builder QA assigned to Kate.
- Confirmation of the source for the phone number and general opening hours displayed on the Contact page.

Lighthouse results are automated audit measurements for the tested pages and conditions. A score of 100 does not independently demonstrate full conformance with every applicable WCAG success criterion. Manual evaluation and testing across relevant interaction states and devices remain necessary.

## 9. Deployment and Hosting

The website is deployed on **Vercel** as a static site. According to the deployment procedure documented by Shanti, the project is configured as follows:

1. Open Vercel and select **Add New → Project → Import**.
2. Import the GitHub repository, `crazycakelady`.
3. Set the framework preset to **Other**.
4. Leave the build command empty and set the output directory to the repository root.
5. Configure changes merged into the `main` branch to trigger automatic deployments.
6. After deployment, access the live site and verify the updated pages.

The `.vercelignore` file excludes the `tests/` directory and raw 3D model files from the deployed output.

**Production URL:** https://crazycakelady.vercel.app/

### 9.1 Recorded Deployment Issue

The project records indicate that some pull requests displayed failed Vercel checks because the contributors' accounts were not members of the Vercel project. Shanti documented that this issue did not prevent production deployment and used a regular merge commit.

## 10. References, Assets, and Acknowledgements

The project uses business information, photographs, typefaces, illustrations, and other visual references. Their sources and attribution details are recorded in `docs/credits.md`.

- **Business information and photographic materials:** Crazy Cake Lady's Facebook page, Instagram account, pre-order form, October 2025 price guides, delivery-rate image, and the owner's Facebook post dated October 14, 2025. The project records state that permission was obtained for photograph use; however, the permission screenshot was still listed as pending in the project checklist.
- **Typography:** Cormorant Garamond and Inter, obtained through Google Fonts and distributed under the SIL Open Font License.
- **Freebies illustrations:** Pastry icons from SVG Repo and AllSVGIcons. Individual source links are listed in `docs/credits.md`.
- **Original project assets:** Decoration SVGs created for the Builder (not currently displayed by the 3D Builder, which draws its own decorations), the favicon, and placeholder drawings are credited in `docs/credits.md`.
- **Design references:** Tafa Lab's builder, CakeNote, and a pastry-shop design video were consulted as sources of inspiration. They are documented as references rather than project assets copied as finished designs.
- **Complete source and asset attribution:** `docs/credits.md`.

### 10.1 AI-Assisted Development Disclosure

Team members used AI-assisted tools for selected development and documentation activities. The scope of assistance, tasks performed, and individual review or contribution are described in each member's report:

- `docs/kate.md`
- `docs/shanti.md`
- `docs/stacey.md`
- `docs/danielle.md`
- `docs/jehna.md`

## 11. Project Evidence and Screenshots

The following screenshots were captured from the deployed website on December 1, 2026, at a desktop viewport of 1280 × 800 px and a mobile viewport of 375 × 812 px. Each shows the first screen of the page. The image files are stored in `docs/screenshots/`.

| Page | Desktop | Mobile |
|---|---|---|
| Home | <img src="screenshots/home-desktop.webp" alt="Home page on desktop" width="480"> | <img src="screenshots/home-mobile.webp" alt="Home page on mobile" width="160"> |
| About | <img src="screenshots/about-desktop.webp" alt="About page on desktop" width="480"> | <img src="screenshots/about-mobile.webp" alt="About page on mobile" width="160"> |
| Cakes | <img src="screenshots/cakes-desktop.webp" alt="Cakes page on desktop" width="480"> | <img src="screenshots/cakes-mobile.webp" alt="Cakes page on mobile" width="160"> |
| Design a Cake | <img src="screenshots/builder-desktop.webp" alt="Design a Cake page on desktop" width="480"> | <img src="screenshots/builder-mobile.webp" alt="Design a Cake page on mobile" width="160"> |
| Freebies | <img src="screenshots/freebies-desktop.webp" alt="Freebies page on desktop" width="480"> | <img src="screenshots/freebies-mobile.webp" alt="Freebies page on mobile" width="160"> |
| Gallery | <img src="screenshots/gallery-desktop.webp" alt="Gallery page on desktop" width="480"> | <img src="screenshots/gallery-mobile.webp" alt="Gallery page on mobile" width="160"> |
| Cart (with two cakes added) | <img src="screenshots/cart-desktop.webp" alt="Cart page on desktop" width="480"> | <img src="screenshots/cart-mobile.webp" alt="Cart page on mobile" width="160"> |
| Contact | <img src="screenshots/contact-desktop.webp" alt="Contact page on desktop" width="480"> | <img src="screenshots/contact-mobile.webp" alt="Contact page on mobile" width="160"> |

---

## 12. Pre-Submission Checklist

- [x] **Screenshots:** Desktop and mobile screenshots of all eight pages saved in `docs/screenshots/` (captured by Shanti from the live site on December 1, 2026; originally assigned to Stacey).
- [ ] **Danielle:** Complete the QA checklist, conduct a physical-device test, and confirm the source of the phone number and general opening hours displayed on the Contact page.
- [ ] **Kate:** Add the owner's photo-permission screenshot to `docs/evidence/` and complete the assigned Cake Builder QA.
- [ ] **Team:** Verify that the contribution descriptions in this document are consistent with each member's individual report.
- [ ] **Shanti:** Complete the final deployment and create the `v1.0` tag.
- [ ] **Team:** Export this document to PDF and commit it to `docs/` (required by the instructor; deadline December 11, 2026). A draft PDF is in `docs/`; it will be exported again after the remaining items are complete.

*This document consolidates the project information and team records available at the time of compilation. Outstanding items should be completed or updated, and factual details should be rechecked before final submission.*
