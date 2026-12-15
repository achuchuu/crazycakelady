// estimates the number of servings from the edible weight
const SERVINGS_PER_KG = 10;
export function servings(weight) {
  return Math.round(parseFloat(weight) * SERVINGS_PER_KG);
}
