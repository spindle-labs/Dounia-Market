'use client'

import { useId, useState } from 'react'
import { Camera, CheckCircle2, Loader2, ScrollText } from '@/components/icons'
import { formatDateFr } from '@/components/shop/v2-labels'
import { PAPER_LABELS, PAPER_REASONS, paperTitle } from '@/lib/v2/seller-file'
import type { SellerPaper, SellerPaperKind } from '@/lib/v2/types'
import { cn } from '@/lib/utils'

const PHOTOS = 'image/jpeg,image/png,image/webp'

/** One document to photograph. Once it has left, the photo is only shown while the page stays open. */
export function PaperRow({
  kind,
  identity,
  paper,
  preview,
  sending,
  disabled,
  problem,
  onFile,
}: {
  kind: SellerPaperKind
  identity: string
  paper?: SellerPaper
  /** The photo just sent, from this device. */
  preview?: string
  sending: boolean
  disabled: boolean
  problem?: string | null
  onFile: (file: File) => void
}) {
  const id = useId()
  const [over, setOver] = useState(false)
  const pdf = kind === 'trade_register' || kind === 'tax_certificate'
  const refused = paper?.status === 'refused'
  const here = paper && !refused

  return (
    <div
      className={cn('flex gap-4 border-b border-border py-5 transition-colors', over && 'bg-secondary')}
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        const file = e.dataTransfer.files[0]
        if (file && !disabled) onFile(file)
      }}
    >
      <div className="flex h-18 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-secondary text-muted-foreground">
        {sending ? (
          <Loader2 className="size-6 animate-spin" aria-hidden="true" />
        ) : preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- a photo of this device, not of the site
          <img src={preview} alt="" className="size-full object-cover" />
        ) : here ? (
          <CheckCircle2 className="size-6 text-accent" aria-hidden="true" />
        ) : pdf ? (
          <ScrollText className="size-6" aria-hidden="true" />
        ) : (
          <Camera className="size-6" aria-hidden="true" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{paperTitle(kind, identity)}</p>
        <p aria-live="polite" className={cn('mt-0.5 text-sm leading-relaxed', problem || refused ? 'text-destructive' : 'text-muted-foreground')}>
          {sending
            ? 'Envoi de la photo...'
            : (problem ??
              (refused
                ? PAPER_REASONS[paper.reason || 'other'].told
                : here
                  ? `Reçue le ${formatDateFr(paper.created_at, true)}`
                  : PAPER_LABELS[kind].hint))}
        </p>
        <input
          id={id}
          type="file"
          accept={pdf ? `${PHOTOS},application/pdf` : PHOTOS}
          disabled={disabled}
          className="peer sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) onFile(file)
          }}
        />
        <label
          htmlFor={id}
          className="mt-1 inline-flex min-h-11 cursor-pointer items-center rounded-sm text-sm font-semibold text-accent underline-offset-4 peer-focus-visible:ring-2 peer-focus-visible:ring-accent hover:underline peer-disabled:cursor-default peer-disabled:opacity-50"
        >
          {here ? 'Remplacer' : pdf ? 'Ajouter une photo ou un PDF' : 'Ajouter la photo'}
          <span className="sr-only"> : {paperTitle(kind, identity)}</span>
        </label>
      </div>
    </div>
  )
}
