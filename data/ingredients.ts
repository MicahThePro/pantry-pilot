import type { Ingredient } from '@/types';

export const INGREDIENTS: Ingredient[] = [
  // Proteins
  { id: 'chicken-breast', name: 'Chicken Breast', aisle: 'Meat & Seafood', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.011, perishability: 8, category: 'protein' },
  { id: 'chicken-thigh', name: 'Chicken Thighs', aisle: 'Meat & Seafood', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.008, perishability: 8, category: 'protein' },
  { id: 'ground-turkey', name: 'Ground Turkey (93% lean)', aisle: 'Meat & Seafood', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.01, perishability: 8, category: 'protein' },
  { id: 'ground-beef', name: 'Ground Beef (90% lean)', aisle: 'Meat & Seafood', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.012, perishability: 8, category: 'protein' },
  { id: 'salmon-fillet', name: 'Salmon Fillet', aisle: 'Meat & Seafood', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.022, perishability: 9, category: 'protein' },
  { id: 'shrimp', name: 'Shrimp (raw, peeled)', aisle: 'Meat & Seafood', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.018, perishability: 9, category: 'protein' },
  { id: 'eggs', name: 'Large Eggs', aisle: 'Dairy & Eggs', defaultUnit: 'unit', gramsPerUnit: 50, avgPricePerUnitUSD: 0.35, perishability: 5, category: 'protein' },
  { id: 'egg-whites', name: 'Egg Whites (carton)', aisle: 'Dairy & Eggs', defaultUnit: 'ml', gramsPerUnit: 1, avgPricePerUnitUSD: 0.006, perishability: 6, category: 'protein', densityGPerMl: 1 },
  { id: 'tofu-firm', name: 'Firm Tofu', aisle: 'Produce', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.005, perishability: 6, category: 'protein' },
  { id: 'tempeh', name: 'Tempeh', aisle: 'Produce', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.009, perishability: 6, category: 'protein' },
  { id: 'chickpeas-canned', name: 'Chickpeas (canned)', aisle: 'Pantry & Dry Goods', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.003, perishability: 2, category: 'protein' },
  { id: 'black-beans-canned', name: 'Black Beans (canned)', aisle: 'Pantry & Dry Goods', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.0025, perishability: 2, category: 'protein' },
  { id: 'lentils-dry', name: 'Brown Lentils (dry)', aisle: 'Pantry & Dry Goods', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.002, perishability: 1, category: 'protein' },
  { id: 'greek-yogurt', name: 'Greek Yogurt (plain, nonfat)', aisle: 'Dairy & Eggs', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.006, perishability: 6, category: 'dairy' },
  { id: 'cottage-cheese', name: 'Cottage Cheese (low-fat)', aisle: 'Dairy & Eggs', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.005, perishability: 6, category: 'dairy' },
  { id: 'protein-powder', name: 'Whey Protein Powder', aisle: 'Pantry & Dry Goods', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.025, perishability: 1, category: 'protein' },
  { id: 'tuna-canned', name: 'Canned Tuna (in water)', aisle: 'Pantry & Dry Goods', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.008, perishability: 1, category: 'protein' },
  { id: 'turkey-breast-deli', name: 'Turkey Breast (deli)', aisle: 'Meat & Seafood', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.014, perishability: 7, category: 'protein' },

  // Produce
  { id: 'spinach', name: 'Baby Spinach', aisle: 'Produce', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.008, perishability: 9, category: 'produce' },
  { id: 'kale', name: 'Kale', aisle: 'Produce', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.006, perishability: 7, category: 'produce' },
  { id: 'broccoli', name: 'Broccoli Florets', aisle: 'Produce', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.005, perishability: 7, category: 'produce' },
  { id: 'bell-pepper', name: 'Bell Pepper', aisle: 'Produce', defaultUnit: 'unit', gramsPerUnit: 150, avgPricePerUnitUSD: 1.2, perishability: 7, category: 'produce' },
  { id: 'onion', name: 'Yellow Onion', aisle: 'Produce', defaultUnit: 'unit', gramsPerUnit: 150, avgPricePerUnitUSD: 0.7, perishability: 4, category: 'produce' },
  { id: 'garlic', name: 'Garlic', aisle: 'Produce', defaultUnit: 'unit', gramsPerUnit: 5, avgPricePerUnitUSD: 0.15, perishability: 3, category: 'produce' },
  { id: 'tomato', name: 'Roma Tomato', aisle: 'Produce', defaultUnit: 'unit', gramsPerUnit: 100, avgPricePerUnitUSD: 0.5, perishability: 7, category: 'produce' },
  { id: 'cherry-tomato', name: 'Cherry Tomatoes', aisle: 'Produce', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.007, perishability: 7, category: 'produce' },
  { id: 'cucumber', name: 'Cucumber', aisle: 'Produce', defaultUnit: 'unit', gramsPerUnit: 300, avgPricePerUnitUSD: 0.9, perishability: 7, category: 'produce' },
  { id: 'carrot', name: 'Carrots', aisle: 'Produce', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.002, perishability: 5, category: 'produce' },
  { id: 'zucchini', name: 'Zucchini', aisle: 'Produce', defaultUnit: 'unit', gramsPerUnit: 200, avgPricePerUnitUSD: 1.0, perishability: 7, category: 'produce' },
  { id: 'sweet-potato', name: 'Sweet Potato', aisle: 'Produce', defaultUnit: 'unit', gramsPerUnit: 200, avgPricePerUnitUSD: 0.8, perishability: 4, category: 'produce' },
  { id: 'potato', name: 'Russet Potato', aisle: 'Produce', defaultUnit: 'unit', gramsPerUnit: 250, avgPricePerUnitUSD: 0.6, perishability: 4, category: 'produce' },
  { id: 'avocado', name: 'Avocado', aisle: 'Produce', defaultUnit: 'unit', gramsPerUnit: 150, avgPricePerUnitUSD: 1.5, perishability: 8, category: 'produce' },
  { id: 'banana', name: 'Banana', aisle: 'Produce', defaultUnit: 'unit', gramsPerUnit: 120, avgPricePerUnitUSD: 0.3, perishability: 8, category: 'produce' },
  { id: 'blueberries', name: 'Blueberries', aisle: 'Produce', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.012, perishability: 8, category: 'produce' },
  { id: 'strawberries', name: 'Strawberries', aisle: 'Produce', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.01, perishability: 8, category: 'produce' },
  { id: 'lemon', name: 'Lemon', aisle: 'Produce', defaultUnit: 'unit', gramsPerUnit: 85, avgPricePerUnitUSD: 0.5, perishability: 6, category: 'produce' },
  { id: 'lime', name: 'Lime', aisle: 'Produce', defaultUnit: 'unit', gramsPerUnit: 65, avgPricePerUnitUSD: 0.4, perishability: 6, category: 'produce' },
  { id: 'cilantro', name: 'Cilantro', aisle: 'Produce', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.02, perishability: 9, category: 'produce' },
  { id: 'parsley', name: 'Parsley', aisle: 'Produce', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.015, perishability: 8, category: 'produce' },
  { id: 'ginger', name: 'Fresh Ginger', aisle: 'Produce', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.01, perishability: 5, category: 'produce' },
  { id: 'mushrooms', name: 'Cremini Mushrooms', aisle: 'Produce', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.008, perishability: 8, category: 'produce' },
  { id: 'cabbage', name: 'Green Cabbage', aisle: 'Produce', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.002, perishability: 5, category: 'produce' },
  { id: 'green-beans', name: 'Green Beans', aisle: 'Produce', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.005, perishability: 7, category: 'produce' },
  { id: 'corn', name: 'Corn Kernels (frozen)', aisle: 'Frozen', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.003, perishability: 1, category: 'produce' },
  { id: 'mixed-berries-frozen', name: 'Mixed Berries (frozen)', aisle: 'Frozen', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.006, perishability: 1, category: 'produce' },

  // Grains / Pantry
  { id: 'rice-brown', name: 'Brown Rice (dry)', aisle: 'Pantry & Dry Goods', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.003, perishability: 1, category: 'grain' },
  { id: 'rice-jasmine', name: 'Jasmine Rice (dry)', aisle: 'Pantry & Dry Goods', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.003, perishability: 1, category: 'grain' },
  { id: 'quinoa', name: 'Quinoa (dry)', aisle: 'Pantry & Dry Goods', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.006, perishability: 1, category: 'grain' },
  { id: 'oats', name: 'Rolled Oats', aisle: 'Pantry & Dry Goods', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.002, perishability: 1, category: 'grain' },
  { id: 'pasta-whole-wheat', name: 'Whole Wheat Pasta', aisle: 'Pantry & Dry Goods', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.003, perishability: 1, category: 'grain' },
  { id: 'tortilla-whole-wheat', name: 'Whole Wheat Tortilla', aisle: 'Pantry & Dry Goods', defaultUnit: 'unit', gramsPerUnit: 45, avgPricePerUnitUSD: 0.4, perishability: 4, category: 'grain' },
  { id: 'bread-whole-wheat', name: 'Whole Wheat Bread', aisle: 'Pantry & Dry Goods', defaultUnit: 'unit', gramsPerUnit: 35, avgPricePerUnitUSD: 0.25, perishability: 5, category: 'grain' },
  { id: 'couscous', name: 'Couscous', aisle: 'Pantry & Dry Goods', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.004, perishability: 1, category: 'grain' },
  { id: 'flour-tortilla', name: 'Flour Tortilla', aisle: 'Pantry & Dry Goods', defaultUnit: 'unit', gramsPerUnit: 50, avgPricePerUnitUSD: 0.35, perishability: 4, category: 'grain' },

  // Dairy & fats
  { id: 'milk-skim', name: 'Skim Milk', aisle: 'Dairy & Eggs', defaultUnit: 'ml', gramsPerUnit: 1, avgPricePerUnitUSD: 0.001, perishability: 6, category: 'dairy', densityGPerMl: 1.03 },
  { id: 'cheddar', name: 'Cheddar Cheese', aisle: 'Dairy & Eggs', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.012, perishability: 5, category: 'dairy' },
  { id: 'feta', name: 'Feta Cheese', aisle: 'Dairy & Eggs', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.014, perishability: 5, category: 'dairy' },
  { id: 'mozzarella', name: 'Mozzarella (part-skim)', aisle: 'Dairy & Eggs', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.01, perishability: 5, category: 'dairy' },
  { id: 'butter', name: 'Butter', aisle: 'Dairy & Eggs', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.01, perishability: 4, category: 'dairy' },
  { id: 'olive-oil', name: 'Olive Oil', aisle: 'Spices & Oils', defaultUnit: 'tbsp', gramsPerUnit: 13.5, avgPricePerUnitUSD: 0.3, perishability: 1, category: 'spice', densityGPerMl: 0.91 },
  { id: 'sesame-oil', name: 'Sesame Oil', aisle: 'Spices & Oils', defaultUnit: 'tbsp', gramsPerUnit: 13.5, avgPricePerUnitUSD: 0.4, perishability: 1, category: 'spice' },
  { id: 'coconut-milk', name: 'Coconut Milk (canned)', aisle: 'Pantry & Dry Goods', defaultUnit: 'ml', gramsPerUnit: 1, avgPricePerUnitUSD: 0.004, perishability: 2, category: 'other', densityGPerMl: 1 },

  // Spices / pantry condiments
  { id: 'salt', name: 'Kosher Salt', aisle: 'Spices & Oils', defaultUnit: 'tsp', gramsPerUnit: 5, avgPricePerUnitUSD: 0.02, perishability: 1, category: 'spice' },
  { id: 'black-pepper', name: 'Black Pepper', aisle: 'Spices & Oils', defaultUnit: 'tsp', gramsPerUnit: 2, avgPricePerUnitUSD: 0.05, perishability: 1, category: 'spice' },
  { id: 'paprika', name: 'Smoked Paprika', aisle: 'Spices & Oils', defaultUnit: 'tsp', gramsPerUnit: 2, avgPricePerUnitUSD: 0.08, perishability: 1, category: 'spice' },
  { id: 'cumin', name: 'Ground Cumin', aisle: 'Spices & Oils', defaultUnit: 'tsp', gramsPerUnit: 2, avgPricePerUnitUSD: 0.06, perishability: 1, category: 'spice' },
  { id: 'chili-powder', name: 'Chili Powder', aisle: 'Spices & Oils', defaultUnit: 'tsp', gramsPerUnit: 2.5, avgPricePerUnitUSD: 0.06, perishability: 1, category: 'spice' },
  { id: 'oregano', name: 'Dried Oregano', aisle: 'Spices & Oils', defaultUnit: 'tsp', gramsPerUnit: 1, avgPricePerUnitUSD: 0.05, perishability: 1, category: 'spice' },
  { id: 'soy-sauce', name: 'Soy Sauce (low sodium)', aisle: 'Spices & Oils', defaultUnit: 'tbsp', gramsPerUnit: 15, avgPricePerUnitUSD: 0.1, perishability: 1, category: 'spice', densityGPerMl: 1.1 },
  { id: 'hot-sauce', name: 'Hot Sauce', aisle: 'Spices & Oils', defaultUnit: 'tsp', gramsPerUnit: 5, avgPricePerUnitUSD: 0.08, perishability: 1, category: 'spice' },
  { id: 'honey', name: 'Honey', aisle: 'Pantry & Dry Goods', defaultUnit: 'tbsp', gramsPerUnit: 21, avgPricePerUnitUSD: 0.25, perishability: 1, category: 'other' },
  { id: 'maple-syrup', name: 'Maple Syrup', aisle: 'Pantry & Dry Goods', defaultUnit: 'tbsp', gramsPerUnit: 20, avgPricePerUnitUSD: 0.35, perishability: 1, category: 'other' },
  { id: 'peanut-butter', name: 'Natural Peanut Butter', aisle: 'Pantry & Dry Goods', defaultUnit: 'tbsp', gramsPerUnit: 16, avgPricePerUnitUSD: 0.2, perishability: 2, category: 'other' },
  { id: 'almonds', name: 'Raw Almonds', aisle: 'Pantry & Dry Goods', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.015, perishability: 2, category: 'other' },
  { id: 'chia-seeds', name: 'Chia Seeds', aisle: 'Pantry & Dry Goods', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.02, perishability: 1, category: 'other' },
  { id: 'salsa', name: 'Salsa (jarred)', aisle: 'Pantry & Dry Goods', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.005, perishability: 3, category: 'other' },
  { id: 'tomato-sauce', name: 'Tomato Sauce', aisle: 'Pantry & Dry Goods', defaultUnit: 'ml', gramsPerUnit: 1, avgPricePerUnitUSD: 0.002, perishability: 2, category: 'other', densityGPerMl: 1 },
  { id: 'broth-chicken', name: 'Chicken Broth', aisle: 'Pantry & Dry Goods', defaultUnit: 'ml', gramsPerUnit: 1, avgPricePerUnitUSD: 0.002, perishability: 2, category: 'other', densityGPerMl: 1 },
  { id: 'broth-veg', name: 'Vegetable Broth', aisle: 'Pantry & Dry Goods', defaultUnit: 'ml', gramsPerUnit: 1, avgPricePerUnitUSD: 0.002, perishability: 2, category: 'other', densityGPerMl: 1 },
  { id: 'frozen-edamame', name: 'Edamame (frozen, shelled)', aisle: 'Frozen', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.006, perishability: 1, category: 'protein' },
  { id: 'frozen-broccoli', name: 'Broccoli (frozen)', aisle: 'Frozen', defaultUnit: 'g', gramsPerUnit: 1, avgPricePerUnitUSD: 0.003, perishability: 1, category: 'produce' },
];

export const INGREDIENT_MAP = Object.fromEntries(
  INGREDIENTS.map((i) => [i.id, i])
) as Record<string, Ingredient>;

export function getIngredient(id: string): Ingredient {
  const ing = INGREDIENT_MAP[id];
  if (!ing) throw new Error(`Unknown ingredient: ${id}`);
  return ing;
}
