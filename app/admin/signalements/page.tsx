'use client'

import { useEffect, useState } from 'react'
import { RefreshCw } from '@/components/icons'
import { toast } from 'sonner'
import { useAuth } from '@/stores/auth'
import { v2Admin } from '@/lib/v2/client'
import type { AdminReport, ReportStatus, ReportTargetType } from '@/lib/v2/types'
import {
  EmptyState,
  LoadingRows,
  PageHeader,
  StatusBadge,
  formatDate,
  getErrorMessage,
  getResourceLabel,
  shortId,
} from '@/components/admin/admin-kit'
import { REPORT_REASON_LABELS } from '@/components/shop/v2-labels'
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
  Select as UiSelect,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'

export default function AdminReportsPage() {
  const authStatus = useAuth((s) => s.status)

  const [reports, setReports] = useState<AdminReport[]>([])
  const [loading, setLoading] = useState(true)
  const [reportStatus, setReportStatus] = useState<string>('open')
  const [reportTargetType, setReportTargetType] = useState<string>('all')

  const [resolving, setResolving] = useState<AdminReport | null>(null)
  const [nextReportStatus, setNextReportStatus] = useState<'reviewing' | 'resolved' | 'dismissed'>(
    'resolved',
  )
  const [resolutionNote, setResolutionNote] = useState('')
  const [savingReport, setSavingReport] = useState(false)
  const [hideQuestion, setHideQuestion] = useState(false)

  const refresh = async (st: string, tt: string) => {
    setLoading(true)
    try {
      const res = await v2Admin.listReports({
        status: st !== 'all' ? (st as ReportStatus) : undefined,
        target_type: tt !== 'all' ? (tt as ReportTargetType) : undefined,
        limit: 100,
      })
      setReports(res.reports ?? [])
    } catch (err) {
      toast.error(getErrorMessage(err, 'Impossible de charger les signalements.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (authStatus !== 'authenticated') return
    let active = true
    v2Admin
      .listReports({
        status: reportStatus !== 'all' ? (reportStatus as ReportStatus) : undefined,
        target_type:
          reportTargetType !== 'all' ? (reportTargetType as ReportTargetType) : undefined,
        limit: 100,
      })
      .then((res) => {
        if (active) setReports(res.reports ?? [])
      })
      .catch(() => {
        if (active) setReports([])
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [authStatus, reportStatus, reportTargetType])

  const openResolve = (report: AdminReport) => {
    setResolving(report)
    setNextReportStatus('resolved')
    setResolutionNote(report.resolution_note || '')
    setHideQuestion(false)
  }

  const handleResolve = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!resolving) return
    setSavingReport(true)
    try {
      if (hideQuestion) {
        await v2Admin.hideQuestion(resolving.target_id, true, resolutionNote.trim() || undefined)
      }
      const updated = await v2Admin.resolveReport(resolving.id, {
        status: nextReportStatus,
        resolution_note: resolutionNote.trim() || undefined,
      })
      setReports((prev) =>
        reportStatus !== 'all' && updated.status !== reportStatus
          ? prev.filter((r) => r.id !== resolving.id)
          : prev.map((r) => (r.id === resolving.id ? { ...r, ...updated } : r)),
      )
      toast.success('Signalement mis à jour.')
      setResolving(null)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Impossible de traiter ce signalement.'))
    } finally {
      setSavingReport(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Signalements"
        subtitle="Traitez les abus signalés sur les annonces, les questions, les comptes et la messagerie."
        action={
          <Button
            variant="outline"
            size="sm"
            onClick={() => refresh(reportStatus, reportTargetType)}
            disabled={loading}
            className="gap-1.5"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Actualiser
          </Button>
        }
      />

      <div className="flex flex-wrap gap-3">
        <UiSelect
          value={reportStatus}
          onValueChange={(v) => {
            setLoading(true)
            setReportStatus(v)
          }}
        >
          <SelectTrigger className="w-44 bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous statuts</SelectItem>
            <SelectItem value="open">Ouverts</SelectItem>
            <SelectItem value="reviewing">En cours</SelectItem>
            <SelectItem value="resolved">Résolus</SelectItem>
            <SelectItem value="dismissed">Classés</SelectItem>
          </SelectContent>
        </UiSelect>

        <UiSelect
          value={reportTargetType}
          onValueChange={(v) => {
            setLoading(true)
            setReportTargetType(v)
          }}
        >
          <SelectTrigger className="w-44 bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toutes cibles</SelectItem>
            <SelectItem value="listing">Annonces</SelectItem>
            <SelectItem value="user">Utilisateurs</SelectItem>
            <SelectItem value="message">Messages</SelectItem>
            <SelectItem value="question">Questions</SelectItem>
          </SelectContent>
        </UiSelect>
      </div>

      {loading ? (
        <LoadingRows rows={6} />
      ) : reports.length === 0 ? (
        <EmptyState
          title="Aucun signalement"
          hint="Aucun signalement ne correspond aux filtres actifs."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-border bg-[#F6F7F5] text-[11px] uppercase tracking-wider text-muted-foreground dark:bg-secondary/50">
              <tr>
                <th className="px-4 py-3 font-medium">Cible</th>
                <th className="px-4 py-3 font-medium">Motif</th>
                <th className="px-4 py-3 font-medium">Détails</th>
                <th className="px-4 py-3 font-medium">Statut</th>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {reports.map((report) => (
                <tr key={report.id} className="hover:bg-[#F6F7F5]/60 dark:hover:bg-secondary/30">
                  <td className="px-4 py-3">
                    <p className="text-xs font-semibold text-foreground">
                      {getResourceLabel(report.target_type)}
                    </p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {shortId(report.target_id, 12)}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs font-medium text-foreground">{REPORT_REASON_LABELS[report.reason] ?? report.reason}</td>
                  <td className="max-w-xs px-4 py-3 text-xs text-muted-foreground">
                    {report.target_text && <p className="line-clamp-2 text-foreground">{report.target_text}</p>}
                    <p className="line-clamp-2">{report.details || (report.target_text ? '' : '-')}</p>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={report.status} />
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                    {formatDate(report.created_at)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button size="sm" variant="outline" onClick={() => openResolve(report)}>
                      Traiter
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={Boolean(resolving)} onOpenChange={(open) => !open && setResolving(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-sans">Traiter le signalement</DialogTitle>
            <DialogDescription>
              {getResourceLabel(resolving?.target_type)} {resolving?.target_id}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleResolve} className="space-y-4">
            {resolving?.target_type === 'question' && (
              <div className="space-y-3 border-y border-border py-3">
                {resolving.target_text && <p className="text-sm whitespace-pre-line text-foreground">{resolving.target_text}</p>}
                <div className="flex items-center justify-between gap-4">
                  <Label htmlFor="hide-question">Retirer la question et sa réponse du site</Label>
                  <Switch id="hide-question" checked={hideQuestion} onCheckedChange={setHideQuestion} />
                </div>
              </div>
            )}
            <div className="space-y-1.5">
              <Label>Statut de résolution</Label>
              <UiSelect
                value={nextReportStatus}
                onValueChange={(v) =>
                  setNextReportStatus(v as 'reviewing' | 'resolved' | 'dismissed')
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="reviewing">En cours d'analyse</SelectItem>
                  <SelectItem value="resolved">Résolu</SelectItem>
                  <SelectItem value="dismissed">Classé sans suite</SelectItem>
                </SelectContent>
              </UiSelect>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="resolve-report-note">Note de clôture</Label>
              <Textarea
                id="resolve-report-note"
                rows={3}
                value={resolutionNote}
                onChange={(e) => setResolutionNote(e.target.value)}
                placeholder="Actions prises ou justification..."
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setResolving(null)}>
                Annuler
              </Button>
              <Button type="submit" disabled={savingReport}>
                {savingReport ? 'Enregistrement...' : 'Appliquer'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
