'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  Save,
  Rocket,
  Package,
  Sparkles,
  MapPin,
  ImagePlus,
  X,
  Star,
  Loader2,
} from '@/components/icons'
import { toast } from 'sonner'
import { useAuth } from '@/stores/auth'
import { v2Catalog, v2Stores, v2UploadListingMedia } from '@/lib/v2/client'
import {
  formatMinor,
  isZeroDecimalCurrency,
  parseMajorToMinor,
  SUPPORTED_CURRENCIES,
} from '@/lib/v2/money'
import type {
  Category,
  CurrencyCode,
  FulfillmentMode,
  ListingCondition,
  ListingType,
  ListingVariantInput,
  QuantityPrice,
  Store,
} from '@/lib/v2/types'
import {
  ALL_CONDITIONS,
  ALL_LISTING_TYPES,
  CONDITION_LABELS,
  LISTING_TYPE_LABELS,
  PageHeader,
  getErrorMessage,
} from '@/components/merchant/merchant-kit'
import { FulfillmentFields, parseDeliveryFees } from '@/components/merchant/fulfillment-fields'
import {
  OptionsField,
  parseOptions,
  totalStock,
  type OptionDraft,
} from '@/components/merchant/options-field'
import {
  parseQuantityPrices,
  QuantityPricesField,
  type QuantityPriceDraft,
} from '@/components/merchant/quantity-prices-field'
import { categoryLabel } from '@/components/shop/categories-meta'
import { Button } from '@/components/ui/button'
import { CityField } from '@/components/ui/city-field'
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

interface QueuedPhoto {
  id: string
  file: File
  previewUrl: string
}

export default function NewProductPage() {
  const router = useRouter()
  const authStatus = useAuth((s) => s.status)
  const seller = useAuth((s) => s.seller)

  const [categories, setCategories] = useState<Category[]>([])
  const [stores, setStores] = useState<Store[]>([])
  const [loadingMeta, setLoadingMeta] = useState(true)

  const [storeId, setStoreId] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [listingType, setListingType] = useState<ListingType>('c2c')
  const [condition, setCondition] = useState<ListingCondition>('new')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [currency, setCurrency] = useState<CurrencyCode>('XAF')
  const [priceInput, setPriceInput] = useState('')
  const [stockQty, setStockQty] = useState('1')
  const [options, setOptions] = useState<OptionDraft[]>([])
  const [quantityPrices, setQuantityPrices] = useState<QuantityPriceDraft[]>([])
  const [isNegotiable, setIsNegotiable] = useState(false)
  const [fulfillmentModes, setFulfillmentModes] = useState<FulfillmentMode[]>([
    'pickup',
    'local_delivery',
  ])
  const [deliveryFees, setDeliveryFees] = useState({ local_delivery: '', shipping: '' })
  const [city, setCity] = useState(seller?.profile.city || "N'Djamena")
  const [district, setDistrict] = useState('')

  const [photos, setPhotos] = useState<QueuedPhoto[]>([])
  const [primaryIdx, setPrimaryIdx] = useState(0)
  const [submittingMode, setSubmittingMode] = useState<'draft' | 'active' | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const photoCounterRef = useRef(0)

  useEffect(() => {
    if (authStatus !== 'authenticated') return
    let active = true

    Promise.allSettled([v2Catalog.listCategories(), v2Stores.listMine()])
      .then(([catRes, storeRes]) => {
        if (!active) return
        if (catRes.status === 'fulfilled') {
          const items = (catRes.value.items ?? []).filter((c) => c.is_active)
          setCategories(items)
          if (items.length > 0) setCategoryId(items[0].id)
        } else {
          toast.error('Impossible de charger les catégories.')
        }
        if (storeRes.status === 'fulfilled') {
          const list = storeRes.value.stores ?? []
          setStores(list)
          const firstActive = list.find((s) => s.status === 'active') || list[0]
          if (firstActive) setStoreId(firstActive.id)
        }
      })
      .finally(() => {
        if (active) setLoadingMeta(false)
      })

    return () => {
      active = false
    }
  }, [authStatus])

  const photosRef = useRef<QueuedPhoto[]>([])
  useEffect(() => {
    photosRef.current = photos
  }, [photos])

  useEffect(() => {
    return () => {
      for (const p of photosRef.current) {
        URL.revokeObjectURL(p.previewUrl)
      }
    }
  }, [])

  const handleToggleFulfillment = (mode: FulfillmentMode, checked: boolean) => {
    setFulfillmentModes((prev) =>
      checked ? Array.from(new Set([...prev, mode])) : prev.filter((m) => m !== mode),
    )
  }

  const handleAddFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || [])
    if (selected.length === 0) return
    const next: QueuedPhoto[] = selected.map((file) => {
      photoCounterRef.current += 1
      return {
        id: `photo-${photoCounterRef.current}`,
        file,
        previewUrl: URL.createObjectURL(file),
      }
    })
    setPhotos((prev) => [...prev, ...next].slice(0, 10))
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleRemovePhoto = (index: number) => {
    setPhotos((prev) => {
      const target = prev[index]
      if (target) URL.revokeObjectURL(target.previewUrl)
      const next = prev.filter((_, i) => i !== index)
      if (primaryIdx >= next.length) {
        setPrimaryIdx(0)
      } else if (index < primaryIdx) {
        setPrimaryIdx((p) => Math.max(0, p - 1))
      }
      return next
    })
  }

  const submitListing = async (targetStatus: 'draft' | 'active') => {
    if (!title.trim()) {
      toast.error("Veuillez renseigner le titre de l'annonce.")
      return
    }
    if (!categoryId) {
      toast.error('Veuillez sélectionner une catégorie.')
      return
    }
    if (!city.trim()) {
      toast.error('Veuillez indiquer la ville.')
      return
    }
    if (fulfillmentModes.length === 0) {
      toast.error('Sélectionnez au moins un mode de remise.')
      return
    }

    let priceMinor: number
    let feeFields: ReturnType<typeof parseDeliveryFees>
    try {
      feeFields = parseDeliveryFees(fulfillmentModes, deliveryFees, currency)
    } catch {
      toast.error('Frais de livraison invalides.')
      return
    }
    try {
      priceMinor = parseMajorToMinor(priceInput, currency)
      if (priceMinor <= 0) {
        toast.error('Veuillez indiquer un prix supérieur à 0.')
        return
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Prix invalide.')
      return
    }

    let prices: QuantityPrice[] = []
    try {
      prices = parseQuantityPrices(quantityPrices, priceMinor, currency)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Prix par quantité invalides.'))
      return
    }

    let variants: ListingVariantInput[] = []
    try {
      variants = parseOptions(options)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Options invalides.'))
      return
    }
    const parsedStock = options.length > 0 ? totalStock(options) : Number.parseInt(stockQty, 10)
    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      toast.error('La quantité en stock doit être un entier positif ou nul.')
      return
    }

    setSubmittingMode(targetStatus)
    try {
      const created = await v2Catalog.createListing({
        store_id: storeId || undefined,
        category_id: categoryId,
        title: title.trim(),
        description: description.trim() || undefined,
        condition,
        listing_type: listingType,
        price_minor: priceMinor,
        currency,
        stock_qty: parsedStock,
        variants: variants.length > 0 ? variants : undefined,
        quantity_prices: prices.length > 0 ? prices : undefined,
        is_negotiable: isNegotiable,
        fulfillment_modes: fulfillmentModes,
        ...feeFields,
        city: city.trim(),
        district: district.trim() || undefined,
        status: targetStatus,
      })

      let failedUploads = 0
      for (let i = 0; i < photos.length; i += 1) {
        try {
          await v2UploadListingMedia(created.id, photos[i].file, {
            isPrimary: i === primaryIdx,
            sortOrder: i,
          })
        } catch {
          failedUploads += 1
        }
      }

      if (failedUploads > 0) {
        toast.warning(
          failedUploads > 1
            ? `Annonce créée, mais ${failedUploads} photos n'ont pas pu être envoyées. Ajoutez-les depuis la liste.`
            : "Annonce créée, mais une photo n'a pas pu être envoyée. Ajoutez-la depuis la liste.",
        )
      } else if (targetStatus !== 'active') {
        toast.success('Brouillon enregistré.')
      }

      router.push(targetStatus === 'active' ? `/vendeur/produits?publiee=${created.id}` : '/vendeur/produits')
    } catch (err) {
      toast.error(getErrorMessage(err, "Erreur lors de la création de l'annonce."))
    } finally {
      setSubmittingMode(null)
    }
  }

  let pricePreview: string | null = null
  let priceError: string | null = null
  if (priceInput.trim()) {
    try {
      const minor = parseMajorToMinor(priceInput, currency)
      pricePreview = formatMinor(minor, currency)
    } catch (err) {
      priceError = err instanceof Error ? err.message : 'Prix invalide'
    }
  }

  const zeroDecimal = isZeroDecimalCurrency(currency)

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm" className="gap-1.5 text-xs text-muted-foreground">
          <Link href="/vendeur/produits">
            <ArrowLeft className="h-3.5 w-3.5" />
            Retour à mes annonces
          </Link>
        </Button>
      </div>

      <PageHeader
        title="Créer une nouvelle annonce"
        subtitle="Des photos nettes et un prix juste font vendre plus vite."
      />

      {loadingMeta ? (
        <div className="flex items-center justify-center rounded-xl border border-border bg-card p-12 text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-accent" />
          Chargement des catégories et boutiques...
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            submitListing('active')
          }}
          className="space-y-6"
        >
          <section className="space-y-4 rounded-xl border border-border bg-card p-6 shadow-soft">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
              <Package className="h-4 w-4 text-accent" />
              Informations générales
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              {stores.length > 0 && (
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Boutique de publication</Label>
                  <UiSelect value={storeId} onValueChange={setStoreId}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Sélectionner une boutique" />
                    </SelectTrigger>
                    <SelectContent>
                      {stores.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.name} ({s.store_type === 'business' ? 'Pro' : 'Personnelle'})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </UiSelect>
                </div>
              )}

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="title">Titre de l'annonce *</Label>
                <Input
                  id="title"
                  placeholder="Ex : iPhone 13 128 Go, Ordinateur Lenovo i5, Lait Guigoz 800g..."
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label>Catégorie *</Label>
                <UiSelect value={categoryId} onValueChange={setCategoryId}>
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
                <Label>Type d'annonce *</Label>
                <UiSelect value={listingType} onValueChange={(v) => setListingType(v as ListingType)}>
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
                <Label>État de l'article *</Label>
                <UiSelect
                  value={condition}
                  onValueChange={(v) => setCondition(v as ListingCondition)}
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

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="description">Description détaillée</Label>
                <Textarea
                  id="description"
                  rows={4}
                  placeholder="Précisez l'état réel, les accessoires inclus, la garantie ou la provenance..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
            </div>
          </section>

          <section className="space-y-4 rounded-xl border border-border bg-card p-6 shadow-soft">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
              <Sparkles className="h-4 w-4 text-accent" />
              Prix et disponibilité
            </h2>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Devise *</Label>
                <UiSelect value={currency} onValueChange={(v) => setCurrency(v as CurrencyCode)}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SUPPORTED_CURRENCIES.map((cur) => (
                      <SelectItem key={cur} value={cur}>
                        {cur}
                        {cur === 'XAF' || cur === 'XOF' ? ' (FCFA)' : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </UiSelect>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="price">Prix unitaire ({currency}) *</Label>
                <Input
                  id="price"
                  value={priceInput}
                  onChange={(e) => setPriceInput(e.target.value)}
                  inputMode={zeroDecimal ? 'numeric' : 'decimal'}
                  placeholder={zeroDecimal ? 'Ex : 25000' : 'Ex : 49.90'}
                  required
                />
                {priceError ? (
                  <p className="text-xs text-destructive">{priceError}</p>
                ) : pricePreview ? (
                  <p className="text-xs font-medium text-accent tabular-nums">
                    Prix affiché: {pricePreview}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    {zeroDecimal ? 'Montant entier sans décimales.' : "Jusqu'à 2 décimales."}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="stock">Quantité en stock *</Label>
                <Input
                  id="stock"
                  type="number"
                  min="0"
                  value={options.length > 0 ? totalStock(options) : stockQty}
                  onChange={(e) => setStockQty(e.target.value)}
                  disabled={options.length > 0}
                  required
                />
                {options.length > 0 && (
                  <p className="text-xs text-muted-foreground">Total de vos options.</p>
                )}
              </div>
            </div>

            <OptionsField options={options} onChange={setOptions} />
            <QuantityPricesField prices={quantityPrices} currency={currency} onChange={setQuantityPrices} />

            <div className="flex items-center justify-between rounded-lg border border-border bg-secondary/20 p-3.5">
              <div>
                <p className="text-sm font-medium text-foreground">Prix négociable</p>
                <p className="text-xs text-muted-foreground">
                  Les acheteurs peuvent vous proposer un autre prix. Sans cela, ils commandent au prix affiché.
                </p>
              </div>
              <Switch
                checked={isNegotiable}
                onCheckedChange={setIsNegotiable}
                aria-label="Prix négociable"
              />
            </div>
          </section>

          <section className="space-y-4 rounded-xl border border-border bg-card p-6 shadow-soft">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
              <MapPin className="h-4 w-4 text-accent" />
              Localisation et modes de remise
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="city">Ville *</Label>
                <CityField
                  id="city"
                  value={city}
                  onChange={(city) => setCity(city)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="district">Quartier (optionnel)</Label>
                <Input
                  id="district"
                  placeholder="Ex : Klemat, Moursal, Chagoua..."
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                />
              </div>
            </div>

            <FulfillmentFields
              modes={fulfillmentModes}
              fees={deliveryFees}
              currency={currency}
              onToggleMode={handleToggleFulfillment}
              onFeesChange={setDeliveryFees}
            />
          </section>

          <section className="space-y-4 rounded-xl border border-border bg-card p-6 shadow-soft">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
                <ImagePlus className="h-4 w-4 text-accent" />
                Photos de l'article ({photos.length}/10)
              </h2>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={handleAddFiles}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={photos.length >= 10}
              >
                Ajouter des photos
              </Button>
            </div>

            {photos.length === 0 ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full flex-col items-center justify-center rounded-xl border border-dashed border-border bg-secondary/20 px-6 py-10 text-center transition-colors hover:border-accent/50"
              >
                <ImagePlus className="mb-2 h-8 w-8 text-muted-foreground" />
                <p className="text-sm font-medium text-foreground">
                  Cliquez pour ajouter vos photos (JPG, PNG, WebP)
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  La première image sélectionnée sera utilisée comme photo principale.
                </p>
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {photos.map((photo, idx) => (
                  <div
                    key={photo.id}
                    className={`group relative aspect-square overflow-hidden rounded-xl border ${
                      idx === primaryIdx ? 'border-accent ring-2 ring-accent/30' : 'border-border'
                    }`}
                  >
                    <Image
                      src={photo.previewUrl}
                      alt={`Photo ${idx + 1}`}
                      fill
                      sizes="160px"
                      unoptimized
                      className="object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemovePhoto(idx)}
                      aria-label="Retirer cette photo"
                      title="Retirer cette photo"
                      className="absolute right-1.5 top-1.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm hover:text-destructive"
                    >
                      <X className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrimaryIdx(idx)}
                      aria-label="Définir comme photo principale"
                      title="Définir comme photo principale"
                      className={`absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                        idx === primaryIdx
                          ? 'bg-accent text-accent-foreground'
                          : 'bg-background/90 text-foreground hover:bg-background'
                      }`}
                    >
                      <Star className="h-3 w-3" />
                      {idx === primaryIdx ? 'Principale' : 'Choisir'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <Button asChild variant="outline">
              <Link href="/vendeur/produits">Annuler</Link>
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={submittingMode !== null}
              onClick={() => submitListing('draft')}
              className="gap-2"
            >
              {submittingMode === 'draft' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Enregistrer en brouillon
            </Button>
            <Button type="submit" disabled={submittingMode !== null} className="gap-2">
              {submittingMode === 'active' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Rocket className="h-4 w-4" />
              )}
              Publier maintenant
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}
