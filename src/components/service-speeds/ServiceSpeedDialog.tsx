"use client"

import { useEffect, useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { useCreateServiceSpeed, useUpdateServiceSpeed } from "@/hooks/useServiceSpeeds"
import type { ServiceSpeed } from "@/types/service-speed.types"

interface Props {
  open: boolean
  onClose: () => void
  speed?: ServiceSpeed | null
}

const INITIAL = {
  name: "",
  description: "",
  percent: true,
  fee: "60",
  hours: "",
  shoeHours: "",
  appliesToPiece: true,
  appliesToWeight: true,
  isActive: true,
  sortOrder: "10",
}

export function ServiceSpeedDialog({ open, onClose, speed }: Props) {
  const [form, setForm] = useState(INITIAL)
  const isEdit = !!speed
  const locked = !!speed?.isDefault
  const createMutation = useCreateServiceSpeed()
  const updateMutation = useUpdateServiceSpeed()

  useEffect(() => {
    if (speed) {
      setForm({
        name: speed.name,
        description: speed.description ?? "",
        percent: speed.feeType === "PERCENT",
        fee: String((speed.feeType === "PERCENT" ? speed.percentBps : speed.feePaise) / 100),
        hours: speed.turnaroundHours ? String(speed.turnaroundHours) : "",
        shoeHours: speed.shoeTurnaroundHours ? String(speed.shoeTurnaroundHours) : "",
        appliesToPiece: speed.appliesToPiece,
        appliesToWeight: speed.appliesToWeight,
        isActive: speed.isActive,
        sortOrder: String(speed.sortOrder),
      })
    } else {
      setForm(INITIAL)
    }
  }, [speed, open])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      feeType: (form.percent ? "PERCENT" : "FLAT") as "PERCENT" | "FLAT",
      // Both are stored in hundredths: paise, or basis points.
      ...(form.percent
        ? { percentBps: Math.round((parseFloat(form.fee) || 0) * 100) }
        : { feePaise: Math.round((parseFloat(form.fee) || 0) * 100) }),
      shoeTurnaroundHours: form.shoeHours ? parseInt(form.shoeHours) : null,
      turnaroundHours: form.hours ? parseInt(form.hours) : null,
      appliesToPiece: form.appliesToPiece,
      appliesToWeight: form.appliesToWeight,
      sortOrder: parseInt(form.sortOrder) || 0,
      ...(isEdit ? { isActive: form.isActive } : {}),
    }
    // The normal service can only be renamed/described/re-timed.
    const body = locked
      ? { name: payload.name, description: payload.description, turnaroundHours: payload.turnaroundHours, shoeTurnaroundHours: payload.shoeTurnaroundHours, sortOrder: payload.sortOrder }
      : payload
    if (isEdit && speed) updateMutation.mutate({ id: speed.id, payload: body }, { onSuccess: onClose })
    else createMutation.mutate(body, { onSuccess: onClose })
  }

  const isPending = createMutation.isPending || updateMutation.isPending

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Service Speed" : "New Service Speed"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="ss-name">Name *</Label>
            <Input id="ss-name" placeholder="e.g. Super Express" value={form.name} maxLength={60} required
              onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <p className="text-xs text-muted-foreground">Shown to vendors and customers. You can rename it any time.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ss-desc">Short description</Label>
            <Input id="ss-desc" placeholder="e.g. Ready in 24 hours" value={form.description} maxLength={200}
              onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Charge as</Label>
              <div className="flex gap-2">
                {([[true, "Percent"], [false, "Flat ₹"]] as const).map(([value, label]) => (
                  <Button key={label} type="button" size="sm" disabled={locked} variant={form.percent === value ? "default" : "outline"}
                    onClick={() => setForm({ ...form, percent: value, fee: "" })}>{label}</Button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ss-pct">{form.percent ? "Extra (%)" : "Fee (₹)"}</Label>
              <Input id="ss-pct" type="number" min={0} max={form.percent ? 500 : undefined} step="1" value={form.fee} disabled={locked} required={!locked}
                onChange={(e) => setForm({ ...form, fee: e.target.value })} />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            A percentage is added on the price of the express clothes only; a flat fee is charged once per express group. This is the default: each vendor can switch it off or set their own in the Vendor App.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ss-hours">Clothes delivery (hours)</Label>
              <Input id="ss-hours" type="number" min={1} max={720} placeholder="e.g. 24" value={form.hours}
                onChange={(e) => setForm({ ...form, hours: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ss-shoe">Shoe delivery (hours)</Label>
              <Input id="ss-shoe" type="number" min={1} max={720} placeholder="e.g. 48" value={form.shoeHours}
                onChange={(e) => setForm({ ...form, shoeHours: e.target.value })} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ss-sort">Display order</Label>
            <Input id="ss-sort" type="number" value={form.sortOrder}
              onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} />
          </div>
          {isEdit && !locked && (
            <div className="flex items-center gap-3">
              <Switch checked={form.isActive} onCheckedChange={(v) => setForm({ ...form, isActive: v })} />
              <Label>Active (shown to vendors and customers)</Label>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={isPending}>{isPending ? "Saving..." : isEdit ? "Update" : "Create"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
