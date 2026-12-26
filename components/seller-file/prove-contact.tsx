'use client'

import { useState } from 'react'
import { ArrowLeft } from '@/components/icons'
import { CodeEntry, useSentCode } from '@/components/code-entry'
import { NextButton, Question } from '@/components/steps'
import { Skeleton } from '@/components/ui/skeleton'
import { v2Auth } from '@/lib/v2/client'
import { shownPhone } from '@/lib/v2/seller-file'
import type { OtpChannel } from '@/lib/v2/types'
import { useKnownCodeChannels } from '@/lib/v2/use-code-channels'
import { useAuth } from '@/stores/auth'
import { NotOpenYet } from './not-open-yet'

/** Identity papers are only taken from somebody whose number or address is really theirs. */
export function ProveContact({ selling, onProved, onBack }: { selling: boolean; onProved: () => void; onBack: () => void }) {
  const user = useAuth((s) => s.user)
  const channels = useKnownCodeChannels()
  const { sent, wait, keep } = useSentCode()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  if (!user || !channels) {
    return (
      <div className="container-page py-14">
        <Skeleton className="mx-auto h-56 max-w-xl rounded-xl" />
      </div>
    )
  }

  const contacts: { channel: OtpChannel; value: string }[] = [
    ...(user.phone ? [{ channel: 'phone' as const, value: user.phone }] : []),
    ...(user.email ? [{ channel: 'email' as const, value: user.email }] : []),
  ]
  const contact = contacts.find((c) => channels.includes(c.channel))
  if (!contact) {
    return (
      <NotOpenYet
        title={`Nous ne pouvons pas encore confirmer ${user.phone ? 'votre numéro' : 'votre adresse'}`}
        selling={selling}
        onBack={onBack}
      />
    )
  }

  const { channel, value } = contact
  const purpose = channel === 'phone' ? ('verify_phone' as const) : ('verify_email' as const)
  const named = channel === 'phone' ? shownPhone(value) : value

  async function run(act: () => Promise<void>) {
    setBusy(true)
    setProblem(null)
    try {
      await act()
    } catch (err) {
      setProblem(err instanceof Error ? err.message : 'Un problème est survenu. Réessayez.')
    } finally {
      setBusy(false)
    }
  }

  const send = () => run(async () => keep(await v2Auth.sendOtp({ channel, destination: value, purpose })))
  const check = (code: string) =>
    run(async () => {
      await v2Auth.verifyOtp({ channel, destination: value, purpose, challenge_id: sent?.challenge_id ?? '', code, device_label: 'Web' })
      onProved()
    })

  return (
    <div className="container-page py-6 md:py-14">
      <div className="mx-auto max-w-xl">
        <button
          type="button"
          onClick={onBack}
          className="mb-6 -ml-1 inline-flex min-h-11 items-center gap-2 rounded-md px-1 text-sm font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Revenir aux choix
        </button>
        {sent ? (
          <>
            <Question title="Écrivez le code reçu">Envoyé à {named}. Il reste valable quelques minutes.</Question>
            <CodeEntry busy={busy} wait={wait} problem={problem} onCheck={(code) => void check(code)} onResend={() => void send()} />
          </>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!busy) void send()
            }}
          >
            <Question title={channel === 'phone' ? 'Ce numéro est bien le vôtre ?' : 'Cette adresse est bien la vôtre ?'}>
              Avant de recevoir vos documents, nous vérifions que le compte est à vous. Un code part vers{' '}
              <span className="font-medium whitespace-nowrap text-foreground">{named}</span>.
            </Question>
            <NextButton busy={busy} problem={problem}>
              Recevoir le code
            </NextButton>
          </form>
        )}
      </div>
    </div>
  )
}
