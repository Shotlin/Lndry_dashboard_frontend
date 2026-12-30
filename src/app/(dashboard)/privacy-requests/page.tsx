"use client"

import { useState } from "react"
import { ShieldQuestion } from "lucide-react"
import { PageHeader } from "@/components/shared/PageHeader"
import { EmptyState } from "@/components/shared/EmptyState"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { usePrivacyRequests, useRespondToPrivacyRequest } from "@/hooks/usePrivacy"
import { usePermissions } from "@/hooks/usePermissions"
import { formatDate, formatDateTime } from "@/lib/utils"
import type { PrivacyRequest } from "@/types/privacy.types"

const STATUSES = [
  { value: undefined, label: "All" },
  { value: "OPEN", label: "Open" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "REJECTED", label: "Rejected" },
]

const TYPES: Record<string, string> = {
  CORRECTION: "Correction",
  GRIEVANCE: "Complaint",
  ACCESS: "Access to data",
  OTHER: "Other",
}

const isOpen = (r: PrivacyRequest) => r.status !== "RESOLVED" && r.status !== "REJECTED"
const isOverdue = (r: PrivacyRequest) => isOpen(r) && !!r.due_at && new Date(r.due_at).getTime() < Date.now()

function ReplyDialog({ request, onClose }: { request: PrivacyRequest; onClose: () => void }) {
  const [response, setResponse] = useState("")
  const respond = useRespondToPrivacyRequest()

  const send = (status: "RESOLVED" | "REJECTED") =>
    respond.mutate({ id: request.id, response: response.trim(), status }, { onSuccess: onClose })
  const cannotSend = !response.trim() || respond.isPending

  return (
    <Dialog open onOpenChange={(v) => !v && !respond.isPending && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Reply to {request.reference}</DialogTitle>
          <DialogDescription>
            {TYPES[request.type] ?? request.type}. The user can read your reply.
          </DialogDescription>
        </DialogHeader>
        <p className="whitespace-pre-wrap rounded-md border bg-muted/40 p-3 text-sm">{request.message}</p>
        <div className="space-y-1.5">
          <Label htmlFor="privacy-reply">Your reply</Label>
          <Textarea
            id="privacy-reply"
            rows={5}
            maxLength={2000}
            value={response}
            onChange={(e) => setResponse(e.target.value)}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={respond.isPending}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={() => send("REJECTED")} disabled={cannotSend}>
            Reject
          </Button>
          <Button onClick={() => send("RESOLVED")} disabled={cannotSend}>
            Resolve
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default function PrivacyRequestsPage() {
  const [status, setStatus] = useState<string | undefined>("OPEN")
  const [type, setType] = useState("")
  const [page, setPage] = useState(1)
  const [replyTo, setReplyTo] = useState<PrivacyRequest | null>(null)
  const { data, isLoading, isError, refetch } = usePrivacyRequests({ status, type: type || undefined, page, limit: 20 })
  const { can } = usePermissions()
  const rows = data?.rows ?? []
  const totalPages = data?.totalPages ?? 1

  return (
    <div className="space-y-6">
      <PageHeader
        title="Privacy Requests"
        subtitle="Users ask to see or correct their data, or make a complaint. Reply before the due date."
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {STATUSES.map((f) => (
            <Button
              key={f.label}
              size="sm"
              variant={status === f.value ? "default" : "outline"}
              onClick={() => {
                setStatus(f.value)
                setPage(1)
              }}
            >
              {f.label}
            </Button>
          ))}
        </div>
        <select
          aria-label="Request type"
          className="h-9 rounded-md border bg-background px-3 text-sm"
          value={type}
          onChange={(e) => {
            setType(e.target.value)
            setPage(1)
          }}
        >
          <option value="">All types</option>
          {Object.entries(TYPES).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {isError ? (
        <div className="rounded-lg border bg-card p-6 text-sm">
          Could not load privacy requests.{" "}
          <Button size="sm" variant="outline" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      ) : (
        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Request</TableHead>
                <TableHead>Message</TableHead>
                <TableHead>Due</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-28" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-sm text-muted-foreground">
                    Loading...
                  </TableCell>
                </TableRow>
              ) : rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5}>
                    <EmptyState
                      icon={<ShieldQuestion className="h-6 w-6 text-muted-foreground" />}
                      title="No privacy requests"
                      description="Requests sent from the apps appear here"
                    />
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="text-sm">
                      <div className="font-medium">{r.reference}</div>
                      <div className="text-xs text-muted-foreground">{TYPES[r.type] ?? r.type}</div>
                      {(r.user_name || r.user_phone) && (
                        <div className="text-xs text-muted-foreground">
                          {[r.user_name, r.user_phone].filter(Boolean).join(" · ")}
                        </div>
                      )}
                      <div className="text-xs text-muted-foreground">{formatDateTime(r.created_at)}</div>
                    </TableCell>
                    <TableCell className="max-w-[320px] text-sm">
                      <div className="line-clamp-2">{r.message}</div>
                      {r.response && (
                        <div className="mt-1 line-clamp-2 text-xs text-muted-foreground">Reply: {r.response}</div>
                      )}
                    </TableCell>
                    <TableCell className="text-sm">
                      {r.due_at ? formatDate(r.due_at) : "—"}
                      {isOverdue(r) && (
                        <Badge variant="destructive" className="ml-2">
                          Overdue
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={isOpen(r) ? "secondary" : "outline"}>
                        {STATUSES.find((s) => s.value === r.status)?.label ?? r.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {isOpen(r) && can("customers.write") && (
                        <Button size="sm" onClick={() => setReplyTo(r)}>
                          Reply
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-end gap-3 text-sm">
          <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Previous
          </Button>
          <span className="text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
            Next
          </Button>
        </div>
      )}

      {replyTo && <ReplyDialog key={replyTo.id} request={replyTo} onClose={() => setReplyTo(null)} />}
    </div>
  )
}
