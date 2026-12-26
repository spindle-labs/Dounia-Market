'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  ShieldCheck,
  Building2,
  Store as StoreIcon,
  Save,
  PlusCircle,
  Pencil,
  Loader2,
  Star,
  Truck,
} from '@/components/icons'
import { DeliveryRatesDialog } from '@/components/merchant/delivery-rates-dialog'
import { toast } from 'sonner'
import { useAuth } from '@/stores/auth'
import { v2Sellers, v2Stores } from '@/lib/v2/client'
import { formatRatingFromBp } from '@/lib/v2/money'
import type { SellerMeResponse, Store, StoreStatus, StoreType } from '@/lib/v2/types'
import {
  ALL_STORE_TYPES,
  COUNTRY_OPTIONS,
  EmptyState,
  LoadingRows,
  PageHeader,
  STORE_TYPE_LABELS,
  StatusBadge,
  getErrorMessage,
  getVerificationSummary,
} from '@/components/merchant/merchant-kit'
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
import { Textarea } from '@/components/ui/textarea'

export default function MerchantSettingsPage() {
  const authStatus = useAuth((s) => s.status)
  const refreshSeller = useAuth((s) => s.refreshSeller)

  const [loading, setLoading] = useState(true)
  const [sellerMe, setSellerMe] = useState<SellerMeResponse | null>(null)
  const [stores, setStores] = useState<Store[]>([])

  // Seller profile editor
  const [businessName, setBusinessName] = useState('')
  const [bio, setBio] = useState('')
  const [city, setCity] = useState('')
  const [countryCode, setCountryCode] = useState('TD')
  const [savingProfile, setSavingProfile] = useState(false)

  // Store create / edit dialog
  const [storeDialogOpen, setStoreDialogOpen] = useState(false)
  const [editingStore, setEditingStore] = useState<Store | null>(null)
  const [storeName, setStoreName] = useState('')
  const [storeSlug, setStoreSlug] = useState('')
  const [storeDesc, setStoreDesc] = useState('')
  const [storeCity, setStoreCity] = useState('')
  const [storeCountry, setStoreCountry] = useState('TD')
  const [storeType, setStoreType] = useState<StoreType>('business')
  const [storeStatus, setStoreStatus] = useState<StoreStatus>('active')
  const [savingStore, setSavingStore] = useState(false)
  const [ratesStore, setRatesStore] = useState<Store | null>(null)

  const profile = sellerMe?.profile
  const verified = profile?.verification_status === 'verified'

  useEffect(() => {
    if (authStatus !== 'authenticated') return
    let active = true

    Promise.allSettled([v2Sellers.me(), v2Stores.listMine()])
      .then(([profRes, storesRes]) => {
        if (!active) return
        if (profRes.status === 'fulfilled') {
          const data = profRes.value
          setSellerMe(data)
          const p = data.profile
          setBusinessName(p.business_name || '')
          setBio(p.bio || '')
          setCity(p.city || '')
          setCountryCode(p.country_code || 'TD')
          if (data.stores) setStores(data.stores)
        }
        if (storesRes.status === 'fulfilled') {
          setStores(storesRes.value.stores ?? [])
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [authStatus])

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingProfile(true)
    try {
      const updated = await v2Sellers.updateMe({
        business_name: verified ? undefined : businessName.trim() || undefined,
        bio: bio.trim() || undefined,
        city: city.trim() || undefined,
        country_code: countryCode,
      })
      setSellerMe(updated)
      await refreshSeller()
      toast.success('Profil vendeur mis à jour.')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Impossible de mettre à jour le profil vendeur.'))
    } finally {
      setSavingProfile(false)
    }
  }

  const openCreateStore = () => {
    setEditingStore(null)
    setStoreName('')
    setStoreSlug('')
    setStoreDesc('')
    setStoreCity(city || "N'Djamena")
    setStoreCountry(countryCode || 'TD')
    setStoreType('business')
    setStoreStatus('active')
    setStoreDialogOpen(true)
  }

  const openEditStore = (store: Store) => {
    setEditingStore(store)
    setStoreName(store.name)
    setStoreSlug(store.slug)
    setStoreDesc(store.description || '')
    setStoreCity(store.city || '')
    setStoreCountry(store.country_code || 'TD')
    setStoreType(store.store_type)
    setStoreStatus(store.status)
    setStoreDialogOpen(true)
  }

  const handleSaveStore = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!storeName.trim()) {
      toast.error('Le nom de la boutique est requis.')
      return
    }
    setSavingStore(true)
    try {
      if (editingStore) {
        const updated = await v2Stores.update(editingStore.id, {
          name: storeName.trim(),
          description: storeDesc.trim() || undefined,
          city: storeCity.trim() || undefined,
          country_code: storeCountry,
          status: storeStatus === 'paused' ? 'paused' : 'active',
        })
        setStores((prev) => prev.map((s) => (s.id === editingStore.id ? updated : s)))
        toast.success('Boutique mise à jour.')
      } else {
        const created = await v2Stores.create({
          name: storeName.trim(),
          slug: storeSlug.trim() || undefined,
          description: storeDesc.trim() || undefined,
          city: storeCity.trim() || undefined,
          country_code: storeCountry,
          store_type: storeType === 'personal' ? 'personal' : 'business',
        })
        setStores((prev) => [created, ...prev])
        toast.success('Nouvelle boutique créée.')
      }
      await refreshSeller()
      setStoreDialogOpen(false)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Impossible d\'enregistrer la boutique.'))
    } finally {
      setSavingStore(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <PageHeader
        title="Boutique, profil et vérification"
        subtitle="Votre profil vendeur, vos boutiques et la vérification de votre compte."
      />

      {loading ? (
        <LoadingRows count={5} />
      ) : (
        <>
          {/* Verification overview */}
          <div className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-6 shadow-soft sm:flex-row sm:items-center">
            <div className="flex items-start gap-4">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-base font-bold text-foreground">
                    {getVerificationSummary(profile?.verification_status, profile?.tier)}
                  </h2>
                  <StatusBadge status={profile?.verification_status || 'unverified'} />
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {verified && profile?.tier === 2
                    ? `${profile.business_name ?? ''}${profile.tax_id_masked ? `, NIF ${profile.tax_id_masked}` : ''}`
                    : profile?.verification_status === 'pending'
                      ? 'Votre dossier est entre les mains de notre équipe.'
                      : verified && profile?.tier === 1
                        ? 'Une entreprise vérifiée peut en plus ouvrir plusieurs boutiques.'
                        : 'Le badge vert rassure les acheteurs.'}
                </p>
                {!(verified && profile?.tier === 2) && (
                  <Link
                    href="/devenir-vendeur"
                    className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-accent underline-offset-4 hover:underline"
                  >
                    {profile?.verification_status === 'pending'
                      ? 'Suivre mon dossier'
                      : verified && profile?.tier === 1
                        ? "Vendre au nom d'une entreprise"
                        : 'Faire vérifier mon compte'}
                  </Link>
                )}
              </div>
            </div>
            {profile && profile.rating_count === 0 && (
              <p className="text-sm text-muted-foreground">Aucun avis pour l&apos;instant</p>
            )}
            {profile && profile.rating_count > 0 && (
              <div className="flex items-center gap-2 rounded-lg border border-border bg-secondary/30 px-3 py-2 text-xs">
                <Star className="h-4 w-4 text-amber-500" />
                <span className="font-semibold text-foreground tabular-nums">
                  {formatRatingFromBp(profile.rating_avg_bp)} / 5
                </span>
                <span className="text-muted-foreground tabular-nums">
                  ({profile.rating_count} avis)
                </span>
              </div>
            )}
          </div>

          {/* Profile Editor */}
          <form
            onSubmit={handleSaveProfile}
            className="space-y-5 rounded-xl border border-border bg-card p-6 shadow-soft"
          >
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
              <Building2 className="h-4 w-4 text-accent" />
              Profil vendeur
            </h3>

            <div className="grid gap-4 sm:grid-cols-2">
              {/* The name that was checked is the one buyers see: it no longer changes here. */}
              {!verified && (
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="business-name">Nom commercial ou marque</Label>
                  <Input
                    id="business-name"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="Ex : Maison Sahel Électronique"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="profile-city">Ville principale</Label>
                <CityField
                  id="profile-city"
                  value={city}
                  onChange={(city) => setCity(city)}
                  country={countryCode}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Pays</Label>
                <UiSelect value={countryCode} onValueChange={setCountryCode}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {COUNTRY_OPTIONS.map((c) => (
                      <SelectItem key={c.code} value={c.code}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </UiSelect>
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="profile-bio">Présentation</Label>
                <Textarea
                  id="profile-bio"
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Décrivez votre activité, vos délais de préparation et vos spécialités..."
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={savingProfile} className="gap-2">
                {savingProfile ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Enregistrer le profil
              </Button>
            </div>
          </form>

          {/* Multi-store Manager */}
          <div className="overflow-hidden rounded-xl border border-border bg-card shadow-soft">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-5">
              <div>
                <h3 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
                  <StoreIcon className="h-4 w-4 text-accent" />
                  Mes boutiques ({stores.length})
                </h3>
                <p className="text-xs text-muted-foreground">
                  Créez et pilotez une ou plusieurs vitrines personnelles ou professionnelles.
                </p>
              </div>
              <Button size="sm" onClick={openCreateStore} className="gap-1.5">
                <PlusCircle className="h-4 w-4" />
                Nouvelle boutique
              </Button>
            </div>

            {stores.length === 0 ? (
              <div className="p-8">
                <EmptyState
                  title="Aucune boutique enregistrée"
                  message="Créez votre première boutique pour regrouper vos annonces sous une vitrine dédiée."
                  action={
                    <Button size="sm" onClick={openCreateStore}>
                      Créer une boutique
                    </Button>
                  }
                />
              </div>
            ) : (
              <div className="divide-y divide-border">
                {stores.map((store) => (
                  <div
                    key={store.id}
                    className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-foreground">{store.name}</p>
                        <StatusBadge status={store.status} />
                        <span className="rounded-md border border-border bg-secondary/40 px-2 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">
                          {STORE_TYPE_LABELS[store.store_type] || store.store_type}
                        </span>
                      </div>
                      <p className="mt-1 font-mono text-xs text-muted-foreground">
                        /{store.slug}
                        {store.city ? ` | ${store.city}` : ''} ({store.country_code})
                      </p>
                      {store.description && (
                        <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                          {store.description}
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setRatesStore(store)}
                        className="gap-1.5 text-xs"
                      >
                        <Truck className="h-3.5 w-3.5" />
                        Frais par ville
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEditStore(store)}
                        className="gap-1.5 text-xs"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Modifier
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {ratesStore && <DeliveryRatesDialog store={ratesStore} onClose={() => setRatesStore(null)} />}

      {/* Create / Edit Store Dialog */}
      <Dialog open={storeDialogOpen} onOpenChange={setStoreDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display">
              {editingStore ? 'Modifier la boutique' : 'Créer une boutique'}
            </DialogTitle>
            <DialogDescription>
              {editingStore
                ? 'Mettez à jour les informations et la visibilité de votre vitrine.'
                : 'Ouvrez une nouvelle vitrine rattachée à votre compte vendeur.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveStore} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="store-name">Nom *</Label>
              <Input
                id="store-name"
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                required
              />
            </div>

            {!editingStore && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="store-slug">Slug (optionnel)</Label>
                  <Input
                    id="store-slug"
                    value={storeSlug}
                    onChange={(e) => setStoreSlug(e.target.value)}
                    placeholder="maison-sahel"
                    className="font-mono text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Type</Label>
                  <UiSelect value={storeType} onValueChange={(v) => setStoreType(v as StoreType)}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ALL_STORE_TYPES.map((t) => (
                        <SelectItem key={t} value={t}>
                          {STORE_TYPE_LABELS[t]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </UiSelect>
                </div>
              </div>
            )}

            {editingStore && (
              <div className="space-y-1.5">
                <Label>Statut de la boutique</Label>
                <UiSelect
                  value={storeStatus}
                  onValueChange={(v) => setStoreStatus(v as StoreStatus)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="paused">En pause</SelectItem>
                  </SelectContent>
                </UiSelect>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="store-city">Ville</Label>
                <CityField
                  id="store-city"
                  value={storeCity}
                  onChange={(city) => setStoreCity(city)}
                  country={storeCountry}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Pays</Label>
                <UiSelect value={storeCountry} onValueChange={setStoreCountry}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {COUNTRY_OPTIONS.map((c) => (
                      <SelectItem key={c.code} value={c.code}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </UiSelect>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="store-desc">Description</Label>
              <Textarea
                id="store-desc"
                rows={3}
                value={storeDesc}
                onChange={(e) => setStoreDesc(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setStoreDialogOpen(false)}>
                Annuler
              </Button>
              <Button type="submit" disabled={savingStore}>
                {savingStore ? 'Enregistrement...' : 'Enregistrer'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
