'use client'

import { useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { AlertCircle, BadgeCheck, CheckCircle2, Clock, Copy, Loader2, Pencil, Send, Store, type AppIcon } from '@/components/icons'
import { formatDateFr } from '@/components/shop/v2-labels'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { v2SellerFile } from '@/lib/v2/client'
import { FILE_STATUS_LABELS } from '@/lib/v2/seller-file'
import type { SellerDesk, SellerFile, SellerFileStatus } from '@/lib/v2/types'
import { cn } from '@/lib/utils'

const ICONS: Record<SellerFileStatus, AppIcon> = {
  draft: Pencil,
  submitted: Send,
  in_review: Clock,
  changes_requested: Pencil,
  approved: BadgeCheck,
  rejected: AlertCircle,
  withdrawn: AlertCircle,
  revoked: AlertCircle,
}

function wordsOf(file: SellerFile): [title: string, text: string] {
  switch (file.status) {
    case 'submitted':
      return [
        'Votre dossier est bien arrivé',
        "Notre équipe va l'ouvrir. Sa réponse arrivera ici, et dans vos notifications. En attendant, vous pouvez vendre comme particulier.",
      ]
    case 'in_review':
      return [
        "Votre dossier est en cours d'examen",
        "Quelqu'un de notre équipe compare vos réponses et vos documents. En attendant, vous pouvez vendre comme particulier.",
      ]
    case 'changes_requested':
      return ['Il reste quelque chose à corriger', 'Le reste de votre dossier est gardé : seuls les points à revoir vous seront demandés.']
    case 'rejected':
      return [
        "Votre dossier n'a pas été accepté",
        "Vos annonces restent en ligne et personne d'autre ne le sait. Vous pouvez vendre comme particulier, ou refaire un dossier.",
      ]
    case 'revoked':
      return [
        'Votre badge a été retiré',
        "Vos annonces restent en ligne, comme celles d'un particulier. Vous pouvez refaire un dossier.",
      ]
    case 'approved':
      if (file.kind === 'individual') return ['Votre boutique est ouverte', `${file.answers.shop.name || 'Elle'} attend sa première annonce.`]
      return file.kind === 'verified'
        ? ['Vous êtes vendeur vérifié', 'Le badge vert est sur votre page et sur toutes vos annonces.']
        : ['Votre entreprise est vérifiée', "Le badge vert et le nom de l'entreprise sont sur toutes vos annonces."]
    default:
      return ['Votre dossier', '']
  }
}

/** Where a file stands: what happened, what comes next, and what the person can do meanwhile. */
export function FollowFile({
  file,
  desk,
  onCorrect,
  onStartAgain,
  onWithdrawn,
}: {
  file: SellerFile
  desk: SellerDesk
  onCorrect: () => void
  onStartAgain: () => void
  onWithdrawn: (file: SellerFile) => void
}) {
  const [closing, setClosing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [title, text] = wordsOf(file)
  // The badge is only for somebody who was checked.
  const Icon = file.status === 'approved' && file.kind === 'individual' ? Store : ICONS[file.status]
  const waits = file.status === 'submitted' || file.status === 'in_review'
  const refused = file.status === 'rejected' || file.status === 'revoked'
  const level = desk.verification_status === 'verified' ? desk.tier : 0

  async function withdraw() {
    setBusy(true)
    try {
      const closed = await v2SellerFile.withdraw()
      toast.success('Dossier retiré. Vos documents sont supprimés.')
      onWithdrawn(closed)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Le dossier est encore ouvert. Réessayez.')
    } finally {
      setBusy(false)
      setClosing(false)
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(file.reference)
      toast.success('Référence copiée')
    } catch {
      toast.error('La référence ne se copie pas ici. Sélectionnez-la à la main.')
    }
  }

  return (
    <div className="container-page py-8 md:py-16">
      <div className="mx-auto grid max-w-5xl gap-10 animate-in fade-in slide-in-from-bottom-2 duration-500 motion-reduce:animate-none md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] md:gap-20">
        <div>
          <Icon className={cn('size-10', file.status === 'approved' ? 'text-accent' : 'text-foreground')} aria-hidden="true" />
          <h1 className="mt-5 text-3xl font-semibold tracking-[-0.03em] text-balance md:text-[2.5rem] md:leading-[1.1]">{title}</h1>
          <p className="mt-3 max-w-[56ch] leading-relaxed text-muted-foreground">{text}</p>

          {file.note && (file.status === 'changes_requested' || refused) && (
            <figure className="mt-6 border-l-2 border-accent pl-4">
              <figcaption className="text-sm text-muted-foreground">Le message de notre équipe</figcaption>
              <blockquote className="mt-1 max-w-[56ch] leading-relaxed whitespace-pre-line">{file.note}</blockquote>
            </figure>
          )}

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {file.status === 'changes_requested' ? (
              <Button onClick={onCorrect} className="h-12 bg-accent px-8 text-[0.9375rem] font-semibold text-accent-foreground hover:bg-accent/90">
                Corriger mon dossier
              </Button>
            ) : refused ? (
              <>
                <Button onClick={onStartAgain} className="h-12 bg-accent px-8 text-[0.9375rem] font-semibold text-accent-foreground hover:bg-accent/90">
                  Ouvrir un nouveau dossier
                </Button>
                <Button asChild variant="outline" className="h-12 px-8 text-[0.9375rem]">
                  <Link href="/contact">Écrire à notre équipe</Link>
                </Button>
              </>
            ) : (
              <>
                <Button asChild className="h-12 bg-accent px-8 text-[0.9375rem] font-semibold text-accent-foreground hover:bg-accent/90">
                  <Link href="/vendeur/produits/nouveau">Publier une annonce</Link>
                </Button>
                <Button asChild variant="outline" className="h-12 px-8 text-[0.9375rem]">
                  <Link href="/vendeur">Mon espace vendeur</Link>
                </Button>
              </>
            )}
          </div>

          {file.status === 'approved' && level < 2 && (
            <button type="button" onClick={onStartAgain} className="mt-5 min-h-11 text-sm font-semibold text-accent underline-offset-4 hover:underline">
              {level === 0 ? 'Obtenir le badge vendeur vérifié' : "Vendre au nom d'une entreprise"}
            </button>
          )}
        </div>

        {file.kind !== 'individual' && (
          <aside className="border-t border-border pt-6 md:border-t-0 md:border-l md:pt-0 md:pl-10">
            <p className="text-sm text-muted-foreground">Référence</p>
            <div className="mt-1 flex items-center gap-2">
              <p className="font-mono text-lg font-medium tracking-tight">{file.reference}</p>
              <button
                type="button"
                onClick={copy}
                aria-label="Copier la référence"
                className="inline-flex size-11 items-center justify-center rounded-md outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-accent"
              >
                <Copy className="size-4" aria-hidden="true" />
              </button>
            </div>
            <Path file={file} />
            {(waits || file.status === 'changes_requested') && (
              <button type="button" onClick={() => setClosing(true)} className="mt-6 min-h-11 text-sm font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground">
                Retirer mon dossier
              </button>
            )}
          </aside>
        )}
      </div>

      <Dialog open={closing} onOpenChange={setClosing}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Retirer votre dossier ?</DialogTitle>
            <DialogDescription>
              Vos documents sont supprimés tout de suite. Vos annonces restent en ligne, et vous pourrez ouvrir un autre
              dossier plus tard.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setClosing(false)} disabled={busy}>
              Le laisser
            </Button>
            <Button variant="destructive" onClick={withdraw} disabled={busy}>
              {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
              Oui, le retirer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

/** What has happened, then what is still to come, paler. */
function Path({ file }: { file: SellerFile }) {
  const past = file.events.filter((e) => e.status !== 'draft')
  const ahead = [
    ...(file.status === 'submitted' ? [{ label: 'Examen par notre équipe', Icon: Clock }] : []),
    ...(file.status === 'submitted' || file.status === 'in_review' ? [{ label: 'Réponse', Icon: CheckCircle2 }] : []),
  ]
  const total = past.length + ahead.length
  return (
    <ol className="mt-6">
      {past.map((event, i) => {
        const Icon = ICONS[event.status]
        return (
          <li key={`${event.status}-${event.created_at}`} className="relative flex gap-4 pb-6 last:pb-0">
            {i < total - 1 && (
              <span aria-hidden="true" className={cn('absolute top-7 bottom-1 left-[9.5px] w-px', i < past.length - 1 ? 'bg-foreground' : 'bg-border')} />
            )}
            <Icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <div>
              <p className={cn('text-[0.9375rem]', i === past.length - 1 && 'font-semibold')}>{FILE_STATUS_LABELS[event.status]}</p>
              <p className="text-sm text-muted-foreground">{formatDateFr(event.created_at, true)}</p>
            </div>
          </li>
        )
      })}
      {ahead.map(({ label, Icon }, i) => (
        <li key={label} className="relative flex gap-4 pb-6 text-muted-foreground last:pb-0">
          {i < ahead.length - 1 && <span aria-hidden="true" className="absolute top-7 bottom-1 left-[9.5px] w-px bg-border" />}
          <Icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <p className="text-[0.9375rem]">
            <span className="sr-only">À venir : </span>
            {label}
          </p>
        </li>
      ))}
    </ol>
  )
}
