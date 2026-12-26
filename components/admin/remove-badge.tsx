'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Loader2 } from '@/components/icons'
import { getErrorMessage } from '@/components/admin/admin-kit'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { v2Admin } from '@/lib/v2/client'

/** Takes a badge back. The seller reads why, and keeps their shop. */
export function RemoveBadge({ userId, name, onRemoved }: { userId: string; name: string; onRemoved: () => void }) {
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function remove(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    if (!note.trim()) {
      setProblem('Dites au vendeur pourquoi son badge est retiré.')
      return
    }
    setBusy(true)
    try {
      await v2Admin.removeSellerBadge(userId, note.trim())
      toast.success('Badge retiré. Le vendeur est prévenu.')
      setOpen(false)
      setNote('')
      onRemoved()
    } catch (err) {
      setProblem(getErrorMessage(err, "Le badge n'a pas été retiré."))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        setProblem(null)
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" className="min-h-11 px-4" aria-label={`Retirer le badge de ${name}`}>
          Retirer le badge
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={remove} className="space-y-5">
          <DialogHeader>
            <DialogTitle className="leading-snug text-balance">Retirer le badge de {name} ?</DialogTitle>
            <DialogDescription>
              Ses annonces restent en ligne, comme celles d&apos;un particulier. Cette personne pourra envoyer un nouveau dossier.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="badge-note">Message au vendeur</Label>
            <Textarea
              id="badge-note"
              rows={3}
              maxLength={1000}
              value={note}
              aria-invalid={problem ? true : undefined}
              aria-describedby="badge-problem"
              onChange={(e) => {
                setNote(e.target.value)
                setProblem(null)
              }}
              placeholder="Ce qui ne correspond plus"
            />
            <p id="badge-problem" role="alert" className="text-sm font-medium text-destructive">
              {problem}
            </p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>
              Garder le badge
            </Button>
            <Button type="submit" variant="destructive" disabled={busy}>
              {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
              Retirer le badge
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
