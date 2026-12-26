'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { toast } from 'sonner'
import { Question } from '@/components/steps'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { v2SellerFile } from '@/lib/v2/client'
import type { SellerDesk, SellerFile, SellerFileKind } from '@/lib/v2/types'
import { useAuth } from '@/stores/auth'
import { FileEditor } from './file-editor'
import { FollowFile } from './follow-file'
import { NotOpenYet } from './not-open-yet'
import { ProveContact } from './prove-contact'
import { StartFile } from './start-file'

const KINDS: SellerFileKind[] = ['individual', 'verified', 'business']

function messageOf(err: unknown): string {
  return err instanceof Error ? err.message : 'Un problème est survenu. Réessayez.'
}

/** Where somebody stands as a seller: choosing how to sell, filling a file, or following it. */
export function SellerFilePage() {
  const params = useSearchParams()
  const router = useRouter()
  const status = useAuth((s) => s.status)
  const [desk, setDesk] = useState<SellerDesk | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [asking, setAsking] = useState(false)
  const [proving, setProving] = useState<SellerFileKind | null>(null)
  const [again, setAgain] = useState(false)
  const [correcting, setCorrecting] = useState(false)

  const wanted = KINDS.find((k) => k === params.get('type')) ?? null

  const load = useCallback(() => {
    v2SellerFile.desk().then(
      (d) => {
        setDesk(d)
        setFailure(null)
      },
      (err) => setFailure(messageOf(err)),
    )
  }, [])

  useEffect(() => {
    if (status === 'authenticated') load()
  }, [status, load])

  function keep(file: SellerFile) {
    setDesk((d) => d && { ...d, file })
  }

  async function open(kind: SellerFileKind, proved = desk?.contact_proved) {
    // Identity papers go with a contact that is really theirs.
    if (kind !== 'individual' && !proved) {
      setProving(kind)
      return
    }
    setProving(null)
    setAsking(true)
    try {
      keep(await v2SellerFile.open(kind))
      setAgain(false)
    } catch (err) {
      toast.error(messageOf(err))
      load()
    } finally {
      setAsking(false)
    }
  }

  /** The shop, or the wait for an answer, changes what the account may do. */
  async function sent(file: SellerFile) {
    setCorrecting(false)
    keep(file)
    window.scrollTo({ top: 0 })
    await useAuth.getState().checkSession(true)
    load()
  }

  if (status === 'guest') {
    return (
      <StartFile
        wanted={wanted}
        onStart={(kind) =>
          router.push(`/auth/register?next=${encodeURIComponent(`/devenir-vendeur?type=${kind}`)}`)
        }
      />
    )
  }

  if (failure && !desk) {
    return (
      <div className="container-page max-w-xl py-14">
        <Question title="Votre dossier ne s'affiche pas">{failure}</Question>
        <Button onClick={load}>Réessayer</Button>
      </div>
    )
  }

  if (!desk) {
    return (
      <div className="container-page py-14">
        <div className="mx-auto max-w-5xl space-y-4">
          <Skeleton className="h-9 w-80 max-w-full" />
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
      </div>
    )
  }

  if (!desk.available) return <NotOpenYet title="Les vérifications ne sont pas encore ouvertes" selling={desk.selling} />

  if (proving) {
    return <ProveContact selling={desk.selling} onProved={() => void open(proving, true)} onBack={() => setProving(null)} />
  }

  const file = desk.file
  if (file && !again) {
    if (file.status === 'draft' || (file.status === 'changes_requested' && correcting)) {
      return (
        <FileEditor
          key={file.id}
          file={file}
          selling={desk.selling}
          onFile={keep}
          onSent={sent}
          onChangeKind={file.status === 'draft' ? () => setAgain(true) : undefined}
          onLeave={file.status === 'draft' ? undefined : () => setCorrecting(false)}
        />
      )
    }
    if (file.status !== 'withdrawn') {
      return (
        <FollowFile
          file={file}
          desk={desk}
          onCorrect={() => setCorrecting(true)}
          onStartAgain={() => setAgain(true)}
          onWithdrawn={(closed) => {
            keep(closed)
            load()
          }}
        />
      )
    }
  }

  return <StartFile wanted={wanted ?? (file?.status === 'draft' ? file.kind : null)} desk={desk} busy={asking} onStart={(kind) => void open(kind)} />
}
