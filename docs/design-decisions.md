# Design Decisions

**Prepared by:** Kate Panique  
This document outlines the design decisions applied to the Home, About, and Gallery pages. The shared color and typography tokens are defined in `css/base.css`, which is maintained by Shanti.

## Typography

| Font | Used for | Rationale |
|---|---|---|
| **Cormorant Garamond** (500, 700) | Headings, italic labels, and prices | The serif typeface supports the studio's elegant, fine-art-inspired visual identity. Its italic style also adds a handcrafted quality to selected labels. |
| **Inter** (400, 600) | Body text, buttons, and forms | The sans-serif typeface provides clear, readable text, including on smaller mobile screens. |

Both typefaces are sourced from Google Fonts and are distributed under the SIL Open Font License. Heading sizes use CSS `clamp()` to scale responsively while remaining within defined minimum and maximum sizes.

## Color Palette

| Token | Hex | Role |
|---|---|---|
| `--color-cream` | `#FFF8F0` | Primary page background; establishes a warm, light foundation. |
| `--color-blush` | `#F6E1DC` | Secondary section background; adds a soft pink tone to selected areas. |
| `--color-accent` | `#E8833A` | Brand orange derived from the studio's Facebook branding; reserved for decorative details such as borders, dots, and icons. |
| `--color-accent-strong` | `#A24F14` | Darker orange used for text, links, and buttons where stronger contrast is required. |
| `--color-text` | `#3B2418` | Primary body-text color; provides strong contrast against the light backgrounds. |
| `--color-muted` | `#7A6458` | Secondary text color for supporting information. |

## Color Contrast

Color contrast was evaluated using the WCAG contrast-ratio formula. The minimum contrast ratio is **4.5:1** for normal text and **3:1** for large text.

| Text | Background | Ratio | Result |
|---|---|---:|---|
| Chocolate text | Cream | 13.7:1 | Pass |
| Chocolate text | Blush | 11.5:1 | Pass |
| Dark orange text | Cream | 5.4:1 | Pass |
| Dark orange text | Blush | 4.6:1 | Pass |
| White text | Dark orange button | 5.7:1 | Pass |
| Cream text | Chocolate band | 13.7:1 | Pass |
| Orange accent | Chocolate band (menu board) | 5.3:1 | Pass |
| Muted text | Cream | 5.3:1 | Pass |
| Muted text | Blush | 4.4:1 | **Fail** — muted text is not used on blush backgrounds. |
| Orange accent | Cream | 2.6:1 | **Fail** — the light orange is restricted to decorative use and is not used for text. |

The darker orange was initially `#B85A17`, which produced a contrast ratio of 4.4:1 against cream and did not meet the 4.5:1 requirement for normal text. It was changed to `#A24F14`, which achieved a passing ratio against the documented backgrounds. Lighthouse accessibility audits subsequently returned a score of 100 for each page at the time of testing. This automated score is a useful check, but it does not by itself establish complete WCAG conformance.

## Layout and Visual Design Decisions

- **Mobile-first layout:** Each page is designed for a 375 px-wide mobile screen first, with additional layout space and adjustments at 768 px for tablet screens and 1200 px for desktop screens. The layouts are intended to prevent horizontal scrolling.
- **Bakery-inspired visual elements:** CSS-based illustrations and decorative details reference the visual environment of a cake shop:
  - **Home:** a striped awning with a scalloped edge, a menu board, a hanging price tag, and a sequence of steps connected by a dotted line resembling icing.
  - **About:** a cake display shelf, a notepad-style checklist, a graph-paper design brief, a cut-open cake illustration, a cake-size lineup, and postage-stamp-style delivery areas.
  - **Gallery:** an exhibition-style layout with museum-inspired labels beneath each cake photograph.
- **Ribbon labels:** Small orange labels appear above selected headings. Their clipped shape references the ribbon used on a cake box and provides a consistent decorative detail.
- **Use of photographs and spacing:** Photographs supplied by the studio and used with permission are treated as key visual content. The surrounding layouts use generous spacing to keep attention on the images.
- **Cake Builder backdrop:** The Cake Builder, developed by Jehna, uses a neutral background so the colors and decorations of the cake remain visually prominent.

## Image Specifications

- **Photographs:** Large images are 1000 px wide for the lightbox and hero areas. Thumbnails are 400 × 500 px for cards and the gallery. Each file is kept under 200 KB, and images below the first screen are lazy-loaded.
- **Decoration artwork:** Eight original SVG decorations were created for the Builder and are stored in `images/decorations/`. The 3D Builder currently draws its decorations as 3D geometry in `js/cake-details.js`, so these SVGs are kept as design assets. Each SVG uses `viewBox="0 0 100 100"`, is oriented upright with its base at the bottom center, follows the project palette and shared dark outline, and is kept under 2 KB.
- **Alternative text:** Each photograph has alternative text describing its visible content. Decorative duplicate images use empty alternative text (`alt=""`) so they are not unnecessarily announced by screen readers.

## Accessibility and Usability Considerations

- Each page uses one `h1` heading, and sections are identified by their headings. Interactive elements use semantic `<button>` and `<a>` elements.
- Keyboard focus indicators are visible throughout the pages. On dark backgrounds, the focus ring changes to a lighter color to maintain visibility.
- Gallery spotlight hover effects are limited to devices that support hover through `@media (hover: hover)`. This avoids touch interactions on mobile devices being treated as persistent hover states.
- Motion effects, including the spinning badge and moving text ribbon, are disabled when a visitor has enabled the `prefers-reduced-motion` setting.
- The website refers to the business in the third person (for example, “the studio” and “they”). It does not imply that the website can submit or place customer orders.
