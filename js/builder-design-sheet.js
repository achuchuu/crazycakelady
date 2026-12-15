/* Printable visual reference. Exact edit data is kept separately by BuilderDelivery.
 * Canvas text never becomes HTML. Reject exports beyond the rendering budget;
 * never clip an unrendered tail or claim an inquiry was submitted.
 */
(function (global) {
  'use strict';
  const WIDTH = 1600, MAX_HEIGHT = 12000;
  const money = value => value === null ? 'Price on inquiry'
    : '\u20b1' + value.toLocaleString('en-PH', { maximumFractionDigits: 2 });
  function wrapText(context, text, width) {
    const lines = [];
    for (const paragraph of String(text).split('\n')) {
      let line = '';
      for (const word of paragraph.split(/\s+/)) {
        const candidate = line ? line + ' ' + word : word;
        if (context.measureText(candidate).width <= width) { line = candidate; continue; }
        if (line) lines.push(line);
        line = '';
        for (const letter of word) {
          if (line && context.measureText(line + letter).width > width) { lines.push(line); line = ''; }
          line += letter;
        }
      }
      lines.push(line);
    }
    return lines;
  }
  function draw(image, { state, specifications, prices, total, pricing, previewKind = 'rendered' }) {
    if (!(image.width > 0 && image.height > 0) || !Array.isArray(specifications) || !Array.isArray(prices))
      throw Error('The design sheet is missing its image or specification. Download the design JSON instead.');
    const canvas = document.createElement('canvas'), context = canvas.getContext('2d');
    if (!context) throw Error('Design-sheet export is unavailable. Download the exact design JSON instead.');
    const style = global.getComputedStyle?.(document.documentElement);
    const heading = style?.getPropertyValue('--font-heading').trim() || 'Georgia';
    const body = style?.getPropertyValue('--font-body').trim() || 'Arial';
    const token = (name, fallback) => style?.getPropertyValue(name).trim() || fallback;
    const colors = { paper: token('--color-cream', '#FFF8F0'), text: token('--color-text', '#3B2418'),
      muted: token('--color-muted', '#7A6458'), accent: token('--color-accent-strong', '#B85A17') };
    const operations = [];
    const text = (value, x, y, font, color = colors.text, align = 'left') => operations.push({ value, x, y, font, color, align });
    const lines = (value, font, width) => { context.font = font; return wrapText(context, value, width); };
    text('Crazy Cake Lady', 80, 110, '700 64px ' + heading);
    text('Your cake design \u00b7 Illustrative reference \u00b7 One cake', 80, 163, '30px ' + body, colors.muted);
    if (previewKind === 'reference') text('STATIC REFERENCE ONLY - not a rendering of this design', 80, 210, '26px ' + body, colors.accent);
    let y = 1010;
    for (const [label, values] of specifications) {
      const labels = lines(label, '26px ' + body, 280);
      const content = values.flatMap(value => lines(value, '30px ' + body, 1090));
      labels.forEach((line, i) => text(line, 80, y + i * 42, '26px ' + body, colors.muted));
      content.forEach((line, i) => text(line, 390, y + i * 42, '30px ' + body));
      y += Math.max(labels.length, content.length, 1) * 42 + 24;
    }
    y += 25;
    text(pricing?.kind === 'inquiry' ? 'Estimate on inquiry' : pricing?.kind === 'starting' ? 'Starting-price guide' : 'Sample estimate',
      80, y, '700 34px ' + heading, colors.accent);
    y += 60;
    prices.forEach((row, index) => {
      const basis = row.amount === null ? 'Quote required' : index === 0 && pricing?.guideDate ? 'Starting guide' : row.amount > 0 ? 'Sample' : 'Included';
      const label = row.label + (row.quantity > 1 ? ' \u00d7 ' + row.quantity : '') + ' \u00b7 ' + basis;
      const left = lines(label, '28px ' + body, 1100);
      const right = lines(row.amount === 0 ? 'Included' : money(row.amount), '28px ' + body, 300);
      left.forEach((line, i) => text(line, 80, y + i * 40, '28px ' + body));
      right.forEach((line, i) => text(line, 1520, y + i * 40, '28px ' + body, colors.text, 'right'));
      y += Math.max(left.length, right.length, 1) * 40 + 12;
    });
    y += 24;
    const totalText = total === null ? 'Total: Price on inquiry'
      : (pricing?.kind === 'starting' ? 'Starting price: ' : 'Sample total: ') + money(total);
    for (const line of lines(totalText, '700 32px ' + body, 1440)) { text(line, 80, y, '700 32px ' + body); y += 44; }
    if (total === null && Number.isFinite(pricing?.knownSubtotal)) {
      for (const line of lines('Known subtotal only: ' + money(pricing.knownSubtotal) + '. Unpriced options are additional and require a studio quote.', '26px ' + body, 1440)) {
        text(line, 80, y, '26px ' + body, colors.muted); y += 38;
      }
    }
    y += 36;
    const notes = global.GalleryCakes?.bakerNotes(state) ?? state.notes;
    if (notes) {
      text('Private notes for the baker', 80, y, '700 30px ' + heading); y += 48;
      for (const line of lines(notes, '30px ' + body, 1440)) { text(line, 80, y, '30px ' + body); y += 42; }
      y += 30;
    }
    const footer = [
      'Design guide only. Not an order or confirmed charge. Nothing has been submitted.',
      'The studio confirms feasibility, availability, final appearance and the quotation.',
      pricing?.guideDate ? 'Guide base: ' + pricing.guideDate + '. Additional nonzero sample charges are labeled Sample.' : 'Student project: sample prices and illustrative preview.',
      pricing?.note || '',
      'PNG is a visual reference, not editable scene data. Keep the exact JSON from the complete design sheet.',
      'Private notes are included in local design files. Share them only with intended recipients.'
    ].filter(Boolean);
    for (const paragraph of footer) {
      for (const line of lines(paragraph, '24px ' + body, 1440)) { text(line, 80, y, '24px ' + body, colors.muted); y += 36; }
      y += 8;
    }
    const height = Math.max(2000, Math.ceil(y + 64));
    if (height > MAX_HEIGHT) throw Error('This design sheet exceeds the image-height budget. Download the complete design JSON; no text or pieces were truncated.');
    canvas.width = WIDTH; canvas.height = height;
    context.fillStyle = colors.paper; context.fillRect(0, 0, WIDTH, height);
    const scale = Math.min(1440 / image.width, 700 / image.height);
    const w = image.width * scale, h = image.height * scale;
    context.drawImage(image, (WIDTH - w) / 2, 240 + (700 - h) / 2, w, h);
    for (const op of operations) {
      context.font = op.font; context.fillStyle = op.color; context.textAlign = op.align;
      context.fillText(op.value, op.x, op.y);
    }
    const result = canvas.toDataURL('image/png');
    if (!/^data:image\/png;base64,/.test(result)) throw Error('The browser could not allocate the design-sheet image. Download JSON and retry with fewer open tabs.');
    return result;
  }
  function wait(promise, deadline, signal, cleanup = () => {}) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const finish = (error, value) => {
        if (settled) return; settled = true;
        clearTimeout(timer); signal?.removeEventListener('abort', abort); cleanup();
        if (error) reject(error); else resolve(value);
      };
      const abort = () => finish(signal.reason || Error('The export was cancelled. Download JSON to keep the exact design.'));
      const timer = setTimeout(() => finish(Error('The design-sheet image or fonts did not finish loading. Download JSON and retry the sheet.')), Math.max(1, deadline - Date.now()));
      if (signal?.aborted) { abort(); return; }
      signal?.addEventListener('abort', abort, { once: true });
      Promise.resolve(promise).then(value => finish(null, value), error => finish(error));
    });
  }
  async function create(imageUrl, details, { signal, timeoutMs = 15000 } = {}) {
    if (!(Number.isFinite(timeoutMs) && timeoutMs > 0 && timeoutMs <= 60000)) throw Error('Invalid sheet timeout.');
    const deadline = Date.now() + timeoutMs;
    await wait(document.fonts?.ready, deadline, signal);
    const image = new Image();
    await wait(new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(Error('The cake image could not be loaded. Download JSON and retry the preview.'));
      image.src = imageUrl;
    }), deadline, signal, () => { image.onload = null; image.onerror = null; });
    if (signal?.aborted) throw signal.reason || Error('The export was cancelled.');
    return draw(image, details);
  }
  global.CakeDesignSheet = Object.freeze({ create, draw, wrapText, WIDTH, MAX_HEIGHT });
})(window);
