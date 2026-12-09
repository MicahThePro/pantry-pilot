'use client';

import { cn } from '@/lib/cn';
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';

export function Button({
  variant = 'primary',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
}) {
  const styles = {
    primary:
      'bg-emerald-800 text-white hover:bg-emerald-900 border border-emerald-800',
    secondary:
      'bg-white text-zinc-900 hover:bg-zinc-50 border border-zinc-200',
    ghost: 'bg-transparent text-zinc-700 hover:bg-zinc-100 border border-transparent',
    danger: 'bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100',
  }[variant];
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors duration-150 disabled:opacity-50',
        styles,
        className
      )}
      {...props}
    />
  );
}

export function MicroLabel({ children }: { children: ReactNode }) {
  return (
    <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
      {children}
    </span>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div className="inline-flex rounded-lg bg-zinc-100 p-1">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={cn(
            'rounded-md px-3 py-1.5 text-sm font-medium transition-all duration-150',
            value === opt.value
              ? 'bg-white text-zinc-900 shadow-xs'
              : 'text-zinc-600 hover:text-zinc-900'
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={cn(
        'w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none transition duration-150 focus:border-emerald-800',
        props.className
      )}
    />
  );
}

export function Drawer({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        aria-label="Close drawer"
        className="absolute inset-0 bg-zinc-900/20 transition-opacity duration-150"
        onClick={onClose}
      />
      <aside className="animate-drawer-in relative z-10 flex h-full w-full max-w-lg flex-col border-l border-zinc-200 bg-white shadow-xs">
        <header className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
          <h2 className="font-display text-lg font-semibold tracking-tight text-zinc-900">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-2 py-1 text-sm text-zinc-500 hover:bg-zinc-100"
          >
            Close
          </button>
        </header>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </aside>
    </div>
  );
}

export function ModalShell({
  open,
  onClose,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close modal"
        className="absolute inset-0 bg-zinc-900/30"
        onClick={onClose}
      />
      <div
        className={cn(
          'animate-fade-up relative z-10 max-h-[90vh] w-full overflow-y-auto rounded-xl border border-zinc-200 bg-white p-6 shadow-xs',
          wide ? 'max-w-2xl' : 'max-w-lg'
        )}
      >
        {children}
      </div>
    </div>
  );
}
