/** WHO adult BMI thresholds, identical for women and men.
 * https://www.who.int/data/nutrition/nlis/info/malnutrition-in-women
 * Classify the unrounded value; rounding is only for presentation.
 */
export const bmiCategories = [
  { id: 'underweight', label: 'Untergewicht', range: 'unter 18,5', upper: 18.5 },
  { id: 'normal', label: 'Normalgewicht', range: '18,5 bis unter 25', upper: 25 },
  { id: 'overweight', label: 'Übergewicht', range: '25 bis unter 30', upper: 30 },
  { id: 'obesity', label: 'Adipositas', range: 'ab 30', upper: Infinity },
] as const;

export type BmiCategory = typeof bmiCategories[number];

export function classifyBmi(value: number | null): BmiCategory | null {
  if (value === null || !Number.isFinite(value) || value <= 0) return null;
  return bmiCategories.find((category) => value < category.upper) ?? null;
}
