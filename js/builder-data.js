// SAMPLE DATA: prices and menu are placeholders until Crazy Cake Lady confirms them.
// builder-data.js (owner: Stacey). Loaded BEFORE builder.js, which reads these lists.
// Kate replaces the "TODO Kate" descriptions. All prices are in pesos.

const SHAPES = [
  { id: "round", name: "Round" },
  { id: "square", name: "Square" }
];

const WEIGHTS = [
  { id: "1kg", name: "1 kg" },
  { id: "2kg", name: "2 kg" },
  { id: "3kg", name: "3 kg" }
];

// "extra" is added to the price when this filling is chosen
const FILLINGS = [
  { id: "chocolate", name: "Chocolate", description: "TODO Kate", extra: 0 },
  { id: "ube", name: "Ube", description: "TODO Kate", extra: 100 },
  { id: "vanilla", name: "Vanilla", description: "TODO Kate", extra: 0 },
  { id: "mocha", name: "Mocha", description: "TODO Kate", extra: 100 },
  { id: "strawberry", name: "Strawberry", description: "TODO Kate", extra: 100 }
];

// Frosting colors (8 in total, including white and chocolate)
const COLORS = [
  { name: "Blush", hex: "#F6E1DC" },
  { name: "White", hex: "#FFFFFF" },
  { name: "Cream", hex: "#FFF8F0" },
  { name: "Peach", hex: "#F9C9A6" },
  { name: "Rose", hex: "#E8A0B4" },
  { name: "Lavender", hex: "#D8C7EE" },
  { name: "Mint", hex: "#CDE8D6" },
  { name: "Chocolate", hex: "#5A3A2A" }
];

// "type" must match the file name of Kate's SVG in images/decorations/.
// "emoji" is used if the SVG is missing.
const DECORATIONS = [
  { type: "candle", name: "Candle", image: "images/decorations/candle.svg", emoji: "🕯️", price: 0 },
  { type: "star-topper", name: "Star topper", image: "images/decorations/star-topper.svg", emoji: "⭐", price: 50 },
  { type: "heart-topper", name: "Heart topper", image: "images/decorations/heart-topper.svg", emoji: "💖", price: 50 },
  { type: "strawberry", name: "Strawberry", image: "images/decorations/strawberry.svg", emoji: "🍓", price: 30 },
  { type: "sprinkles", name: "Sprinkles", image: "images/decorations/sprinkles.svg", emoji: "✨", price: 30 },
  { type: "flower", name: "Flower", image: "images/decorations/flower.svg", emoji: "🌸", price: 40 },
  { type: "macaron", name: "Macaron", image: "images/decorations/macaron.svg", emoji: "🍬", price: 40 },
  { type: "happy-birthday-topper", name: "Happy Birthday topper", image: "images/decorations/happy-birthday-topper.svg", emoji: "🎂", price: 80 }
];

// Price formula (used by Jehna's getPrice):
// base[weight] + (tiers - 1) * extraTier + (shape === "square" ? square : 0)
//   + filling.extra + sum of decoration prices
const PRICES = {
  base: { "1kg": 800, "2kg": 1500, "3kg": 2200 },
  extraTier: 500, // added for each tier after the first
  square: 100,    // sample extra when the shape is square
  // Group's About page, October 2025 starting guide. These bases already include
  // the visible tier count: never also add base[weight] or extraTier to them.
  guideDate: "October 2025",
  formats: [
    { tiers: 1, profile: "standard", amount: 6000 },
    { tiers: 1, profile: "tall", amount: 10000 },
    { tiers: 2, profile: "standard", amount: 15000 },
    { tiers: 3, profile: "standard", amount: 25000 },
    { tiers: 4, profile: "standard", amount: 40000 },
    { tiers: 5, profile: "standard", amount: 60000 }
  ]
};
