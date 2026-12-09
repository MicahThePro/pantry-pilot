'use client';

import { useMemo } from 'react';
import { useApp } from '@/context/AppContext';
import { ModalShell, Button, MicroLabel } from '@/components/ui';
import { ShoppingCart } from 'lucide-react';

export function InstacartCheckoutModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { grocery, customGroceryItems } = useApp();

  const lines = useMemo(() => {
    const toBuy = grocery
      .filter((g) => g.netToBuy > 0.01)
      .map((g) => ({
        sku: `IC-${g.ingredientId.slice(0, 8).toUpperCase()}`,
        name: g.name,
        amount: g.displayAmount,
        price: g.estimatedPriceUSD,
      }));
    const custom = customGroceryItems.map((c) => ({
      sku: `IC-CUSTOM`,
      name: c.name,
      amount: '1',
      price: c.estimatedPriceUSD,
    }));
    return [...toBuy, ...custom];
  }, [grocery, customGroceryItems]);

  const total = lines.reduce((s, l) => s + l.price, 0);

  return (
    <ModalShell open={open} onClose={onClose} wide>
      <div className="flex items-center gap-2">
        <ShoppingCart className="h-5 w-5 text-emerald-800" strokeWidth={1.5} />
        <h2 className="font-display text-xl font-semibold tracking-tight">Export to Instacart</h2>
      </div>
      <p className="mt-2 text-sm text-zinc-600">
        Mock cart matching your consolidated list to store SKUs. No real checkout — demo only.
      </p>
      <div className="mt-4 overflow-hidden rounded-xl border border-zinc-200">
        <div className="border-b border-zinc-200 bg-stone-50 px-4 py-2">
          <MicroLabel>Cart preview</MicroLabel>
        </div>
        <ul className="divide-y divide-zinc-100">
          {lines.map((line, i) => (
            <li key={`${line.sku}-${i}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
              <div>
                <div className="font-medium text-zinc-900">{line.name}</div>
                <div className="font-mono text-xs tabular-nums text-zinc-500">
                  {line.sku} · {line.amount}
                </div>
              </div>
              <div className="font-mono tabular-nums text-zinc-900">${line.price.toFixed(2)}</div>
            </li>
          ))}
        </ul>
        <div className="flex items-center justify-between border-t border-zinc-200 bg-stone-50 px-4 py-3">
          <span className="text-sm font-medium">Estimated total</span>
          <span className="font-mono text-lg tabular-nums text-emerald-800">
            ${total.toFixed(2)}
          </span>
        </div>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
        <Button
          onClick={() => {
            window.alert('Instacart deep-link mocked — cart ready for demo.');
            onClose();
          }}
        >
          Open Instacart (mock)
        </Button>
      </div>
    </ModalShell>
  );
}
