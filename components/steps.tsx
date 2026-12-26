'use client'

import { useEffect, useRef } from 'react'
import { ArrowLeft, Check, Loader2 } from '@/components/icons'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

export interface Step<T extends string = string> {
  id: T
  label: string
  state: 'done' | 'now' | 'ahead' | 'fix'
  /** Under the name, what was answered. */
  detail?: string
}

/**
 * Questions asked one after the other. On a wide screen every step stands on the left, on a phone only where
 * the person is.
 */
export function Steps<T extends string>({
  title,
  steps,
  current,
  onBack,
  onOpen,
  aside,
  children,
}: {
  title: string
  steps: Step<T>[]
  current: T
  onBack?: () => void
  /** Leaves the finished steps open to a click. */
  onOpen?: (step: T) => void
  aside?: React.ReactNode
  children: React.ReactNode
}) {
  const place = steps.findIndex((s) => s.id === current) + 1
  const question = useRef<HTMLDivElement>(null)
  const first = useRef(true)

  // The next question is read out and comes into view, except when the page opens.
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    window.scrollTo({ top: 0 })
    question.current?.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })
  }, [current])

  return (
    <div className="container-page py-6 md:py-14">
      <div className="mx-auto grid max-w-5xl gap-8 md:grid-cols-[15rem_minmax(0,32rem)] md:gap-20">
        <nav aria-label={title} className="hidden md:block">
          <p className="flex min-h-11 items-center text-lg font-semibold tracking-[-0.01em]">{title}</p>
          <ol className="mt-7 border-l border-border">
            {steps.map((step) => {
              const open = onOpen && step.state !== 'now' && step.state !== 'ahead' ? () => onOpen(step.id) : undefined
              const inside = (
                <>
                  <span className="flex items-center gap-2">
                    <span className={cn(step.state === 'now' && 'font-semibold')}>{step.label}</span>
                    {step.state === 'done' && <Check className="size-3.5 text-accent" aria-label="Rempli" />}
                    {step.state === 'fix' && <span className="text-xs font-medium text-destructive">À compléter</span>}
                  </span>
                  {step.detail && (
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">{step.detail}</span>
                  )}
                </>
              )
              const look = cn(
                '-ml-px block w-full border-l-2 py-2.5 pl-4 text-left text-sm transition-colors',
                step.state === 'now' ? 'border-accent text-foreground' : 'border-transparent',
                step.state === 'ahead' ? 'text-muted-foreground' : 'text-foreground',
              )
              return (
                <li key={step.id} aria-current={step.state === 'now' ? 'step' : undefined}>
                  {open ? (
                    <button
                      type="button"
                      onClick={open}
                      className={cn(look, 'outline-none hover:border-foreground/30 focus-visible:border-accent focus-visible:bg-secondary')}
                    >
                      {inside}
                    </button>
                  ) : (
                    <span className={look}>{inside}</span>
                  )}
                </li>
              )
            })}
          </ol>
        </nav>

        <div>
          <div className="flex min-h-11 items-center gap-1">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label="Étape précédente"
                className="-ml-3 inline-flex size-11 items-center justify-center rounded-md outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-accent"
              >
                <ArrowLeft className="size-5" aria-hidden="true" />
              </button>
            )}
            <p className="text-sm text-muted-foreground tabular-nums">
              Étape {place} sur {steps.length}
            </p>
            {aside && <div className="ml-auto text-sm">{aside}</div>}
          </div>
          <div className="mt-1 h-0.5 bg-border md:hidden">
            <div
              className="h-full bg-accent transition-[width] duration-300 ease-out motion-reduce:transition-none"
              style={{ width: `${(place / steps.length) * 100}%` }}
            />
          </div>
          <div
            key={current}
            ref={question}
            className="mt-7 animate-in fade-in slide-in-from-right-3 duration-300 motion-reduce:animate-none"
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}

export function Question({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-7">
      <h1 tabIndex={-1} className="text-2xl font-semibold tracking-[-0.02em] text-balance outline-none sm:text-[1.75rem]">
        {/* A question mark does not start a line. */}
        {title.replace(/ ([?!:])/g, '\u00a0$1')}
      </h1>
      {children && <p className="mt-2 max-w-[60ch] text-[0.9375rem] leading-relaxed text-muted-foreground">{children}</p>}
    </div>
  )
}

export function Field({
  id,
  label,
  optional,
  hint,
  problem,
  children,
}: {
  id: string
  label: string
  optional?: boolean
  hint?: string
  problem?: string | null
  children: React.ReactNode
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>
        {label}
        {optional && <span className="font-normal text-muted-foreground">facultatif</span>}
      </Label>
      {children}
      {problem ? (
        <p id={`${id}-note`} className="text-sm text-destructive">
          {problem}
        </p>
      ) : (
        hint && (
          <p id={`${id}-note`} className="text-sm text-muted-foreground">
            {hint}
          </p>
        )
      )}
    </div>
  )
}

/** The button that ends a step, with what went wrong just above it. */
export function NextButton({
  busy,
  problem,
  children,
  ...props
}: { busy?: boolean; problem?: string | null } & React.ComponentProps<typeof Button>) {
  return (
    <div className="pt-2">
      <p role="alert" className={cn('text-sm font-medium text-destructive', problem && 'mb-3')}>
        {problem}
      </p>
      <Button
        type="submit"
        disabled={busy}
        {...props}
        className={cn('h-12 w-full bg-accent px-8 text-[0.9375rem] font-semibold text-accent-foreground hover:bg-accent/90 sm:w-auto', props.className)}
      >
        {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
        {children}
      </Button>
    </div>
  )
}

/** A big choice carrying its own explanation. */
export function BigChoice({
  icon,
  title,
  text,
  needs,
  chosen,
  ...props
}: {
  icon: React.ReactNode
  title: string
  text: string
  needs?: string
  chosen: boolean
} & Omit<React.ComponentProps<'button'>, 'children'>) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={chosen}
      {...props}
      className={cn(
        'flex w-full items-start gap-4 rounded-xl border border-border px-4 py-4 text-left transition-[border-color,box-shadow] outline-none hover:border-foreground/40 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 aria-checked:border-accent aria-checked:ring-1 aria-checked:ring-accent',
        props.className,
      )}
    >
      <span className="mt-0.5 shrink-0">{icon}</span>
      <span className="min-w-0">
        <span className="block font-semibold">{title}</span>
        <span className="mt-0.5 block text-sm leading-relaxed text-muted-foreground">{text}</span>
        {needs && <span className="mt-1.5 block text-sm leading-relaxed">{needs}</span>}
      </span>
    </button>
  )
}

/** Arrow keys go from one choice to the next, like in any list of choices. */
export function moveChoice(e: React.KeyboardEvent<HTMLElement>) {
  const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]
  if (!step) return
  const all = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')]
  const at = all.indexOf(document.activeElement as HTMLElement)
  if (at < 0) return
  e.preventDefault()
  const next = all[(at + step + all.length) % all.length]
  next.focus()
  next.click()
}

/** The big inputs of these pages: easy to touch, and no zoom on a phone. */
export const bigInput = 'h-12 px-4 text-base md:text-base'

export function PhoneInput({ value, className, ...props }: { value: string } & React.ComponentProps<'input'>) {
  const local = !value.trimStart().startsWith('+')
  return (
    <div className="relative">
      {local && (
        <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-base text-muted-foreground" aria-hidden="true">
          +235
        </span>
      )}
      <input
        type="tel"
        inputMode="tel"
        value={value}
        placeholder="66 00 00 00"
        {...props}
        className={cn(
          'h-12 w-full rounded-md border border-input bg-transparent px-4 text-base shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50 aria-invalid:border-destructive',
          local && 'pl-16',
          className,
        )}
      />
    </div>
  )
}
