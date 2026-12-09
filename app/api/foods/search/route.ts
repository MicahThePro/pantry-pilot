import { NextResponse } from 'next/server';
import { searchLocalIngredients } from '@/lib/catalog';
import { searchOpenFoodFacts } from '@/lib/foods/openFoodFacts';
import type { CatalogFoodHit } from '@/types';

export const runtime = 'nodejs';

/**
 * Keyless ingredient search: local catalog first, optional Open Food Facts.
 * Never requires API keys or paid plans.
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get('q') || '').trim();
  const remote = searchParams.get('remote') !== '0';
  if (q.length < 1) {
    return NextResponse.json({ hits: [] as CatalogFoodHit[], sources: [] });
  }

  const local = searchLocalIngredients(q, 10).map(
    (ing): CatalogFoodHit => ({
      id: ing.id,
      name: ing.name,
      source: 'local',
      aisle: ing.aisle,
      category: ing.category,
      ingredient: ing,
    })
  );

  const sources: string[] = ['local'];
  let remoteHits: CatalogFoodHit[] = [];
  let note: string | undefined;

  if (remote && q.length >= 2 && local.length < 8) {
    const off = await searchOpenFoodFacts(q, 8 - Math.min(local.length, 4));
    remoteHits = off.hits;
    if (off.hits.length) sources.push('openfoodfacts');
    if (off.note) note = off.note;
  }

  const seen = new Set(local.map((h) => h.name.toLowerCase()));
  const merged = [
    ...local,
    ...remoteHits.filter((h) => {
      const key = h.name.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }),
  ].slice(0, 12);

  return NextResponse.json({
    hits: merged,
    sources,
    note,
    keyless: true,
  });
}
