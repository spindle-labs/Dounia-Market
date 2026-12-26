'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { AlertTriangle, ArrowLeft, ArrowUpRight, Loader2, ScrollText } from '@/components/icons'
import { LoadingRows, formatDate, formatShortDate, getErrorMessage } from '@/components/admin/admin-kit'
import { RemoveBadge } from '@/components/admin/remove-badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupChip } from '@/components/ui/radio-group'
import { Select as UiSelect, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { DEFAULT_CATEGORIES } from '@/components/shop/categories-meta'
import { v2Admin } from '@/lib/v2/client'
import {
  ASK_LABELS,
  CHAPTER_LABELS,
  FILE_STATUS_LABELS,
  KIND_LABELS,
  PAPER_REASONS,
  asksOf,
  chaptersOf,
  choiceLabel,
  draftOf,
  paperTitle,
  type Ask,
} from '@/lib/v2/seller-file'
import type { PaperReason, SellerFileDecision, SellerFileReview as Review, SellerPaper, SellerPaperKind } from '@/lib/v2/types'
import { cn } from '@/lib/utils'

type Outcome = SellerFileDecision['outcome']

const OUTCOMES: { value: Outcome; label: string; button: string; done: string }[] = [
  { value: 'approve', label: 'Accepter', button: 'Accepter le dossier', done: 'Dossier accepté. Le badge est en ligne.' },
  { value: 'request_changes', label: 'Demander des corrections', button: 'Envoyer la demande', done: 'Corrections demandées au vendeur.' },
  { value: 'reject', label: 'Refuser', button: 'Refuser le dossier', done: 'Dossier refusé.' },
]

const TWIN_LABELS: Record<Review['twins'][number]['what'], string> = {
  identity: "La même pièce d'identité",
  trade_register: 'Le même RCCM',
  tax_number: 'Le même NIF',
  payout: 'Le même compte de versement',
}

const FINE = 'fine'

/** Everything needed to answer one seller: the papers large, the answers beside them, and one decision. */
export function SellerFileReview({ id }: { id: string }) {
  const [review, setReview] = useState<Review | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [reasons, setReasons] = useState<Partial<Record<SellerPaperKind, PaperReason>>>({})
  const [fields, setFields] = useState<Set<Ask>>(new Set())
  const [note, setNote] = useState('')
  const [problem, setProblem] = useState<string | null>(null)

  const load = useCallback(() => {
    return v2Admin.sellerFile(id).then(
      (res) => {
        setReview(res)
        setFailure(null)
      },
      (err) => setFailure(getErrorMessage(err, 'Ce dossier ne se charge pas.')),
    )
  }, [id])

  useEffect(() => {
    void load()
  }, [load])

  async function take() {
    setBusy(true)
    try {
      setReview(await v2Admin.takeSellerFile(id))
    } catch (err) {
      toast.error(getErrorMessage(err, 'Ce dossier ne peut pas être pris.'))
      await load()
    } finally {
      setBusy(false)
    }
  }

  async function decide(e: React.FormEvent) {
    e.preventDefault()
    if (!outcome || busy) return
    const correcting = outcome === 'request_changes'
    const papers = correcting ? (Object.entries(reasons) as [SellerPaperKind, PaperReason][]) : []
    const text = note.trim()
    if (correcting && papers.length + fields.size === 0 && !text) {
      setProblem('Montrez ce qui est à corriger : un document, une réponse ou un message.')
      return
    }
    if (outcome === 'reject' && !text) {
      setProblem('Dites au vendeur pourquoi son dossier est refusé.')
      return
    }
    if (papers.some(([, reason]) => reason === 'other') && !text) {
      setProblem('Expliquez dans le message ce qui ne va pas avec ce document.')
      return
    }
    setBusy(true)
    setProblem(null)
    try {
      const next = await v2Admin.decideSellerFile(id, {
        outcome,
        papers: papers.map(([kind, reason]) => ({ kind, reason })),
        fields: correcting ? [...fields] : [],
        note: text,
      })
      setReview(next)
      setOutcome(null)
      setReasons({})
      setFields(new Set())
      setNote('')
      toast.success(OUTCOMES.find((o) => o.value === outcome)?.done)
      window.scrollTo({ top: 0 })
    } catch (err) {
      setProblem(getErrorMessage(err, 'Cette décision n\'est pas passée.'))
      await load()
    } finally {
      setBusy(false)
    }
  }

  const back = (
    <Link
      href="/admin/vendeurs"
      className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      Tous les dossiers
    </Link>
  )

  if (failure && !review) {
    return (
      <div className="space-y-4">
        {back}
        <h1 className="text-2xl font-semibold tracking-[-0.025em]">Ce dossier ne s&apos;affiche pas</h1>
        <p className="text-muted-foreground">{failure}</p>
        <Button variant="outline" onClick={() => void load()}>
          Réessayer
        </Button>
      </div>
    )
  }
  if (!review) {
    return (
      <div className="space-y-4">
        {back}
        <LoadingRows rows={6} />
      </div>
    )
  }

  const { file, account } = review
  const answers = draftOf(file.answers)
  const waits = file.status === 'submitted' || file.status === 'in_review'
  const marking = review.taken && outcome === 'request_changes'
  const papers = file.needed_papers
    .map((kind) => file.papers.find((p) => p.kind === kind))
    .filter((p): p is SellerPaper => Boolean(p))
  const person = `${answers['person.first_name']} ${answers['person.last_name']}`.trim()

  return (
    <div className="space-y-8">
      <div>
        {back}
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-[-0.025em] sm:text-[1.75rem]">
              {file.kind === 'business' ? answers['business.legal_name'] || person : person}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {KIND_LABELS[file.kind]}, <span className="font-mono whitespace-nowrap">{file.reference}</span>,{' '}
              {file.status !== 'submitted' && `${FILE_STATUS_LABELS[file.status].toLowerCase()}, `}
              envoyé le {formatDate(file.submitted_at)}
            </p>
          </div>
          {waits && !review.mine && !review.taken && (
            <Button onClick={take} disabled={busy} className="h-11 bg-accent px-6 text-accent-foreground hover:bg-accent/90">
              {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
              {file.status === 'in_review' ? `Reprendre à ${review.reviewer}` : 'Examiner ce dossier'}
            </Button>
          )}
          {file.status === 'approved' && account.tier > 0 && !review.mine && (
            <RemoveBadge userId={account.id} name={account.name} onRemoved={() => void load()} />
          )}
        </div>
        {waits && !review.taken && (
          <p className="mt-4 text-sm text-muted-foreground">
            {review.mine
              ? "Ce dossier est le vôtre : une autre personne de l'équipe doit y répondre."
              : file.status === 'in_review'
                ? `${review.reviewer} examine ce dossier. Reprenez-le seulement si vous vous êtes mis d'accord.`
                : 'Prenez le dossier pour pouvoir y répondre. Le vendeur verra que son examen a commencé.'}
          </p>
        )}
      </div>

      {review.twins.length > 0 && (
        <section aria-label="Numéros déjà utilisés" className="border-l-2 border-destructive pl-4">
          <h2 className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="size-5 text-destructive" aria-hidden="true" />
            Déjà utilisé dans un autre compte
          </h2>
          <ul className="mt-2 space-y-1 text-sm">
            {review.twins.map((twin) => (
              <li key={`${twin.what}-${twin.user_id}`}>
                {TWIN_LABELS[twin.what]} que{' '}
{twin.name}
                {twin.account_status !== 'active' && ' (compte suspendu)'} :{' '}
                <Link href={`/admin/vendeurs?dossier=${twin.file_id}`} className="font-mono whitespace-nowrap underline underline-offset-4">
                  {twin.reference}
                </Link>
                , {FILE_STATUS_LABELS[twin.status].toLowerCase()}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-10 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <section aria-label="Documents">
          <h2 className="text-lg font-semibold">Documents</h2>
          {papers.length === 0 && <p className="mt-3 text-sm text-muted-foreground">Ce type de compte ne demande aucun document.</p>}
          <div className="mt-4 grid gap-x-6 gap-y-8 sm:grid-cols-2">
            {papers.map((paper) => (
              <Paper
                key={paper.id}
                id={id}
                paper={paper}
                title={paperTitle(paper.kind, file.answers.identity.type)}
                reason={marking ? (reasons[paper.kind] ?? null) : undefined}
                onReason={(reason) => {
                  setProblem(null)
                  setReasons((all) => {
                    const next = { ...all }
                    if (reason) next[paper.kind] = reason
                    else delete next[paper.kind]
                    return next
                  })
                }}
              />
            ))}
          </div>
        </section>

        <section aria-label="Réponses">
          <h2 className="text-lg font-semibold">Réponses</h2>
          {chaptersOf(file.kind).map((chapter) => {
            const asks = asksOf(chapter, file.kind)
            if (asks.length === 0) return null
            return (
              <div key={chapter} className="mt-5 first-of-type:mt-4">
                <h3 className="text-sm font-medium text-muted-foreground">{CHAPTER_LABELS[chapter]}</h3>
                <dl className="mt-1 divide-y divide-border border-y border-border">
                  {asks.map((ask) => (
                    <div key={ask} className="flex items-start gap-3 py-2.5 text-sm">
                      <dt className="w-40 shrink-0 text-muted-foreground">{ASK_LABELS[ask]}</dt>
                      <dd className="min-w-0 flex-1 font-medium break-words whitespace-pre-line tabular-nums">
                        {shownAnswer(ask, answers[ask]) || '-'}
                      </dd>
                      {marking && (
                        <label className="flex shrink-0 items-center gap-2 text-muted-foreground">
                          <Checkbox
                            checked={fields.has(ask)}
                            onCheckedChange={(on) => {
                              setProblem(null)
                              setFields((all) => {
                                const next = new Set(all)
                                if (on === true) next.add(ask)
                                else next.delete(ask)
                                return next
                              })
                            }}
                          />
                          À revoir<span className="sr-only"> : {ASK_LABELS[ask]}</span>
                        </label>
                      )}
                    </div>
                  ))}
                </dl>
              </div>
            )
          })}

          <h3 className="mt-8 text-sm font-medium text-muted-foreground">Le compte</h3>
          <dl className="mt-1 divide-y divide-border border-y border-border text-sm">
            <Fact label="Nom affiché">{account.name}</Fact>
            <Fact label="Contact">
              {[
                account.phone && `${account.phone}${account.phone_verified ? ' (confirmé)' : ''}`,
                account.email && `${account.email}${account.email_verified ? ' (confirmé)' : ''}`,
              ]
                .filter(Boolean)
                .join('\n')}
            </Fact>
            <Fact label="Ouvert le">{formatShortDate(account.created_at)}</Fact>
            <Fact label="Activité">
              {`${account.listings} annonce${account.listings > 1 ? 's' : ''}, ${account.sales} vente${account.sales > 1 ? 's' : ''}`}
            </Fact>
            <Fact label="Signalements">{account.reports === 0 ? 'Aucun' : String(account.reports)}</Fact>
          </dl>

          {review.past.length > 0 && (
            <>
              <h3 className="mt-8 text-sm font-medium text-muted-foreground">Dossiers précédents</h3>
              <ul className="mt-1 divide-y divide-border border-y border-border text-sm">
                {review.past.map((old) => (
                  <li key={old.reference} className="py-2.5">
                    <p>
                      <span className="font-mono">{old.reference}</span>, {KIND_LABELS[old.kind].toLowerCase()},{' '}
                      {FILE_STATUS_LABELS[old.status].toLowerCase()} le {formatShortDate(old.decided_at)}
                    </p>
                    {old.note && <p className="mt-0.5 text-muted-foreground">{old.note}</p>}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>

      {file.note && !waits && (
        <section className="border-l-2 border-accent pl-4 text-sm">
          <h2 className="text-muted-foreground">Message envoyé au vendeur</h2>
          <p className="mt-1 whitespace-pre-line">{file.note}</p>
        </section>
      )}

      {review.taken && (
        <form onSubmit={decide} className="max-w-2xl space-y-5 border-t border-border pt-6">
          <h2 className="text-lg font-semibold">Votre réponse</h2>
          <RadioGroup
            value={outcome ?? ''}
            onValueChange={(value) => {
              setOutcome(value as Outcome)
              setProblem(null)
            }}
            aria-label="Votre réponse"
            className="flex flex-wrap gap-2"
          >
            {OUTCOMES.map((o) => (
              <RadioGroupChip key={o.value} value={o.value} className="min-h-11">
                {o.label}
              </RadioGroupChip>
            ))}
          </RadioGroup>
          {outcome && (
            <>
              {marking && (
                <p className="text-sm text-muted-foreground">
                  Choisissez une raison sous chaque document à refaire, et cochez les réponses à revoir. Le vendeur ne refait que cela.
                </p>
              )}
              <div className="space-y-2">
                <Label htmlFor="decision-note">
                  Message au vendeur
                  {outcome !== 'reject' && <span className="font-normal text-muted-foreground">facultatif</span>}
                </Label>
                <Textarea
                  id="decision-note"
                  rows={4}
                  maxLength={1000}
                  value={note}
                  onChange={(e) => {
                    setNote(e.target.value)
                    setProblem(null)
                  }}
                  placeholder={outcome === 'reject' ? 'Ce qui empêche de vérifier ce compte' : undefined}
                />
              </div>
              <p role="alert" className="text-sm font-medium text-destructive">
                {problem}
              </p>
              <Button
                type="submit"
                disabled={busy}
                variant={outcome === 'reject' ? 'destructive' : 'default'}
                className={cn('h-11 px-6', outcome !== 'reject' && 'bg-accent text-accent-foreground hover:bg-accent/90')}
              >
                {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
                {OUTCOMES.find((o) => o.value === outcome)?.button}
              </Button>
            </>
          )}
        </form>
      )}
    </div>
  )
}

function shownAnswer(ask: Ask, value: string): string {
  if (ask !== 'shop.categories') return choiceLabel(ask, value)
  return value
    .split(' ')
    .filter(Boolean)
    .map((slug) => DEFAULT_CATEGORIES.find((c) => c.slug === slug)?.shortLabel ?? slug)
    .join(', ')
}

function Fact({ label, children }: { label: string; children: string }) {
  return (
    <div className="flex items-start gap-3 py-2.5">
      <dt className="w-40 shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 flex-1 font-medium break-words whitespace-pre-line tabular-nums">{children || '-'}</dd>
    </div>
  )
}

function Paper({
  id,
  paper,
  title,
  reason,
  onReason,
}: {
  id: string
  paper: SellerPaper
  title: string
  /** Undefined unless corrections are being asked. */
  reason?: PaperReason | null
  onReason: (reason: PaperReason | null) => void
}) {
  // A new photo has a new id: the browser must not show the one before.
  const url = `/api/v2/admin/seller-files/${encodeURIComponent(id)}/papers/${paper.kind}?v=${paper.id}`
  const [broken, setBroken] = useState(false)
  const pdf = paper.mime_type === 'application/pdf'

  return (
    <figure className="min-w-0">
      {!paper.kept ? (
        <div className="flex aspect-[4/3] items-center justify-center rounded-lg bg-secondary px-4 text-center text-sm text-muted-foreground">
          Supprimé après la décision
        </div>
      ) : pdf || broken ? (
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-lg bg-secondary text-sm font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ScrollText className="size-7" aria-hidden="true" />
          {pdf ? 'Ouvrir le PDF' : "L'image ne s'affiche pas. L'ouvrir seule"}
        </a>
      ) : (
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="group relative block aspect-[4/3] overflow-hidden rounded-lg bg-secondary outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- private, never cached nor resized elsewhere */}
          <img src={url} alt={title} onError={() => setBroken(true)} className="size-full object-contain" />
          <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-md bg-background/90 px-2 py-1 text-xs font-medium">
            Agrandir
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </span>
        </a>
      )}
      <figcaption className="mt-2 text-sm font-medium">{title}</figcaption>
      {paper.status === 'refused' && paper.reason && (
        <p className="text-sm text-destructive">Refusé : {PAPER_REASONS[paper.reason].asked.toLowerCase()}</p>
      )}
      {reason !== undefined && (
        <UiSelect value={reason ?? FINE} onValueChange={(v) => onReason(v === FINE ? null : (v as PaperReason))}>
          <SelectTrigger className="mt-2 w-full" aria-label={`Avis sur : ${title}`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={FINE}>Rien à refaire</SelectItem>
            {(Object.keys(PAPER_REASONS) as PaperReason[]).map((r) => (
              <SelectItem key={r} value={r}>
                {PAPER_REASONS[r].asked}
              </SelectItem>
            ))}
          </SelectContent>
        </UiSelect>
      )}
    </figure>
  )
}
