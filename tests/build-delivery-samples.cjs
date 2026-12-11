/* Generate review fixtures and Canvas2D layout evidence, not a GPU screenshot.
 * Run: node tests/build-delivery-samples.cjs /absolute/output/directory
 * Runtime site code does not use this development-only host.
 */
const fs = require('node:fs');
const path = require('node:path');
const { mountDelivery, mixedState, root } = require('./helpers/delivery-harness.cjs');
const output = path.resolve(process.argv[2] || 'delivery-samples'); fs.mkdirSync(output, { recursive: true });
const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
(async () => {
  const h = await mountDelivery();
  try {
    const state = mixedState(h);
    state.message = 'Happy Birthday Alexandra 2026!';
    state.notes = 'TEST FIXTURE ONLY. Private baker notes: confirm the support plan for this five-tier mixed arrangement. This is not a real customer order. All prices are inherited reference values, not a studio quotation.';
    h.api.applyDesign(h.codec.capture(state)); const bundle = h.delivery.capture();
    h.window.CakeDesignSheet.draw({ width: 1200, height: 900 }, { ...bundle, previewKind: 'reference' });
    const canvas = h.sheets.at(-1), [, x, y, width, height] = h.previewDraw;
    const reference = fs.readFileSync(path.join(root, 'images/cake-bases/preview-round-5.png')).toString('base64');
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1600" height="' + (canvas.height + 90) + '">' +
      '<rect width="100%" height="100%" fill="#FFF8F0"/><text x="40" y="48" font-size="26" font-family="sans-serif">DIAGNOSTIC LAYOUT ONLY - reconstructed draw calls; not a browser/GPU export</text><g transform="translate(0 90)">' +
      '<image x="' + x + '" y="' + y + '" width="' + width + '" height="' + height + '" preserveAspectRatio="xMidYMid meet" xlink:href="data:image/png;base64,' + reference + '"/>' +
      h.drawCalls.map(call => {
        const match = call.font.match(/(?:(700) )?(\d+)px (.*)/);
        return '<text x="' + call.x + '" y="' + call.y + '" fill="' + call.color + '" font-size="' + match[2] + '" font-weight="' + (match[1] || 400) + '" font-family="' + escape(match[3]) + '" text-anchor="' + (call.align === 'right' ? 'end' : 'start') + '">' + escape(call.text) + '</text>';
      }).join('') + '</g></svg>';
    fs.writeFileSync(path.join(output, 'sample-layout-diagnostic.svg'), svg);
    fs.writeFileSync(path.join(output, 'mixed-20-private.design.json'), bundle.key);
    fs.writeFileSync(path.join(output, 'mixed-20-public.design.json'), h.codec.serialize(h.codec.publicDocument(bundle.document)));
    h.api.snapshot = async () => { throw Error('Diagnostic fixture uses an existing static base image, not a live preview.'); };
    await h.delivery.addToCart();
    fs.writeFileSync(path.join(output, 'sample-cart.json'), h.storage.getItem(h.cart.KEY));
    fs.writeFileSync(path.join(output, 'quotation-reference.json'), JSON.stringify(h.cart.getItems()[0].quotation, null, 2));
    fs.writeFileSync(path.join(output, 'sheet-draw-calls.json'), JSON.stringify({ evidence: 'mock Canvas2D measurements and draw calls', width: canvas.width, height: canvas.height, operations: h.drawCalls }, null, 2));
    fs.writeFileSync(path.join(output, 'sample-metadata.json'), JSON.stringify({
      evidence: 'diagnostic layout and data fixtures; not native-browser/GPU execution',
      designFormat: bundle.document.format, designVersion: bundle.document.version, pieces: bundle.state.decorations.length,
      noteLength: bundle.state.notes.length, messageLength: bundle.state.message.length,
      imageReference: 'images/cake-bases/preview-round-5.png', imageNotReconstructedCake: true,
      priceKind: bundle.pricing.kind, guideDate: bundle.pricing.guideDate,
      quoteStatus: 'not-submitted', productionCapacity: h.api.getDesignCapacity(),
      sheetHeight: canvas.height, allTextInsideBounds: h.drawCalls.every(c => c.y > 0 && c.y < canvas.height)
    }, null, 2));
    // Optional second pass after rasterizing the diagnostic SVG externally.
    const pngPath = path.join(output, 'sample-layout-diagnostic.png');
    if (fs.existsSync(pngPath)) {
      const png = 'data:image/png;base64,' + fs.readFileSync(pngPath).toString('base64');
      const html = h.delivery.sheetHTML(png, bundle).replace('<body>', '<body><p><strong>DIAGNOSTIC SAMPLE: reconstructed layout with a static cake-base reference. Not a native browser export or rendering of this mixed design.</strong></p>');
      fs.writeFileSync(path.join(output, 'sample-complete-design-DIAGNOSTIC.html'), html);
    }
    console.log('Generated diagnostic data/layout fixtures in ' + output);
  } finally { h.builderViewer.dispose(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
