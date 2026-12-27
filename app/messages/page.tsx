'use client'

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  ArrowLeft,
  Ban,
  Check,
  Flag,
  Handshake,
  Loader2,
  MessageSquare,
  Send,
  ShieldAlert,
  ShoppingBag,
  ShoppingCart,
  Wifi,
  WifiOff,
  X,
} from '@/components/icons'
import { toast } from 'sonner'
import { v2Chat, v2Catalog, v2Trust } from '@/lib/v2/client'
import { CURRENCY_META, formatMinor, parseMajorToMinor } from '@/lib/v2/money'
import type {
  Conversation,
  CurrencyCode,
  ListingDetail,
  Message,
  Offer,
  OfferActionResult,
} from '@/lib/v2/types'
import { useAuth } from '@/stores/auth'
import { useCart } from '@/stores/cart'
import { useNotifications } from '@/stores/notifications'
import { SiteHeader } from '@/components/shop/site-header'
import { formatDateFr, formatTimeFr } from '@/components/shop/v2-labels'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

function sortAsc(list: Message[]): Message[] {
  return [...list].sort(
    (a, b) => Date.parse(a.created_at) - Date.parse(b.created_at),
  )
}

function dedupeMessages(list: Message[]): Message[] {
  const seen = new Map<string, Message>()
  for (const m of list) {
    seen.set(m.id, m)
  }
  return sortAsc(Array.from(seen.values()))
}

/** On a phone the list comes alone: opening a conversation there would mark it as read unseen. */
function firstShown(list: Conversation[], asked: string | null): string | null {
  if (list.some((c) => c.id === asked)) return asked
  return window.matchMedia('(min-width: 1024px)').matches ? (list[0]?.id ?? null) : null
}

const OFFER_STATES: Record<string, string> = {
  pending: 'En attente',
  countered: 'Contre-offre faite',
  accepted: 'Acceptée',
  declined: 'Refusée',
  expired: 'Plus valable',
  consumed: 'Commandée',
}

function offerPrice(offer: Offer): string {
  const price = formatMinor(offer.amount_minor, offer.currency)
  return offer.qty > 1 ? `${price} × ${offer.qty}` : price
}

/** An offer appears twice in a conversation: when it is made, then when the other person answers it. */
function isAnswer(msg: Message, offer: Offer): boolean {
  return msg.sender_id !== offer.proposer_id
}

function messageText(msg: Message): string {
  return msg.body.replaceAll('[redacted]', '•••') || 'Photo'
}

function previewText(msg: Message, mine: boolean): string {
  const { offer } = msg
  if (offer && isAnswer(msg, offer)) {
    return `${offer.accepted_at ? 'Offre acceptée' : 'Offre refusée'} : ${offerPrice(offer)}`
  }
  if (offer) return `${mine ? 'Vous : offre' : 'Offre'} à ${offerPrice(offer)}`
  return `${mine ? 'Vous : ' : ''}${messageText(msg)}`
}

/** The time today, the day before that. */
function shortDate(value: string): string {
  const date = new Date(value)
  if (date.toDateString() === new Date().toDateString()) return formatTimeFr(value)
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' }).format(date)
}

function MessagesContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const initialConvId = searchParams.get('conversation')

  const user = useAuth((s) => s.user)
  const authStatus = useAuth((s) => s.status)
  const sseConnected = useNotifications((s) => s.connected)
  const refreshNotifications = useNotifications((s) => s.refresh)
  const addCartItem = useCart((s) => s.addItem)
  const setCartQty = useCart((s) => s.setQty)
  const refreshCart = useCart((s) => s.refresh)

  const [conversations, setConversations] = useState<Conversation[]>([])
  const [convLoading, setConvLoading] = useState(true)
  const [activeId, setActiveId] = useState<string | null>(initialConvId)
  const [mobileShowThread, setMobileShowThread] = useState(Boolean(initialConvId))

  const [rawMessages, setMessages] = useState<Message[]>([])
  const [loadedConvId, setLoadedConvId] = useState<string | null>(null)
  const [hasMore, setHasMore] = useState(false)
  const [nextBefore, setNextBefore] = useState<string | undefined>(undefined)
  const [rawListing, setListing] = useState<ListingDetail | null>(null)

  const messages = useMemo(
    () => (activeId && loadedConvId === activeId ? rawMessages : []),
    [activeId, loadedConvId, rawMessages],
  )
  const msgLoading = Boolean(activeId) && loadedConvId !== activeId

  const [composerText, setComposerText] = useState('')
  const [sendingMsg, setSendingMsg] = useState(false)

  // Offer creation bar
  const [offerAmount, setOfferAmount] = useState('')
  const [offerQty, setOfferQty] = useState(1)
  const [makingOffer, setMakingOffer] = useState(false)

  // Counter offer dialog
  const [counterTarget, setCounterTarget] = useState<Offer | null>(null)
  const [counterAmount, setCounterAmount] = useState('')
  const [counterQty, setCounterQty] = useState(1)
  const [offerActionLoading, setOfferActionLoading] = useState<string | null>(null)

  // Report / Block
  const [reportTargetMsg, setReportTargetMsg] = useState<Message | null>(null)
  const [reportDetails, setReportDetails] = useState('')
  const [reporting, setReporting] = useState(false)
  const [checkoutBusy, setCheckoutBusy] = useState(false)

  const bottomRef = useRef<HTMLDivElement | null>(null)
  const lastHandledEventRef = useRef<string | null>(null)
  const activeIdRef = useRef<string | null>(activeId)

  useEffect(() => {
    activeIdRef.current = activeId
  }, [activeId])

  const activeConv = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? null,
    [conversations, activeId],
  )
  const activeListingId = activeConv?.listing_id ?? null
  const listing =
    activeListingId &&
    (rawListing?.id === activeListingId || rawListing?.slug === activeListingId)
      ? rawListing
      : null

  const loadConversations = useCallback(async () => {
    try {
      const res = await v2Chat.listConversations({ limit: 50, offset: 0 })
      const list = res.conversations ?? []
      setConversations(list)
      setActiveId((current) => {
        if (current && list.some((c) => c.id === current)) return current
        return firstShown(list, initialConvId)
      })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Chargement des conversations impossible.')
    } finally {
      setConvLoading(false)
    }
  }, [initialConvId])

  useEffect(() => {
    if (authStatus !== 'authenticated') return
    let active = true
    v2Chat
      .listConversations({ limit: 50, offset: 0 })
      .then((res) => {
        if (!active) return
        const list = res.conversations ?? []
        setConversations(list)
        setActiveId((current) => {
          if (current && list.some((c) => c.id === current)) return current
          return firstShown(list, initialConvId)
        })
      })
      .catch((err) => {
        if (active) {
          toast.error(err instanceof Error ? err.message : 'Chargement des conversations impossible.')
        }
      })
      .finally(() => {
        if (active) setConvLoading(false)
      })
    return () => {
      active = false
    }
  }, [authStatus, initialConvId])

  /** Reads the latest messages again: one answer can change the state of several offers. */
  const refreshMessages = useCallback(async (convId: string) => {
    try {
      const page = await v2Chat.listMessages(convId, { limit: 50 })
      if (activeIdRef.current !== convId) return
      setMessages((prev) =>
        dedupeMessages([
          ...prev.filter((m) => m.conversation_id === convId),
          ...(page.messages ?? []),
        ]),
      )
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Chargement des messages impossible.')
    }
  }, [])

  // Load messages when active conversation changes.
  useEffect(() => {
    if (!activeId || authStatus !== 'authenticated') return
    let active = true

    v2Chat
      .listMessages(activeId, { limit: 50 })
      .then((page) => {
        if (!active) return
        setMessages(dedupeMessages(page.messages ?? []))
        setHasMore(page.has_more)
        setNextBefore(page.next_before)
        setLoadedConvId(activeId)
        setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'auto' }), 40)
      })
      .catch((err) => {
        if (active) {
          setMessages([])
          setHasMore(false)
          setNextBefore(undefined)
          setLoadedConvId(activeId)
          toast.error(err instanceof Error ? err.message : 'Chargement des messages impossible.')
        }
      })

    v2Chat
      .markRead(activeId)
      .then(() => {
        if (!active) return
        void refreshNotifications()
        setConversations((prev) =>
          prev.map((c) => (c.id === activeId ? { ...c, unread_count: 0 } : c)),
        )
      })
      .catch(() => {})

    return () => {
      active = false
    }
  }, [activeId, authStatus, refreshNotifications])

  // Load active conversation listing details.
  useEffect(() => {
    if (!activeListingId || authStatus !== 'authenticated') return
    let active = true
    v2Catalog
      .getListing(activeListingId)
      .then((res) => {
        if (active) setListing(res)
      })
      .catch(() => {
        if (active) setListing(null)
      })
    return () => {
      active = false
    }
  }, [activeListingId, authStatus])

  // Subscribe to live SSE events from the external useNotifications store.
  useEffect(() => {
    const unsubscribe = useNotifications.subscribe((state, prevState) => {
      const evt = state.lastEvent
      if (!evt || evt === prevState.lastEvent) return

      const key = `${evt.type}:${evt.message?.id ?? evt.offer?.id ?? ''}:${evt.timestamp}`
      if (lastHandledEventRef.current === key) return
      lastHandledEventRef.current = key

      const convId =
        evt.conversation_id || evt.message?.conversation_id || evt.offer?.conversation_id

      if (convId && convId === activeIdRef.current && evt.message) {
        const incomingMsg = { ...evt.message, offer: evt.offer }
        setMessages((prev) => dedupeMessages([...prev, incomingMsg]))
        if (evt.offer) void refreshMessages(convId)
        v2Chat.markRead(convId).then(refreshNotifications, () => {})
        setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 40)
      }

      if (evt.type === 'message.created' || evt.type.startsWith('offer.')) {
        void loadConversations()
      }
    })
    return unsubscribe
  }, [loadConversations, refreshMessages, refreshNotifications])

  function showOffer({ offer, message }: OfferActionResult) {
    setMessages((prev) => dedupeMessages([...prev, { ...message, offer }]))
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 40)
    void refreshMessages(offer.conversation_id)
    void loadConversations()
  }

  /** A refusal means that the offer changed meanwhile: show what it is now. */
  function offerFailed(err: unknown, fallback: string) {
    toast.error(err instanceof Error ? err.message : fallback)
    if (activeId) void refreshMessages(activeId)
  }

  async function loadOlderMessages() {
    if (!activeId || !nextBefore) return
    try {
      const page = await v2Chat.listMessages(activeId, { before: nextBefore, limit: 50 })
      setMessages((prev) => dedupeMessages([...(page.messages ?? []), ...prev]))
      setHasMore(page.has_more)
      setNextBefore(page.next_before)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Chargement impossible.')
    }
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault()
    if (!activeId || !composerText.trim()) return
    setSendingMsg(true)
    try {
      const msg = await v2Chat.sendMessage(activeId, {
        body: composerText.trim(),
        kind: 'text',
      })
      setMessages((prev) => dedupeMessages([...prev, msg]))
      setComposerText('')
      if (msg.redacted) {
        toast.info('Nous avons masqué des coordonnées : avant le paiement, échangez seulement ici.')
      }
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 40)
      void loadConversations()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Envoi du message impossible.')
    } finally {
      setSendingMsg(false)
    }
  }

  async function handleMakeOffer(e: React.FormEvent) {
    e.preventDefault()
    if (!activeId || !offerAmount.trim()) return
    const currency: CurrencyCode = listing?.currency ?? 'XAF'
    let amountMinor: number
    try {
      amountMinor = parseMajorToMinor(offerAmount, currency)
      if (amountMinor <= 0) {
        toast.error("Le montant de l'offre doit être supérieur à 0.")
        return
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Montant invalide.')
      return
    }

    setMakingOffer(true)
    try {
      showOffer(
        await v2Chat.makeOffer(activeId, {
          amount_minor: amountMinor,
          currency,
          qty: Math.max(1, offerQty),
        }),
      )
      setOfferAmount('')
      toast.success('Offre envoyée')
    } catch (err) {
      offerFailed(err, "Envoi de l'offre impossible.")
    } finally {
      setMakingOffer(false)
    }
  }

  async function handleAcceptOffer(offerId: string) {
    setOfferActionLoading(offerId)
    try {
      showOffer(await v2Chat.acceptOffer(offerId))
      toast.success(
        isBuyerInActiveConv
          ? 'Offre acceptée. Vous pouvez commander à ce prix.'
          : "Offre acceptée. L'acheteur peut commander à ce prix.",
      )
      void refreshCart()
    } catch (err) {
      offerFailed(err, "Impossible d'accepter l'offre.")
    } finally {
      setOfferActionLoading(null)
    }
  }

  async function handleDeclineOffer(offerId: string) {
    setOfferActionLoading(offerId)
    try {
      showOffer(await v2Chat.declineOffer(offerId))
      toast.success('Offre refusée')
    } catch (err) {
      offerFailed(err, 'Impossible de refuser.')
    } finally {
      setOfferActionLoading(null)
    }
  }

  async function handleCounterSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!counterTarget || !counterAmount.trim()) return
    const { currency } = counterTarget
    let amountMinor: number
    try {
      amountMinor = parseMajorToMinor(counterAmount, currency)
      if (amountMinor <= 0) {
        toast.error('Montant invalide.')
        return
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Montant invalide.')
      return
    }

    setOfferActionLoading(counterTarget.id)
    try {
      showOffer(
        await v2Chat.counterOffer(counterTarget.id, {
          amount_minor: amountMinor,
          currency,
          qty: Math.max(1, counterQty),
        }),
      )
      setCounterTarget(null)
      setCounterAmount('')
      toast.success('Contre-offre envoyée')
    } catch (err) {
      offerFailed(err, 'Contre-offre impossible.')
    } finally {
      setOfferActionLoading(null)
    }
  }

  function goToCheckout(offer: Offer) {
    if (useCart.getState().items.some((i) => i.offerId === offer.id)) {
      router.push('/checkout')
      return
    }
    toast.error("Le prix négocié ne s'applique plus. Vérifiez votre panier avant de commander.")
    router.push('/panier')
  }

  async function handleProceedWithAcceptedOffer(offer: Offer) {
    if (!activeConv) return
    setCheckoutBusy(true)
    try {
      const line = useCart.getState().items.find((i) => i.listingId === activeConv.listing_id)
      if (line) {
        // The agreed price holds for the agreed quantity.
        if (line.qty > offer.qty) await setCartQty(line, offer.qty)
        else await refreshCart()
        goToCheckout(offer)
        return
      }
      if (listing?.variants?.length) {
        toast.info('Choisissez une option. Le prix négocié apparaîtra dans votre panier.')
        router.push(`/produit/${encodeURIComponent(listing.slug || listing.id)}`)
        return
      }
      await addCartItem(
        {
          listingId: activeConv.listing_id,
          sellerId: activeConv.seller_id,
          sellerName: activeConv.other?.display_name,
          storeId: listing?.store_id,
          title: listing?.title || activeConv.listing_title || 'Annonce',
          slug: listing?.slug,
          thumbnail: activeConv.listing_photo_url,
          currency: listing?.currency ?? 'XAF',
          listPriceMinor: listing?.price_minor ?? 0,
          unitPriceMinor: listing?.price_minor ?? 0,
          stockQty: listing?.stock_qty,
          listingStatus: listing?.status,
        },
        offer.qty,
      )
      goToCheckout(offer)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Ajout au panier impossible.')
    } finally {
      setCheckoutBusy(false)
    }
  }

  async function handleBlockUser() {
    if (!activeConv || !user) return
    const otherId = activeConv.buyer_id === user.id ? activeConv.seller_id : activeConv.buyer_id
    try {
      await v2Trust.blockUser(otherId)
      toast.success('Personne bloquée. Vous ne pouvez plus échanger.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Action impossible.')
    }
  }

  async function handleReportMessage(e: React.FormEvent) {
    e.preventDefault()
    if (!reportTargetMsg) return
    setReporting(true)
    try {
      await v2Trust.createReport({
        target_type: 'message',
        target_id: reportTargetMsg.id,
        reason: 'abuse',
        details: reportDetails.trim() || undefined,
      })
      toast.success('Message signalé')
      setReportTargetMsg(null)
      setReportDetails('')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Signalement impossible.')
    } finally {
      setReporting(false)
    }
  }

  const acceptedOffer = useMemo(
    () => messages.find((m) => m.offer?.status === 'accepted')?.offer,
    [messages],
  )
  const isBuyerInActiveConv = Boolean(user && activeConv && activeConv.buyer_id === user.id)
  const otherName = activeConv?.other?.display_name ?? ''
  const currencyLabel = CURRENCY_META[listing?.currency ?? 'XAF'].label

  return (
    <div className="flex min-h-[100dvh] flex-col bg-background">
      <SiteHeader />

      <main className="container-page flex flex-1 flex-col py-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">Messages et offres</h1>
            <p className="text-xs text-muted-foreground">
              Vos échanges avec les vendeurs et les acheteurs. Pour commander, il n'est pas nécessaire d'écrire.
            </p>
          </div>
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium',
              sseConnected
                ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                : 'border-border bg-secondary text-muted-foreground',
            )}
          >
            {sseConnected ? (
              <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {sseConnected ? 'En direct' : 'Synchronisation...'}
          </span>
        </div>

        <div className="grid min-h-[600px] flex-1 grid-cols-[minmax(0,1fr)] overflow-hidden rounded-2xl border border-border bg-card shadow-soft lg:grid-cols-[320px_minmax(0,1fr)]">
          {/* Conversations List */}
          <aside
            className={cn(
              'flex flex-col border-r border-border',
              mobileShowThread && 'hidden lg:flex',
            )}
          >
            <div className="border-b border-border px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Conversations ({conversations.length})
            </div>

            <div className="flex-1 overflow-y-auto">
              {convLoading || authStatus === 'loading' || authStatus === 'idle' ? (
                <div className="space-y-3 p-4">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-16 rounded-xl" />
                  ))}
                </div>
              ) : conversations.length === 0 ? (
                <div className="flex flex-col items-center px-6 py-16 text-center">
                  <MessageSquare className="h-8 w-8 text-muted-foreground" strokeWidth={1.5} aria-hidden="true" />
                  <p className="mt-3 text-sm font-semibold">Aucune discussion</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Ouvrez une annonce pour contacter un vendeur ou faire une offre.
                  </p>
                  <Button asChild size="sm" variant="outline" className="mt-4">
                    <Link href="/catalogue">Parcourir le catalogue</Link>
                  </Button>
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {conversations.map((conv) => {
                    const active = conv.id === activeId
                    const last = conv.last_message
                    const unread = conv.unread_count > 0 && !active
                    return (
                      <li key={conv.id}>
                        <button
                          type="button"
                          aria-current={active ? 'true' : undefined}
                          onClick={() => {
                            setActiveId(conv.id)
                            setMobileShowThread(true)
                          }}
                          className={cn(
                            'flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-secondary/50',
                            active && 'bg-primary/5',
                          )}
                        >
                          <ListingThumb src={conv.listing_photo_url} className="h-14 w-14" />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-baseline justify-between gap-3">
                              <span className="truncate text-sm font-semibold text-foreground">
                                {conv.other?.display_name || conv.listing_title}
                              </span>
                              {conv.last_message_at && (
                                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                                  {shortDate(conv.last_message_at)}
                                </span>
                              )}
                            </span>
                            <span className="block truncate text-xs text-muted-foreground">
                              {conv.listing_title}
                            </span>
                            <span className="mt-0.5 flex items-center justify-between gap-3">
                              <span
                                className={cn(
                                  'truncate text-sm',
                                  unread ? 'font-semibold text-foreground' : 'text-muted-foreground',
                                )}
                              >
                                {last ? previewText(last, last.sender_id === user?.id) : 'Aucun message'}
                              </span>
                              {unread && (
                                <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-accent px-1.5 text-[11px] font-bold text-accent-foreground tabular-nums">
                                  {conv.unread_count}
                                </span>
                              )}
                            </span>
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </aside>

          {/* Active Thread */}
          <section
            className={cn(
              'flex min-h-[540px] flex-col',
              !mobileShowThread && 'hidden lg:flex',
            )}
          >
            {!activeConv ? (
              <div className="flex flex-1 flex-col items-center justify-center px-6 py-20 text-center">
                <MessageSquare className="h-9 w-9 text-muted-foreground" strokeWidth={1.5} aria-hidden="true" />
                <p className="mt-3 font-semibold">Choisissez une conversation</p>
              </div>
            ) : (
              <>
                {/* Thread Header */}
                <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="lg:hidden"
                      aria-label="Retour aux conversations"
                      onClick={() => setMobileShowThread(false)}
                    >
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <ListingThumb src={activeConv.listing_photo_url} className="h-11 w-11" />
                    <div className="min-w-0">
                      <h2 className="truncate font-semibold leading-tight">{otherName}</h2>
                      <Link
                        href={`/produit/${encodeURIComponent(listing?.slug || activeConv.listing_id)}`}
                        className="block truncate text-xs text-muted-foreground hover:text-primary"
                      >
                        {listing?.title || activeConv.listing_title || 'Annonce'}
                        {listing && (
                          <span className="tabular-nums">
                            {' · '}
                            {formatMinor(listing.price_minor, listing.currency)}
                          </span>
                        )}
                      </Link>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Bloquer ${otherName}`}
                    title={`Bloquer ${otherName}`}
                    onClick={handleBlockUser}
                  >
                    <Ban className="h-4 w-4 text-muted-foreground hover:text-destructive" aria-hidden="true" />
                  </Button>
                </div>

                {/* Messages stream */}
                <div className="flex-1 space-y-3 overflow-y-auto p-4">
                  {hasMore && (
                    <div className="flex justify-center">
                      <Button variant="outline" size="sm" onClick={loadOlderMessages}>
                        Charger les messages précédents
                      </Button>
                    </div>
                  )}

                  {msgLoading ? (
                    <div className="space-y-3">
                      <Skeleton className="h-12 w-2/3 rounded-2xl" />
                      <Skeleton className="ml-auto h-12 w-1/2 rounded-2xl" />
                    </div>
                  ) : messages.length === 0 ? (
                    <p className="py-12 text-center text-sm text-muted-foreground">
                      Écrivez le premier message ou proposez un prix.
                    </p>
                  ) : (
                    messages.map((msg) => {
                      const mine = Boolean(user && msg.sender_id === user.id)
                      const { offer } = msg
                      if (offer && isAnswer(msg, offer)) {
                        return (
                          <p key={msg.id} className="py-2 text-center text-sm text-muted-foreground">
                            {mine ? 'Vous avez' : `${otherName} a`}{' '}
                            {offer.accepted_at ? 'accepté' : 'refusé'} l'offre à{' '}
                            <span className="font-semibold text-foreground tabular-nums">
                              {offerPrice(offer)}
                            </span>
                          </p>
                        )
                      }
                      const canRespond = offer?.status === 'pending' && !mine && !acceptedOffer

                      return (
                        <div
                          key={msg.id}
                          className={cn(
                            'flex flex-col',
                            mine ? 'items-end' : 'items-start',
                          )}
                        >
                          <div
                            className={cn(
                              'max-w-[85%] rounded-2xl px-4 py-2.5 text-sm sm:max-w-[70%]',
                              offer
                                ? 'border border-primary/25 bg-primary/5 text-foreground'
                                : mine
                                  ? 'bg-primary text-primary-foreground'
                                  : 'bg-secondary text-foreground',
                            )}
                          >
                            {offer ? (
                              <div className="space-y-2.5">
                                <div className="flex items-baseline justify-between gap-6">
                                  <span className="text-xs text-muted-foreground">
                                    {offer.parent_offer_id ? 'Contre-offre' : 'Offre de prix'}
                                  </span>
                                  <span
                                    className={cn(
                                      'text-xs font-medium',
                                      offer.status === 'accepted' || offer.status === 'consumed'
                                        ? 'text-emerald-700 dark:text-emerald-400'
                                        : offer.status === 'declined'
                                          ? 'text-destructive'
                                          : 'text-muted-foreground',
                                    )}
                                  >
                                    {OFFER_STATES[offer.status] ?? offer.status}
                                  </span>
                                </div>
                                <p
                                  className={cn(
                                    'font-display text-xl font-bold tabular-nums',
                                    (offer.status === 'expired' || offer.status === 'countered') &&
                                      'text-muted-foreground',
                                  )}
                                >
                                  {offerPrice(offer)}
                                </p>

                                {canRespond && (
                                  <div className="flex flex-wrap gap-2">
                                    <Button
                                      type="button"
                                      size="sm"
                                      disabled={offerActionLoading === offer.id}
                                      onClick={() => handleAcceptOffer(offer.id)}
                                    >
                                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                      Accepter
                                    </Button>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      disabled={offerActionLoading === offer.id}
                                      onClick={() => {
                                        setCounterTarget(offer)
                                        setCounterAmount('')
                                        setCounterQty(offer.qty)
                                      }}
                                    >
                                      Contre-offre
                                    </Button>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="ghost"
                                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                      disabled={offerActionLoading === offer.id}
                                      onClick={() => handleDeclineOffer(offer.id)}
                                    >
                                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                                      Refuser
                                    </Button>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <p className="whitespace-pre-wrap break-words">{messageText(msg)}</p>
                            )}

                            {msg.redacted && (
                              <p className="mt-1.5 flex items-center gap-1.5 text-xs opacity-80">
                                <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                Coordonnées masquées jusqu'à la commande
                              </p>
                            )}
                          </div>
                          <div className="mt-1 flex items-center gap-2 px-1 text-[10px] text-muted-foreground">
                            <span>{formatTimeFr(msg.created_at)}</span>
                            {!mine && (
                              <button
                                type="button"
                                aria-label="Signaler ce message"
                                onClick={() => setReportTargetMsg(msg)}
                                className="hover:text-destructive"
                              >
                                <Flag className="h-2.5 w-2.5" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </div>
                      )
                    })
                  )}
                  <div ref={bottomRef} />
                </div>

                {/* Offer negotiation bar */}
                {acceptedOffer ? (
                  <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-border bg-secondary/25 px-4 py-3">
                    <p className="text-sm text-muted-foreground">
                      Prix accepté{' '}
                      <span className="whitespace-nowrap text-base font-semibold text-foreground tabular-nums">
                        {offerPrice(acceptedOffer)}
                      </span>
                      <span className="block text-xs">
                        {isBuyerInActiveConv ? 'Commandez' : "L'acheteur peut commander"} avant le{' '}
                        {formatDateFr(acceptedOffer.expires_at, true)}
                      </span>
                    </p>
                    {isBuyerInActiveConv && (
                      <Button
                        type="button"
                        disabled={checkoutBusy}
                        onClick={() => handleProceedWithAcceptedOffer(acceptedOffer)}
                        className="w-full bg-accent text-accent-foreground hover:bg-accent/90 sm:w-auto"
                      >
                        {checkoutBusy ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <ShoppingCart className="h-4 w-4" aria-hidden="true" />
                        )}
                        Commander à ce prix
                      </Button>
                    )}
                  </div>
                ) : (
                  <form
                    onSubmit={handleMakeOffer}
                    className="flex flex-wrap items-end gap-2 border-t border-border bg-secondary/25 px-4 py-3"
                  >
                    <div className="min-w-[140px] flex-1 space-y-1">
                      <Label htmlFor="make-offer-amount" className="text-[11px] text-muted-foreground">
                        Proposer un prix ({currencyLabel})
                      </Label>
                      <Input
                        id="make-offer-amount"
                        inputMode="decimal"
                        value={offerAmount}
                        onChange={(e) => setOfferAmount(e.target.value)}
                        placeholder={
                          listing ? `Ex : ${listing.price_minor}` : 'Prix d’un article'
                        }
                        className="h-9 bg-card"
                      />
                    </div>
                    <div className="w-20 space-y-1">
                      <Label htmlFor="make-offer-qty" className="text-[11px] text-muted-foreground">
                        Quantité
                      </Label>
                      <Input
                        id="make-offer-qty"
                        type="number"
                        min={1}
                        value={offerQty}
                        onChange={(e) => setOfferQty(Math.max(1, Number(e.target.value) || 1))}
                        className="h-9 bg-card"
                      />
                    </div>
                    <Button
                      type="submit"
                      size="sm"
                      variant="outline"
                      disabled={makingOffer || !offerAmount.trim()}
                      className="h-9"
                    >
                      {makingOffer ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Handshake className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      )}
                      Faire une offre
                    </Button>
                  </form>
                )}

                {/* Message Composer */}
                <form
                  onSubmit={handleSendMessage}
                  className="flex items-center gap-2 border-t border-border p-3"
                >
                  <Input
                    value={composerText}
                    onChange={(e) => setComposerText(e.target.value)}
                    placeholder="Écrire un message"
                    aria-label="Message"
                    className="h-10 flex-1"
                  />
                  <Button type="submit" disabled={sendingMsg || !composerText.trim()}>
                    {sendingMsg ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Send className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span className="hidden sm:inline">Envoyer</span>
                  </Button>
                </form>
              </>
            )}
          </section>
        </div>
      </main>

      {/* Counter Offer Dialog */}
      <Dialog
        open={counterTarget !== null}
        onOpenChange={(o) => !o && setCounterTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Envoyer une contre-offre</DialogTitle>
            <DialogDescription>
              Proposez un autre prix{counterTarget && ` que ${offerPrice(counterTarget)}`}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCounterSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-[1fr_110px]">
              <div className="space-y-1.5">
                <Label htmlFor="counter-amount">Prix d’un article ({currencyLabel})</Label>
                <Input
                  id="counter-amount"
                  inputMode="decimal"
                  required
                  value={counterAmount}
                  onChange={(e) => setCounterAmount(e.target.value)}
                  placeholder="Nouveau prix"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="counter-qty">Quantité</Label>
                <Input
                  id="counter-qty"
                  type="number"
                  min={1}
                  value={counterQty}
                  onChange={(e) => setCounterQty(Math.max(1, Number(e.target.value) || 1))}
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCounterTarget(null)}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={Boolean(offerActionLoading)}>
                Envoyer la contre-offre
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Report Message Dialog */}
      <Dialog
        open={reportTargetMsg !== null}
        onOpenChange={(o) => !o && setReportTargetMsg(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Signaler ce message</DialogTitle>
            <DialogDescription>
              Notre équipe examinera cet échange.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleReportMessage} className="space-y-4">
            <Textarea
              rows={3}
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="Précisez pourquoi ce message pose problème."
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setReportTargetMsg(null)}>
                Annuler
              </Button>
              <Button type="submit" variant="destructive" disabled={reporting}>
                Signaler
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function ListingThumb({ src, className }: { src?: string; className?: string }) {
  return (
    <span
      className={cn(
        'relative flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-secondary text-muted-foreground',
        className,
      )}
    >
      {src ? (
        <Image src={src} alt="" fill sizes="56px" className="object-cover" />
      ) : (
        <ShoppingBag className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
      )}
    </span>
  )
}

export default function MessagesPage() {
  return (
    <Suspense fallback={null}>
      <MessagesContent />
    </Suspense>
  )
}
