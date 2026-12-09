'use client';

import { useEffect, useMemo, useState } from 'react';
import { useApp } from '@/context/AppContext';
import { MicroLabel } from '@/components/ui';
import { Timer } from 'lucide-react';

export function BatchPrepView() {
  const { batchSteps, toggleBatchStep } = useApp();
  const [timerId, setTimerId] = useState<string | null>(null);
  const [remaining, setRemaining] = useState(0);

  useEffect(() => {
    if (!timerId || remaining <= 0) return;
    const id = window.setInterval(() => setRemaining((r) => Math.max(0, r - 1)), 1000);
    return () => window.clearInterval(id);
  }, [timerId, remaining]);

  const phases = useMemo(() => {
    return [1, 2, 3].map((phase) => ({
      phase: phase as 1 | 2 | 3,
      label:
        batchSteps.find((s) => s.phase === phase)?.phaseLabel ??
        (phase === 1
          ? 'Cold Prep & Chopping'
          : phase === 2
            ? 'Oven / Sheet Pan / Grains'
            : 'Stovetop & Assembly'),
      steps: batchSteps.filter((s) => s.phase === phase),
    }));
  }, [batchSteps]);

  const totalMins = batchSteps.reduce((s, step) => s + (step.timerMins ?? 3), 0);
  const done = batchSteps.filter((s) => s.completed).length;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-zinc-200 bg-white p-4">
        <div>
          <MicroLabel>Sunday batch-prep mode</MicroLabel>
          <h2 className="font-display mt-1 text-2xl font-semibold tracking-tight">
            Master cooking timeline
          </h2>
        </div>
        <div className="text-right">
          <div className="text-xs text-zinc-500">Est. batch duration</div>
          <div className="font-mono text-xl tabular-nums">{totalMins} min</div>
          <div className="text-xs text-zinc-500">
            <span className="font-mono tabular-nums">
              {done}/{batchSteps.length}
            </span>{' '}
            steps done
          </div>
        </div>
      </div>

      <div className="mt-6 space-y-6">
        {phases.map((p) => (
          <section key={p.phase}>
            <div className="mb-2 flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-800 font-mono text-xs text-white">
                {p.phase}
              </span>
              <h3 className="font-display text-lg font-semibold tracking-tight">{p.label}</h3>
            </div>
            <ul className="space-y-2">
              {p.steps.map((step) => (
                <li
                  key={step.id}
                  className="flex items-start gap-3 rounded-xl border border-zinc-200 bg-white px-3 py-3"
                >
                  <button
                    type="button"
                    aria-label="Toggle step"
                    onClick={() => toggleBatchStep(step.id)}
                    className={`mt-0.5 h-5 w-5 shrink-0 rounded border ${step.completed ? 'border-emerald-800 bg-emerald-800' : 'border-zinc-300'}`}
                  />
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm ${step.completed ? 'text-zinc-400 line-through' : 'text-zinc-800'}`}
                    >
                      {step.text}
                    </p>
                  </div>
                  {step.timerMins ? (
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 rounded-md border border-zinc-200 px-2 py-1 font-mono text-xs tabular-nums text-emerald-800"
                      onClick={() => {
                        setTimerId(step.id);
                        setRemaining(step.timerMins! * 60);
                      }}
                    >
                      <Timer className="h-3.5 w-3.5" strokeWidth={1.5} />
                      {timerId === step.id
                        ? `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`
                        : `${step.timerMins}m`}
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
