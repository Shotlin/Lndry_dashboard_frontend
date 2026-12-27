"use client"

import { useState } from "react"
import { Pencil, Plus } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { useSaveVendorServiceSpeed, useVendorServiceSpeeds } from "@/hooks/useServiceSpeeds"
import { usePermissions } from "@/hooks/usePermissions"
import { deliveryTime } from "@/lib/delivery-time"
import type { VendorServiceSpeed, VendorServiceSpeedPayload } from "@/types/service-speed.types"

const priceText = (type: string, paise: number, bps: number) =>
  type === "PERCENT" ? `+${bps / 100}% on express items` : paise ? `₹${paise / 100} per group` : "No extra charge"

const TIMES = [
  ["Clothes", "turnaroundMinHours", "turnaroundHours"],
  ["Shoes", "shoeTurnaroundMinHours", "shoeTurnaroundHours"],
] as const
type TimeKey = (typeof TIMES)[number][1 | 2]

const hours = (value: string) => (value ? parseInt(value) : null)

/** Edits one service for this vendor, or (without `speed`) makes one only this vendor has. */
function VendorServiceDialog({ vendorId, speed, onClose }: { vendorId: string; speed: VendorServiceSpeed | null; onClose: () => void }) {
  const save = useSaveVendorServiceSpeed(vendorId)
  const canName = !speed || speed.onlyThisVendor
  const canPrice = !speed?.isDefault
  // A service made for this vendor has no standard to go back to.
  const hasStandard = !!speed && !speed.onlyThisVendor
  const [name, setName] = useState(speed?.name ?? "")
  const [ownPrice, setOwnPrice] = useState(!hasStandard || !!speed?.customFeeType)
  const [percent, setPercent] = useState(speed ? speed.feeType === "PERCENT" : true)
  const [fee, setFee] = useState(speed ? String((speed.feeType === "PERCENT" ? speed.percentBps : speed.feePaise) / 100) : "")
  const [times, setTimes] = useState(() => {
    const from = hasStandard ? speed.ownTimes : speed
    return Object.fromEntries(TIMES.flatMap(([, min, max]) => [min, max]).map((key) => [key, from?.[key] ? String(from[key]) : ""])) as Record<TimeKey, string>
  })

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    // Prices are stored in hundredths: paise, or basis points.
    const amount = Math.round((parseFloat(fee) || 0) * 100)
    const payload: VendorServiceSpeedPayload = {
      ...(canName ? { name: name.trim() } : {}),
      ...(canPrice ? (ownPrice ? (percent ? { feeType: "PERCENT", percentBps: amount } : { feeType: "FLAT", feePaise: amount }) : { feeType: null }) : {}),
      ...Object.fromEntries(Object.entries(times).map(([key, value]) => [key, hours(value)])),
    }
    save.mutate({ id: speed?.id ?? null, payload }, { onSuccess: onClose })
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{speed ? `${speed.name} for this vendor` : "New service for this vendor"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {canName && (
            <div className="space-y-1.5">
              <Label htmlFor="vs-name">Name</Label>
              <Input id="vs-name" placeholder="e.g. Night Express" value={name} maxLength={60} required onChange={(e) => setName(e.target.value)} />
              <p className="text-xs text-muted-foreground">Only this vendor and its customers see this service.</p>
            </div>
          )}
          {canPrice && hasStandard && (
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="vs-own">
                Own price for this vendor
                <span className="block text-xs font-normal text-muted-foreground">
                  Standard: {priceText(speed.defaultFeeType, speed.defaultFeePaise, speed.defaultPercentBps)}
                </span>
              </Label>
              <Switch id="vs-own" checked={ownPrice} onCheckedChange={setOwnPrice} />
            </div>
          )}
          {canPrice && ownPrice && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Charge as</Label>
                <div className="flex gap-2">
                  {([[true, "Percent"], [false, "Flat ₹"]] as const).map(([value, label]) => (
                    <Button key={label} type="button" size="sm" variant={percent === value ? "default" : "outline"} aria-pressed={percent === value}
                      onClick={() => { if (percent !== value) { setPercent(value); setFee("") } }}>{label}</Button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="vs-fee">{percent ? "Extra (%)" : "Fee (₹)"}</Label>
                <Input id="vs-fee" type="number" min={0} max={percent ? 500 : 100000} step="any" required value={fee} onChange={(e) => setFee(e.target.value)} />
              </div>
            </div>
          )}
          {TIMES.map(([label, min, max]) => (
            <div key={label} className="space-y-1.5">
              <Label htmlFor={`vs-${max}`}>{label} delivery (hours)</Label>
              <div className="flex items-center gap-2">
                <Input type="number" min={1} max={720} aria-label={`${label} from hours`} placeholder="From (optional)"
                  value={times[min]} onChange={(e) => setTimes({ ...times, [min]: e.target.value })} />
                <span className="text-muted-foreground">to</span>
                <Input id={`vs-${max}`} type="number" min={times[min] || 1} max={720} required={!!times[min] || (!hasStandard && label === "Clothes")}
                  placeholder={hasStandard ? String(speed.standardTimes[max] ?? "") : "e.g. 24"}
                  value={times[max]} onChange={(e) => setTimes({ ...times, [max]: e.target.value })} />
              </div>
              {hasStandard && (
                <p className="text-xs text-muted-foreground">Leave blank for the standard time: {deliveryTime(speed.standardTimes[max], speed.standardTimes[min])}</p>
              )}
            </div>
          ))}
          <p className="text-xs text-muted-foreground">1 day is 24 hours. 48 to 96 shows to customers as “2–4 days”.</p>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving..." : "Save"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** The services one vendor offers, with its own price and delivery times. The vendor can only switch them on or off. */
export function VendorServiceSpeedsTab({ vendorId }: { vendorId: string }) {
  const { data: speeds, isLoading, isError, refetch } = useVendorServiceSpeeds(vendorId)
  const save = useSaveVendorServiceSpeed(vendorId)
  const canManage = usePermissions().can("settings.write")
  const [editing, setEditing] = useState<VendorServiceSpeed | "new" | null>(null)

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
        <div className="space-y-1.5">
          <CardTitle>Express & Delivery Time</CardTitle>
          <CardDescription>Price and delivery time for this vendor only. The vendor can switch a service on or off in their app, but cannot change its price or time.</CardDescription>
        </div>
        {canManage && <Button size="sm" onClick={() => setEditing("new")}><Plus className="mr-1.5 h-4 w-4" /> New service</Button>}
      </CardHeader>
      <CardContent className="space-y-2">
        {isLoading && <p className="py-6 text-sm text-muted-foreground">Loading services…</p>}
        {isError && (
          <p className="py-6 text-sm text-danger">Could not load the services. <button type="button" className="underline" onClick={() => refetch()}>Try again</button></p>
        )}
        {speeds?.map((s) => (
          <div key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border p-3">
            <div className={`min-w-52 flex-1 ${s.given ? "" : "opacity-60"}`}>
              <div className="flex flex-wrap items-center gap-1.5 font-medium">
                {s.name}
                {s.onlyThisVendor && <Badge variant="outline">Only this vendor</Badge>}
                {!s.onlyThisVendor && s.customFeeType && <Badge variant="outline">Own price</Badge>}
                {!s.onlyThisVendor && (s.ownTimes.turnaroundHours || s.ownTimes.shoeTurnaroundHours) && <Badge variant="outline">Own time</Badge>}
              </div>
              <p className="text-sm text-muted-foreground">
                {priceText(s.feeType, s.feePaise, s.percentBps)} · Clothes {deliveryTime(s.turnaroundHours, s.turnaroundMinHours)} · Shoes {deliveryTime(s.shoeTurnaroundHours, s.shoeTurnaroundMinHours)}
              </p>
            </div>
            <span className="text-xs text-muted-foreground">
              {s.isDefault ? "Always on" : !s.given ? "Not given to vendor" : s.enabled ? "On in the vendor's app" : (
                <>Off in the vendor&apos;s app{canManage && <> · <button type="button" className="font-medium text-brand-600 underline" disabled={save.isPending}
                  onClick={() => save.mutate({ id: s.id, payload: { enabled: true } })}>Turn on</button></>}</>
              )}
            </span>
            {!s.isDefault && (
              <Switch aria-label={`Give ${s.name} to this vendor`} checked={s.given} disabled={!canManage || save.isPending}
                onCheckedChange={(given) => save.mutate({ id: s.id, payload: { given } })} />
            )}
            {canManage && (
              <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Edit ${s.name}`} onClick={() => setEditing(s)}><Pencil className="h-4 w-4" /></Button>
            )}
          </div>
        ))}
      </CardContent>
      {editing && <VendorServiceDialog vendorId={vendorId} speed={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </Card>
  )
}
