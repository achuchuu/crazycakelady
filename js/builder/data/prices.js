export const PRICES = {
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
