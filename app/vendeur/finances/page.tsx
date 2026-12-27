'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Wallet,
  Lock,
  Clock,
  Send,
  Loader2,
} from '@/components/icons'
import { toast } from 'sonner'
import { useAuth } from '@/stores/auth'
import { createIdempotencyKey, V2ApiError, v2Wallet } from '@/lib/v2/client'
import {
  formatMinor,
  isZeroDecimalCurrency,
  parseMajorToMinor,
  SUPPORTED_CURRENCIES,
} from '@/lib/v2/money'
import type { CurrencyCode, LedgerEntry, Payout, WalletBalance } from '@/lib/v2/types'
import {
  EmptyState,
  LoadingRows,
  PageHeader,
  StatCard,
  StatusBadge,
  formatCurrency,
  formatDate,
  getErrorMessage,
} from '@/components/merchant/merchant-kit'
import { cn } from '@/lib/utils'
import { LEDGER_LABELS, PAYOUT_METHOD_LABELS } from '@/components/shop/v2-labels'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select as UiSelect,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

/** Accounts that can receive each currency, the most common one first. */
const PAYOUT_METHODS: Record<CurrencyCode, string[]> = {
  XAF: ['airtel_money', 'moov_money', 'bank_transfer'],
  XOF: ['moov_money', 'bank_transfer'],
  EUR: ['sepa'],
  CAD: ['interac', 'bank_transfer'],
  USD: ['bank_transfer'],
}

const DESTINATION_FIELDS: Record<string, { label: string; placeholder: string }> = {
  airtel_money: { label: 'Numéro Airtel Money', placeholder: '+235 66 00 00 00' },
  moov_money: { label: 'Numéro Moov Money', placeholder: '+235 90 00 00 00' },
  bank_transfer: { label: 'Banque et numéro de compte', placeholder: 'Nom de la banque, numéro complet' },
  sepa: { label: 'IBAN', placeholder: 'FR76 3000 4000 0312 3456 7890 143' },
  interac: { label: 'Adresse e-mail Interac', placeholder: 'vous@exemple.com' },
}

export default function MerchantFinancesPage() {
  const authStatus = useAuth((s) => s.status)

  const [loading, setLoading] = useState(true)
  const [balances, setBalances] = useState<WalletBalance[]>([])
  const [entries, setEntries] = useState<LedgerEntry[]>([])
  const [payouts, setPayouts] = useState<Payout[]>([])
  const [entryCurrencyFilter, setEntryCurrencyFilter] = useState<string>('ALL')

  // Payout form state + idempotency key pinned until fields change or request succeeds
  const [payoutCurrency, setPayoutCurrency] = useState<CurrencyCode>('XAF')
  const [amountInput, setAmountInput] = useState('')
  const [destinationType, setDestinationType] = useState('airtel_money')
  const [destination, setDestination] = useState('')
  const idempotencyKeyRef = useRef<string | null>(null)
  const [submittingPayout, setSubmittingPayout] = useState(false)

  const refreshAll = useCallback(async (currFilter: string) => {
    setLoading(true)
    const [balRes, entRes, payRes] = await Promise.allSettled([
      v2Wallet.balances(),
      v2Wallet.entries({
        currency: currFilter !== 'ALL' ? (currFilter as CurrencyCode) : undefined,
        limit: 50,
      }),
      v2Wallet.listPayouts({ limit: 50 }),
    ])
    if (balRes.status === 'fulfilled') setBalances(balRes.value.balances ?? [])
    if (entRes.status === 'fulfilled') setEntries(entRes.value.entries ?? [])
    if (payRes.status === 'fulfilled') setPayouts(payRes.value.payouts ?? [])
    if (balRes.status === 'rejected') {
      toast.error(getErrorMessage(balRes.reason, 'Impossible de charger les soldes.'))
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    if (authStatus !== 'authenticated') return
    let active = true

    Promise.allSettled([
      v2Wallet.balances(),
      v2Wallet.entries({
        currency: entryCurrencyFilter !== 'ALL' ? (entryCurrencyFilter as CurrencyCode) : undefined,
        limit: 50,
      }),
      v2Wallet.listPayouts({ limit: 50 }),
    ])
      .then(([balRes, entRes, payRes]) => {
        if (!active) return
        if (balRes.status === 'fulfilled') setBalances(balRes.value.balances ?? [])
        if (entRes.status === 'fulfilled') setEntries(entRes.value.entries ?? [])
        if (payRes.status === 'fulfilled') setPayouts(payRes.value.payouts ?? [])
        if (balRes.status === 'rejected') {
          toast.error(getErrorMessage(balRes.reason, 'Impossible de charger le portefeuille.'))
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [authStatus, entryCurrencyFilter])

  const resetIdempotency = () => {
    idempotencyKeyRef.current = null
  }

  const selectedBalance = balances.find((b) => b.currency === payoutCurrency)

  const handleRequestPayout = async (e: React.FormEvent) => {
    e.preventDefault()

    if (/[*•]/.test(destination)) {
      toast.error('Écrivez le numéro complet : nous envoyons l\'argent sur ce compte.')
      return
    }
    if (destinationType.endsWith('_money') && destination.replace(/\D/g, '').length < 8) {
      toast.error('Ce numéro de téléphone est incomplet.')
      return
    }

    let amountMinor: number
    try {
      amountMinor = parseMajorToMinor(amountInput, payoutCurrency)
      if (amountMinor <= 0) {
        toast.error('Le montant du retrait doit être supérieur à 0.')
        return
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Montant invalide.')
      return
    }

    if (selectedBalance && amountMinor > selectedBalance.available_minor) {
      toast.error(
        `Solde insuffisant. Disponible: ${formatMinor(selectedBalance.available_minor, payoutCurrency)}.`,
      )
      return
    }

    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = createIdempotencyKey()
    }
    const requestKey = idempotencyKeyRef.current

    setSubmittingPayout(true)
    try {
      await v2Wallet.createPayout(
        {
          currency: payoutCurrency,
          amount_minor: amountMinor,
          destination_type: destinationType,
          destination_masked: destination.trim(),
        },
        requestKey,
      )
      toast.success('Demande envoyée. Vous serez prévenu dès que l\'argent sera parti.')
      setAmountInput('')
      setDestination('')
      idempotencyKeyRef.current = null
      await refreshAll(entryCurrencyFilter)
    } catch (err) {
      // That request is over: under its key, the same answer would come back.
      if (err instanceof V2ApiError && /payout provider failed|payout was already asked/.test(err.problem.detail ?? '')) {
        resetIdempotency()
        await refreshAll(entryCurrencyFilter)
      }
      toast.error(getErrorMessage(err, 'Impossible de soumettre la demande de retrait.'))
    } finally {
      setSubmittingPayout(false)
    }
  }

  let amountPreview: string | null = null
  let amountError: string | null = null
  if (amountInput.trim()) {
    try {
      amountPreview = formatMinor(parseMajorToMinor(amountInput, payoutCurrency), payoutCurrency)
    } catch (err) {
      amountError = err instanceof Error ? err.message : 'Montant invalide'
    }
  }

  const zeroDecimal = isZeroDecimalCurrency(payoutCurrency)
  const destinationField = DESTINATION_FIELDS[destinationType]

  return (
    <div className="space-y-8">
      <PageHeader
        title="Portefeuille et versements"
        subtitle="Votre argent disponible, vos ventes en attente et vos retraits."
        action={
          <Button
            variant="outline"
            size="sm"
            onClick={() => refreshAll(entryCurrencyFilter)}
            disabled={loading}
          >
            Actualiser
          </Button>
        }
      />

      {loading ? (
        <LoadingRows count={4} />
      ) : (
        <>
          {/* Multi-currency Balances */}
          <div className="space-y-4">
            {balances.length === 0 ? (
              <div className="grid gap-4 sm:grid-cols-3">
                <StatCard
                  label="Solde disponible (XAF)"
                  value={formatMinor(0, 'XAF')}
                  hint="Prêt pour retrait"
                  icon={<Wallet className="h-5 w-5" />}
                />
                <StatCard
                  label="En attente (FCFA)"
                  value={formatMinor(0, 'XAF')}
                  hint="Commandes en cours de livraison"
                  icon={<Lock className="h-5 w-5" />}
                />
                <StatCard
                  label="Retraits en cours (XAF)"
                  value={formatMinor(0, 'XAF')}
                  hint="En attente de validation"
                  icon={<Clock className="h-5 w-5" />}
                />
              </div>
            ) : (
              balances.map((b) => (
                <div key={b.currency} className="space-y-2">
                  <h2 className="font-display text-sm font-bold uppercase tracking-wider text-muted-foreground">
                    Portefeuille {b.currency}
                  </h2>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <StatCard
                      label={`Disponible (${b.currency})`}
                      value={formatCurrency(b.available_minor, b.currency)}
                      hint="Retirable immédiatement"
                      icon={<Wallet className="h-5 w-5" />}
                    />
                    <StatCard
                      label={`En attente (${b.currency})`}
                      value={formatCurrency(b.held_in_escrow_minor, b.currency)}
                      hint="Libéré après livraison confirmée"
                      icon={<Lock className="h-5 w-5" />}
                    />
                    <StatCard
                      label={`Retraits en attente (${b.currency})`}
                      value={formatCurrency(b.pending_payouts_minor, b.currency)}
                      hint="En cours de traitement"
                      icon={<Clock className="h-5 w-5" />}
                    />
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="rounded-xl border border-border bg-card p-6 shadow-soft">
            <div className="mb-4">
              <h2 className="font-display text-base font-bold text-foreground">Demander un retrait</h2>
              <p className="text-xs text-muted-foreground">
                Notre équipe envoie l&apos;argent sur le compte indiqué, puis vous prévient.
              </p>
            </div>

            <form onSubmit={handleRequestPayout} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <Label>Devise *</Label>
                <UiSelect
                  value={payoutCurrency}
                  onValueChange={(v) => {
                    const currency = v as CurrencyCode
                    setPayoutCurrency(currency)
                    if (!PAYOUT_METHODS[currency].includes(destinationType)) {
                      setDestinationType(PAYOUT_METHODS[currency][0])
                      setDestination('')
                    }
                    resetIdempotency()
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SUPPORTED_CURRENCIES.map((cur) => (
                      <SelectItem key={cur} value={cur}>
                        {cur}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </UiSelect>
                {selectedBalance && (
                  <p className="text-[11px] text-muted-foreground tabular-nums">
                    Disponible: {formatMinor(selectedBalance.available_minor, payoutCurrency)}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="payout-amount">Montant ({payoutCurrency}) *</Label>
                <Input
                  id="payout-amount"
                  value={amountInput}
                  onChange={(e) => {
                    setAmountInput(e.target.value)
                    resetIdempotency()
                  }}
                  inputMode={zeroDecimal ? 'numeric' : 'decimal'}
                  placeholder={zeroDecimal ? 'Ex : 15000' : 'Ex : 50.00'}
                  required
                />
                {amountError ? (
                  <p className="text-[11px] text-destructive">{amountError}</p>
                ) : amountPreview ? (
                  <p className="text-[11px] font-medium text-accent tabular-nums">{amountPreview}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="payout-method">Recevoir par *</Label>
                <UiSelect
                  value={destinationType}
                  onValueChange={(v) => {
                    setDestinationType(v)
                    setDestination('')
                    resetIdempotency()
                  }}
                >
                  <SelectTrigger id="payout-method" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PAYOUT_METHODS[payoutCurrency].map((method) => (
                      <SelectItem key={method} value={method}>
                        {PAYOUT_METHOD_LABELS[method]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </UiSelect>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="payout-dest">{destinationField.label} *</Label>
                <Input
                  id="payout-dest"
                  type={destinationType.endsWith('_money') ? 'tel' : 'text'}
                  value={destination}
                  maxLength={128}
                  onChange={(e) => {
                    setDestination(e.target.value)
                    resetIdempotency()
                  }}
                  placeholder={destinationField.placeholder}
                  required
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-4">
                <Button type="submit" disabled={submittingPayout} className="w-full gap-2 sm:w-auto">
                  {submittingPayout ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  Demander le retrait
                </Button>
              </div>
            </form>
          </div>

          {/* Ledger Entries Table */}
          <div className="overflow-hidden rounded-xl border border-border bg-card shadow-soft">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-5">
              <div>
                <h2 className="font-display text-base font-bold text-foreground">
                  Mouvements
                </h2>
                <p className="text-xs text-muted-foreground">
                  Tout ce qui est entré et sorti de votre portefeuille.
                </p>
              </div>
              <UiSelect
                value={entryCurrencyFilter}
                onValueChange={(v) => {
                  setLoading(true)
                  setEntryCurrencyFilter(v)
                }}
              >
                <SelectTrigger className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Toutes devises</SelectItem>
                  {SUPPORTED_CURRENCIES.map((cur) => (
                    <SelectItem key={cur} value={cur}>
                      {cur}
                    </SelectItem>
                  ))}
                </SelectContent>
              </UiSelect>
            </div>

            {entries.length === 0 ? (
              <div className="p-8">
                <EmptyState
                  title="Aucun mouvement"
                  message="Vos ventes payées et vos retraits apparaîtront ici."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-secondary/40 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="px-5 py-3">Date</th>
                      <th className="px-5 py-3">Type</th>
                      <th className="px-5 py-3 text-right">Montant</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {entries.map((entry) => {
                      const isCredit = entry.direction === 'CREDIT'
                      return (
                        <tr key={entry.id} className="hover:bg-secondary/20">
                          <td className="px-5 py-3 text-xs text-muted-foreground">
                            {formatDate(entry.created_at)}
                          </td>
                          <td className="px-5 py-3">
                            <p className="text-xs font-medium text-foreground">
                              {LEDGER_LABELS[entry.reference_type] ?? entry.reference_type}
                            </p>
                          </td>
                          <td
                            className={`px-5 py-3 text-right font-semibold whitespace-nowrap tabular-nums ${
                              isCredit
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : 'text-foreground'
                            }`}
                          >
                            {isCredit ? '+' : '-'}
                            {formatCurrency(entry.amount_minor, entry.currency)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Payout History Table */}
          <div className="overflow-hidden rounded-xl border border-border bg-card shadow-soft">
            <div className="border-b border-border p-5">
              <h2 className="font-display text-base font-bold text-foreground">
                Vos retraits
              </h2>
              <p className="text-xs text-muted-foreground">
                Demandes envoyées, payées ou refusées.
              </p>
            </div>

            {payouts.length === 0 ? (
              <div className="p-8">
                <EmptyState
                  title="Aucun retrait demandé"
                  message="Utilisez le formulaire ci-dessus dès que vous disposez d'un solde disponible."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="block w-full text-left text-sm md:table md:min-w-[640px]">
                  <thead className="hidden border-b border-border bg-secondary/40 text-xs font-semibold uppercase tracking-wider text-muted-foreground md:table-header-group">
                    <tr>
                      <th className="px-5 py-3">Date</th>
                      <th className="px-5 py-3">Destination</th>
                      <th className="px-5 py-3">Montant</th>
                      <th className="px-5 py-3">Statut</th>
                      <th className="px-5 py-3">Référence</th>
                    </tr>
                  </thead>
                  <tbody className="block divide-y divide-border md:table-row-group">
                    {payouts.map((p) => (
                      <tr
                        key={p.id}
                        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 px-4 py-3.5 transition-colors hover:bg-secondary/20 md:table-row"
                      >
                        <td className="order-3 text-xs text-muted-foreground md:px-5 md:py-3">
                          {formatDate(p.created_at)}
                        </td>
                        <td className="order-1 min-w-0 md:px-5 md:py-3">
                          <p className="font-mono text-xs font-medium text-foreground">
                            {p.destination_masked}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {PAYOUT_METHOD_LABELS[p.destination_type] ?? p.destination_type}
                          </p>
                        </td>
                        <td className="order-2 text-right font-semibold whitespace-nowrap text-foreground tabular-nums md:px-5 md:py-3 md:text-left">
                          {formatCurrency(p.amount_minor, p.currency)}
                        </td>
                        <td className="order-4 text-right md:px-5 md:py-3 md:text-left">
                          <StatusBadge status={p.status} />
                        </td>
                        <td
                          className={cn(
                            'order-5 col-span-2 font-mono text-xs break-all text-muted-foreground md:table-cell md:px-5 md:py-3',
                            !(p.status === 'paid' && p.provider_ref) && 'hidden',
                          )}
                        >
                          {(p.status === 'paid' && p.provider_ref) || '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
