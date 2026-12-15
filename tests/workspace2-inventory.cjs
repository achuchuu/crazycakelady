/* Usage: node tests/workspace2-inventory.cjs [output.json] */
const fs = require('node:fs');
const { context, inspectVariant } = require('./workspace2-asset-tools.cjs');
const { DecorationCatalog: catalog, CakeDecorationAssets: assets } = context();
const variants = [];
for (const entry of catalog.entries) for (const variant of Object.values(entry.variants))
  variants.push(inspectVariant(entry, variant, assets));
const report = { schemaVersion: 1, entryCount: catalog.entries.length, variantCount: variants.length,
  categories: Object.fromEntries(catalog.categories.map(category => [category.id, variants.filter(v => v.category === category.id).length])),
  check: 'Custom structural and original-GLB/runtime-geometry comparison; not full Khronos conformance certification.', variants };
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ entries: report.entryCount, variants: report.variantCount, categories: report.categories }, null, 2));
