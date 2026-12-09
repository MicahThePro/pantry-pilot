import type { Ingredient, Unit } from '@/types';
import { getIngredient } from '@/data/ingredients';

/** Convert any amount+unit into grams (mass) or ml (volume for liquids tracked as ml). */
const VOLUME_TO_ML: Partial<Record<Unit, number>> = {
  ml: 1,
  cup: 240,
  tbsp: 15,
  tsp: 5,
};

const MASS_TO_G: Partial<Record<Unit, number>> = {
  g: 1,
  oz: 28.3495,
  lb: 453.592,
};

export function toBaseGrams(
  amount: number,
  unit: Unit,
  ingredient: Ingredient
): number {
  if (unit === 'unit') {
    return amount * ingredient.gramsPerUnit;
  }
  if (MASS_TO_G[unit] != null) {
    return amount * (MASS_TO_G[unit] as number);
  }
  if (VOLUME_TO_ML[unit] != null) {
    const ml = amount * (VOLUME_TO_ML[unit] as number);
    const density = ingredient.densityGPerMl ?? ingredient.gramsPerUnit / (VOLUME_TO_ML[ingredient.defaultUnit] ?? 1);
    // For spoonable oils etc. whose defaultUnit is tbsp, gramsPerUnit is already g/tbsp
    if (ingredient.defaultUnit === 'tbsp' || ingredient.defaultUnit === 'tsp' || ingredient.defaultUnit === 'cup') {
      const mlPerDefault = VOLUME_TO_ML[ingredient.defaultUnit] ?? 1;
      const gPerMl = ingredient.gramsPerUnit / mlPerDefault;
      return ml * gPerMl;
    }
    return ml * (density || 1);
  }
  return amount * ingredient.gramsPerUnit;
}

export function fromBaseGrams(
  grams: number,
  targetUnit: Unit,
  ingredient: Ingredient
): number {
  if (targetUnit === 'unit') {
    return grams / ingredient.gramsPerUnit;
  }
  if (MASS_TO_G[targetUnit] != null) {
    return grams / (MASS_TO_G[targetUnit] as number);
  }
  if (VOLUME_TO_ML[targetUnit] != null) {
    const mlPerTarget = VOLUME_TO_ML[targetUnit] as number;
    if (ingredient.defaultUnit === 'tbsp' || ingredient.defaultUnit === 'tsp' || ingredient.defaultUnit === 'cup') {
      const mlPerDefault = VOLUME_TO_ML[ingredient.defaultUnit] ?? 1;
      const gPerMl = ingredient.gramsPerUnit / mlPerDefault;
      return grams / gPerMl / mlPerTarget;
    }
    const density = ingredient.densityGPerMl ?? 1;
    return grams / density / mlPerTarget;
  }
  return grams / ingredient.gramsPerUnit;
}

export function convertAmount(
  amount: number,
  from: Unit,
  to: Unit,
  ingredientId: string
): number {
  const ing = getIngredient(ingredientId);
  const grams = toBaseGrams(amount, from, ing);
  return fromBaseGrams(grams, to, ing);
}

function approxFraction(value: number): string {
  const whole = Math.floor(value);
  const frac = value - whole;
  const table: [number, string][] = [
    [0.125, '1/8'],
    [0.25, '1/4'],
    [0.333, '1/3'],
    [0.5, '1/2'],
    [0.666, '2/3'],
    [0.75, '3/4'],
    [0.875, '7/8'],
  ];
  let best = '';
  let bestDiff = 0.06;
  for (const [f, label] of table) {
    const d = Math.abs(frac - f);
    if (d < bestDiff) {
      bestDiff = d;
      best = label;
    }
  }
  if (!best) {
    if (frac < 0.05) return String(whole || 0);
    return value.toFixed(1).replace(/\.0$/, '');
  }
  if (whole === 0) return best;
  if (frac < 0.05) return String(whole);
  return `${whole} ${best}`;
}

/** Human-friendly display, e.g. "800g (1.76 lbs)" or "3/4 cup". */
export function formatAmount(
  amount: number,
  unit: Unit,
  ingredientId?: string
): string {
  const rounded = Math.round(amount * 100) / 100;

  if (unit === 'tbsp' && rounded >= 3) {
    const cups = rounded / 16;
    if (cups >= 0.2) {
      return `${approxFraction(cups)} cup`;
    }
  }
  if (unit === 'tsp' && rounded >= 3) {
    const tbsp = rounded / 3;
    return formatAmount(tbsp, 'tbsp', ingredientId);
  }

  if (unit === 'g' && rounded >= 450) {
    const lbs = rounded / 453.592;
    return `${Math.round(rounded)}g (${lbs.toFixed(2)} lbs)`;
  }
  if (unit === 'g' && rounded >= 28) {
    const oz = rounded / 28.3495;
    if (oz >= 2) {
      return `${Math.round(rounded)}g (${oz.toFixed(1)} oz)`;
    }
  }
  if (unit === 'ml' && rounded >= 240) {
    const cups = rounded / 240;
    return `${Math.round(rounded)}ml (${approxFraction(cups)} cup)`;
  }

  if (unit === 'unit') {
    const n = Math.round(rounded * 10) / 10;
    return n === 1 ? '1 unit' : `${n} units`;
  }

  if (unit === 'cup' || unit === 'tbsp' || unit === 'tsp') {
    return `${approxFraction(rounded)} ${unit}`;
  }

  const display =
    rounded >= 100 ? String(Math.round(rounded)) : rounded.toFixed(1).replace(/\.0$/, '');
  return `${display}${unit}`;
}

export function normalizeToIngredientDefault(
  amount: number,
  unit: Unit,
  ingredientId: string
): { amount: number; unit: Unit } {
  const ing = getIngredient(ingredientId);
  const grams = toBaseGrams(amount, unit, ing);
  const converted = fromBaseGrams(grams, ing.defaultUnit, ing);
  return { amount: converted, unit: ing.defaultUnit };
}

export function estimatePriceUSD(
  amount: number,
  unit: Unit,
  ingredientId: string
): number {
  const ing = getIngredient(ingredientId);
  const { amount: inDefault } = normalizeToIngredientDefault(amount, unit, ingredientId);
  return inDefault * ing.avgPricePerUnitUSD;
}

export function gramsToLbs(grams: number): number {
  return grams / 453.592;
}
