'use client'

import { useCallback, useEffect, useState } from 'react'
import { Field, NextButton } from '@/components/steps'
import { Input } from '@/components/ui/input'
import type { OTPSendResult } from '@/lib/v2/types'

/** A code that was sent, and the seconds left before another can be asked. */
export function useSentCode() {
  const [sent, setSent] = useState<OTPSendResult | null>(null)
  const [wait, setWait] = useState(0)
  useEffect(() => {
    if (wait <= 0) return
    const timer = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])
  const keep = useCallback((next: OTPSendResult | null) => {
    setSent(next)
    if (next) setWait(60)
  }, [])
  return { sent, wait, keep }
}

/** The six digits received, checked as soon as the last one is there. */
export function CodeEntry({
  busy,
  wait,
  problem,
  onCheck,
  onResend,
}: {
  busy: boolean
  wait: number
  problem: string | null
  onCheck: (code: string) => void
  onResend: () => void
}) {
  const [code, setCode] = useState('')
  const [short, setShort] = useState(false)
  const shown = short ? 'Écrivez les 6 chiffres du code.' : problem

  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault()
        if (busy) return
        if (code.length === 6) onCheck(code)
        else setShort(true)
      }}
    >
      <Field id="code" label="Code à 6 chiffres" problem={shown}>
        <Input
          id="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          maxLength={6}
          value={code}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, '')
            setCode(digits)
            setShort(false)
            if (digits.length === 6 && !busy) onCheck(digits)
          }}
          className="h-14 max-w-60 px-4 text-center font-mono text-2xl tracking-[0.35em] md:text-2xl"
          aria-invalid={Boolean(shown)}
          aria-describedby="code-note"
        />
      </Field>
      <button
        type="button"
        disabled={wait > 0 || busy}
        onClick={() => {
          setCode('')
          onResend()
        }}
        className="min-h-11 text-sm font-semibold text-accent tabular-nums underline-offset-4 hover:underline disabled:font-normal disabled:text-muted-foreground disabled:no-underline"
      >
        {wait > 0 ? `Un autre code dans ${wait} s` : 'Envoyer un autre code'}
      </button>
      <NextButton busy={busy}>Vérifier</NextButton>
    </form>
  )
}
