'use client'

import { Suspense, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Loader2, Mail, Phone } from '@/components/icons'
import { toast } from 'sonner'
import { useAuth } from '@/stores/auth'
import { safeInternalPath } from '@/components/shop/v2-labels'
import { useCodeChannels } from '@/lib/v2/use-code-channels'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

function RegisterInner() {
  const searchParams = useSearchParams()
  const nextRaw = searchParams.get('next') || searchParams.get('redirect')

  const registerUser = useAuth((s) => s.register)
  const sendOtp = useAuth((s) => s.sendOtp)
  const verifyOtp = useAuth((s) => s.verifyOtp)

  const destinationAfter = safeInternalPath(nextRaw, '/compte')

  // Password registration state
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [regLoading, setRegLoading] = useState(false)
  const [regError, setRegError] = useState<string | null>(null)

  // OTP registration state
  const channels = useCodeChannels()
  const [otpChannel, setOtpChannel] = useState<'email' | 'phone'>('email')
  const codeChannel = channels.includes(otpChannel) ? otpChannel : (channels[0] ?? 'email')
  const [otpStep, setOtpStep] = useState<'info' | 'code'>('info')
  const [otpName, setOtpName] = useState('')
  const [otpDestination, setOtpDestination] = useState('')
  const [challengeId, setChallengeId] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [otpLoading, setOtpLoading] = useState(false)
  const [otpError, setOtpError] = useState<string | null>(null)

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault()
    if (!displayName.trim() || (!email.trim() && !phone.trim()) || !password) {
      setRegError('Renseignez un nom, un e-mail ou téléphone et un mot de passe.')
      return
    }
    setRegLoading(true)
    setRegError(null)
    const res = await registerUser({
      display_name: displayName.trim(),
      email: email.trim() || undefined,
      phone: phone.trim() || undefined,
      password,
      device_label: 'Web',
    })
    setRegLoading(false)
    if (res.success) {
      toast.success('Compte créé avec succès')
      window.location.assign(destinationAfter)
    } else {
      setRegError(res.error || 'Inscription impossible.')
    }
  }

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault()
    if (!otpName.trim() || !otpDestination.trim()) return
    setOtpLoading(true)
    setOtpError(null)
    const res = await sendOtp({
      channel: codeChannel,
      destination: otpDestination.trim(),
      purpose: 'login',
    })
    setOtpLoading(false)
    if (res.success && res.data) {
      setChallengeId(res.data.challenge_id)
      setOtpStep('code')
      toast.success('Code envoyé', {
        description: `Vérifiez ${res.data.destination_masked || otpDestination.trim()}.`,
      })
    } else {
      setOtpError(res.error || "Impossible d'envoyer le code.")
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault()
    if (!otpCode.trim()) return
    setOtpLoading(true)
    setOtpError(null)
    const res = await verifyOtp({
      channel: codeChannel,
      destination: otpDestination.trim(),
      purpose: 'login',
      challenge_id: challengeId,
      code: otpCode.trim(),
      display_name: otpName.trim(),
      device_label: 'Web',
    })
    setOtpLoading(false)
    if (res.success) {
      toast.success('Compte créé')
      window.location.assign(destinationAfter)
    } else {
      setOtpError(res.error || 'Code invalide.')
    }
  }

  return (
    <div className="container-page flex min-h-[70vh] items-center justify-center py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <h1 className="text-2xl font-semibold tracking-[-0.02em]">Créer un compte</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Achetez et vendez librement sur Dounia Market.
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 shadow-soft">
          <Tabs defaultValue="password">
            {channels.length > 0 && (
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="password">Mot de passe</TabsTrigger>
                <TabsTrigger value="otp">Code par e-mail</TabsTrigger>
              </TabsList>
            )}

            <TabsContent value="password" className={channels.length > 0 ? 'mt-6' : 'mt-0'}>
              <form onSubmit={handleRegister} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="reg-name">Nom complet</Label>
                  <Input
                    id="reg-name"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Ex: Moussa Mahamat"
                    autoComplete="name"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="reg-email">Adresse e-mail</Label>
                  <Input
                    id="reg-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="vous@exemple.com"
                    autoComplete="email"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="reg-phone">Téléphone (optionnel si e-mail fourni)</Label>
                  <Input
                    id="reg-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="66 00 00 00"
                    autoComplete="tel"
                    aria-describedby="reg-phone-help"
                  />
                  <p id="reg-phone-help" className="text-xs text-muted-foreground">
                    Hors du Tchad, commencez par l'indicatif du pays, par exemple +237.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="reg-password">Mot de passe</Label>
                  <Input
                    id="reg-password"
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="8 caractères minimum"
                    autoComplete="new-password"
                  />
                </div>
                {regError && <p className="text-sm font-medium text-destructive">{regError}</p>}
                <Button
                  type="submit"
                  className="w-full bg-accent font-semibold text-accent-foreground hover:bg-accent/90"
                  disabled={regLoading}
                >
                  {regLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Création en cours
                    </>
                  ) : (
                    'Créer mon compte'
                  )}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="otp" className="mt-6">
              {otpStep === 'info' ? (
                <form onSubmit={handleSendOtp} className="space-y-4">
                  {channels.length > 1 && (
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant={codeChannel === 'email' ? 'default' : 'outline'}
                        onClick={() => {
                          setOtpChannel('email')
                          setOtpDestination('')
                        }}
                      >
                        <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                        E-mail
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={codeChannel === 'phone' ? 'default' : 'outline'}
                        onClick={() => {
                          setOtpChannel('phone')
                          setOtpDestination('')
                        }}
                      >
                        <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                        SMS
                      </Button>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <Label htmlFor="otp-reg-name">Nom complet</Label>
                    <Input
                      id="otp-reg-name"
                      required
                      value={otpName}
                      onChange={(e) => setOtpName(e.target.value)}
                      placeholder="Ex: Halime Saleh"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="otp-reg-dest">
                      {codeChannel === 'email' ? 'Adresse e-mail' : 'Numéro de téléphone'}
                    </Label>
                    <Input
                      id="otp-reg-dest"
                      type={codeChannel === 'email' ? 'email' : 'tel'}
                      required
                      value={otpDestination}
                      onChange={(e) => setOtpDestination(e.target.value)}
                      placeholder={
                        codeChannel === 'email' ? 'vous@exemple.com' : '+235 66 00 00 00'
                      }
                    />
                  </div>
                  {otpError && <p className="text-sm font-medium text-destructive">{otpError}</p>}
                  <Button
                    type="submit"
                    className="w-full bg-accent font-semibold text-accent-foreground hover:bg-accent/90"
                    disabled={otpLoading}
                  >
                    {otpLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Envoi
                      </>
                    ) : (
                      'Recevoir un code'
                    )}
                  </Button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  <button
                    type="button"
                    onClick={() => {
                      setOtpStep('info')
                      setOtpError(null)
                    }}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
                  >
                    <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    Modifier mes informations
                  </button>
                  <div className="space-y-1.5">
                    <Label htmlFor="otp-reg-code">Code à 6 chiffres</Label>
                    <Input
                      id="otp-reg-code"
                      inputMode="numeric"
                      required
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="123456"
                      autoComplete="one-time-code"
                      className="font-mono tracking-widest"
                    />
                    <p className="text-xs text-muted-foreground">Envoyé à {otpDestination}.</p>
                  </div>
                  {otpError && <p className="text-sm font-medium text-destructive">{otpError}</p>}
                  <Button
                    type="submit"
                    className="w-full bg-accent font-semibold text-accent-foreground hover:bg-accent/90"
                    disabled={otpLoading}
                  >
                    {otpLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Vérification
                      </>
                    ) : (
                      'Valider mon compte'
                    )}
                  </Button>
                </form>
              )}
            </TabsContent>
          </Tabs>
        </div>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          Déjà inscrit ?{' '}
          <Link
            href={
              nextRaw
                ? `/auth/login?next=${encodeURIComponent(destinationAfter)}`
                : '/auth/login'
            }
            className="font-semibold text-accent hover:underline"
          >
            Se connecter
          </Link>
        </p>
      </div>
    </div>
  )
}

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <RegisterInner />
    </Suspense>
  )
}
