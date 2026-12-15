// matches each decoration family to its pictures and placement rules
import { DecorationBehaviorData } from '../data/behavior.js';
import { DecorationPackData } from '../data/packs.js';
import { FoliagePackData } from '../data/foliage.js';

const flowerExports = [
  ["anemone", "Anemone", { "origin": [0, 0, 0], "outward": [0, 1, 0], "dimensions": [0.06254111230373383, 0.01410798542201519, 0.06493840739130974], "bounds": [[-0.03109094500541687, 0.0, -0.03327864781022072], [0.031450167298316956, 0.01410798542201519, 0.03165975958108902]], "nominalDiameterCm": 6.5, "placement": { "role": "secondary_focal", "surfaces": ["top", "side", "rim", "tier_ledge"], "suggestedSpacingMeters": 0.055197646282613276, "suggestedScaleRange": [0.65, 1.25], "suggestedTiltDegrees": 25, "collisionProxy": { "type": "box", "center": [0.00017961114645004272, 0.007053992711007595, -0.0008094441145658493], "dimensions": [0.06254111230373383, 0.01410798542201519, 0.06493840739130974] } }, "tintMaterial": "Petal_Primary", "defaultTintLinear": [0.94, 0.89, 0.83], "version": "1.0" }],
  ["babys_breath", "Baby's Breath", { "origin": [0, 0, 0], "outward": [0, 1, 0], "dimensions": [0.03937348909676075, 0.0526273746509105, 0.03993101418018341], "bounds": [[-0.018429435789585114, -0.00011987355537712574, -0.02044338546693325], [0.020944053307175636, 0.05250750109553337, 0.01948762871325016]], "nominalDiameterCm": 4.0, "placement": { "role": "filler", "surfaces": ["top", "side", "rim", "tier_ledge"], "suggestedSpacingMeters": 0.0339413620531559, "suggestedScaleRange": [0.65, 1.25], "suggestedTiltDegrees": 15, "collisionProxy": { "type": "box", "center": [0.0012573087587952614, 0.026193813770078123, -0.0004778783768415451], "dimensions": [0.03937348909676075, 0.0526273746509105, 0.03993101418018341] } }, "tintMaterial": "Petal_Primary", "defaultTintLinear": [0.96, 0.93, 0.83], "version": "1.0" }],
  ["cherry_blossom", "Cherry Blossom", { "origin": [0, 0, 0], "outward": [0, 1, 0], "dimensions": [0.028766502626240253, 0.00869476143270731, 0.02999723982065916], "bounds": [[-0.013746212236583233, 0.0, -0.014757060445845127], [0.01502029038965702, 0.00869476143270731, 0.015240179374814034]], "nominalDiameterCm": 3.0, "placement": { "role": "filler", "surfaces": ["top", "side", "rim", "tier_ledge"], "suggestedSpacingMeters": 0.025497653847560284, "suggestedScaleRange": [0.65, 1.25], "suggestedTiltDegrees": 25, "collisionProxy": { "type": "box", "center": [0.0006370390765368938, 0.004347380716353655, 0.0002415594644844532], "dimensions": [0.028766502626240253, 0.00869476143270731, 0.02999723982065916] } }, "tintMaterial": "Petal_Primary", "defaultTintLinear": [0.95, 0.68, 0.76], "version": "1.0" }],
  ["cosmos", "Cosmos", { "origin": [0, 0, 0], "outward": [0, 1, 0], "dimensions": [0.04860859736800194, 0.00794269423931837, 0.04991350509226322], "bounds": [[-0.02445564605295658, 0.0, -0.02487989142537117], [0.024152951315045357, 0.00794269423931837, 0.02503361366689205]], "nominalDiameterCm": 5.0, "placement": { "role": "supporting", "surfaces": ["top", "side", "rim", "tier_ledge"], "suggestedSpacingMeters": 0.042426479328423736, "suggestedScaleRange": [0.65, 1.25], "suggestedTiltDegrees": 25, "collisionProxy": { "type": "box", "center": [-0.00015134736895561218, 0.003971347119659185, 7.686112076044083e-05], "dimensions": [0.04860859736800194, 0.00794269423931837, 0.04991350509226322] } }, "tintMaterial": "Petal_Primary", "defaultTintLinear": [0.86, 0.35, 0.55], "version": "1.0" }],
  ["dahlia", "Dahlia", { "origin": [0, 0, 0], "outward": [0, 1, 0], "dimensions": [0.08975467085838318, 0.03649701923131943, 0.08877270668745041], "bounds": [[-0.046400006860494614, 0.0, -0.0449303574860096], [0.043354663997888565, 0.03649701923131943, 0.04384234920144081]], "nominalDiameterCm": 9.0, "placement": { "role": "primary_focal", "surfaces": ["top", "side", "rim", "tier_ledge"], "suggestedSpacingMeters": 0.0762914702296257, "suggestedScaleRange": [0.65, 1.25], "suggestedTiltDegrees": 25, "collisionProxy": { "type": "box", "center": [-0.0015226714313030243, 0.018248509615659714, -0.0005440041422843933], "dimensions": [0.08975467085838318, 0.03649701923131943, 0.08877270668745041] } }, "tintMaterial": "Petal_Primary", "defaultTintLinear": [0.61, 0.3, 0.49], "version": "1.0" }],
  ["daisy", "Daisy", { "origin": [0, 0, 0], "outward": [0, 1, 0], "dimensions": [0.04494628496468067, 0.00765406945720315, 0.04389468394219875], "bounds": [[-0.022361019626259804, 0.0, -0.021789807826280594], [0.022585265338420868, 0.00765406945720315, 0.02210487611591816]], "nominalDiameterCm": 4.5, "placement": { "role": "supporting", "surfaces": ["top", "side", "rim", "tier_ledge"], "suggestedSpacingMeters": 0.03820434221997857, "suggestedScaleRange": [0.65, 1.25], "suggestedTiltDegrees": 25, "collisionProxy": { "type": "box", "center": [0.00011212285608053207, 0.003827034728601575, 0.0001575341448187828], "dimensions": [0.04494628496468067, 0.00765406945720315, 0.04389468394219875] } }, "tintMaterial": "Petal_Primary", "defaultTintLinear": [0.95, 0.91, 0.8], "version": "1.0" }],
  ["hydrangea", "Hydrangea", { "origin": [0, 0, 0], "outward": [0, 1, 0], "dimensions": [0.06474462896585464, 0.035756438970565796, 0.06412443518638611], "bounds": [[-0.03287201374769211, 0.0, -0.03218608349561691], [0.03187261521816254, 0.035756438970565796, 0.031938351690769196]], "nominalDiameterCm": 6.5, "placement": { "role": "supporting", "surfaces": ["top", "side", "rim", "tier_ledge"], "suggestedSpacingMeters": 0.05503293462097645, "suggestedScaleRange": [0.65, 1.25], "suggestedTiltDegrees": 15, "collisionProxy": { "type": "box", "center": [-0.0004996992647647858, 0.017878219485282898, -0.00012386590242385864], "dimensions": [0.06474462896585464, 0.035756438970565796, 0.06412443518638611] } }, "tintMaterial": "Petal_Primary", "defaultTintLinear": [0.43, 0.49, 0.82], "version": "1.0" }],
  ["magnolia", "Magnolia", { "origin": [0, 0, 0], "outward": [0, 1, 0], "dimensions": [0.10487847402691841, 0.0372765026986599, 0.10475476831197739], "bounds": [[-0.04492047429084778, 0.0, -0.05113283172249794], [0.05995799973607063, 0.0372765026986599, 0.053621936589479446]], "nominalDiameterCm": 10.5, "placement": { "role": "primary_focal", "surfaces": ["top", "side", "rim", "tier_ledge"], "suggestedSpacingMeters": 0.08914670292288064, "suggestedScaleRange": [0.65, 1.25], "suggestedTiltDegrees": 25, "collisionProxy": { "type": "box", "center": [0.007518762722611427, 0.01863825134932995, 0.0012445524334907532], "dimensions": [0.10487847402691841, 0.0372765026986599, 0.10475476831197739] } }, "tintMaterial": "Petal_Primary", "defaultTintLinear": [0.96, 0.89, 0.71], "version": "1.0" }],
  ["orchid", "Orchid", { "origin": [0, 0, 0], "outward": [0, 1, 0], "dimensions": [0.07999811321496964, 0.02053813263773918, 0.06472644582390785], "bounds": [[-0.039545465260744095, 0.0, -0.04172837361693382], [0.04045264795422554, 0.02053813263773918, 0.02299807220697403]], "nominalDiameterCm": 8.0, "placement": { "role": "secondary_focal", "surfaces": ["top", "side", "rim", "tier_ledge"], "suggestedSpacingMeters": 0.06799839623272419, "suggestedScaleRange": [0.65, 1.25], "suggestedTiltDegrees": 25, "collisionProxy": { "type": "box", "center": [0.00045359134674072266, 0.01026906631886959, -0.009365150704979897], "dimensions": [0.07999811321496964, 0.02053813263773918, 0.06472644582390785] } }, "tintMaterial": "Petal_Primary", "defaultTintLinear": [0.96, 0.89, 0.88], "version": "1.0" }],
  ["peony", "Peony", { "origin": [0, 0, 0], "outward": [0, 1, 0], "dimensions": [0.10626770928502083, 0.059267908334732056, 0.10893168300390244], "bounds": [[-0.052545152604579926, 0.0, -0.05340960994362831], [0.0537225566804409, 0.059267908334732056, 0.055522073060274124]], "nominalDiameterCm": 11.0, "placement": { "role": "primary_focal", "surfaces": ["top", "side", "rim", "tier_ledge"], "suggestedSpacingMeters": 0.09259193055331706, "suggestedScaleRange": [0.65, 1.25], "suggestedTiltDegrees": 25, "collisionProxy": { "type": "box", "center": [0.0005887020379304886, 0.029633954167366028, 0.0010562315583229065], "dimensions": [0.10626770928502083, 0.059267908334732056, 0.10893168300390244] } }, "tintMaterial": "Petal_Primary", "defaultTintLinear": [0.88, 0.52, 0.62], "version": "1.0" }],
  ["ranunculus", "Ranunculus", { "origin": [0, 0, 0], "outward": [0, 1, 0], "dimensions": [0.06405225396156311, 0.038296960294246674, 0.06494437158107758], "bounds": [[-0.03268115967512131, 0.0, -0.03269003704190254], [0.0313710942864418, 0.038296960294246674, 0.032254334539175034]], "nominalDiameterCm": 6.5, "placement": { "role": "secondary_focal", "surfaces": ["top", "side", "rim", "tier_ledge"], "suggestedSpacingMeters": 0.05520271584391594, "suggestedScaleRange": [0.65, 1.25], "suggestedTiltDegrees": 25, "collisionProxy": { "type": "box", "center": [-0.0006550326943397522, 0.019148480147123337, -0.00021785125136375427], "dimensions": [0.06405225396156311, 0.038296960294246674, 0.06494437158107758] } }, "tintMaterial": "Petal_Primary", "defaultTintLinear": [0.96, 0.8, 0.46], "version": "1.0" }],
  ["rose", "Rose", { "origin": [0, 0, 0], "outward": [0, 1, 0], "dimensions": [0.07095128297805786, 0.030502652749419212, 0.07997826486825943], "bounds": [[-0.03479304537177086, 0.0, -0.039404477924108505], [0.036158237606287, 0.030502652749419212, 0.040573786944150925]], "nominalDiameterCm": 8, "placement": { "role": "primary_focal", "surfaces": ["top", "side", "rim", "tier_ledge"], "contactRadiusMeters": 0.006670042478106597, "suggestedSpacingMeters": 0.065, "suggestedScaleRange": [0.6, 1.3], "suggestedTiltDegrees": 25, "collisionProxy": { "type": "ellipsoid", "center": [0.0006825961172580719, 0.015251326374709606, 0.0005846545100212097], "radii": [0.03547564148902893, 0.015251326374709606, 0.039989132434129715] } }, "tintMaterial": "petal", "defaultTintLinear": [0.84, 0.44, 0.49], "version": "2.0" }],
  ["rosebud", "Rosebud", { "origin": [0, 0, 0], "outward": [0, 1, 0], "dimensions": [0.027970997616648674, 0.041333407163619995, 0.027382678352296352], "bounds": [[-0.013496698811650276, 0.0, -0.014391961507499218], [0.014474298804998398, 0.041333407163619995, 0.012990716844797134]], "nominalDiameterCm": 2.8, "placement": { "role": "transitional_bud", "surfaces": ["top", "side", "rim", "tier_ledge"], "suggestedSpacingMeters": 0.023775347974151373, "suggestedScaleRange": [0.65, 1.25], "suggestedTiltDegrees": 25, "collisionProxy": { "type": "box", "center": [0.0004887999966740608, 0.020666703581809998, -0.0007006223313510418], "dimensions": [0.027970997616648674, 0.041333407163619995, 0.027382678352296352] } }, "tintMaterial": "Petal_Primary", "defaultTintLinear": [0.78, 0.3, 0.42], "version": "1.0" }],
  ["sunflower", "Sunflower", { "origin": [0, 0, 0], "outward": [0, 1, 0], "dimensions": [0.07981596887111664, 0.012307877652347088, 0.07977422699332237], "bounds": [[-0.03981122374534607, 0.0, -0.039984505623579025], [0.04000474512577057, 0.012307877652347088, 0.03978972136974335]], "nominalDiameterCm": 8.0, "placement": { "role": "primary_focal", "surfaces": ["top", "side", "rim", "tier_ledge"], "suggestedSpacingMeters": 0.06784357354044913, "suggestedScaleRange": [0.65, 1.25], "suggestedTiltDegrees": 25, "collisionProxy": { "type": "box", "center": [9.676069021224976e-05, 0.006153938826173544, -9.739212691783905e-05], "dimensions": [0.07981596887111664, 0.012307877652347088, 0.07977422699332237] } }, "tintMaterial": "Petal_Primary", "defaultTintLinear": [0.99, 0.64, 0.065], "version": "1.0" }],
  ["tulip", "Tulip", { "origin": [0, 0, 0], "outward": [0, 1, 0], "dimensions": [0.054426975548267365, 0.07852765917778015, 0.054722175002098083], "bounds": [[-0.02644585818052292, 0.0, -0.02731049619615078], [0.027981117367744446, 0.07852765917778015, 0.027411678805947304]], "nominalDiameterCm": 5.5, "placement": { "role": "vertical_accent", "surfaces": ["top", "side", "rim", "tier_ledge"], "suggestedSpacingMeters": 0.04651384875178337, "suggestedScaleRange": [0.65, 1.25], "suggestedTiltDegrees": 25, "collisionProxy": { "type": "box", "center": [0.0007676295936107635, 0.039263829588890076, 5.0591304898262024e-05], "dimensions": [0.054426975548267365, 0.07852765917778015, 0.054722175002098083] } }, "tintMaterial": "Petal_Primary", "defaultTintLinear": [0.82, 0.29, 0.44], "version": "2.0.0" }]
];
const coreFactors = {
  flowers: [.81, .83, .81],
  foliage: [.64, .82, .64],
  fruit: [.86, .88, .86],
  toppers: [1, 1, 1],
  ornaments: [.94, .94, .94],
  piping: [.92, 1, .92]
};
// shared model data must stay the same across edits
function freezeTree(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(freezeTree);
    Object.freeze(value);
  }
  return value;
}

// keep the limits for each variant with the model that uses them
function behavior(type, category, variant) {
  const data = DecorationBehaviorData?.[type + '/' + variant.id];
  const limit = data?.tilt ?? variant.placement.suggestedTiltDegrees;
  return freezeTree({
    manualTiltDegrees: category === 'foliage' ? limit : Math.max(20, limit),
    version: 1,
    role: data?.role || variant.placement.role || variant.arrangementRole || variant.patternRole || category,
    localFrame: { units: 'meters', handedness: 'right', outward: variant.outward, origin: variant.origin },
    bounds: variant.bounds,
    intendedDimensions: variant.dimensions,
    scaleRange: variant.placement.suggestedScaleRange,
    supportedSurfaces: ['top', 'tier_ledge', ...(variant.placement.surfaces.includes('side') ? ['side'] : [])],
    anchors: data?.anchors || [{ id: 'primary', position: variant.origin, supportNormal: variant.outward.map(v => -v || 0) }],
    insertionDepth: variant.insertionDepthM || 0,
    rotationDegrees: [0, 360],
    tiltDegrees: [limit ? -limit : 0, limit],
    maximumSeatingDepth: ['flowers', 'foliage'].includes(category) ? .005 : .002,
    measuredMaximumPenetration: data?.maximumPenetrationM ?? null,
    collisionProxy: variant.placement.collisionProxy || {
      type: 'box',
      center: variant.bounds[0].map((n, i) => (n + variant.bounds[1][i]) / 2),
      dimensions: variant.dimensions
    },
    overlap: {
      mode: category === 'flowers' ? 'soft-petal-envelope' : category === 'fruit' ? 'fruit-cluster-envelope' : 'occupied-core',
      coreFactors: coreFactors[category],
      distinctAnchors: true,
      botanicalParts: data?.botanicalParts || [],
      branchAwareCollision: false
    },
    posePresets: [{ id: 'authored', label: 'Authored pose', tilt: 0 },
      ...(limit ? [{ id: 'lean-left', label: 'Lean left', tilt: -limit },
        { id: 'lean-right', label: 'Lean right', tilt: limit }] : [])]
  });
}

const definitions = new Map(flowerExports.map(([id, name, metadata]) => {
  const directory = 'assets/models/ccl-flowers/' + id + '/';
  const standard = { ...metadata, id: 'standard', mesh: directory + 'models/' + id + '_web.json', };
  standard.behavior = behavior(id, 'flowers', standard);
  freezeTree(standard);
  return [id, Object.freeze({
    id,
    name,
    category: 'flowers',
    price: null,
    thumbnail: directory + 'previews/thumbnail.png',
    defaultVariant: 'standard',
    variants: Object.freeze({ standard })
  })];
}));
const legacy = new Map([
  ['flower', 'rose'], ['star-topper', 'star_topper'], ['heart-topper', 'heart_topper'],
  ['happy-birthday-topper', 'birthday_topper']
]);
const priceSources = new Map([
  ['candle', 'candle'], ['star_topper', 'star-topper'], ['heart_topper', 'heart-topper'],
  ['birthday_topper', 'happy-birthday-topper'], ['strawberry', 'strawberry'],
  ['macaron', 'macaron'], ['sprinkles', 'sprinkles']
]);

function variantLabel(id) {
  return id.replaceAll('_', ' ').replace(/^./, letter => letter.toUpperCase());
}
for (const pack of [...(DecorationPackData || []), ...(FoliagePackData || [])]) {
  const greenery = pack.category === 'foliage';
  const defaultVariant = pack.id === 'candle' ? 'lit' : pack.defaultVariant;
  const variants = Object.fromEntries(pack.variants.map(item => {
    const derived = DecorationBehaviorData?.[pack.id + '/' + item.id];
    const value = {
      ...item,
      name: variantLabel(item.id),
      outward: item.outward || [0, 1, 0],
      ...(greenery ? { included: true } : {}),
      mesh: pack.directory + item.mesh,
      thumbnail: pack.directory + item.thumbnail,
      priceSource: item.id === defaultVariant ? priceSources.get(pack.id) : undefined,
      placement: greenery ? { ...item.placement, suggestedTiltDegrees: 4 } : {
        surfaces: item.surfaces,
        suggestedScaleRange: item.scale,
        suggestedTiltDegrees: derived?.tilt || 0,
        role: derived?.role || item.arrangementRole || item.patternRole || pack.category,
        collisionProxy: {
          type: 'box',
          center: item.bounds[0].map((n, i) => (n + item.bounds[1][i]) / 2),
          dimensions: item.dimensions
        }
      }
    };
    value.behavior = behavior(pack.id, pack.category, value);
    return [item.id, freezeTree(value)];
  }));
  definitions.set(pack.id, Object.freeze({
    id: pack.id,
    name: pack.name,
    category: pack.category,
    price: greenery ? 0 : null,
    thumbnail: variants[defaultVariant].thumbnail,
    defaultVariant,
    variants: Object.freeze(variants)
  }));
}

const categories = Object.freeze([
  { id: 'flowers', name: 'Flowers' },
  { id: 'foliage', name: 'Greenery' },
  { id: 'fruit', name: 'Fruit' },
  { id: 'toppers', name: 'Candles & toppers' },
  { id: 'ornaments', name: 'Ornaments' },
  { id: 'piping', name: 'Piping pieces' },
  { id: 'accents', name: 'Edible accents' }
]);

function get(type) {
  return definitions.get(legacy.get(type) || type);
}

function variant(definition, id) {
  return definition.variants[Object.hasOwn(definition.variants, id) ? id : definition.defaultVariant];
}

function describe(definition, id) {
  if (Object.keys(definition.variants).length === 1)
    return definition.name;
  return definition.name + ' · ' + variant(definition, id).name;
}

const foliageLimit = 150;

function foliageCount(pieces) {
  return pieces.reduce((n, p) => n + (get(p?.type)?.category === 'foliage' ? 1 : 0), 0);
}

export const DecorationCatalog = Object.freeze({
  foliageLimit,
  foliageCount,
  entries: Object.freeze([...definitions.values()]),
  get, variant, describe,
  categories
});
