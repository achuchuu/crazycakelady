// lists starting prices and sample extras in whole pesos
export const PRICES = {
  // designs with no tier guide use weight and extra tiers instead
  base: { "1kg": 800, "2kg": 1500, "3kg": 2200 },
  extraTier: 500,
  square: 100,
  guideDate: "October 2025",
  // each amount already covers all the tiers shown
  formats: [
    { tiers: 1, profile: "standard", amount: 6000 },
    { tiers: 1, profile: "tall", amount: 10000 },
    { tiers: 2, profile: "standard", amount: 15000 },
    { tiers: 3, profile: "standard", amount: 25000 },
    { tiers: 4, profile: "standard", amount: 40000 },
    { tiers: 5, profile: "standard", amount: 60000 }
  ]
};
