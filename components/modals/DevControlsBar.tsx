'use client';

import { useState } from 'react';
import { useApp } from '@/context/AppContext';
import { DEMO_PERSONAS, type DemoPersonaId } from '@/lib/storage';
import { ChevronUp, Wrench } from 'lucide-react';

export function DevControlsBar() {
  const { loadDemo, simulateTrialDay, resetAll } = useApp();
  const [open, setOpen] = useState(false);

  return (
    <div className="fixed bottom-4 right-4 z-40 w-[min(100vw-2rem,20rem)]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="ml-auto flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-700 shadow-xs"
      >
        <Wrench className="h-4 w-4" strokeWidth={1.5} />
        Dev Controls
        <ChevronUp
          className={`h-4 w-4 transition-transform duration-150 ${open ? '' : 'rotate-180'}`}
          strokeWidth={1.5}
        />
      </button>
      {open ? (
        <div className="mt-2 space-y-3 rounded-xl border border-zinc-200 bg-white p-3 shadow-xs">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Preset persona
            </div>
            <div className="mt-2 space-y-1">
              {(Object.keys(DEMO_PERSONAS) as DemoPersonaId[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => loadDemo(id)}
                  className="block w-full rounded-md border border-zinc-200 px-2 py-1.5 text-left text-xs hover:bg-zinc-50"
                >
                  {DEMO_PERSONAS[id].label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Trial simulation
            </div>
            <div className="mt-2 flex flex-wrap gap-1">
              <button
                type="button"
                className="rounded-md border border-zinc-200 px-2 py-1 text-xs hover:bg-zinc-50"
                onClick={() => simulateTrialDay(1)}
              >
                Day 1
              </button>
              <button
                type="button"
                className="rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-xs text-amber-800"
                onClick={() => simulateTrialDay(28)}
              >
                Day 28
              </button>
              <button
                type="button"
                className="rounded-md border border-zinc-200 px-2 py-1 text-xs hover:bg-zinc-50"
                onClick={() => simulateTrialDay(31)}
              >
                Day 31 (Expired)
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void resetAll()}
            className="w-full rounded-md border border-zinc-200 px-2 py-1.5 text-xs text-zinc-700 hover:bg-zinc-50"
          >
            Reset all data
          </button>
        </div>
      ) : null}
    </div>
  );
}
