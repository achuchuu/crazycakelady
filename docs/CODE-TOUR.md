# Five-minute code tour

## 0:00–0:45 · Start with the customer

A customer needs to show the studio what they want and find out which choices need a quote. Open Home at phone width. Press Enter on the menu, then Escape. Show `setMenuOpen` in `js/shared/nav.js` and the matching menu in `css/layout.css`. Change the occasion using `showOccasion` in `js/pages/home.js`. Scroll down and use Back to top.

## 0:45–1:30 · Show an inquiry

In Gallery, choose Birthday. In `js/pages/gallery.js`, `applyFilter` hides other cards and updates the count. Add a cake. In Cart, change the quantity and remove it. `js/shared/cart-store.js` saves the list under `ccl-cart`. In Freebies, `togglePastry` in `js/pages/freebies.js` adds or removes a choice. Three is the demo limit.

## 1:30–2:10 · Explain the practice form

Submit Contact empty. Follow an error back to its field. Try a malformed email and phone number. In `js/pages/contact.js`, `validateAll` runs the field rules and `showSummary` links each error to an input. With valid details the page builds a summary to copy. The customer decides whether to send it through a separate channel.

## 2:10–4:15 · Build one cake

Start at `js/builder/main.js`. Choose a square cake and point out the sample ₱100 increase. Change the tier count. Tall is restricted to a single tier. Select a filling, a color and a decoration. Undo and redo the last edit. On Review, show the estimate and save the design.

```text
data/options + data/prices → state/defaults → state/store
ui/steps → setState → state/validate → store + history
                                         ├→ viewer/preview → canvas or poster
                                         ├→ logic/pricing → ui/footer
                                         ├→ logic/summary → Review
                                         └→ logic/serialize → save, share or cart
```

The controls and preview read the same cake. A drag can show a draft before one completed change goes into history. The stored design contains the choices needed to draw the cake again.

## 4:15–5:00 · Reopen and explain privacy

Open a Gallery cake and recolor a part in Look. Show the fixed dimensions and the switch back to a custom cake. Explain that a public link includes the cake message. Private notes stay out of that link. A local save, cart or private download can retain them. Finish by pointing out that the studio confirms the quote.

## Ten questions to practice

The builder paths below start at `js/builder/`.

| Question | Answer and code to show |
| --- | --- |
| How does the menu open? | `js/shared/nav.js` · `setMenuOpen` changes the menu state and its accessibility attributes. |
| Where is email checked? | `js/pages/contact.js` · `validateField` uses the field rules, including the email pattern. |
| Where do I change a price? | `data/prices.js` holds tier amounts. `logic/pricing.js` · `calculatePrice` returns rows, total and estimate details. |
| How does the price reach the screen? | `ui/connect.js` · `subscribeViews` calls `renderPrice` in `ui/footer.js` after relevant edits. |
| What prevents a tall stack? | `state/validate.js` · `normalizeState` checks the combination of height and tiers. |
| Why does Undo restore a whole design? | `state/history.js` · `remember` keeps snapshots and `moveHistory` restores one. Rapid taps on the same tile can count as one edit. |
| How do saved cakes reopen? | `storage/localDesigns.js` · `save` and `restore` use named records and the design codec. `js/shared/storage.js` handles blocked storage. |
| How are notes protected? | `logic/serialize.js` · `share` uses `publicDocument` before encoding. A private file should only go to the intended recipient. |
| Why is there no three.js dependency? | `viewer/preview.js` · `startViewer` uses native WebGL. `viewer/glb.js` · `parse` reads local model data. The form works with a backup image. |
| How does a Gallery link work? | `js/pages/gallery.js` sets the from parameter. `ui/steps/galleryColors.js` · `mountGalleryColors` reads it. `viewer/reference.js` · `mount` loads the model for the main viewer. |
