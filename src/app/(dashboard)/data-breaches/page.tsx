"use client"

import { useEffect, useState } from "react"
import { PageHeader } from "@/components/shared/PageHeader"
import { EmptyState } from "@/components/shared/EmptyState"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  useCreateDataBreach,
  useDataBreaches,
  useNotifyBreachUsers,
  useUpdateDataBreach,
} from "@/hooks/usePrivacy"
import { usePermissions } from "@/hooks/usePermissions"
import { BREACH_AUDIENCES, type BreachAudience } from "@/services/privacy.service"
import { breachCountdown } from "@/lib/breach-countdown"
import { formatDateTime } from "@/lib/utils"
import type { DataBreach } from "@/types/privacy.types"

const CHECKLIST = [
  "Tell every affected user without delay: what happened, when, what it can mean for them, what you are doing, what they can do to stay safe, and who to contact.",
  "Tell the Data Protection Board without delay: what happened, how much data, when, where and the likely effect.",
  "Within 72 hours send the Board the full report: facts and reasons, steps taken to reduce harm, what you found about who caused it, steps to stop it happening again, and what you told users.",
  "If you need more than 72 hours, ask the Board in writing.",
  "Separate CERT-In rules ask for cyber incidents to be reported within 6 hours.",
  "Keep the logs and notes of this incident.",
]

const STATUSES = [
  { value: "OPEN", label: "Open" },
  { value: "INVESTIGATING", label: "Investigating" },
  { value: "REPORTED", label: "Reported" },
  { value: "CLOSED", label: "Closed" },
]

const MARKS = [
  { field: "board_informed_at", label: "Board informed", action: "Mark Board informed" },
  { field: "board_report_at", label: "Report sent", action: "Mark report sent" },
  { field: "users_informed_at", label: "Users informed", action: "Mark users informed" },
] as const

function NewBreachDialog({ onClose }: { onClose: () => void }) {
  const create = useCreateDataBreach()
  const [form, setForm] = useState({ title: "", description: "", detected_at: "", affected_scope: "" })
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }))
  const complete =
    form.title.trim().length >= 3 && form.description.trim().length >= 3 && !!form.detected_at && !!form.affected_scope.trim()

  return (
    <Dialog open onOpenChange={(v) => !v && !create.isPending && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Record a data breach</DialogTitle>
          <DialogDescription>The 72 hour clock starts from the time you found it.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (!complete) return
            create.mutate(
              { ...form, detected_at: new Date(form.detected_at).toISOString() },
              { onSuccess: onClose },
            )
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="breach-title">Title</Label>
            <Input id="breach-title" maxLength={200} value={form.title} onChange={set("title")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="breach-description">What happened</Label>
            <Textarea id="breach-description" rows={4} maxLength={4000} value={form.description} onChange={set("description")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="breach-detected">Found at</Label>
            <Input id="breach-detected" type="datetime-local" value={form.detected_at} onChange={set("detected_at")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="breach-scope">Who and what data is affected</Label>
            <Textarea id="breach-scope" rows={2} maxLength={1000} value={form.affected_scope} onChange={set("affected_scope")} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={create.isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={!complete || create.isPending}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function NotifyDialog({ breach, onClose }: { breach: DataBreach; onClose: () => void }) {
  const notify = useNotifyBreachUsers()
  const [message, setMessage] = useState("")
  const [audience, setAudience] = useState<BreachAudience>("CUSTOMER")

  return (
    <Dialog open onOpenChange={(v) => !v && !notify.isPending && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Message users</DialogTitle>
          <DialogDescription>
            {breach.title}. This sends a real message and cannot be taken back.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="notify-audience">Send to</Label>
          <select
            id="notify-audience"
            className="h-9 w-full rounded-md border bg-background px-3 text-sm"
            value={audience}
            onChange={(e) => setAudience(e.target.value as BreachAudience)}
          >
            {BREACH_AUDIENCES.map((a) => (
              <option key={a.value} value={a.value}>
                {a.label}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="notify-message">Message (at least 10 letters)</Label>
          <Textarea id="notify-message" rows={6} maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={notify.isPending}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={message.trim().length < 10 || notify.isPending}
            onClick={() => notify.mutate({ id: breach.id, message: message.trim(), audience }, { onSuccess: onClose })}
          >
            Send message
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function BreachCard({
  breach,
  now,
  canWrite,
  onNotify,
}: {
  breach: DataBreach
  now: number
  canWrite: boolean
  onNotify: () => void
}) {
  const update = useUpdateDataBreach()
  const [notes, setNotes] = useState(breach.notes ?? "")
  const countdown = breachCountdown(breach, now)

  return (
    <Card className="space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-foreground">{breach.title}</h2>
          <p className="text-xs text-muted-foreground">Found {formatDateTime(breach.detected_at)}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={countdown.overdue ? "destructive" : "secondary"}>{countdown.label}</Badge>
          <select
            aria-label={`Status of ${breach.title}`}
            className="h-8 rounded-md border bg-background px-2 text-sm"
            value={breach.status ?? "OPEN"}
            disabled={!canWrite || update.isPending}
            onChange={(e) => update.mutate({ id: breach.id, body: { status: e.target.value } })}
          >
            {STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <p className="whitespace-pre-wrap text-sm">{breach.description}</p>
      <p className="text-sm text-muted-foreground">Affected: {breach.affected_scope}</p>
      <ul className="space-y-2">
        {MARKS.map((mark) => (
          <li key={mark.field} className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>
              {mark.label}: {breach[mark.field] ? formatDateTime(breach[mark.field]!) : "Not yet"}
            </span>
            {canWrite && !breach[mark.field] && (
              <Button
                size="sm"
                variant="outline"
                disabled={update.isPending}
                onClick={() => update.mutate({ id: breach.id, body: { [mark.field]: new Date().toISOString() } })}
              >
                {mark.action}
              </Button>
            )}
          </li>
        ))}
      </ul>
      {canWrite && (
        <div className="space-y-2">
          <Label htmlFor={`notes-${breach.id}`}>Notes</Label>
          <Textarea id={`notes-${breach.id}`} rows={2} maxLength={4000} value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={update.isPending || notes === (breach.notes ?? "")}
              onClick={() => update.mutate({ id: breach.id, body: { notes } })}
            >
              Save notes
            </Button>
            <Button size="sm" onClick={onNotify}>
              Message users
            </Button>
          </div>
        </div>
      )}
    </Card>
  )
}

export default function DataBreachesPage() {
  const { data: breaches, isLoading, isError, refetch } = useDataBreaches()
  const { can } = usePermissions()
  const canWrite = can("settings.write")
  const [creating, setCreating] = useState(false)
  const [notifying, setNotifying] = useState<DataBreach | null>(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(timer)
  }, [])

  return (
    <div className="space-y-6">
      <PageHeader title="Data Breaches" subtitle="Record a leak or break-in, and keep track of who has been told.">
        {canWrite && <Button onClick={() => setCreating(true)}>Record a breach</Button>}
      </PageHeader>

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-foreground">What the law asks (DPDP Rules 2025, Rule 7)</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          {CHECKLIST.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </Card>

      {isError ? (
        <Card className="p-6 text-sm">
          Could not load data breaches.{" "}
          <Button size="sm" variant="outline" onClick={() => refetch()}>
            Retry
          </Button>
        </Card>
      ) : isLoading ? (
        <p className="text-sm text-muted-foreground">Loading...</p>
      ) : !breaches?.length ? (
        <EmptyState title="No data breaches recorded" description="Record one as soon as you find it" />
      ) : (
        breaches.map((b) => (
          <BreachCard key={b.id} breach={b} now={now} canWrite={canWrite} onNotify={() => setNotifying(b)} />
        ))
      )}

      {creating && <NewBreachDialog onClose={() => setCreating(false)} />}
      {notifying && <NotifyDialog breach={notifying} onClose={() => setNotifying(null)} />}
    </div>
  )
}
