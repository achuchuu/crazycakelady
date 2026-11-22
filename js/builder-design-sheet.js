/* A downloadable design reference, separate from the small cart thumbnail.
 * All text is drawn as text; the sheet does not submit an order or inquiry. */
(function (global) {
  'use strict';
  const WIDTH = 1600;
  const money = value => value === null ? 'Price on inquiry'
    : '₱' + value.toLocaleString('en-PH', { maximumFractionDigits: 2 });

  function wrapText(context, text, width) {
    const lines = [];
    for (const paragraph of String(text).split('\n')) {
      let line = '';
      for (const word of paragraph.split(/\s+/)) {
        const candidate = line ? line + ' ' + word : word;
        if (context.measureText(candidate).width <= width) {
          line = candidate;
          continue;
        }
        if (line) lines.push(line);
        line = '';
        // Long names/notes without spaces must also stay inside the page.
        for (const letter of word) {
          if (line && context.measureText(line + letter).width > width) {
            lines.push(line);
            line = '';
          }
          line += letter;
        }
      }
      lines.push(line);
    }
    return lines;
  }

  function draw(image, { state, specifications, prices, total, pricing }) {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw Error('Design-sheet export is unavailable in this browser.');
    const style = global.getComputedStyle?.(document.documentElement);
    const heading = style?.getPropertyValue('--font-heading').trim() || 'Georgia';
    const body = style?.getPropertyValue('--font-body').trim() || 'Arial';
    context.font = '30px ' + body;
    const sections = specifications.map(([label, values]) => ({
      label, lines: values.flatMap(value => wrapText(context, value, 1090))
    }));
    const priceLines = prices.map(row => ({
      label: row.label + (row.quantity > 1 ? ' × ' + row.quantity : ''),
      amount: row.amount === 0 ? 'Included' : money(row.amount)
    }));
    const notes = state.notes ? wrapText(context, state.notes, 1440) : [];
    const specificationHeight = sections.reduce((sum, row) => sum + Math.max(1, row.lines.length) * 42 + 24, 0);
    canvas.width = WIDTH;
    canvas.height = Math.max(WIDTH * 1.25,
      1280 + specificationHeight + priceLines.length * 48 + notes.length * 42 + (notes.length ? 100 : 0));

    const color = (token, fallback) => style?.getPropertyValue(token).trim() || fallback;
    const cream = color('--color-cream', '#FFF8F0');
    const text = color('--color-text', '#3B2418');
    const muted = color('--color-muted', '#7A6458');
    const accent = color('--color-accent-strong', '#B85A17');
    context.fillStyle = cream;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = text;
    context.font = '700 64px ' + heading;
    context.fillText('Crazy Cake Lady', 80, 110);
    context.font = '30px ' + body;
    context.fillStyle = muted;
    context.fillText('Your cake design · Illustrative reference', 80, 163);

    const scale = Math.min(1440 / image.width, 700 / image.height);
    const imageWidth = image.width * scale;
    const imageHeight = image.height * scale;
    context.drawImage(image, (WIDTH - imageWidth) / 2, 210 + (700 - imageHeight) / 2,
      imageWidth, imageHeight);

    let y = 980;
    for (const row of sections) {
      context.font = '26px ' + body; context.fillStyle = muted;
      context.fillText(row.label, 80, y);
      context.font = '30px ' + body; context.fillStyle = text;
      for (const line of row.lines) {
        context.fillText(line, 390, y);
        y += 42;
      }
      y += 24;
    }
    context.font = '700 34px ' + heading; context.fillStyle = accent;
    context.fillText(pricing?.kind === 'inquiry' ? 'Estimate on inquiry'
      : pricing?.kind === 'starting' ? 'Starting-price guide' : 'Sample estimate', 80, y + 25);
    y += 80;
    for (const row of priceLines) {
      context.font = '28px ' + body; context.fillStyle = text;
      context.fillText(row.label, 80, y);
      context.textAlign = 'right'; context.fillText(row.amount, 1520, y);
      context.textAlign = 'left'; y += 48;
    }
    context.font = '700 32px ' + body;
    context.fillText(total === null ? 'Total: Price on inquiry'
      : (pricing?.kind === 'starting' ? 'Starting price: ' : 'Sample total: ') + money(total), 80, y + 16);
    y += 84;
    if (notes.length) {
      context.font = '700 30px ' + heading; context.fillText('Notes for the baker', 80, y);
      y += 48; context.font = '30px ' + body;
      for (const line of notes) { context.fillText(line, 80, y); y += 42; }
      y += 30;
    }
    context.font = '24px ' + body; context.fillStyle = muted;
    context.fillText('Design guide. Not an order. Final appearance and quote are confirmed by the studio.', 80, y + 10);
    context.fillText(pricing?.guideDate ? 'Guide base: ' + pricing.guideDate + ' · Additional sample charges are identified in the estimate.' : 'Student project · Sample prices and illustrative preview.', 80, y + 48);
    return canvas.toDataURL('image/png');
  }

  async function create(imageUrl, details) {
    await document.fonts?.ready;
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(Error('The cake image could not be added to the design sheet.'));
      image.src = imageUrl;
    });
    return draw(image, details);
  }

  global.CakeDesignSheet = { create, draw, wrapText };
})(window);
