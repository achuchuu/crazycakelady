// SAMPLE DATA: prices and menu are placeholders until Crazy Cake Lady confirms them.
// builder-data.js (owner: Stacey). Loaded BEFORE builder.js, which reads these lists.
// Kate replaces the "TODO Kate" descriptions. All prices are in pesos.

export const SHAPES = [
  { id: "round", name: "Round" },
  { id: "square", name: "Square" }
];

export const WEIGHTS = [
  { id: "1kg", name: "1 kg" },
  { id: "2kg", name: "2 kg" },
  { id: "3kg", name: "3 kg" }
];

// "extra" is added to the price when this filling is chosen
export const FILLINGS = [
  { id: "chocolate", image: "assets/flavors/filling-chocolate.webp", name: "Chocolate", extra: 0 },
  { id: "ube", image: "assets/flavors/filling-ube.webp", name: "Ube", extra: 100 },
  { id: "vanilla", image: "assets/flavors/filling-vanilla.webp", name: "Vanilla", extra: 0 },
  { id: "mocha", image: "assets/flavors/filling-mocha.webp", name: "Mocha", extra: 100 },
  { id: "strawberry", image: "assets/flavors/filling-strawberry.webp", name: "Strawberry", extra: 100 }
];

// Frosting colors (9 in total, including white and chocolate)
export const COLORS = [
  { name: "Blush", hex: "#F6E1DC" },
  { name: "White", hex: "#FFFFFF" },
  { name: "Cream", hex: "#FFF8F0" },
  { name: "Peach", hex: "#F9C9A6" },
  { name: "Rose", hex: "#E8A0B4" },
  { name: "Coral", hex: "#EC826D" },

  { name: "Lemon", hex: "#FAE69E" },
  { name: "Mint", hex: "#CDE8D6" },
  { name: "Sage", hex: "#9EB39A" },
  { name: "Blue", hex: "#BCD3E6" },
  { name: "Lavender", hex: "#D8C7EE" },
  { name: "Mauve", hex: "#BB8DA6" },

  { name: "Ruby", hex: "#AF294B" },
  { name: "Plum", hex: "#6B3658" },
  { name: "Navy", hex: "#284269" },
  { name: "Teal", hex: "#167978" },
  { name: "Emerald", hex: "#20664D" },
  { name: "Forest", hex: "#273F38" },

  { name: "Honey", hex: "#E9AD45" },
  { name: "Rust", hex: "#B9512C" },
  { name: "Sand", hex: "#DEC3A6" },
  { name: "Mocha", hex: "#A67B64" },
  { name: "Chocolate", hex: "#5A3A2A" },
  { name: "Charcoal", hex: "#373238" }
];

// "type" must match the file name of Kate's SVG in images/decorations/.
// "emoji" is used if the SVG is missing.
export const DECORATIONS = [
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
