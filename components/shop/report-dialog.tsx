'use client'

import { useState } from 'react'
import { Loader2 } from '@/components/icons'
import { toast } from 'sonner'
import { v2Trust } from '@/lib/v2/client'
import type { ReportTargetType } from '@/lib/v2/types'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import {
  Select as RadixSelect,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { REPORT_REASONS } from './v2-labels'

const TITLES: Partial<Record<ReportTargetType, string>> = {
  listing: 'Signaler cette annonce',
  question: 'Signaler cette question',
}

/** Open while there is a target. */
export function ReportDialog({
  target,
  onClose,
}: {
  target: { type: ReportTargetType; id: string } | null
  onClose: () => void
}) {
  const [reason, setReason] = useState<string>('fraud')
  const [details, setDetails] = useState('')
  const [sending, setSending] = useState(false)

  async function send(e: React.FormEvent) {
    e.preventDefault()
    if (!target) return
    setSending(true)
    try {
      await v2Trust.createReport({
        target_type: target.type,
        target_id: target.id,
        reason,
        details: details.trim() || undefined,
      })
      setDetails('')
      onClose()
      toast.success('Signalement envoyé. Merci de votre vigilance.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Signalement impossible.')
    } finally {
      setSending(false)
    }
  }

  return (
    <Dialog open={Boolean(target)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{(target && TITLES[target.type]) ?? 'Signaler'}</DialogTitle>
          <DialogDescription>Notre équipe examinera votre signalement.</DialogDescription>
        </DialogHeader>
        <form onSubmit={send} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Motif</Label>
            <RadixSelect value={reason} onValueChange={setReason}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {REPORT_REASONS.map((r) => (
                  <SelectItem key={r.value} value={r.value}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </RadixSelect>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="report-details">Précisions (optionnel)</Label>
            <Textarea
              id="report-details"
              rows={3}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Décrivez le problème."
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={sending}>
              Annuler
            </Button>
            <Button type="submit" variant="destructive" disabled={sending}>
              {sending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Envoi
                </>
              ) : (
                'Envoyer le signalement'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
