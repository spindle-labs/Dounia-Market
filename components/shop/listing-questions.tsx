'use client'

import { useEffect, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { Flag, Loader2, Trash2 } from '@/components/icons'
import { toast } from 'sonner'
import { v2Questions } from '@/lib/v2/client'
import type { ListingQuestion } from '@/lib/v2/types'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/stores/auth'
import { ReportDialog } from './report-dialog'
import { formatDateFr } from './v2-labels'

const PAGE = 20

/** What buyers asked, and what the seller answered, once for everybody. */
export function ListingQuestions({
  listingId,
  sellerId,
  onSale,
  initial,
}: {
  listingId: string
  sellerId: string
  onSale: boolean
  /** The answered questions, read with the page. */
  initial: { questions: ListingQuestion[]; total: number }
}) {
  const router = useRouter()
  const pathname = usePathname()
  const userId = useAuth((s) => s.user?.id)
  const [questions, setQuestions] = useState(initial.questions)
  const [total, setTotal] = useState(initial.total)
  const [writing, setWriting] = useState(false)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [reported, setReported] = useState<string | null>(null)
  const isSeller = userId === sellerId

  // Signed in, people also see their own questions that wait for an answer.
  useEffect(() => {
    if (!userId) return
    let active = true
    v2Questions
      .list(listingId, { limit: PAGE })
      .then((res) => {
        if (!active) return
        setQuestions(res.questions ?? [])
        setTotal(res.total)
      })
      .catch((err) => console.error('questions', err)) // The answered ones are already on the page.
    return () => {
      active = false
    }
  }, [listingId, userId])

  async function run(action: () => Promise<void>, failure: string) {
    setBusy(true)
    try {
      await action()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : failure)
    } finally {
      setBusy(false)
    }
  }

  const more = () =>
    run(async () => {
      const res = await v2Questions.list(listingId, { limit: PAGE, offset: questions.length })
      setQuestions((all) => [...all, ...(res.questions ?? []).filter((q) => !all.some((x) => x.id === q.id))])
      setTotal(res.total)
    }, 'Impossible de charger les questions.')

  const ask = (e: React.FormEvent) => {
    e.preventDefault()
    void run(async () => {
      const asked = await v2Questions.ask(listingId, text)
      setQuestions((all) => [asked, ...all])
      setTotal((n) => n + 1)
      setText('')
      setWriting(false)
      toast.success('Question envoyée au vendeur', { description: 'Elle sera visible par tous avec sa réponse.' })
    }, "La question n'a pas pu être envoyée.")
  }

  const remove = (id: string) =>
    run(async () => {
      await v2Questions.remove(id)
      setQuestions((all) => all.filter((q) => q.id !== id))
      setTotal((n) => n - 1)
    }, 'Suppression impossible.')

  return (
    <section id="questions" aria-labelledby="questions-heading" className="mt-10 max-w-3xl scroll-mt-28">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="questions-heading" className="text-lg font-semibold tracking-[-0.02em] text-foreground">
          Questions et réponses{total > 0 && <span className="font-normal text-muted-foreground"> ({total})</span>}
        </h2>
        {!isSeller && onSale && !writing && (
          <Button
            type="button"
            variant="secondary"
            className="h-10 rounded-full px-4 text-[13px] font-medium"
            onClick={() => {
              if (userId) setWriting(true)
              else router.push(`/auth/login?next=${encodeURIComponent(pathname)}`)
            }}
          >
            Poser une question
          </Button>
        )}
      </div>

      {writing && (
        <form onSubmit={ask} className="mt-4 rounded-2xl bg-[#f6f7f5] p-4 sm:p-5">
          <Label htmlFor="question-text">Votre question</Label>
          <Textarea
            id="question-text"
            rows={3}
            autoFocus
            minLength={3}
            maxLength={300}
            required
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="mt-2 bg-white"
          />
          <p className="mt-2 text-xs text-muted-foreground">
            Tout le monde la lira avec la réponse du vendeur. N&apos;écrivez pas votre numéro.
          </p>
          <div className="mt-3 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setWriting(false)} disabled={busy}>
              Annuler
            </Button>
            <Button type="submit" disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Envoyer
            </Button>
          </div>
        </form>
      )}

      {questions.length === 0 ? (
        !writing && (
          <p className="mt-3 text-sm text-muted-foreground">
            {isSeller ? 'Aucune question pour le moment.' : 'Aucune question pour le moment. Le vendeur répond ici, pour tout le monde.'}
          </p>
        )
      ) : (
        <ul className="mt-4 divide-y divide-foreground/8 border-y border-foreground/8">
          {questions.map((q) => (
            <li key={q.id} className="py-4">
              <div className="flex items-start justify-between gap-4">
                <p className="text-sm font-medium text-foreground sm:text-[15px]">{q.question}</p>
                {q.mine ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => remove(q.id)}
                    aria-label="Supprimer ma question"
                    title="Supprimer ma question"
                    className="-m-2 shrink-0 p-2 text-muted-foreground transition-colors hover:text-destructive"
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                ) : (
                  userId && (
                    <button
                      type="button"
                      onClick={() => setReported(q.id)}
                      aria-label="Signaler cette question"
                      title="Signaler cette question"
                      className="-m-2 shrink-0 p-2 text-muted-foreground/60 transition-colors hover:text-destructive"
                    >
                      <Flag size={14} aria-hidden="true" />
                    </button>
                  )
                )}
              </div>
              {q.answer ? (
                <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-muted-foreground sm:text-[15px]">{q.answer}</p>
              ) : isSeller ? (
                <AnswerForm
                  question={q}
                  onAnswered={(answered) => setQuestions((all) => all.map((x) => (x.id === q.id ? { ...x, ...answered } : x)))}
                />
              ) : (
                <p className="mt-1.5 text-sm text-muted-foreground">En attente de la réponse du vendeur.</p>
              )}
              <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">{formatDateFr(q.answered_at ?? q.created_at)}</p>
            </li>
          ))}
        </ul>
      )}

      {questions.length < total && (
        <Button type="button" variant="ghost" className="mt-3 rounded-full" onClick={more} disabled={busy}>
          Voir plus de questions
        </Button>
      )}

      <ReportDialog target={reported ? { type: 'question', id: reported } : null} onClose={() => setReported(null)} />
    </section>
  )
}

/** Where the seller answers, on the page of the listing and in the seller area. */
export function AnswerForm({
  question,
  onAnswered,
  onCancel,
}: {
  question: ListingQuestion
  onAnswered: (question: ListingQuestion) => void
  onCancel?: () => void
}) {
  const [text, setText] = useState(question.answer ?? '')
  const [sending, setSending] = useState(false)

  async function send(e: React.FormEvent) {
    e.preventDefault()
    setSending(true)
    try {
      onAnswered(await v2Questions.answer(question.id, text))
      toast.success('Réponse publiée')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "La réponse n'a pas pu être envoyée.")
    } finally {
      setSending(false)
    }
  }

  return (
    <form onSubmit={send} className="mt-3 max-w-3xl space-y-2.5">
      <Textarea
        rows={2}
        required
        maxLength={500}
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label={`Réponse à : ${question.question}`}
        placeholder="Votre réponse, visible par tous"
        className="bg-white"
      />
      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={sending}>
            Annuler
          </Button>
        )}
        <Button type="submit" size="sm" disabled={sending || !text.trim()}>
          {sending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Répondre
        </Button>
      </div>
    </form>
  )
}
