'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Question } from '@/components/steps'
import { Button } from '@/components/ui/button'
import { v2Sellers } from '@/lib/v2/client'
import { useAuth } from '@/stores/auth'

/** When a check cannot be done yet, selling as a private person stays possible. */
export function NotOpenYet({ title, selling, onBack }: { title: string; selling: boolean; onBack?: () => void }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  async function sell() {
    setBusy(true)
    try {
      if (!selling) {
        await v2Sellers.activate()
        await useAuth.getState().checkSession(true)
      }
      router.push('/vendeur/produits/nouveau')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Un problème est survenu. Réessayez.')
      setBusy(false)
    }
  }

  return (
    <div className="container-page py-14">
      <div className="mx-auto max-w-xl">
        <Question title={title}>
          {selling
            ? "Vos annonces restent en ligne, et vous pouvez en publier d'autres comme particulier."
            : "Vous pouvez déjà vendre comme particulier : votre boutique s'ouvre tout de suite."}
        </Question>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button
            onClick={sell}
            disabled={busy}
            className="h-12 bg-accent px-8 text-[0.9375rem] font-semibold text-accent-foreground hover:bg-accent/90"
          >
            Publier une annonce
          </Button>
          {onBack && (
            <Button variant="outline" onClick={onBack} disabled={busy} className="h-12 px-8 text-[0.9375rem]">
              Revenir aux choix
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
