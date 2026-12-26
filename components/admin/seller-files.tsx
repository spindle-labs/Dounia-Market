'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { EmptyState, LoadingRows, formatDate, getErrorMessage } from '@/components/admin/admin-kit'
import { Button } from '@/components/ui/button'
import { RadioGroup, RadioGroupChip } from '@/components/ui/radio-group'
import { v2Admin } from '@/lib/v2/client'
import { FILE_STATUS_LABELS, KIND_LABELS } from '@/lib/v2/seller-file'
import type { SellerFileQueue, SellerFileSummary } from '@/lib/v2/types'
import { cn } from '@/lib/utils'

const QUEUES: { value: SellerFileQueue; label: string; empty: string }[] = [
  { value: 'waiting', label: 'À examiner', empty: 'Aucun dossier à examiner' },
  { value: 'changes_requested', label: 'Chez le vendeur', empty: 'Aucune correction attendue' },
  { value: 'approved', label: 'Acceptés', empty: 'Aucun dossier accepté' },
  { value: 'rejected', label: 'Refusés', empty: 'Aucun dossier refusé' },
  { value: 'revoked', label: 'Badges retirés', empty: 'Aucun badge retiré' },
]

const PAGE = 50

/** The files of people who asked to sell, the oldest waiting first. */
export function SellerFiles() {
  const [queue, setQueue] = useState<SellerFileQueue>('waiting')
  const [files, setFiles] = useState<SellerFileSummary[] | null>(null)
  const [total, setTotal] = useState(0)
  const [failure, setFailure] = useState<string | null>(null)

  const load = useCallback((status: SellerFileQueue, offset: number) => {
    return v2Admin.listSellerFiles({ status, limit: PAGE, offset })
  }, [])

  useEffect(() => {
    let active = true
    load(queue, 0).then(
      (res) => {
        if (!active) return
        setFiles(res.items)
        setTotal(res.total)
        setFailure(null)
      },
      (err) => active && setFailure(getErrorMessage(err, 'Les dossiers ne se chargent pas.')),
    )
    return () => {
      active = false
    }
  }, [queue, load])

  async function more() {
    try {
      const res = await load(queue, files?.length ?? 0)
      setFiles((all) => [...(all ?? []), ...res.items.filter((f) => !all?.some((k) => k.id === f.id))])
      setTotal(res.total)
    } catch (err) {
      setFailure(getErrorMessage(err, 'Les dossiers ne se chargent pas.'))
    }
  }

  return (
    <div className="space-y-4">
      <RadioGroup
        value={queue}
        onValueChange={(value) => {
          setFiles(null)
          setFailure(null)
          setQueue(value as SellerFileQueue)
        }}
        aria-label="Dossiers à montrer"
        className="flex flex-wrap gap-2"
      >
        {QUEUES.map((q) => (
          <RadioGroupChip key={q.value} value={q.value}>
            {q.label}
          </RadioGroupChip>
        ))}
      </RadioGroup>

      {failure ? (
        <EmptyState title="Les dossiers ne s'affichent pas" hint={failure} />
      ) : !files ? (
        <LoadingRows rows={5} />
      ) : files.length === 0 ? (
        <EmptyState title={QUEUES.find((q) => q.value === queue)?.empty ?? ''} />
      ) : (
        <>
          <ul className="divide-y divide-border border-y border-border">
            {files.map((file) => (
              <li key={file.id}>
                <Link
                  href={`/admin/vendeurs?dossier=${file.id}`}
                  className="grid gap-x-6 gap-y-1 px-1 py-4 outline-none transition-colors hover:bg-[#F6F7F5] focus-visible:ring-2 focus-visible:ring-accent sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)] sm:items-center dark:hover:bg-secondary/40"
                >
                  <div className="min-w-0">
                    <p className={cn('truncate font-medium', !file.readable && 'text-destructive')}>
                      {file.readable ? file.name : 'Dossier illisible'}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {file.readable
                        ? [KIND_LABELS[file.kind], file.city].filter(Boolean).join(', ')
                        : 'Le serveur ne peut pas le déchiffrer. Prévenez la personne qui gère le serveur.'}
                    </p>
                  </div>
                  <p className="font-mono text-sm tabular-nums">{file.reference}</p>
                  <div className="text-sm sm:text-right">
                    <p>
                      {file.status === 'in_review' && file.reviewer
                        ? `Pris par ${file.reviewer}`
                        : file.status === 'submitted'
                          ? 'Personne ne le regarde'
                          : FILE_STATUS_LABELS[file.status]}
                    </p>
                    <p className="text-muted-foreground tabular-nums">{formatDate(file.decided_at ?? file.submitted_at)}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          {files.length < total && (
            <Button variant="outline" onClick={() => void more()}>
              Voir la suite ({total - files.length})
            </Button>
          )}
        </>
      )}
    </div>
  )
}
