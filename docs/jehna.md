# Jehna’s contribution to Design a Cake

My part of Crazy Cake Lady was the [Design a Cake](../builder.html) page. I wanted visitors to be able to pick a cake from the studio’s [Gallery](../cakes.html) and try small changes. For example, someone might like the draped floral cake but want to see how a different rose color would look against the same white icing.

## My work in Blender

I used the studio’s cake photos as references for the 11 [Gallery models](../assets/models/cakes/). After experimenting with AI-assisted prototypes, I modeled the replacement cakes from scratch in Blender and used those models in the Gallery.

I wanted visitors to be able to change one detail at a time. On the floral cake, the roses, drape and cake body have separate names and materials. When someone picks a rose, the viewer can change its color while leaving the rest of the design alone.

## How the preview works

The Gallery and the custom builder use the same preview, but they get their shapes in different ways.

- **Starting from the Gallery.** The [Gallery link](../js/pages/gallery.js) passes the cake ID to the builder. The [model list](../js/builder/data/gallery.js) pairs that ID with a GLB file and its editable parts. The file contains the cake’s shapes and materials. The builder keeps the model’s shape and tier count.
- **Starting from scratch.** [JavaScript](../js/builder/viewer/cake.js) builds the board and tiers from the chosen shape, height and tier count. This lets someone switch from a single round cake to a stack of square tiers.

For a round tier, the code divides the outline into 112 segments. It repeats that ring at different heights and connects neighboring points with triangles. Here’s a small section of the side, shown flat.

```text
Upper ring    c---d---o
              | / | / |
Lower ring    a---b---o
```

The first two triangles share the edge from b to c. Repeating that pattern around the ring closes the side. Smaller rings near the top and bottom soften the edges.

The browser uses WebGL to draw the cake on a canvas. The [camera](../js/builder/viewer/camera.js) uses the cake’s dimensions to frame it. Dragging turns the cake around a fixed center. Pinching or using the zoom buttons changes how close it looks. **Fit cake** keeps the current angle. **Reset view** also restores the starting angle.

If WebGL is unavailable, the [preview](../js/builder/viewer/preview.js) shows the Gallery photograph or a sample of the custom cake’s shape and tiers. The still image won’t reflect every edit. Visitors can still check the estimate and review their choices.

## The five steps

| Step | What visitors can do |
|---|---|
| Size | Choose a round or square cake with one to five tiers and a serving size. A single tier can be tall. On a Gallery design, use **Switch to a custom cake** to change the shape or tier count. |
| Flavors | Pick the sponge and filling. On a custom cake, the preview opens a section to show the layers. |
| Look | Choose a finish and colors for a custom cake, or recolor individual parts of a Gallery cake. Open **Fine-tune** to pick the ganache under the fondant. |
| Personalize | Add a message and place flowers, greenery or other decorations. |
| Review | Check the choices and estimate, add notes for the baker and select **Add to inquiry** to put the design in the cart. |

## Details that mattered to me

**Undo and Redo.** The [design state](../js/builder/state/store.js) holds the selections that the preview, estimate and cart use. When a selection changes, the [connected views](../js/builder/ui/connect.js) update from that same state. The [history](../js/builder/state/history.js) keeps up to 50 states. If I recolor a rose and then turn the cake to check the other side, Undo restores the rose’s color without turning the cake back.

**Decoration placement.** On a tiered cake, part of each lower tier is covered by the one above it. The [placement code](../js/builder/logic/placement.js) checks the exposed edge, nearby pieces and the space needed for lettering. It uses approximate shapes to check for collisions. If the flower does not fit, the arrangement, estimate and undo history stay the same.

**Decoration assets.** I integrated 15 flower variants and [42 other decoration choices](../js/builder/data/packs.js) with 86 variants across fruit, toppers, ornaments and piping. These came from separate asset packs. When someone places a piece, the [viewer](../js/builder/viewer/assets.js) loads its shape and any textures it needs.

**Greenery previews.** I noticed that the leaves in the menu had pale green squares behind them. I asked for transparent thumbnails so each leaf would sit directly on the white card.

**Price.** I used Stacey’s catalog data and the studio’s [October 2025 guide](../js/builder/data/prices.js). For example, the ₱15,000 starting price for two tiers covers an edible bottom tier and a display tier. The [estimate](../js/builder/logic/pricing.js) counts that base once and lists sample extras separately. The price bar shows “+ custom quote” beside the known amount when a selection needs a quote, or “Ask us” when the base has no price.

**Saving and sharing.** A [public link](../js/builder/logic/serialize.js) includes the cake message and Gallery color changes but leaves out notes for the baker. [Local saves](../js/builder/storage/localDesigns.js) and the [inquiry cart](../cart.html) keep the notes. Visitors can save up to ten named designs in their browser or download a design sheet. Adding a design to the cart does not send an order.

## What the automated checks showed

During the cleanup, I asked Codex to compare the same designs before and after the JavaScript was reorganized. These results come from the [original cleanup checks](TESTING.md), comparing the baseline at `4927c23` with the site at `3efd51d` on 15 December 2026.

| Check | Reported result |
|---|---|
| Exported designs and estimates | All 10 designs produced matching exports and prices. |
| Decoration placement | Both versions accepted 24 of the 26 layouts and rejected the same two. |
| Undo | Adding a floral arrangement could be undone in one step. |
| WebGL turned off | The still image, estimate and Review step remained available. |

The cleanup used desktop browsers and emulated mobile screens. Earlier renderer checks covered 12 round and square configurations and 156 scenes in a native OpenGL replay. Those checks tested geometry and shaders separately from the browser tests. They did not test a physical phone.

## AI assistance

| Date or stage | What I asked for and used |
|---|---|
| 19–20 November 2026 | I chose how visitors should rotate and zoom the cake. Codex compared the prototype assets, helped integrate WebGL and fixed how the cake turned around its center while preserving the team’s design state interface. |
| 20–21 November 2026 | Codex helped with the layout, colors, finishes, decorations, messages, notes, snapshots and sharing controls. |
| 22 November 2026 | Codex helped connect the builder to the team’s catalog and cart, extend the tier geometry, support older saved designs, implement undo, local saves and the design sheet, and expand the tests. |
| Preview and model prototypes | ChatGPT and Codex helped with early 3D prototypes. Codex wrote and tested code for camera framing, depth limits and decoration placement. I chose how visitors would move pieces and recolor parts. Codex integrated the replacement models and their part colors into the main viewer. |
| 15 December 2026 | I used a cleanup prompt drafted with Claude. Codex helped organize the JavaScript and automate the comparisons above. ChatGPT helped me review the technical explanation and edit this report. |
| Final review | I asked Codex to adjust the price bar and footer spacing, check all five steps, compare my revised report with the code and team logs, and update the credits. Codex also handled the GitHub integration at my request. |

The [team credits](credits.md#ai-assistance) list each member’s tools and work log. The [project disclosure](THIRD-PARTY.md#ai-disclosure-for-the-submission) summarizes how we used AI across the site.
