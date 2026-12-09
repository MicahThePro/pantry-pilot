import type { CatalogFoodHit, GroceryAisle, Ingredient } from '@/types';
import { slugifyFoodName } from '@/lib/catalog';

const USER_AGENT = 'PantryPilot/1.0 (https://github.com/MicahThePro/pantry-pilot; keyless demo)';

type OffProduct = {
  code?: string;
  product_name?: string;
  product_name_en?: string;
  brands?: string;
  categories_tags?: string[];
};

function guessAisle(categories: string[] = []): GroceryAisle {
  const joined = categories.join(' ').toLowerCase();
  if (/meat|seafood|fish|poultry|chicken|beef|pork/.test(joined)) return 'Meat & Seafood';
  if (/dairy|cheese|yogurt|milk|egg/.test(joined)) return 'Dairy & Eggs';
  if (/frozen/.test(joined)) return 'Frozen';
  if (/spice|oil|sauce|condiment|seasoning/.test(joined)) return 'Spices & Oils';
  if (/fruit|vegetable|produce|fresh/.test(joined)) return 'Produce';
  return 'Pantry & Dry Goods';
}

function guessCategory(aisle: GroceryAisle): Ingredient['category'] {
  if (aisle === 'Meat & Seafood') return 'protein';
  if (aisle === 'Dairy & Eggs') return 'dairy';
  if (aisle === 'Produce') return 'produce';
  if (aisle === 'Spices & Oils') return 'spice';
  if (aisle === 'Frozen') return 'produce';
  return 'other';
}

export function offProductToHit(product: OffProduct): CatalogFoodHit | null {
  const name = (product.product_name_en || product.product_name || '').trim();
  if (!name) return null;
  const code = product.code || slugifyFoodName(name);
  const aisle = guessAisle(product.categories_tags);
  const category = guessCategory(aisle);
  const id = `off-${code}`;
  const ingredient: Ingredient = {
    id,
    name,
    aisle,
    defaultUnit: 'g',
    gramsPerUnit: 1,
    avgPricePerUnitUSD: 0.008,
    perishability: aisle === 'Produce' || aisle === 'Meat & Seafood' ? 7 : 3,
    category,
  };
  return {
    id,
    name,
    source: 'openfoodfacts',
    aisle,
    category,
    brand: product.brands?.split(',')[0]?.trim() || undefined,
    ingredient,
  };
}

/** Keyless full-text search via legacy Open Food Facts endpoint. Soft-fails. */
export async function searchOpenFoodFacts(
  query: string,
  limit = 8
): Promise<{ hits: CatalogFoodHit[]; note?: string }> {
  const q = query.trim();
  if (q.length < 2) return { hits: [] };

  const url = new URL('https://world.openfoodfacts.org/cgi/search.pl');
  url.searchParams.set('search_terms', q);
  url.searchParams.set('search_simple', '1');
  url.searchParams.set('action', 'process');
  url.searchParams.set('json', '1');
  url.searchParams.set('page_size', String(Math.min(limit, 20)));
  url.searchParams.set('fields', 'code,product_name,product_name_en,brands,categories_tags');

  try {
    const res = await fetch(url.toString(), {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      next: { revalidate: 3600 },
    });
    if (!res.ok) {
      return { hits: [], note: `Open Food Facts HTTP ${res.status}` };
    }
    const data = (await res.json()) as { products?: OffProduct[] };
    const hits = (data.products ?? [])
      .map(offProductToHit)
      .filter((h): h is CatalogFoodHit => Boolean(h))
      .slice(0, limit);
    return { hits };
  } catch (err) {
    return {
      hits: [],
      note: err instanceof Error ? err.message : 'Open Food Facts unavailable',
    };
  }
}
