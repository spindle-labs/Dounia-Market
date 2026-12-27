'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import {
  Package,
  PlusCircle,
  Search,
  Trash2,
  Pencil,
  ExternalLink,
  FeePercentIcon,
  Rocket,
  CheckCircle2,
  RotateCcw,
  Share,
  Upload,
  Loader2,
  X,
} from '@/components/icons'
import { toast } from 'sonner'
import { useAuth } from '@/stores/auth'
import { v2Catalog, v2UploadListingMedia } from '@/lib/v2/client'
import {
  formatMinor,
  minorToMajorInput,
  parseMajorToMinor,
  SUPPORTED_CURRENCIES,
} from '@/lib/v2/money'
import { smallPhoto } from '@/lib/v2/photos'
import type {
  Category,
  CurrencyCode,
  FulfillmentMode,
  ListingCondition,
  ListingMedia,
  ListingSummary,
  ListingType,
  ListingVariantInput,
  QuantityPrice,
} from '@/lib/v2/types'
import {
  ALL_CONDITIONS,
  ALL_LISTING_TYPES,
  CONDITION_LABELS,
  EmptyState,
  LISTING_TYPE_LABELS,
  LoadingRows,
  PageHeader,
  StatusBadge,
  formatCurrency,
  getErrorMessage,
} from '@/components/merchant/merchant-kit'
import {
  FulfillmentFields,
  parseDeliveryFees,
  type DeliveryFeeInputs,
} from '@/components/merchant/fulfillment-fields'
import {
  OptionsField,
  parseOptions,
  toOptionDrafts,
  totalStock,
  type OptionDraft,
} from '@/components/merchant/options-field'
import { PromotionDialog } from '@/components/merchant/promotion-dialog'
import {
  parseQuantityPrices,
  QuantityPricesField,
  toQuantityPriceDrafts,
  type QuantityPriceDraft,
} from '@/components/merchant/quantity-prices-field'
import { ShareDialog } from '@/components/merchant/share-dialog'
import { categoryLabel } from '@/components/shop/categories-meta'
import { Button } from '@/components/ui/button'
import { CityField } from '@/components/ui/city-field'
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
import {
  Select as UiSelect,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'

const STATUS_TABS = [
  { id: 'all', label: 'Toutes' },
  { id: 'active', label: 'Actives' },
  { id: 'draft', label: 'Brouillons' },
  { id: 'paused', label: 'En pause' },
  { id: 'reserved', label: 'Réservées' },
  { id: 'sold', label: 'Vendues' },
  { id: 'removed', label: 'Retirées' },
] as const

interface EditFormState {
  title: string
  description: string
  category_id: string
  condition: ListingCondition
  listing_type: ListingType
  currency: CurrencyCode
  priceMajor: string
  stockQty: string
  is_negotiable: boolean
  fulfillment_modes: FulfillmentMode[]
  delivery_fees: DeliveryFeeInputs
  city: string
  district: string
}

/** Anyone with the link can open it and buy. */
function isPublic(l: ListingSummary): boolean {
  return l.status === 'active' && l.moderation_status === 'approved' && l.stock_qty > 0
}

function PromotionNote({ listing }: { listing: ListingSummary }) {
  if (!listing.regular_price_minor || !listing.promo_ends_at) return null
  return (
    <span className="block text-[11px] font-normal text-muted-foreground">
      <s>{formatCurrency(listing.regular_price_minor, listing.currency)}</s> jusqu&apos;au{' '}
      {new Date(listing.promo_ends_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
    </span>
  )
}

export default function MerchantProductsPage() {
  const authStatus = useAuth((s) => s.status)

  const [listings, setListings] = useState<ListingSummary[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [selectedStatus, setSelectedStatus] = useState<string>('all')
  const [busyId, setBusyId] = useState<string | null>(null)

  const [editing, setEditing] = useState<ListingSummary | null>(null)
  const [editForm, setEditForm] = useState<EditFormState | null>(null)
  const [editMedia, setEditMedia] = useState<ListingMedia[]>([])
  const [loadingMedia, setLoadingMedia] = useState(false)
  const [savingEdit, setSavingEdit] = useState(false)
  const [uploadingMedia, setUploadingMedia] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [deleting, setDeleting] = useState<ListingSummary | null>(null)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  const [sharing, setSharing] = useState<{ listing: ListingSummary; justPublished: boolean } | null>(null)

  const [relisting, setRelisting] = useState<ListingSummary | null>(null)
  const [relistQty, setRelistQty] = useState('1')
  // Null until the options of the listing are read.
  const [relistOptions, setRelistOptions] = useState<OptionDraft[] | null>(null)
  const [editOptions, setEditOptions] = useState<OptionDraft[] | null>(null)
  const [savedOptions, setSavedOptions] = useState('[]')
  // Null until they are read: what was not read is not sent back.
  const [editPrices, setEditPrices] = useState<QuantityPriceDraft[] | null>(null)
  const [savedPrices, setSavedPrices] = useState('[]')
  const [promoting, setPromoting] = useState<ListingSummary | null>(null)
  const [confirmingRelist, setConfirmingRelist] = useState(false)

  const reloadListings = useCallback(async (statusFilter: string) => {
    setLoading(true)
    try {
      const res = await v2Catalog.listMyListings({
        status: statusFilter !== 'all' ? statusFilter : undefined,
        limit: 100,
      })
      setListings(res.items ?? [])
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erreur lors du chargement des annonces.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (authStatus !== 'authenticated') return
    let active = true

    Promise.allSettled([
      v2Catalog.listMyListings({
        status: selectedStatus !== 'all' ? selectedStatus : undefined,
        limit: 100,
      }),
      v2Catalog.listCategories(),
    ])
      .then(([listRes, catRes]) => {
        if (!active) return
        if (listRes.status === 'fulfilled') {
          const items = listRes.value.items ?? []
          setListings(items)
          // The page that creates a listing sends its author here, to share it.
          const created = new URLSearchParams(window.location.search).get('publiee')
          if (created) {
            window.history.replaceState(null, '', window.location.pathname)
            const listing = items.find((l) => l.id === created)
            if (listing && isPublic(listing)) setSharing({ listing, justPublished: true })
          }
        } else {
          toast.error(getErrorMessage(listRes.reason, 'Erreur lors du chargement des annonces.'))
        }
        if (catRes.status === 'fulfilled') {
          setCategories(catRes.value.items ?? [])
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [authStatus, selectedStatus])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return listings
    return listings.filter(
      (l) =>
        l.title.toLowerCase().includes(q) ||
        l.slug.toLowerCase().includes(q) ||
        l.city.toLowerCase().includes(q) ||
        (l.category ? categoryLabel(l.category) : '').toLowerCase().includes(q),
    )
  }, [listings, search])

  const handlePublish = async (listing: ListingSummary) => {
    setBusyId(listing.id)
    try {
      const updated = await v2Catalog.publishListing(listing.id)
      const published = { ...listing, ...updated }
      setListings((prev) => prev.map((l) => (l.id === listing.id ? published : l)))
      if (isPublic(published)) setSharing({ listing: published, justPublished: true })
      else toast.success('Annonce publiée.')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Impossible de publier cette annonce.'))
    } finally {
      setBusyId(null)
    }
  }

  const handleMarkSold = async (listing: ListingSummary) => {
    setBusyId(listing.id)
    try {
      const updated = await v2Catalog.markListingSold(listing.id)
      setListings((prev) => prev.map((l) => (l.id === listing.id ? { ...l, ...updated } : l)))
      toast.success('Annonce marquée comme vendue.')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Impossible de marquer cette annonce comme vendue.'))
    } finally {
      setBusyId(null)
    }
  }

  const openRelist = async (listing: ListingSummary) => {
    setRelisting(listing)
    setRelistQty(String(Math.max(1, listing.stock_qty || 1)))
    setRelistOptions(listing.has_variants ? null : [])
    if (!listing.has_variants) return
    try {
      const { variants } = await v2Catalog.getListing(listing.id)
      setRelistOptions(toOptionDrafts(variants))
    } catch (err) {
      toast.error(getErrorMessage(err, "Impossible de lire les options de l'annonce."))
      setRelisting(null)
    }
  }

  const handleConfirmRelist = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!relisting || !relistOptions) return
    const withOptions = relistOptions.length > 0
    let variants: ListingVariantInput[] = []
    try {
      variants = parseOptions(relistOptions)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Options invalides.'))
      return
    }
    const qty = withOptions ? totalStock(relistOptions) : Number.parseInt(relistQty, 10)
    if (!Number.isInteger(qty) || qty < 1) {
      toast.error('Indiquez une quantité valide (au moins 1).')
      return
    }
    setConfirmingRelist(true)
    try {
      if (withOptions || relisting.has_variants) {
        await v2Catalog.updateListing(relisting.id, { variants, stock_qty: qty })
      }
      const updated = await v2Catalog.relistListing(relisting.id, withOptions ? {} : { stock_qty: qty })
      setListings((prev) =>
        prev.map((l) => (l.id === relisting.id ? { ...l, ...updated, has_variants: withOptions } : l)),
      )
      toast.success('Annonce remise en vente.')
      setRelisting(null)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Impossible de remettre en vente cette annonce.'))
    } finally {
      setConfirmingRelist(false)
    }
  }

  const openEdit = async (listing: ListingSummary) => {
    setEditing(listing)
    setEditForm({
      title: listing.title,
      description: listing.description || '',
      category_id: listing.category_id,
      condition: listing.condition,
      listing_type: listing.listing_type,
      currency: listing.currency,
      priceMajor: minorToMajorInput(listing.regular_price_minor ?? listing.price_minor, listing.currency),
      stockQty: String(listing.stock_qty),
      is_negotiable: listing.is_negotiable,
      fulfillment_modes:
        listing.fulfillment_modes && listing.fulfillment_modes.length > 0
          ? [...listing.fulfillment_modes]
          : ['pickup'],
      delivery_fees: {
        local_delivery: listing.local_delivery_fee_minor
          ? minorToMajorInput(listing.local_delivery_fee_minor, listing.currency)
          : '',
        shipping: listing.shipping_fee_minor
          ? minorToMajorInput(listing.shipping_fee_minor, listing.currency)
          : '',
      },
      city: listing.city,
      district: listing.district || '',
    })
    setEditMedia([])
    setEditOptions(null)
    setEditPrices(null)
    setLoadingMedia(true)
    try {
      const detail = await v2Catalog.getListing(listing.id)
      setEditMedia(detail.media ?? [])
      const options = toOptionDrafts(detail.variants)
      setEditOptions(options)
      setSavedOptions(JSON.stringify(parseOptions(options)))
      setEditPrices(toQuantityPriceDrafts(detail.quantity_prices, listing.currency))
      setSavedPrices(JSON.stringify(detail.quantity_prices ?? []))
    } catch {
      setEditMedia(listing.primary_media ? [listing.primary_media] : [])
      // Without its options, the stock of a listing that has some stays locked.
      if (!listing.has_variants) setEditOptions([])
    } finally {
      setLoadingMedia(false)
    }
  }

  const toggleEditFulfillment = (mode: FulfillmentMode, checked: boolean) => {
    setEditForm((prev) => {
      if (!prev) return prev
      const next = checked
        ? Array.from(new Set([...prev.fulfillment_modes, mode]))
        : prev.fulfillment_modes.filter((m) => m !== mode)
      return { ...prev, fulfillment_modes: next }
    })
  }

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editing || !editForm) return

    if (!editForm.title.trim()) {
      toast.error('Le titre est requis.')
      return
    }
    if (!editForm.city.trim()) {
      toast.error('La ville est requise.')
      return
    }
    if (editForm.fulfillment_modes.length === 0) {
      toast.error('Sélectionnez au moins un mode de remise.')
      return
    }

    let priceMinor: number
    let feeFields: ReturnType<typeof parseDeliveryFees>
    try {
      feeFields = parseDeliveryFees(
        editForm.fulfillment_modes,
        editForm.delivery_fees,
        editForm.currency,
      )
    } catch {
      toast.error('Frais de livraison invalides.')
      return
    }
    try {
      priceMinor = parseMajorToMinor(editForm.priceMajor, editForm.currency)
      if (priceMinor <= 0) {
        toast.error('Le prix doit être supérieur à 0.')
        return
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Prix invalide.')
      return
    }

    let variants: ListingVariantInput[] = []
    try {
      variants = parseOptions(editOptions ?? [])
    } catch (err) {
      toast.error(getErrorMessage(err, 'Options invalides.'))
      return
    }
    let quantityPrices: QuantityPrice[] = []
    try {
      quantityPrices = parseQuantityPrices(editPrices ?? [], priceMinor, editForm.currency)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Prix par quantité invalides.'))
      return
    }
    // The stock is only sent when the seller changed it: orders may have used some while the form was open.
    const optionsChanged = editOptions !== null && JSON.stringify(variants) !== savedOptions
    const stockQty = variants.length > 0 ? totalStock(editOptions ?? []) : Number.parseInt(editForm.stockQty, 10)
    if (!Number.isInteger(stockQty) || stockQty < 0) {
      toast.error('La quantité en stock doit être un entier positif ou nul.')
      return
    }

    setSavingEdit(true)
    try {
      const updated = await v2Catalog.updateListing(editing.id, {
        category_id: editForm.category_id,
        title: editForm.title.trim(),
        description: editForm.description.trim(),
        condition: editForm.condition,
        listing_type: editForm.listing_type,
        // Another price ends the promotion: it is only sent when the seller typed one.
        ...(priceMinor !== (editing.regular_price_minor ?? editing.price_minor) || editForm.currency !== editing.currency
          ? { currency: editForm.currency, price_minor: priceMinor }
          : {}),
        quantity_prices:
          editPrices !== null && JSON.stringify(quantityPrices) !== savedPrices ? quantityPrices : undefined,
        stock_qty:
          optionsChanged || (variants.length === 0 && editForm.stockQty !== String(editing.stock_qty))
            ? stockQty
            : undefined,
        variants: optionsChanged ? variants : undefined,
        is_negotiable: editForm.is_negotiable,
        fulfillment_modes: editForm.fulfillment_modes,
        ...feeFields,
        city: editForm.city.trim(),
        district: editForm.district.trim() || undefined,
        clear_district: !editForm.district.trim() && Boolean(editing.district),
      })
      const cat = categories.find((c) => c.id === updated.category_id)
      setListings((prev) =>
        prev.map((l) =>
          l.id === editing.id
            ? {
                ...l,
                ...updated,
                // The answer leaves them out once the promotion is over.
                regular_price_minor: updated.regular_price_minor,
                promo_ends_at: updated.promo_ends_at,
                has_variants: editOptions ? variants.length > 0 : l.has_variants,
                has_quantity_prices: editPrices ? quantityPrices.length > 0 : l.has_quantity_prices,
                category: cat ? { id: cat.id, slug: cat.slug, name: cat.name } : l.category,
              }
            : l,
        ),
      )
      toast.success('Annonce mise à jour.')
      setEditing(null)
      setEditForm(null)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Impossible de modifier cette annonce.'))
    } finally {
      setSavingEdit(false)
    }
  }

  const handleUploadEditMedia = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    if (!editing || files.length === 0) return

    setUploadingMedia(true)
    try {
      const uploaded: ListingMedia[] = []
      for (let i = 0; i < files.length; i += 1) {
        const media = await v2UploadListingMedia(editing.id, files[i], {
          isPrimary: editMedia.length === 0 && i === 0,
          sortOrder: editMedia.length + i,
        })
        uploaded.push(media)
      }
      const nextMedia = [...editMedia, ...uploaded]
      setEditMedia(nextMedia)
      const primary = nextMedia.find((m) => m.is_primary) || nextMedia[0]
      setListings((prev) =>
        prev.map((l) =>
          l.id === editing.id
            ? { ...l, media_count: nextMedia.length, primary_media: primary }
            : l,
        ),
      )
      toast.success(uploaded.length > 1 ? `${uploaded.length} photos ajoutées.` : 'Photo ajoutée.')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erreur lors du téléversement des photos.'))
    } finally {
      setUploadingMedia(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleDeleteEditMedia = async (mediaId: string) => {
    if (!editing) return
    try {
      await v2Catalog.deleteMedia(editing.id, mediaId)
      const nextMedia = editMedia.filter((m) => m.id !== mediaId)
      setEditMedia(nextMedia)
      const primary = nextMedia.find((m) => m.is_primary) || nextMedia[0]
      setListings((prev) =>
        prev.map((l) =>
          l.id === editing.id
            ? { ...l, media_count: nextMedia.length, primary_media: primary }
            : l,
        ),
      )
      toast.success('Photo supprimée.')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Impossible de supprimer cette photo.'))
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleting) return
    setConfirmingDelete(true)
    try {
      await v2Catalog.deleteListing(deleting.id)
      setListings((prev) => prev.filter((l) => l.id !== deleting.id))
      toast.success('Annonce supprimée.')
      setDeleting(null)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Impossible de supprimer cette annonce.'))
    } finally {
      setConfirmingDelete(false)
    }
  }

  let editPricePreview: string | null = null
  let editPriceError: string | null = null
  if (editForm && editForm.priceMajor.trim()) {
    try {
      const minor = parseMajorToMinor(editForm.priceMajor, editForm.currency)
      editPricePreview = formatMinor(minor, editForm.currency)
    } catch (err) {
      editPriceError = err instanceof Error ? err.message : 'Prix invalide'
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gestion de mes annonces"
        subtitle="Modifiez vos annonces, marquez-les vendues ou remettez-les en vente."
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => reloadListings(selectedStatus)}
              disabled={loading}
            >
              Actualiser
            </Button>
            <Button asChild size="sm" className="gap-2">
              <Link href="/vendeur/produits/nouveau">
                <PlusCircle className="h-4 w-4" />
                Nouvelle annonce
              </Link>
            </Button>
          </div>
        }
      />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-md flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Rechercher par titre, ville ou catégorie..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-card pl-9"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (tab.id !== selectedStatus) {
                  setLoading(true)
                  setSelectedStatus(tab.id)
                }
              }}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                selectedStatus === tab.id
                  ? 'bg-primary font-semibold text-primary-foreground shadow-xs'
                  : 'border border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-soft">
        {loading ? (
          <div className="p-6">
            <LoadingRows count={5} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12">
            <EmptyState
              title="Aucune annonce trouvée"
              message={
                search
                  ? 'Aucun résultat ne correspond à votre recherche.'
                  : 'Commencez à vendre en publiant votre première annonce sur Dounia Market.'
              }
              action={
                <Button asChild size="sm">
                  <Link href="/vendeur/produits/nouveau">Créer une annonce</Link>
                </Button>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="block w-full text-left text-sm md:table md:min-w-[720px]">
              <thead className="hidden border-b border-border bg-secondary/40 text-xs font-semibold uppercase tracking-wider text-muted-foreground md:table-header-group">
                <tr>
                  <th className="px-5 py-3">Annonce</th>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3">Catégorie / Ville</th>
                  <th className="px-5 py-3">Prix</th>
                  <th className="px-5 py-3">Stock</th>
                  <th className="px-5 py-3">Statut</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="block divide-y divide-border md:table-row-group">
                {filtered.map((l) => {
                  const busy = busyId === l.id
                  const shownStatus = l.moderation_status === 'approved' ? l.status : l.moderation_status
                  const photo = smallPhoto(l.primary_media)
                  return (
                    <tr key={l.id} className="block px-4 py-3.5 transition-colors hover:bg-secondary/20 md:table-row">
                      <td className="block md:table-cell md:px-5 md:py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-secondary/60">
                            {photo ? (
                              <Image
                                src={photo}
                                alt={l.title}
                                fill
                                sizes="44px"
                                unoptimized
                                className="object-cover"
                              />
                            ) : (
                              <Package className="h-5 w-5 text-muted-foreground" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-2 font-medium text-foreground md:line-clamp-1">{l.title}</p>
                            <p className="mt-0.5 font-semibold text-foreground tabular-nums md:hidden">
                              {formatCurrency(l.price_minor, l.currency)}
                              <PromotionNote listing={l} />
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {CONDITION_LABELS[l.condition] || l.condition}
                              {l.is_negotiable ? ' | Négociable' : ''}
                              {l.has_quantity_prices ? ' | Prix par quantité' : ''}
                              {l.media_count > 0 ? ` | ${l.media_count} photo${l.media_count > 1 ? 's' : ''}` : ''}
                            </p>
                          </div>
                          <div className="self-start md:hidden">
                            <StatusBadge status={shownStatus} />
                          </div>
                        </div>
                      </td>
                      <td className="hidden px-5 py-3.5 md:table-cell">
                        <span className="rounded-md border border-border bg-secondary/50 px-2 py-0.5 text-[11px] font-semibold uppercase text-foreground">
                          {l.listing_type}
                        </span>
                      </td>
                      <td className="hidden px-5 py-3.5 md:table-cell text-xs text-muted-foreground">
                        <p className="font-medium text-foreground">{l.category ? categoryLabel(l.category) : '-'}</p>
                        <p>
                          {l.city}
                          {l.district ? `, ${l.district}` : ''}
                        </p>
                      </td>
                      <td className="hidden px-5 py-3.5 md:table-cell font-semibold text-foreground tabular-nums">
                        {formatCurrency(l.price_minor, l.currency)}
                        <PromotionNote listing={l} />
                      </td>
                      <td className="hidden px-5 py-3.5 md:table-cell text-xs font-medium text-foreground tabular-nums">
                        {l.stock_qty}
                      </td>
                      <td className="hidden px-5 py-3.5 md:table-cell">
                        <StatusBadge status={shownStatus} />
                      </td>
                      <td className="mt-2.5 block text-right md:mt-0 md:table-cell md:px-5 md:py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          {(l.status === 'draft' || l.status === 'paused') && (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={busy}
                              onClick={() => handlePublish(l)}
                              className="h-8 gap-1 border-accent/30 text-xs text-accent hover:bg-accent/10"
                              title="Publier l'annonce"
                            >
                              <Rocket className="h-3.5 w-3.5" />
                              Publier
                            </Button>
                          )}
                          {isPublic(l) && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setSharing({ listing: l, justPublished: false })}
                              className="h-10 w-10 md:h-8 md:w-8 text-muted-foreground hover:text-accent"
                              title="Partager"
                              aria-label="Partager"
                            >
                              <Share className="h-4 w-4" />
                            </Button>
                          )}
                          {isPublic(l) && (
                            <Button
                              variant="ghost"
                              size="icon"
                              disabled={busy}
                              onClick={() => setPromoting(l)}
                              className={`h-10 w-10 md:h-8 md:w-8 hover:text-accent ${l.regular_price_minor ? 'text-accent' : 'text-muted-foreground'}`}
                              title="Promotion"
                              aria-label="Promotion"
                            >
                              <FeePercentIcon size={17} aria-hidden="true" />
                            </Button>
                          )}
                          {(l.status === 'active' || l.status === 'reserved') && (
                            <Button
                              variant="ghost"
                              size="icon"
                              disabled={busy}
                              onClick={() => handleMarkSold(l)}
                              className="h-10 w-10 md:h-8 md:w-8 text-muted-foreground hover:text-emerald-600"
                              title="Marquer vendue"
                              aria-label="Marquer vendue"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                            </Button>
                          )}
                          {(l.status === 'sold' || l.status === 'paused') && (
                            <Button
                              variant="ghost"
                              size="icon"
                              disabled={busy}
                              onClick={() => openRelist(l)}
                              className="h-10 w-10 md:h-8 md:w-8 text-muted-foreground hover:text-accent"
                              title="Remettre en vente"
                              aria-label="Remettre en vente"
                            >
                              <RotateCcw className="h-4 w-4" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={busy}
                            onClick={() => openEdit(l)}
                            className="h-10 w-10 md:h-8 md:w-8 text-muted-foreground hover:text-foreground"
                            title="Modifier"
                            aria-label="Modifier"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          {l.slug && (
                            <Button
                              asChild
                              variant="ghost"
                              size="icon"
                              className="h-10 w-10 md:h-8 md:w-8 text-muted-foreground hover:text-foreground"
                            >
                              <Link
                                href={`/produit/${l.slug}`}
                                target="_blank"
                                title="Voir sur la boutique"
                                aria-label="Voir sur la boutique"
                              >
                                <ExternalLink className="h-4 w-4" />
                              </Link>
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={busy}
                            onClick={() => setDeleting(l)}
                            className="h-10 w-10 md:h-8 md:w-8 text-muted-foreground hover:text-destructive"
                            title="Supprimer"
                            aria-label="Supprimer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Inline Edit Dialog */}
      <Dialog
        open={Boolean(editing && editForm)}
        onOpenChange={(open) => {
          if (!open) {
            setEditing(null)
            setEditForm(null)
          }
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-display">Modifier l'annonce</DialogTitle>
            <DialogDescription>
              Mettez à jour les informations, le prix, le stock ou les photos sans republier de zéro.
            </DialogDescription>
          </DialogHeader>

          {editForm && (
            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="edit-title">Titre *</Label>
                  <Input
                    id="edit-title"
                    value={editForm.title}
                    onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Catégorie *</Label>
                  <UiSelect
                    value={editForm.category_id}
                    onValueChange={(v) => setEditForm({ ...editForm, category_id: v })}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Choisir une catégorie" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {categoryLabel(c)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </UiSelect>
                </div>

                <div className="space-y-1.5">
                  <Label>Type</Label>
                  <UiSelect
                    value={editForm.listing_type}
                    onValueChange={(v) =>
                      setEditForm({ ...editForm, listing_type: v as ListingType })
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ALL_LISTING_TYPES.map((t) => (
                        <SelectItem key={t} value={t}>
                          {LISTING_TYPE_LABELS[t]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </UiSelect>
                </div>

                <div className="space-y-1.5">
                  <Label>État</Label>
                  <UiSelect
                    value={editForm.condition}
                    onValueChange={(v) =>
                      setEditForm({ ...editForm, condition: v as ListingCondition })
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ALL_CONDITIONS.map((cond) => (
                        <SelectItem key={cond} value={cond}>
                          {CONDITION_LABELS[cond]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </UiSelect>
                </div>

                <div className="space-y-1.5">
                  <Label>Devise</Label>
                  <UiSelect
                    value={editForm.currency}
                    onValueChange={(v) =>
                      setEditForm({ ...editForm, currency: v as CurrencyCode })
                    }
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
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="edit-price">Prix ({editForm.currency}) *</Label>
                  <Input
                    id="edit-price"
                    value={editForm.priceMajor}
                    onChange={(e) => setEditForm({ ...editForm, priceMajor: e.target.value })}
                    inputMode={
                      editForm.currency === 'XAF' || editForm.currency === 'XOF'
                        ? 'numeric'
                        : 'decimal'
                    }
                    required
                  />
                  {editPriceError ? (
                    <p className="text-xs text-destructive">{editPriceError}</p>
                  ) : editing?.regular_price_minor ? (
                    <p className="text-xs text-muted-foreground">
                      Prix hors promotion. Le changer arrête la promotion.
                    </p>
                  ) : editPricePreview ? (
                    <p className="text-xs text-muted-foreground tabular-nums">
                      Affichage: {editPricePreview}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="edit-stock">Quantité en stock *</Label>
                  <Input
                    id="edit-stock"
                    type="number"
                    min="0"
                    value={editOptions?.length ? totalStock(editOptions) : editForm.stockQty}
                    onChange={(e) => setEditForm({ ...editForm, stockQty: e.target.value })}
                    disabled={editOptions?.length !== 0}
                    required
                  />
                  {Boolean(editOptions?.length) && (
                    <p className="text-xs text-muted-foreground">Total de vos options.</p>
                  )}
                </div>

                {editOptions && (
                  <div className="sm:col-span-2">
                    <OptionsField options={editOptions} onChange={setEditOptions} />
                  </div>
                )}
                {editPrices && (
                  <div className="sm:col-span-2">
                    <QuantityPricesField prices={editPrices} currency={editForm.currency} onChange={setEditPrices} />
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="edit-city">Ville *</Label>
                  <CityField
                    id="edit-city"
                    value={editForm.city}
                    onChange={(city) => setEditForm({ ...editForm, city: city })}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="edit-district">Quartier</Label>
                  <Input
                    id="edit-district"
                    value={editForm.district}
                    onChange={(e) => setEditForm({ ...editForm, district: e.target.value })}
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="edit-desc">Description</Label>
                  <Textarea
                    id="edit-desc"
                    rows={3}
                    value={editForm.description}
                    onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  />
                </div>

                <div className="flex items-center justify-between rounded-lg border border-border bg-secondary/20 p-3 sm:col-span-2">
                  <div>
                    <p className="text-sm font-medium text-foreground">Prix négociable</p>
                    <p className="text-xs text-muted-foreground">
                      Les acheteurs peuvent vous proposer un autre prix. Sans cela, ils commandent au prix affiché.
                    </p>
                  </div>
                  <Switch
                    checked={editForm.is_negotiable}
                    onCheckedChange={(checked) =>
                      setEditForm({ ...editForm, is_negotiable: checked })
                    }
                    aria-label="Prix négociable"
                  />
                </div>

                <div className="sm:col-span-2">
                  <FulfillmentFields
                    modes={editForm.fulfillment_modes}
                    fees={editForm.delivery_fees}
                    currency={editForm.currency}
                    onToggleMode={toggleEditFulfillment}
                    onFeesChange={(delivery_fees) => setEditForm({ ...editForm, delivery_fees })}
                  />
                </div>

                <div className="space-y-2 sm:col-span-2">
                  <div className="flex items-center justify-between">
                    <Label>Photos de l'annonce</Label>
                    <div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        multiple
                        hidden
                        onChange={handleUploadEditMedia}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={uploadingMedia}
                        onClick={() => fileInputRef.current?.click()}
                        className="h-8 gap-1.5 text-xs"
                      >
                        {uploadingMedia ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Upload className="h-3.5 w-3.5" />
                        )}
                        Ajouter des photos
                      </Button>
                    </div>
                  </div>
                  {loadingMedia ? (
                    <div className="h-16 animate-pulse rounded-lg bg-secondary/50" />
                  ) : editMedia.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                      Aucune photo enregistrée pour cette annonce.
                    </p>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                      {editMedia.map((m) => (
                        <div
                          key={m.id}
                          className="group relative aspect-square overflow-hidden rounded-lg border border-border bg-secondary"
                        >
                          <Image
                            src={m.thumbnail_url ?? m.public_url}
                            alt="Photo annonce"
                            fill
                            sizes="96px"
                            unoptimized
                            className="object-cover"
                          />
                          {m.is_primary && (
                            <span className="absolute bottom-1 left-1 rounded bg-primary/90 px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground">
                              Principale
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteEditMedia(m.id)}
                            aria-label="Supprimer la photo"
                            title="Supprimer la photo"
                            className="absolute right-1 top-1 inline-flex h-6 w-6 items-center justify-center rounded-full bg-background/90 text-foreground shadow-xs hover:text-destructive"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setEditing(null)
                    setEditForm(null)
                  }}
                >
                  Annuler
                </Button>
                <Button type="submit" disabled={savingEdit}>
                  {savingEdit ? 'Enregistrement...' : 'Enregistrer les modifications'}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <PromotionDialog
        listing={promoting}
        onClose={() => setPromoting(null)}
        onSaved={(saved) =>
          setListings((prev) =>
            prev.map((l) =>
              l.id === saved.id
                ? {
                    ...l,
                    price_minor: saved.price_minor,
                    regular_price_minor: saved.regular_price_minor,
                    promo_ends_at: saved.promo_ends_at,
                  }
                : l,
            ),
          )
        }
      />

      {/* Relist Dialog */}
      <Dialog open={Boolean(relisting)} onOpenChange={(open) => !open && setRelisting(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Remettre en vente</DialogTitle>
            <DialogDescription>
              Indiquez le stock disponible pour réactiver «{'\u00a0'}{relisting?.title}{'\u00a0'}».
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleConfirmRelist} className="space-y-4">
            {relistOptions === null ? (
              <div className="flex justify-center py-6">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-label="Chargement" />
              </div>
            ) : relistOptions.length > 0 ? (
              <OptionsField options={relistOptions} onChange={setRelistOptions} />
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor="relist-qty">Stock à remettre en vente</Label>
                <Input
                  id="relist-qty"
                  type="number"
                  min="1"
                  value={relistQty}
                  onChange={(e) => setRelistQty(e.target.value)}
                  required
                />
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRelisting(null)}>
                Annuler
              </Button>
              <Button type="submit" disabled={confirmingRelist || relistOptions === null}>
                {confirmingRelist ? 'Activation...' : 'Remettre en vente'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ShareDialog
        listing={sharing?.listing ?? null}
        justPublished={sharing?.justPublished ?? false}
        onClose={() => setSharing(null)}
      />

      {/* Delete Confirmation Dialog */}
      <Dialog open={Boolean(deleting)} onOpenChange={(open) => !open && setDeleting(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Supprimer l'annonce</DialogTitle>
            <DialogDescription>
              Voulez-vous vraiment supprimer « {deleting?.title} » ? Cette action retire définitivement l'annonce de votre catalogue.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleting(null)}>
              Annuler
            </Button>
            <Button
              variant="destructive"
              disabled={confirmingDelete}
              onClick={handleConfirmDelete}
            >
              {confirmingDelete ? 'Suppression...' : 'Supprimer'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
