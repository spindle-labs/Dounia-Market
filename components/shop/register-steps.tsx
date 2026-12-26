'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Eye, EyeOff, Store, User } from '@/components/icons'
import { CodeEntry, useSentCode } from '@/components/code-entry'
import { BrandMark } from '@/components/shop/brand-mark'
import { safeInternalPath } from '@/components/shop/v2-labels'
import { BigChoice, Field, NextButton, PhoneInput, Question, Steps, bigInput, moveChoice, type Step } from '@/components/steps'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { V2ApiError, v2Auth } from '@/lib/v2/client'
import { isPhone, shownPhone } from '@/lib/v2/seller-file'
import { useKnownCodeChannels } from '@/lib/v2/use-code-channels'
import { useAuth } from '@/stores/auth'

type Id = 'type' | 'contact' | 'code' | 'nom' | 'mot-de-passe'

const LABELS: Record<Id, string> = {
  type: 'Type de compte',
  contact: 'Votre contact',
  code: 'Code reçu',
  nom: 'Votre nom',
  'mot-de-passe': 'Mot de passe',
}

const SELLER_PAGE = '/devenir-vendeur'

/** What a server says about a refused step, and which step can repair it. */
const EXPIRED = /not proved any more/

function strengthOf(password: string, known: string[]): { part: number; label: string; enough: boolean } {
  if (!password) return { part: 0, label: '', enough: false }
  if (password.length < 8) return { part: 0.25, label: `Encore ${8 - password.length} caractère${password.length < 7 ? 's' : ''}`, enough: false }
  const low = password.toLowerCase()
  if (known.some((k) => k.length > 2 && low.includes(k.toLowerCase())) || new Set(low).size < 5 || /^\d+$/.test(password)) {
    return { part: 0.4, label: 'Facile à deviner', enough: false }
  }
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((k) => k.test(password)).length
  return password.length >= 12 || kinds >= 3 ? { part: 1, label: 'Solide', enough: true } : { part: 0.7, label: 'Correct', enough: true }
}

export function RegisterSteps() {
  const params = useSearchParams()
  const next = params.get('next') || params.get('redirect')
  const user = useAuth((s) => s.user)
  const channels = useKnownCodeChannels()

  const [step, setStep] = useState<Id>('type')
  const [professional, setProfessional] = useState<boolean | null>(next?.startsWith(SELLER_PAGE) ? true : null)
  const [byPhone, setByPhone] = useState(true)
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const { sent, wait, keep } = useSentCode()
  const [proof, setProof] = useState<string | null>(null)
  const [first, setFirst] = useState('')
  const [last, setLast] = useState('')
  const [password, setPassword] = useState('')
  const [shown, setShown] = useState(false)
  const [agreed, setAgreed] = useState(false)
  const [problem, setProblem] = useState<{ at: string; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const form = useRef<HTMLFormElement>(null)

  const channel = byPhone ? ('phone' as const) : ('email' as const)
  const contact = (byPhone ? phone : email).trim()
  const checked = channels?.includes(channel) ?? false
  const steps = useMemo<Id[]>(
    () => ['type', 'contact', ...(checked ? (['code'] as const) : []), 'nom', 'mot-de-passe'],
    [checked],
  )

  // The faulty answer is under the cursor, ready to be written again.
  useEffect(() => {
    if (problem) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [problem])

  if (channels === null) {
    return (
      <div className="container-page py-14">
        <Skeleton className="mx-auto h-72 max-w-xl rounded-xl" />
      </div>
    )
  }

  function go(to: Id) {
    setProblem(null)
    setStep(to)
  }

  function changeContact(change: () => void) {
    change()
    setProof(null)
    keep(null)
    setProblem(null)
  }

  async function run(at: string, act: () => Promise<void>) {
    setBusy(true)
    setProblem(null)
    try {
      await act()
    } catch (err) {
      setProblem({ at, text: err instanceof Error ? err.message : 'Un problème est survenu. Réessayez.' })
    } finally {
      setBusy(false)
    }
  }

  const sendCode = () =>
    run(step, async () => {
      keep(await v2Auth.sendOtp({ channel, destination: contact, purpose: 'register' }))
      setStep('code')
    })

  const checkCode = (written: string) =>
    run('code', async () => {
      const res = await v2Auth.proveContact({
        channel,
        destination: contact,
        challenge_id: sent?.challenge_id ?? '',
        code: written,
        device_label: 'Web',
      })
      if (res.session) {
        // This contact already had an account: the code signed its owner in.
        window.location.assign(safeInternalPath(next, '/compte'))
        return
      }
      setProof(res.proof ?? null)
      setStep('nom')
    })

  const create = () =>
    run('form', async () => {
      try {
        await v2Auth.register({
          display_name: `${first.trim()} ${last.trim()}`,
          [byPhone ? 'phone' : 'email']: contact,
          password,
          device_label: 'Web',
          ...(proof ? { proof } : {}),
          accept_terms: true,
        })
      } catch (err) {
        const detail = err instanceof V2ApiError ? (err.problem.detail ?? '') : ''
        if (EXPIRED.test(detail)) {
          changeContact(() => setStep('contact'))
          throw new Error('Trop de temps a passé depuis le code. Demandez-en un autre.', { cause: err })
        }
        if (/already exists/.test(detail)) setStep('contact')
        throw err
      }
      await useAuth.getState().checkSession(true)
      setDone(true)
    })

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    switch (step) {
      case 'type':
        if (professional === null) setProblem({ at: 'type', text: "Choisissez l'un des deux." })
        else go('contact')
        return
      case 'contact':
        if (byPhone ? !isPhone(phone) : !/^\S+@\S+\.\S+$/.test(contact)) {
          setProblem({
            at: 'contact',
            text: byPhone
              ? "Écrivez les 8 chiffres du numéro. Hors du Tchad, commencez par l'indicatif, par exemple +237."
              : 'Écrivez une adresse complète, par exemple achta@exemple.com.',
          })
        } else if (!checked || proof) go('nom')
        else if (sent && wait > 0) go('code')
        else void sendCode()
        return
      case 'nom':
        if (!/\p{L}/u.test(first)) setProblem({ at: 'first', text: 'Écrivez votre prénom.' })
        else if (!/\p{L}/u.test(last)) setProblem({ at: 'last', text: 'Écrivez votre nom de famille.' })
        else go('mot-de-passe')
        return
      case 'mot-de-passe':
        if (!strength.enough) setProblem({ at: 'password', text: password.length < 8 ? '8 caractères au moins.' : 'Ce mot de passe est trop facile à deviner.' })
        else if (!agreed) setProblem({ at: 'terms', text: 'Il faut accepter les conditions pour ouvrir un compte.' })
        else void create()
    }
  }

  const strength = strengthOf(password, [first, last, contact.split('@')[0]].map((k) => k.trim()))
  const at = (field: string) => (problem?.at === field ? problem.text : null)
  const place = steps.indexOf(step)

  if (done) return <Welcome name={first.trim()} professional={professional === true} next={next} />

  if (user && !busy) {
    return (
      <div className="container-page max-w-xl py-14">
        <Question title={`Vous êtes déjà connecté, ${user.display_name}`}>
          Pour ouvrir un autre compte, déconnectez-vous d&apos;abord depuis votre compte.
        </Question>
        <Button asChild size="lg">
          <Link href={safeInternalPath(next, '/compte')}>Continuer</Link>
        </Button>
      </div>
    )
  }

  const details: Partial<Record<Id, string>> = {
    type: professional === null ? undefined : professional ? 'Professionnel' : 'Particulier',
    contact: byPhone ? shownPhone(phone.replace(/\s/g, '').replace(/^(\d{8})$/, '+235$1')) : email,
    nom: `${first} ${last}`.trim(),
  }
  const rail = steps.map<Step<Id>>((id, i) => ({
    id,
    label: LABELS[id],
    state: i === place ? 'now' : i < place ? 'done' : 'ahead',
    detail: i < place ? details[id] : undefined,
  }))

  return (
    <Steps
      title="Créer un compte"
      steps={rail}
      current={step}
      onBack={place > 0 && !busy ? () => go(step === 'nom' && proof ? 'contact' : steps[place - 1]) : undefined}
      onOpen={busy ? undefined : (id) => id !== 'code' && go(id)}
      aside={
        <Link
          href={next ? `/auth/login?next=${encodeURIComponent(safeInternalPath(next))}` : '/auth/login'}
          className="font-semibold text-accent underline-offset-4 hover:underline"
        >
          Se connecter
        </Link>
      }
    >
      {step === 'code' && (
        <>
          <Question title="Écrivez le code reçu">
            Envoyé à {sent?.destination_masked || contact}. Il reste valable quelques minutes.
          </Question>
          <CodeEntry
            busy={busy}
            wait={wait}
            problem={at('code')}
            onCheck={(code) => void checkCode(code)}
            onResend={() => void sendCode()}
          />
        </>
      )}
      <form ref={form} onSubmit={submit} noValidate className="space-y-5" hidden={step === 'code'}>
        {step === 'type' && (
          <>
            <Question title="Quel compte vous faut-il ?">
              Les deux sont gratuits, et vous pourrez passer de l&apos;un à l&apos;autre.
            </Question>
            <div role="radiogroup" aria-label="Type de compte" className="space-y-3" onKeyDown={moveChoice}>
              <BigChoice
                icon={<User className="size-6" aria-hidden="true" />}
                title="Particulier"
                text="J'achète, et je vends ce dont je ne me sers plus."
                chosen={professional === false}
                onClick={() => setProfessional(false)}
              />
              <BigChoice
                icon={<Store className="size-6" aria-hidden="true" />}
                title="Professionnel"
                text="Je vends régulièrement, ou je représente une boutique ou une entreprise."
                needs="Votre identité ou votre entreprise sera vérifiée."
                chosen={professional === true}
                onClick={() => setProfessional(true)}
              />
            </div>
            <NextButton problem={at('type')}>Continuer</NextButton>
          </>
        )}

        {step === 'contact' && (
          <>
            <Question title={byPhone ? 'Quel est votre numéro ?' : 'Quelle est votre adresse e-mail ?'}>
              {checked
                ? `Vous recevrez un code pour confirmer qu'${byPhone ? 'il' : 'elle'} est à vous.`
                : byPhone
                  ? 'Vous vous connecterez avec. Un vendeur ne le voit que si vous lui commandez quelque chose.'
                  : 'Vous vous connecterez avec. Les autres membres ne la voient pas.'}
            </Question>
            <Field id="contact" label={byPhone ? 'Téléphone' : 'Adresse e-mail'} problem={at('contact')}>
              {byPhone ? (
                <PhoneInput
                  id="contact"
                  value={phone}
                  onChange={(e) => changeContact(() => setPhone(e.target.value))}
                  autoComplete="tel"
                  autoFocus
                  aria-invalid={Boolean(at('contact'))}
                  aria-describedby="contact-note"
                />
              ) : (
                <Input
                  id="contact"
                  type="email"
                  value={email}
                  onChange={(e) => changeContact(() => setEmail(e.target.value))}
                  placeholder="vous@exemple.com"
                  autoComplete="email"
                  autoFocus
                  className={bigInput}
                  aria-invalid={Boolean(at('contact'))}
                  aria-describedby="contact-note"
                />
              )}
            </Field>
            <button
              type="button"
              onClick={() => changeContact(() => setByPhone(!byPhone))}
              className="min-h-11 text-sm font-semibold text-accent underline-offset-4 hover:underline"
            >
              {byPhone ? 'Utiliser une adresse e-mail' : 'Utiliser un numéro de téléphone'}
            </button>
            <NextButton busy={busy} problem={at('form')}>
              {checked && !proof ? 'Recevoir le code' : 'Continuer'}
            </NextButton>
          </>
        )}

        {step === 'nom' && (
          <>
            <Question title="Comment vous appelez-vous ?">
              {professional
                ? "Comme sur votre pièce d'identité : elle vous sera demandée pour la vérification."
                : 'Les autres membres voient ce nom quand vous leur écrivez.'}
            </Question>
            <Field id="first" label="Prénom" problem={at('first')}>
              <Input
                id="first"
                value={first}
                onChange={(e) => setFirst(e.target.value)}
                maxLength={49}
                autoComplete="given-name"
                autoFocus
                className={bigInput}
                aria-invalid={Boolean(at('first'))}
                aria-describedby="first-note"
              />
            </Field>
            <Field id="last" label="Nom de famille" problem={at('last')}>
              <Input
                id="last"
                value={last}
                onChange={(e) => setLast(e.target.value)}
                maxLength={49}
                autoComplete="family-name"
                className={bigInput}
                aria-invalid={Boolean(at('last'))}
                aria-describedby="last-note"
              />
            </Field>
            <NextButton>Continuer</NextButton>
          </>
        )}

        {step === 'mot-de-passe' && (
          <>
            <Question title="Choisissez un mot de passe">Il protège vos achats, vos messages et votre argent.</Question>
            <Field id="password" label="Mot de passe" problem={at('password')}>
              <div className="relative">
                <Input
                  id="password"
                  type={shown ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    if (problem?.at === 'password') setProblem(null)
                  }}
                  maxLength={128}
                  placeholder="8 caractères au moins"
                  autoComplete="new-password"
                  autoFocus
                  className={`${bigInput} pr-14`}
                  aria-invalid={Boolean(at('password'))}
                  aria-describedby="password-note password-strength"
                />
                <button
                  type="button"
                  onClick={() => setShown(!shown)}
                  aria-label={shown ? 'Cacher le mot de passe' : 'Voir le mot de passe'}
                  className="absolute top-0 right-0 inline-flex size-12 items-center justify-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {shown ? <EyeOff className="size-5" aria-hidden="true" /> : <Eye className="size-5" aria-hidden="true" />}
                </button>
              </div>
              <div className="flex items-center gap-3 pt-1">
                <div className="h-0.5 flex-1 bg-border">
                  <div
                    className={`h-full transition-[width] duration-300 motion-reduce:transition-none ${strength.enough ? 'bg-accent' : 'bg-foreground/50'}`}
                    style={{ width: `${strength.part * 100}%` }}
                  />
                </div>
                <p id="password-strength" aria-live="polite" className="min-h-5 w-32 text-sm text-muted-foreground">
                  {strength.label}
                </p>
              </div>
            </Field>
            <div className="flex items-start gap-3">
              <Checkbox
                id="terms"
                checked={agreed}
                onCheckedChange={(on) => {
                  setAgreed(on === true)
                  if (problem?.at === 'terms') setProblem(null)
                }}
                className="mt-0.5 size-5"
                aria-invalid={Boolean(at('terms'))}
              />
              <label htmlFor="terms" className="text-sm leading-relaxed">
                J&apos;accepte les{' '}
                <Link href="/conditions" target="_blank" className="font-medium underline underline-offset-4">
                  conditions d&apos;utilisation
                </Link>{' '}
                et la{' '}
                <Link href="/confidentialite" target="_blank" className="font-medium underline underline-offset-4">
                  politique de confidentialité
                </Link>
                .
              </label>
            </div>
            <NextButton busy={busy} problem={at('terms') ?? at('form')}>
              Créer mon compte
            </NextButton>
          </>
        )}
      </form>
    </Steps>
  )
}

function Welcome({ name, professional, next }: { name: string; professional: boolean; next: string | null }) {
  const wanted = next ? safeInternalPath(next, '') : ''
  const sell = wanted.startsWith(SELLER_PAGE) ? wanted : SELLER_PAGE
  const [main, second] = professional
    ? [{ href: sell, label: 'Ouvrir mon dossier vendeur' }, { href: wanted && wanted !== sell ? wanted : '/catalogue', label: 'Plus tard' }]
    : [{ href: wanted || '/catalogue', label: wanted ? 'Continuer' : 'Voir les annonces' }, { href: SELLER_PAGE, label: 'Vendre un article' }]
  return (
    <div className="container-page py-14 md:py-24">
      <div className="mx-auto max-w-xl animate-in fade-in slide-in-from-bottom-3 duration-500 motion-reduce:animate-none">
        <BrandMark />
        <div className="mt-10">
          <Question title={`Bienvenue, ${name}`}>
            {professional
              ? "Votre compte est ouvert. Il reste à faire vérifier votre activité : gardez votre pièce d'identité à portée de main."
              : 'Votre compte est ouvert. Vos favoris et vos messages vous suivent maintenant sur tous vos appareils.'}
          </Question>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button asChild className="h-12 bg-accent px-8 text-[0.9375rem] font-semibold text-accent-foreground hover:bg-accent/90">
            <Link href={main.href}>{main.label}</Link>
          </Button>
          <Button asChild variant="outline" className="h-12 px-8 text-[0.9375rem]">
            <Link href={second.href}>{second.label}</Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
