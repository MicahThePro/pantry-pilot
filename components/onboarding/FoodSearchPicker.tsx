'use client';

import { useEffect, useState } from 'react';
import { Input, MicroLabel } from '@/components/ui';
import type { CatalogFoodHit, Ingredient } from '@/types';

type Mode = 'pantry' | 'dislike' | 'like';

interface Props {
  mode: Mode;
  label: string;
  hint?: string;
  selectedIds: string[];
  onToggle: (hit: CatalogFoodHit) => void;
  quickPicks?: Ingredient[];
}

export function FoodSearchPicker({
  mode,
  label,
  hint,
  selectedIds,
  onToggle,
  quickPicks = [],
}: Props) {
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<CatalogFoodHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState<string | undefined>();

  useEffect(() => {
    const q = query.trim();
    if (q.length < 1) {
      setHits([]);
      setNote(undefined);
      return;
    }
    const handle = window.setTimeout(() => {
      void (async () => {
        setLoading(true);
        try {
          const res = await fetch(`/api/foods/search?q=${encodeURIComponent(q)}`);
          const data = (await res.json()) as {
            hits?: CatalogFoodHit[];
            note?: string;
          };
          setHits(data.hits ?? []);
          setNote(data.note);
        } catch {
          setHits([]);
          setNote('Search unavailable — try local quick-add pills.');
        } finally {
          setLoading(false);
        }
      })();
    }, 350);
    return () => window.clearTimeout(handle);
  }, [query]);

  const selectedClass =
    mode === 'dislike'
      ? 'rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-800'
      : mode === 'like'
        ? 'rounded-lg border border-emerald-700 bg-emerald-50 px-3 py-1.5 text-xs text-emerald-900'
        : 'rounded-full border border-emerald-800 bg-emerald-800 px-3 py-1 text-xs text-white';

  const idleClass =
    'rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-700 hover:border-emerald-800';

  return (
    <div>
      <MicroLabel>{label}</MicroLabel>
      {hint ? <p className="mt-1 text-xs text-zinc-500">{hint}</p> : null}
      <Input
        className="mt-2"
        placeholder="Search foods (local + Open Food Facts)…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {loading ? (
        <p className="mt-2 font-mono text-[11px] text-zinc-500">Searching…</p>
      ) : null}
      {note ? <p className="mt-1 text-[11px] text-zinc-500">{note}</p> : null}
      {hits.length > 0 && (
        <ul className="mt-2 overflow-hidden rounded-lg border border-zinc-200 bg-white">
          {hits.map((hit) => {
            const active = selectedIds.includes(hit.id);
            return (
              <li key={`${hit.source}-${hit.id}`}>
                <button
                  type="button"
                  className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-zinc-50"
                  onClick={() => {
                    onToggle(hit);
                    setQuery('');
                    setHits([]);
                  }}
                >
                  <span>
                    {hit.name}
                    {hit.brand ? (
                      <span className="ml-2 text-xs text-zinc-500">{hit.brand}</span>
                    ) : null}
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                    {active ? 'selected' : hit.source}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {quickPicks.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {quickPicks.map((ing) => {
            const active = selectedIds.includes(ing.id);
            return (
              <button
                key={ing.id}
                type="button"
                onClick={() =>
                  onToggle({
                    id: ing.id,
                    name: ing.name,
                    source: 'local',
                    aisle: ing.aisle,
                    category: ing.category,
                    ingredient: ing,
                  })
                }
                className={active ? selectedClass : idleClass}
              >
                {ing.name}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
