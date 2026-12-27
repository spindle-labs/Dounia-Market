'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { Package } from '@/components/icons'
import { toast } from 'sonner'
import { EmptyState, getErrorMessage, LoadingRows, PageHeader } from '@/components/merchant/merchant-kit'
import { AnswerForm } from '@/components/shop/listing-questions'
import { formatDateFr } from '@/components/shop/v2-labels'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { v2Questions } from '@/lib/v2/client'
import type { ReceivedQuestion } from '@/lib/v2/types'
import { useAuth } from '@/stores/auth'

const PAGE = 30

export default function SellerQuestionsPage() {
  const authStatus = useAuth((s) => s.status)
  const [answered, setAnswered] = useState(false)
  const [questions, setQuestions] = useState<ReceivedQuestion[] | null>(null)
  const [total, setTotal] = useState(0)
  const [editing, setEditing] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)

  useEffect(() => {
    if (authStatus !== 'authenticated') return
    let active = true
    v2Questions
      .received({ answered, limit: PAGE })
      .then((res) => {
        if (!active) return
        setQuestions(res.questions ?? [])
        setTotal(res.total)
        setFailed(false)
      })
      .catch((err) => {
        if (!active) return
        setQuestions([])
        setFailed(true)
        toast.error(getErrorMessage(err, 'Impossible de charger les questions.'))
      })
    return () => {
      active = false
    }
  }, [authStatus, answered])

  async function more() {
    if (!questions) return
    setLoadingMore(true)
    try {
      const res = await v2Questions.received({ answered, limit: PAGE, offset: questions.length })
      setQuestions([...questions, ...(res.questions ?? []).filter((q) => !questions.some((x) => x.id === q.id))])
      setTotal(res.total)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Impossible de charger la suite.'))
    } finally {
      setLoadingMore(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Questions des acheteurs"
        subtitle="Votre réponse s'affiche sous l'annonce, pour tous les acheteurs."
      />

      <Tabs
        value={answered ? 'answered' : 'waiting'}
        onValueChange={(v) => {
          setQuestions(null)
          setEditing(null)
          setAnswered(v === 'answered')
        }}
      >
        <TabsList className="h-10">
          <TabsTrigger value="waiting" className="px-4">À répondre</TabsTrigger>
          <TabsTrigger value="answered" className="px-4">Répondues</TabsTrigger>
        </TabsList>
      </Tabs>

      {questions === null ? (
        <LoadingRows count={4} />
      ) : questions.length === 0 ? (
        <EmptyState
          title={failed ? 'Chargement impossible' : answered ? 'Aucune réponse publiée' : 'Aucune question en attente'}
          message={
            failed
              ? 'Vérifiez votre connexion.'
              : answered
                ? 'Vos réponses apparaîtront ici. Vous pourrez les corriger.'
                : 'Vous recevrez une notification à la prochaine question.'
          }
          action={
            failed ? (
              <Button size="sm" onClick={() => location.reload()}>
                Réessayer
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <ul className="divide-y divide-border border-y border-border">
            {questions.map((q) => (
              <li key={q.id} className="py-5">
                <Link href={`/produit/${encodeURIComponent(q.listing_slug || q.listing_id)}`} className="flex items-center gap-3 text-[13px] text-muted-foreground hover:text-accent">
                  <span className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-secondary">
                    {q.photo_url ? (
                      <Image src={q.photo_url} alt="" fill sizes="36px" unoptimized className="object-cover" />
                    ) : (
                      <Package className="h-4 w-4" aria-hidden="true" />
                    )}
                  </span>
                  <span className="truncate">{q.listing_title}</span>
                  <span className="ml-auto shrink-0 text-xs tabular-nums">{formatDateFr(q.created_at)}</span>
                </Link>
                <p className="mt-3 max-w-[75ch] font-medium text-foreground">{q.question}</p>
                {q.answer && editing !== q.id ? (
                  <div className="mt-1.5 flex items-start justify-between gap-4">
                    <p className="max-w-[75ch] whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{q.answer}</p>
                    <Button variant="ghost" size="sm" onClick={() => setEditing(q.id)}>
                      Corriger
                    </Button>
                  </div>
                ) : (
                  <AnswerForm
                    question={q}
                    onCancel={q.answer ? () => setEditing(null) : undefined}
                    onAnswered={(saved) => {
                      setEditing(null)
                      if (answered) {
                        setQuestions((all) => all && all.map((x) => (x.id === q.id ? { ...x, ...saved } : x)))
                      } else {
                        setQuestions((all) => all && all.filter((x) => x.id !== q.id))
                        setTotal((n) => n - 1)
                      }
                    }}
                  />
                )}
              </li>
            ))}
          </ul>
          {questions.length < total && (
            <Button variant="outline" onClick={more} disabled={loadingMore}>
              Voir plus de questions
            </Button>
          )}
        </>
      )}
    </div>
  )
}
