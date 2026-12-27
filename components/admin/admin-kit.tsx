import React from 'react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { V2ApiError } from '@/lib/v2/client'
import { formatMinorOrDash, isSupportedCurrency } from '@/lib/v2/money'
import type { CurrencyCode } from '@/lib/v2/types'

export function formatMoney(
  amountMinor: number | null | undefined,
  currency: CurrencyCode | string = 'XAF',
): string {
  const code: CurrencyCode = isSupportedCurrency(currency) ? currency : 'XAF'
  return formatMinorOrDash(amountMinor, code)
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '-'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatShortDate(value: string | null | undefined): string {
  if (!value) return '-'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export function getInitials(displayName?: string | null, fallback = 'A'): string {
  const cleaned = (displayName || '').trim()
  if (!cleaned) return fallback
  const parts = cleaned.split(/\s+/).filter(Boolean)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase() || fallback
}

const AUDIT_ACTION_LABELS: Record<string, string> = {
  'delivery.claimed': 'Livraison acceptée par un livreur',
  'delivery.pin_entered': 'Code de remise saisi par le livreur',
  'delivery.withdrawn': 'Livraison reprise par le vendeur',
  'dispute.resolved': 'Litige tranché',
  'escrow.dispute_opened': 'Litige ouvert',
  'listing.moderated': 'Annonce contrôlée',
  'order.payment_confirmed': 'Paiement confirmé',
  'payment.received_for_closed_order': 'Argent reçu pour une commande annulée',
  'payment.refund_unmatched': 'Remboursement sans commande correspondante',
  'payment.refunded_after_release': 'Remboursé par le prestataire après versement au vendeur',
  'support.closed': 'Message marqué comme traité',
  'support.reopened': 'Message remis à traiter',
  'payment.refund_overlap': "Paiement rendu en entier par le prestataire, dont une part déjà envoyée à la main : à vérifier",
  'payout.confirmed': 'Retrait versé',
  'payout.rejected': 'Retrait refusé',
  'refund.announced': 'Remboursement confirmé par le prestataire',
  'refund.sent': 'Remboursement envoyé',
  'report.triaged': 'Signalement traité',
  'return.accepted': 'Retour accepté',
  'return.cancelled': 'Retour annulé',
  'return.refunded': 'Retour remboursé',
  'return.refused': 'Retour refusé',
  'seller.tier_reviewed': 'Demande de vérification traitée',
  'seller.upgrade_requested': 'Vérification demandée',
  'seller.badge_removed': 'Badge retiré à un vendeur',
  'seller_file.approved': 'Dossier vendeur accepté',
  'seller_file.changes_requested': 'Corrections demandées au vendeur',
  'seller_file.paper_read': "Document d'un vendeur ouvert",
  'seller_file.read': 'Dossier vendeur ouvert',
  'seller_file.rejected': 'Dossier vendeur refusé',
  'seller_file.taken': 'Dossier vendeur pris en charge',
  'suborder.cancelled_by_seller': 'Vente annulée par le vendeur',
  'user.roles_updated': 'Rôles modifiés',
  'user.status_updated': 'Compte suspendu ou réactivé',
}

export function getAuditActionLabel(action: string): string {
  return AUDIT_ACTION_LABELS[action] ?? action
}

const ROLE_LABELS: Record<string, string> = {
  courier: 'Livreur',
  super_admin: 'Direction',
  admin: 'Admin',
  seller: 'Vendeur',
  buyer: 'Acheteur',
}

const RESOURCE_LABELS: Record<string, string> = {
  escrow_hold: 'Vente',
  listing: 'Annonce',
  message: 'Message',
  order: 'Commande',
  payout: 'Retrait',
  question: 'Question',
  refund: 'Remboursement',
  report: 'Signalement',
  return: 'Retour',
  seller_file: 'Dossier vendeur',
  seller_profile: 'Vendeur',
  suborder: 'Vente',
  user: 'Compte',
  support_message: 'Message',
}

/** Who did it: a role, or the site itself. */
export function getActorLabel(role?: string | null): string {
  return role ? (ROLE_LABELS[role] ?? role) : 'Automatique'
}

export function getResourceLabel(type?: string | null): string {
  return type ? (RESOURCE_LABELS[type] ?? type) : '-'
}

export function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof V2ApiError) return err.message || fallback
  if (err instanceof Error && err.message) return err.message
  return fallback
}

export function shortId(id?: string | null, len = 8): string {
  if (!id) return '-'
  if (id.length <= len + 2) return id
  return `${id.slice(0, len)}...`
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string
  subtitle?: string
  action?: React.ReactNode
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-border/70 pb-5">
      <div className="min-w-0">
        <h1 className="font-sans text-2xl font-semibold tracking-[-0.025em] text-foreground sm:text-[28px]">
          {title}
        </h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
    </div>
  )
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  href,
  tone = 'default',
}: {
  label: string
  value: React.ReactNode
  hint?: string
  icon?: React.ReactNode
  href?: string
  tone?: 'default' | 'warn' | 'danger'
}) {
  const iconTone =
    tone === 'danger'
      ? 'text-rose-700 dark:text-rose-400'
      : tone === 'warn'
        ? 'text-amber-700 dark:text-amber-400'
        : 'text-muted-foreground'

  const inner = (
    <div
      className={cn(
        'h-full rounded-2xl bg-[#F6F7F5] p-5 transition-colors dark:bg-secondary/60',
        href && 'hover:bg-[#EEF0EC] dark:hover:bg-secondary',
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] font-medium text-muted-foreground">{label}</p>
        {icon && <span className={cn('shrink-0', iconTone)}>{icon}</span>}
      </div>
      <p className="mt-3 font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
  return href ? (
    <Link href={href} className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-2xl">
      {inner}
    </Link>
  ) : (
    inner
  )
}

const STATUS_STYLES: Record<string, string> = {
  active: 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-500/20',
  approved: 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-500/20',
  verified: 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-500/20',
  paid: 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-500/20',
  paid_out: 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-500/20',
  delivered: 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-500/20',
  completed: 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-500/20',
  resolved: 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-500/20',
  released: 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-500/20',
  buyer_confirmed: 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-500/20',
  auto_released: 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-500/20',
  releasable: 'bg-teal-500/10 text-teal-800 dark:text-teal-300 border-teal-500/20',
  fulfilled: 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-500/20',
  settled: 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-500/20',
  open: 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/20',
  requested: 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/20',
  pending: 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/20',
  pending_payment: 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/20',
  pending_capture: 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/20',
  pending_provider: 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/20',
  initiated: 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/20',
  reviewing: 'bg-sky-500/10 text-sky-800 dark:text-sky-300 border-sky-500/20',
  confirmed: 'bg-sky-500/10 text-sky-800 dark:text-sky-300 border-sky-500/20',
  preparing: 'bg-sky-500/10 text-sky-800 dark:text-sky-300 border-sky-500/20',
  processing: 'bg-sky-500/10 text-sky-800 dark:text-sky-300 border-sky-500/20',
  ready_for_pickup: 'bg-cyan-500/10 text-cyan-800 dark:text-cyan-300 border-cyan-500/20',
  shipped: 'bg-teal-500/10 text-teal-800 dark:text-teal-300 border-teal-500/20',
  held: 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/20',
  suspended: 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/20',
  paused: 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20',
  draft: 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20',
  dismissed: 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20',
  unverified: 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20',
  sold: 'bg-zinc-500/10 text-zinc-700 dark:text-zinc-300 border-zinc-500/20',
  banned: 'bg-rose-500/10 text-rose-800 dark:text-rose-300 border-rose-500/20',
  deleted: 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20',
  rejected: 'bg-rose-500/10 text-rose-800 dark:text-rose-300 border-rose-500/20',
  removed: 'bg-rose-500/10 text-rose-800 dark:text-rose-300 border-rose-500/20',
  disputed: 'bg-rose-500/10 text-rose-800 dark:text-rose-300 border-rose-500/20',
  frozen_dispute: 'bg-rose-500/10 text-rose-800 dark:text-rose-300 border-rose-500/20',
  cancelled: 'bg-rose-500/10 text-rose-800 dark:text-rose-300 border-rose-500/20',
  failed: 'bg-rose-500/10 text-rose-800 dark:text-rose-300 border-rose-500/20',
  refunded: 'bg-orange-500/10 text-orange-800 dark:text-orange-300 border-orange-500/20',
}

const STATUS_LABELS: Record<string, string> = {
  active: 'Actif',
  approved: 'Approuvée',
  verified: 'Vérifié',
  paid: 'Payé',
  paid_out: 'Versé',
  delivered: 'Livrée',
  completed: 'Terminée',
  resolved: 'Résolu',
  released: 'Libéré',
  buyer_confirmed: 'Confirmé acheteur',
  auto_released: 'Libéré auto',
  releasable: 'Libérable',
  fulfilled: 'Expédiée',
  settled: 'Réglé',
  open: 'Ouvert',
  requested: 'Demandé',
  pending: 'En attente',
  pending_payment: 'Paiement attendu',
  pending_capture: 'Capture attendue',
  pending_provider: 'En attente opérateur',
  initiated: 'Initié',
  reviewing: 'En cours',
  confirmed: 'Confirmée, à encaisser',
  preparing: 'En préparation',
  processing: 'Traitement',
  ready_for_pickup: 'Prête au retrait',
  shipped: 'Expédiée',
  held: 'Argent bloqué',
  suspended: 'Suspendu',
  paused: 'En pause',
  draft: 'Brouillon',
  dismissed: 'Classé sans suite',
  unverified: 'Non vérifié',
  sold: 'Vendue',
  banned: 'Banni',
  deleted: 'Supprimé',
  rejected: 'Rejeté',
  removed: 'Retirée',
  disputed: 'Litige',
  frozen_dispute: 'Litige gelé',
  cancelled: 'Annulée',
  failed: 'Échec',
  refunded: 'Remboursée',
}

export function StatusBadge({ status, label }: { status?: string | null; label?: string }) {
  const key = String(status || '').toLowerCase()
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap',
        STATUS_STYLES[key] || 'border-border bg-secondary text-secondary-foreground',
      )}
    >
      {label || STATUS_LABELS[key] || status || '-'}
    </span>
  )
}

export function RoleBadge({ role }: { role: string }) {
  const styles: Record<string, string> = {
    super_admin: 'border-[#C9872B]/30 bg-[#C9872B]/10 text-[#96611A] dark:text-[#E5B05C]',
    admin: 'border-accent/25 bg-accent/10 text-accent',
    seller: 'border-sky-500/20 bg-sky-500/10 text-sky-800 dark:text-sky-300',
  }
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide',
        styles[role] ?? 'border-border bg-secondary text-secondary-foreground',
      )}
    >
      {getActorLabel(role)}
    </span>
  )
}

export function LoadingRows({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-2.5">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-12 w-full animate-pulse rounded-xl bg-[#F6F7F5] dark:bg-secondary/60" />
      ))}
    </div>
  )
}

export function EmptyState({
  title,
  hint,
  action,
}: {
  title: string
  hint?: string
  action?: React.ReactNode
}) {
  return (
    <div className="rounded-2xl bg-[#F6F7F5] px-6 py-12 text-center dark:bg-secondary/40">
      <p className="font-sans text-base font-semibold text-foreground">{title}</p>
      {hint && <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{hint}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  )
}
