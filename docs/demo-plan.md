# Proposed finals demonstration

22 November 2026. Rehearsal draft based on the task-sheet speaking assignments;
not a claim that other members have approved a script or that the site is deployed.
Use the live URL only after the group approves publishing. Until then use the local
HTTP site and run the browser/device checklist before rehearsing.

| Time | Speaker | Clicks and explanation | Code/reference |
| --- | --- | --- | --- |
| 0:00–1:10 | Kate | Home → About; explain the studio's style, group research, photographed cakes, edible/display tiers and dated starting guide. | About and Gallery; member sources/credits. |
| 1:10–2:00 | Shanti | Shared navigation and mobile menu; show keyboard focus and responsive layout. | Existing navigation/layout files. |
| 2:00–3:00 | Stacey | Cakes category filter; original reference post; explain inquiry-priced catalog items and supported-base versus custom-design links. | `js/filter.js`, `docs/offerings.md`. |
| 3:00–5:40 | Jehna | Open Builder. Round → square; one → five tiers; return to one and choose tall. Rotate through both full axes, show immediate stopping, pinch and manual Fit. Choose inside/finish/tier colors, add a flower to a lower tier, move/duplicate it, add a message. | `js/builder.js`, `js/cake-renderer.js`, `js/cake-details.js`. Explain native WebGL, indexed triangles, fixed pivot and model/view/projection matrices. |
| 5:40–6:50 | Shanti with Jehna | Undo, named save/load, notes privacy, large design-sheet PNG and shared design. Identify the current Builder-owned tools companion and planned ownership handoff. | `builder-workspace.js`, `builder-design-sheet.js`; original `builder-tools.js` remains the team stub. |
| 6:50–7:50 | Stacey | Add design to cart; inspect thumbnail/specification and starting/sample/inquiry labels. Prepare/copy an inquiry. Explain that no order is submitted by this static site. | `cart-store.js`, `cart.js`, shared `builder-data.js`. |
| 7:50–9:00 | Danielle | Freebies and Contact; keyboard through fields; show empty/invalid/past-date feedback and honest inquiry behavior. | Existing Danielle pages/scripts, unchanged by Builder integration. |
| 9:00–10:00 | Everyone | Challenges, constraints, test evidence, remaining photo/device QA, source credits and AI assistance. | Owner docs, regression output and browser checklist. |

Before the demo: rehearse twice; time the clicks; prepare an optional backup
recording; use an example design with no private real-customer notes. Do not clear
another person's cart/saved designs during a demonstration. Explain that the
fourth/fifth/tall pieces are documented parametric additions while the original
Blender board/first three tiers are preserved. Do not claim CSS face transforms,
physically measured weight, confirmed prices or completed physical-device QA.
