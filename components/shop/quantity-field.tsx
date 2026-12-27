'use client'

import { useState } from 'react'
import { Minus, Plus } from '@/components/icons'
import { cn } from '@/lib/utils'

/** Less, more, or the number typed at once: a shop that buys forty items does not press forty times. */
export function QuantityField({
  value,
  max,
  onChange,
  disabled = false,
  label = 'Quantité',
  className,
}: {
  value: number
  max: number
  onChange: (qty: number) => void
  disabled?: boolean
  label?: string
  className?: string
}) {
  // What is being typed. The quantity only follows once it is a possible one.
  const [draft, setDraft] = useState<string | null>(null)

  function type(text: string) {
    const digits = text.replace(/\D/g, '').slice(0, 4)
    const wanted = Number(digits)
    if (wanted > max) {
      setDraft(null)
      onChange(max)
      return
    }
    setDraft(digits)
    if (wanted >= 1) onChange(wanted)
  }

  const step =
    'flex h-11 w-11 shrink-0 items-center justify-center text-foreground transition-colors hover:text-accent disabled:text-muted-foreground/40'
  return (
    <div
      role="group"
      aria-label={label}
      className={cn('inline-flex items-center rounded-full bg-white shadow-xs focus-within:ring-2 focus-within:ring-accent/25', className)}
    >
      <button
        type="button"
        aria-label="Diminuer la quantité"
        onClick={() => onChange(Math.max(1, value - 1))}
        disabled={disabled || value <= 1}
        className={cn(step, 'rounded-l-full')}
      >
        <Minus size={16} aria-hidden="true" />
      </button>
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        aria-label={label}
        value={draft ?? String(value)}
        onChange={(e) => type(e.target.value)}
        onFocus={(e) => e.target.select()}
        onBlur={() => setDraft(null)}
        disabled={disabled}
        className="w-11 bg-transparent text-center font-mono text-base font-semibold tabular-nums outline-none"
      />
      <button
        type="button"
        aria-label="Augmenter la quantité"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={disabled || value >= max}
        className={cn(step, 'rounded-r-full')}
      >
        <Plus size={16} aria-hidden="true" />
      </button>
    </div>
  )
}
