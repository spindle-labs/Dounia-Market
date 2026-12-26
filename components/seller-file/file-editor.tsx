'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { Field, NextButton, PhoneInput, Question, Steps, bigInput, type Step } from '@/components/steps'
import { Checkbox } from '@/components/ui/checkbox'
import { CityField } from '@/components/ui/city-field'
import { Input } from '@/components/ui/input'
import { RadioGroup, RadioGroupChip } from '@/components/ui/radio-group'
import { Select as UiSelect, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { DEFAULT_CATEGORIES } from '@/components/shop/categories-meta'
import { lighterPhoto } from '@/lib/photo-file'
import { V2ApiError, v2Catalog, v2SellerFile } from '@/lib/v2/client'
import {
  ASK_LABELS,
  CHAPTER_LABELS,
  CHOICES,
  MOST_CATEGORIES,
  OPTIONAL,
  asksOf,
  chaptersOf,
  choiceLabel,
  draftOf,
  leftIn,
  maskDate,
  papersOf,
  paperTitle,
  problemOf,
  refusedAsk,
  sectionOf,
  type Ask,
  type Chapter,
  type Draft,
} from '@/lib/v2/seller-file'
import type { SellerFile, SellerPaperKind } from '@/lib/v2/types'
import { cn } from '@/lib/utils'
import { PaperRow } from './paper-row'

const PLACEHOLDERS: Partial<Record<Ask, string>> = {
  'person.birth_date': 'jj/mm/aaaa',
  'identity.expires_on': 'jj/mm/aaaa',
  'person.district': 'Moursal, Chagoua...',
  'business.legal_name': "Tel qu'au RCCM",
  'business.trade_register': 'RCCM TD-NDJ-...',
  'business.address': 'Avenue, quartier, ville',
  'shop.name': 'Le nom de votre enseigne, ou le vôtre',
  'shop.description': 'Ce que vous proposez, vos horaires, où vous trouver',
}

const LONGEST: Partial<Record<Ask, number>> = {
  'person.first_name': 60,
  'person.last_name': 60,
  'identity.number': 40,
  'business.legal_name': 150,
  'business.trade_register': 60,
  'business.tax_number': 60,
  'business.address': 200,
  'shop.name': 120,
  'shop.description': 1000,
}

const FILLS: Partial<Record<Ask, string>> = {
  'person.first_name': 'given-name',
  'person.last_name': 'family-name',
  'person.birth_date': 'bday',
  'person.phone': 'tel',
  'business.legal_name': 'organization',
}

function messageOf(err: unknown): string {
  return err instanceof Error ? err.message : 'Un problème est survenu. Réessayez.'
}

/** The questions of a file, chapter by chapter. Everything is kept by the server at the end of each one. */
export function FileEditor({
  file,
  selling,
  onFile,
  onSent,
  onChangeKind,
  onLeave,
}: {
  file: SellerFile
  selling: boolean
  onFile: (file: SellerFile) => void
  onSent: (file: SellerFile) => Promise<void>
  onChangeKind?: () => void
  onLeave?: () => void
}) {
  const fixing = file.status === 'changes_requested'
  const chapters = chaptersOf(file.kind)
  const [draft, setDraft] = useState<Draft>(() => draftOf(file.answers))
  const [corrected, setCorrected] = useState<Set<Chapter>>(new Set())
  const [problems, setProblems] = useState<Record<string, string>>({})
  const [failure, setFailure] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [sending, setSending] = useState<SellerPaperKind | null>(null)
  const [previews, setPreviews] = useState<Partial<Record<SellerPaperKind, string>>>({})
  const [agreed, setAgreed] = useState(false)
  const [categories, setCategories] = useState<{ slug: string; label: string }[]>([])
  const form = useRef<HTMLFormElement>(null)
  const urls = useRef<string[]>([])

  const left = (c: Chapter) => leftIn(c, file, corrected.has(c))

  const [chapter, setChapter] = useState<Chapter>(() => chapters.find((c) => leftIn(c, file).length > 0) ?? 'envoi')
  const place = chapters.indexOf(chapter)

  useEffect(() => {
    v2Catalog.listCategories().then(
      (res) => {
        const top = (res.items ?? []).filter((c) => c.is_active && !c.parent_id)
        setCategories(top.map((c) => ({ slug: c.slug, label: DEFAULT_CATEGORIES.find((d) => d.slug === c.slug)?.shortLabel ?? c.name })))
      },
      (err) => setFailure(messageOf(err)),
    )
  }, [])

  // The photos of this device leave the memory with the page.
  useEffect(() => {
    const made = urls.current
    return () => made.forEach((url) => URL.revokeObjectURL(url))
  }, [])

  useEffect(() => {
    if (Object.keys(problems).length > 0) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [problems])

  function go(to: Chapter) {
    setProblems({})
    setFailure(null)
    setChapter(to)
  }

  function write(ask: Ask, value: string) {
    setDraft((d) => ({ ...d, [ask]: value }))
    if (problems[ask]) {
      setProblems((all) => {
        const rest = { ...all }
        delete rest[ask]
        return rest
      })
    }
  }

  async function addPhoto(kind: SellerPaperKind, chosen: File) {
    setSending(kind)
    setFailure(null)
    setProblems((all) => {
      const rest = { ...all }
      delete rest[`paper.${kind}`]
      return rest
    })
    try {
      const photo = await lighterPhoto(chosen)
      const saved = await v2SellerFile.putPaper(kind, photo)
      if (photo.type.startsWith('image/')) {
        const url = URL.createObjectURL(photo)
        urls.current.push(url)
        setPreviews((p) => ({ ...p, [kind]: url }))
      } else {
        setPreviews((p) => ({ ...p, [kind]: undefined }))
      }
      onFile(saved)
    } catch (err) {
      setProblems((all) => ({ ...all, [`paper.${kind}`]: messageOf(err) }))
    } finally {
      setSending(null)
    }
  }

  async function next() {
    const asks = asksOf(chapter, file.kind)
    const wrong: Record<string, string> = {}
    for (const ask of asks) {
      const problem = problemOf(ask, draft[ask])
      if (problem) wrong[ask] = problem
    }
    for (const kind of papersOf(chapter, file)) {
      if (file.missing.includes(`paper.${kind}`)) wrong[`paper.${kind}`] = 'Il manque cette photo.'
    }
    if (Object.keys(wrong).length > 0) {
      setProblems(wrong)
      return
    }
    setBusy(true)
    setFailure(null)
    try {
      let now = file
      if (asks.length > 0) {
        now = await v2SellerFile.save(sectionOf(chapter, draft))
        onFile(now)
        // The server writes phone numbers and references its own way.
        const kept = draftOf(now.answers)
        setDraft((d) => ({ ...d, ...Object.fromEntries(asks.map((a) => [a, kept[a]])) }))
      }
      const done = new Set(corrected).add(chapter)
      setCorrected(done)
      const later = chapters.slice(place + 1)
      // While correcting, what was already right is not asked again.
      go((fixing ? later.find((c) => leftIn(c, now, done.has(c)).length > 0) : later[0]) ?? 'envoi')
    } catch (err) {
      const ask = err instanceof V2ApiError ? refusedAsk(err.problem.detail) : null
      if (ask) setProblems({ [ask]: messageOf(err) })
      else setFailure(messageOf(err))
    } finally {
      setBusy(false)
    }
  }

  async function send() {
    if (incomplete.length > 0) {
      setFailure('Il reste des réponses à compléter.')
      return
    }
    if (!agreed) {
      setFailure('Il faut accepter les règles de vente.')
      return
    }
    setBusy(true)
    setFailure(null)
    try {
      await onSent(await v2SellerFile.send())
    } catch (err) {
      setFailure(messageOf(err))
      setBusy(false)
    }
  }

  const incomplete = chapters.filter((c) => left(c).length > 0)
  const summary = useMemo(() => summaryOf(draft, file, categories), [draft, file, categories])
  const rail = chapters.map<Step<Chapter>>((id, i) => {
    const waits = left(id).length > 0
    const reached = fixing || i < place || !waits
    return {
      id,
      label: CHAPTER_LABELS[id],
      state: id === chapter ? 'now' : id === 'envoi' || !reached ? 'ahead' : waits ? 'fix' : 'done',
      detail: id !== chapter && reached ? summary[id]?.[0] : undefined,
    }
  })

  const [title, text] = questionOf(chapter, file)
  const papers = papersOf(chapter, file)

  return (
    <Steps
      title={file.kind === 'individual' ? 'Ouvrir ma boutique' : 'Mon dossier vendeur'}
      steps={rail}
      current={chapter}
      onBack={busy ? undefined : place > 0 ? () => go(chapters[place - 1]) : (onChangeKind ?? onLeave)}
      onOpen={busy ? undefined : go}
      aside={
        onLeave ? (
          <button type="button" onClick={onLeave} className="min-h-11 font-semibold text-accent underline-offset-4 hover:underline">
            Voir où il en est
          </button>
        ) : file.kind !== 'individual' ? (
          <span className="text-muted-foreground">Gardé à chaque étape</span>
        ) : undefined
      }
    >
      <form
        ref={form}
        noValidate
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault()
          if (busy || sending) return
          void (chapter === 'envoi' ? send() : next())
        }}
      >
        <Question title={title}>{text}</Question>

        {asksOf(chapter, file.kind).map((ask) => (
          <Answer
            key={ask}
            ask={ask}
            value={draft[ask]}
            label={ask === 'payout.holder' && file.kind === 'verified' ? 'Votre nom sur le compte' : ASK_LABELS[ask]}
            problem={problems[ask] ?? (file.to_fix.includes(ask) && !corrected.has(chapter) ? 'Notre équipe demande de revoir cette réponse.' : null)}
            faulty={Boolean(problems[ask])}
            categories={categories}
            onChange={(value) => write(ask, value)}
          />
        ))}

        {papers.length > 0 && (
          <div className={cn('border-t border-border', chapter === 'entreprise' && 'mt-8')}>
            {papers.map((kind) => (
              <PaperRow
                key={kind}
                kind={kind}
                identity={file.answers.identity.type}
                paper={file.papers.find((p) => p.kind === kind)}
                preview={previews[kind]}
                sending={sending === kind}
                disabled={sending !== null || busy}
                problem={problems[`paper.${kind}`]}
                onFile={(photo) => void addPhoto(kind, photo)}
              />
            ))}
          </div>
        )}

        {chapter === 'envoi' && (
          <>
            <dl className="border-t border-border">
              {chapters
                .filter((c) => c !== 'envoi')
                .map((c) => {
                  const waits = left(c)
                  return (
                    <div key={c} className="flex items-start gap-4 border-b border-border py-4">
                      <div className="min-w-0 flex-1">
                        <dt className="text-sm text-muted-foreground">{CHAPTER_LABELS[c]}</dt>
                        <dd className="mt-1 space-y-0.5 text-[0.9375rem] leading-relaxed break-words">
                          {(summary[c] ?? []).map((line) => (
                            <p key={line}>{line}</p>
                          ))}
                          {waits.length > 0 && (
                            <p className="text-sm text-destructive">À compléter : {waits.map((name) => nameOf(name, file)).join(', ')}</p>
                          )}
                        </dd>
                      </div>
                      <button
                        type="button"
                        onClick={() => go(c)}
                        disabled={busy}
                        className="-mt-3 -mb-2 min-h-11 shrink-0 text-sm font-semibold text-accent underline-offset-4 hover:underline"
                      >
                        Modifier<span className="sr-only"> : {CHAPTER_LABELS[c]}</span>
                      </button>
                    </div>
                  )
                })}
            </dl>
            <div className="flex items-start gap-3 pt-2">
              <Checkbox id="rules" checked={agreed} onCheckedChange={(on) => setAgreed(on === true)} className="mt-0.5 size-5" />
              <label htmlFor="rules" className="text-sm leading-relaxed">
                {file.kind === 'individual' ? "J'accepte les " : "Ces informations sont exactes, et j'accepte les "}
                <Link href="/conditions" target="_blank" className="font-medium underline underline-offset-4">
                  règles de vente
                </Link>{' '}
                : des articles à moi, décrits tels qu&apos;ils sont, et 5&nbsp;% du prix pour Dounia Market.
              </label>
            </div>
          </>
        )}

        <NextButton busy={busy} disabled={busy || sending !== null} problem={failure}>
          {chapter !== 'envoi'
            ? 'Continuer'
            : file.kind === 'individual'
              ? 'Ouvrir ma boutique'
              : fixing
                ? 'Renvoyer mon dossier'
                : 'Envoyer mon dossier'}
        </NextButton>
        {chapter === 'envoi' && file.kind !== 'individual' && !selling && (
          <p className="text-sm leading-relaxed text-muted-foreground">
            Pendant l&apos;examen, vous pourrez déjà vendre comme particulier.
          </p>
        )}
      </form>
    </Steps>
  )
}

function nameOf(name: string, file: SellerFile): string {
  if (name.startsWith('paper.')) {
    return paperTitle(name.slice(6) as SellerPaperKind, file.answers.identity.type).toLowerCase()
  }
  return ASK_LABELS[name as Ask].toLowerCase()
}

function questionOf(chapter: Chapter, file: SellerFile): [title: string, text: string] {
  const { kind } = file
  switch (chapter) {
    case 'vous':
      return [
        'Qui êtes-vous ?',
        kind === 'individual'
          ? 'Votre nom et votre ville. Le quartier aide les acheteurs à venir.'
          : "Écrivez votre nom comme sur votre pièce d'identité.",
      ]
    case 'piece':
      return ["Votre pièce d'identité", 'Elle doit être à votre nom et encore valable.']
    case 'photos':
      return [
        'Photographiez vos documents',
        'À la lumière du jour, sans flash ni reflet. Ils sont chiffrés, lus seulement par notre équipe de vérification, et supprimés 30 jours après sa réponse.',
      ]
    case 'entreprise':
      return ['Votre entreprise', 'Comme sur vos documents officiels. Son nom remplacera le vôtre sur vos annonces.']
    case 'boutique':
      return ['Votre boutique', 'Ce que les acheteurs verront avec vos annonces.']
    case 'versements':
      return [
        'Où vous payer ?',
        kind === 'business' ? "Le compte doit être au nom de l'entreprise ou au vôtre." : 'Le compte doit être à votre nom.',
      ]
    case 'envoi':
      return file.status === 'changes_requested'
        ? ['Tout est corrigé ?', "Relisez avant d'envoyer : pendant l'examen, plus rien ne change."]
        : kind === 'individual'
          ? ['Tout est juste ?', "Votre boutique s'ouvre dès que vous confirmez."]
          : ['Tout est juste ?', "Relisez avant d'envoyer : pendant l'examen, plus rien ne change."]
  }
}

function summaryOf(d: Draft, file: SellerFile, categories: { slug: string; label: string }[]): Partial<Record<Chapter, string[]>> {
  const lines = (...all: (string | false)[]) => all.filter((l): l is string => Boolean(l && l.trim()))
  const sold = d['shop.categories'].split(' ').filter(Boolean)
  const received = (chapter: Chapter) => {
    const needed = papersOf(chapter, file)
    const here = file.papers.filter((p) => needed.includes(p.kind) && p.status !== 'refused').length
    return here > 0 && `${here} document${here > 1 ? 's reçus' : ' reçu'} sur ${needed.length}`
  }
  const form = choiceLabel('business.legal_form', d['business.legal_form'])
  const company = d['business.legal_name'].trim()
  return {
    vous: lines(
      `${d['person.first_name']} ${d['person.last_name']}`.trim(),
      Boolean(d['person.birth_date']) && `Date de naissance : ${d['person.birth_date']}`,
      d['person.phone'],
      [d['person.district'], d['person.city']].filter(Boolean).join(', '),
    ),
    piece: lines(
      Boolean(d['identity.type']) && `${choiceLabel('identity.type', d['identity.type'])} ${d['identity.number']}`,
      Boolean(d['identity.expires_on']) && `Valable jusqu'au ${d['identity.expires_on']}`,
    ),
    photos: lines(received('photos')),
    entreprise: lines(
      company.toLowerCase().endsWith(` ${form.toLowerCase()}`) ? company : [company, form].filter(Boolean).join(', '),
      choiceLabel('business.role', d['business.role']),
      Boolean(d['business.trade_register']) && `RCCM ${d['business.trade_register'].replace(/^RCCM\s*/i, '')}`,
      Boolean(d['business.tax_number']) && `NIF ${d['business.tax_number'].replace(/^NIF\s*/i, '')}`,
      d['business.address'],
      received('entreprise'),
    ),
    boutique: lines(
      d['shop.name'],
      sold.map((slug) => categories.find((c) => c.slug === slug)?.label ?? slug).join(', '),
      d['shop.description'],
    ),
    versements: lines(
      Boolean(d['payout.provider']) && `${choiceLabel('payout.provider', d['payout.provider'])}, ${d['payout.phone']}`,
      d['payout.holder'],
    ),
  }
}

function Answer({
  ask,
  value,
  label,
  problem,
  faulty,
  categories,
  onChange,
}: {
  ask: Ask
  value: string
  label: string
  problem: string | null
  faulty: boolean
  categories: { slug: string; label: string }[]
  onChange: (value: string) => void
}) {
  const id = ask.replace('.', '-')
  const shared = { id, 'aria-invalid': faulty, 'aria-describedby': `${id}-note` }
  const choices = CHOICES[ask]
  let control: React.ReactNode
  let hint: string | undefined

  if (ask === 'shop.categories') {
    const chosen = value.split(' ').filter(Boolean)
    hint = `${MOST_CATEGORIES} au plus.`
    control = (
      <div role="group" aria-label={label} tabIndex={-1} {...shared} className="flex flex-wrap gap-2 outline-none">
        {categories.map((c) => {
          const on = chosen.includes(c.slug)
          return (
            <button
              key={c.slug}
              type="button"
              aria-pressed={on}
              disabled={!on && chosen.length >= MOST_CATEGORIES}
              onClick={() => onChange((on ? chosen.filter((s) => s !== c.slug) : [...chosen, c.slug]).join(' '))}
              className="min-h-11 rounded-lg border border-foreground/12 px-3.5 text-sm transition-colors outline-none hover:border-foreground/40 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:opacity-45 aria-pressed:border-accent aria-pressed:font-medium aria-pressed:ring-1 aria-pressed:ring-accent"
            >
              {c.label}
            </button>
          )
        })}
      </div>
    )
  } else if (choices && choices.length <= 4) {
    control = (
      <RadioGroup value={value} onValueChange={onChange} aria-label={label} {...shared} className="flex flex-wrap gap-2">
        {choices.map((c) => (
          <RadioGroupChip key={c.value} value={c.value} className="min-h-11">
            {c.label}
          </RadioGroupChip>
        ))}
      </RadioGroup>
    )
  } else if (choices) {
    control = (
      <UiSelect value={value} onValueChange={onChange}>
        <SelectTrigger {...shared} className="w-full px-4 text-base data-[size=default]:h-12">
          <SelectValue placeholder="Choisir" />
        </SelectTrigger>
        <SelectContent>
          {choices.map((c) => (
            <SelectItem key={c.value} value={c.value}>
              {c.label}
            </SelectItem>
          ))}
        </SelectContent>
      </UiSelect>
    )
  } else if (ask === 'person.city') {
    control = <CityField id={id} value={value} onChange={onChange} invalid={faulty} big />
  } else if (ask === 'person.phone' || ask === 'payout.phone') {
    control = <PhoneInput {...shared} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={ask === 'person.phone' ? 'tel' : 'off'} />
  } else if (ask === 'shop.description') {
    control = (
      <Textarea
        {...shared}
        rows={4}
        value={value}
        maxLength={LONGEST[ask]}
        placeholder={PLACEHOLDERS[ask]}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-28 px-4 py-3 text-base md:text-base"
      />
    )
  } else {
    const date = ask === 'person.birth_date' || ask === 'identity.expires_on'
    control = (
      <Input
        {...shared}
        value={value}
        maxLength={LONGEST[ask]}
        placeholder={PLACEHOLDERS[ask]}
        autoComplete={FILLS[ask] ?? 'off'}
        inputMode={date ? 'numeric' : undefined}
        onChange={(e) => {
          const typed = e.target.value
          // While erasing, the bars go with the digits.
          onChange(date && typed.length > value.length ? maskDate(typed) : typed)
        }}
        className={cn(bigInput, date && 'max-w-48 tabular-nums')}
      />
    )
  }

  return (
    <Field id={id} label={label} optional={OPTIONAL.has(ask)} hint={hint} problem={problem}>
      {control}
    </Field>
  )
}
