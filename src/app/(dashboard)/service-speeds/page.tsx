"use client"

import { Suspense, useState } from "react"
import { Plus, Pencil, Zap } from "lucide-react"
import { PageHeader } from "@/components/shared/PageHeader"
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton"
import { EmptyState } from "@/components/shared/EmptyState"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ServiceSpeedDialog } from "@/components/service-speeds/ServiceSpeedDialog"
import { useServiceSpeeds, useUpdateServiceSpeed } from "@/hooks/useServiceSpeeds"
import { usePermissions } from "@/hooks/usePermissions"
import type { ServiceSpeed } from "@/types/service-speed.types"

const price = (s: ServiceSpeed) =>
  s.feeType === "PERCENT" ? `+${s.percentBps / 100}% of express items` : s.feePaise === 0 ? "Free" : `₹${s.feePaise / 100} per group`
const time = (max: number | null, min: number | null) => {
  if (!max) return "—"
  const days = max >= 48 && max % 24 === 0 && (!min || min % 24 === 0)
  const unit = days ? 24 : 1
  return `${min && min < max ? `${min / unit}–` : ""}${max / unit} ${days ? "days" : "h"}`
}

function Content() {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<ServiceSpeed | null>(null)
  const { data: speeds, isLoading } = useServiceSpeeds()
  const update = useUpdateServiceSpeed()
  const { can } = usePermissions()
  const canManage = can("settings.write")

  return (
    <div className="space-y-6">
      <PageHeader
        title="Express Types"
        subtitle="Express options like Premium Express or Super Express, charged as a percentage or a flat fee. Add one here and it appears in the customer's checkout and in every vendor's app. Vendors can switch each one off or set their own price."
      >
        {canManage && (
          <Button size="sm" onClick={() => { setEditing(null); setDialogOpen(true) }}>
            <Plus className="h-4 w-4 mr-1.5" /> New Express Type
          </Button>
        )}
      </PageHeader>

      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Fee</TableHead>
              <TableHead className="hidden md:table-cell">Delivery time</TableHead>
                            <TableHead>Active</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={5}><div className="h-4 w-40 bg-muted animate-pulse rounded" /></TableCell></TableRow>
            ) : !speeds || speeds.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <EmptyState icon={<Zap className="h-6 w-6 text-muted-foreground" />} title="No express types yet" description='Create one like "Super Express" at ₹120' />
                </TableCell>
              </TableRow>
            ) : (
              speeds.map((s) => (
                <TableRow key={s.id}>
                  <TableCell>
                    <div className="font-medium">{s.name} {s.isDefault && <Badge variant="outline" className="ml-1">Default</Badge>}</div>
                    {s.description && <div className="text-xs text-muted-foreground">{s.description}</div>}
                  </TableCell>
                  <TableCell>{price(s)}</TableCell>
                  <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                    Clothes {time(s.turnaroundHours, s.turnaroundMinHours)} · Shoes {time(s.shoeTurnaroundHours, s.shoeTurnaroundMinHours)}
                  </TableCell>
                  <TableCell>
                    <Switch
                      checked={s.isActive}
                      disabled={!canManage || s.isDefault || update.isPending}
                      onCheckedChange={(v) => update.mutate({ id: s.id, payload: { isActive: v } })}
                    />
                  </TableCell>
                  <TableCell>
                    {canManage && (
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => { setEditing(s); setDialogOpen(true) }}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <ServiceSpeedDialog open={dialogOpen} onClose={() => setDialogOpen(false)} speed={editing} />
    </div>
  )
}

export default function ServiceSpeedsPage() {
  return (
    <Suspense fallback={<LoadingSkeleton variant="table" />}>
      <Content />
    </Suspense>
  )
}
