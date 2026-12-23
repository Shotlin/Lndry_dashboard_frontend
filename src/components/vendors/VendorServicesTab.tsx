"use client"

import { useRef, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { Loader2, AlertCircle, Plus, ChevronDown, ChevronUp, Trash2, Pencil, Download, Upload, CheckCircle2 } from "lucide-react"
import { Card, CardHeader, CardContent, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  useVendorCategories,
  useVendorServicesAdmin,
  useVendorServiceDetailsAdmin,
  useCreateVendorServiceAdmin,
  useUpdateVendorServiceAdmin,
  useDeleteVendorServiceAdmin,
  useAddGarmentRateAdmin,
  useUpdateGarmentRateAdmin,
  useDeleteGarmentRateAdmin,
} from "@/hooks/useVendorCatalogue"
import {
  downloadRatesTemplate,
  importRatesTemplate,
  type VendorCatalogueService,
  type RatesImportResult,
  type RatesImportRowError,
} from "@/services/vendor-catalogue.service"
import type { AxiosError } from "axios"
import { DefaultServicesPicker, addSelectedServices, invalidServices, useDefaultCatalogue, type ServicesDraft } from "./DefaultServicesPicker"

const APPROVAL_STYLES: Record<string, string> = {
  APPROVED: "bg-success-bg text-success border-0",
  PENDING: "bg-warning-bg text-warning border-0",
  REJECTED: "bg-danger-bg text-danger border-0",
}

type RateDraft = { price?: string; available?: boolean }

function GarmentRatesPanel({ vendorId, serviceId }: { vendorId: string; serviceId: string }) {
  const { data, isLoading } = useVendorServiceDetailsAdmin(vendorId, serviceId)
  const addRate = useAddGarmentRateAdmin(vendorId)
  const updateRate = useUpdateGarmentRateAdmin(vendorId)
  const deleteRate = useDeleteGarmentRateAdmin(vendorId)
  const [newGarmentName, setNewGarmentName] = useState("")
  const [newRate, setNewRate] = useState("")
  // Edits stay here until "Save changes" is pressed; nothing is sent while typing.
  const [drafts, setDrafts] = useState<Record<string, RateDraft>>({})
  const [saving, setSaving] = useState(false)

  if (isLoading) {
    return <div className="flex items-center gap-2 text-sm text-muted-foreground py-4"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading rates…</div>
  }

  const garments = data?.garments ?? []
  const setDraft = (id: string, patch: RateDraft) => setDrafts((d) => ({ ...d, [id]: { ...d[id], ...patch } }))

  // Only fields that really differ from what is saved count as a change.
  const changes = garments.flatMap((g) => {
    const d = drafts[g.garment_rate_id]
    if (!d) return []
    const payload: { rate_paise?: number; is_available?: boolean } = {}
    if (d.price !== undefined) {
      const rupees = parseFloat(d.price)
      if (!Number.isNaN(rupees) && Math.round(rupees * 100) !== g.rate_paise) payload.rate_paise = Math.round(rupees * 100)
    }
    if (d.available !== undefined && d.available !== g.is_available) payload.is_available = d.available
    return Object.keys(payload).length ? [{ id: g.garment_rate_id, name: g.garment_name, payload }] : []
  })
  const invalidPrice = garments.some((g) => {
    const p = drafts[g.garment_rate_id]?.price
    return p !== undefined && (p.trim() === "" || Number.isNaN(parseFloat(p)) || parseFloat(p) < 0)
  })

  const saveAll = async () => {
    setSaving(true)
    const failed: string[] = []
    for (const c of changes) {
      try {
        await updateRate.mutateAsync({ serviceId, garmentTypeId: c.id, payload: c.payload })
      } catch {
        failed.push(c.name)
      }
    }
    setSaving(false)
    if (failed.length) {
      toast.error(`Could not save: ${failed.join(", ")}. The other changes were saved.`)
      setDrafts((d) => Object.fromEntries(Object.entries(d).filter(([id]) => failed.includes(garments.find((g) => g.garment_rate_id === id)?.garment_name ?? ""))))
    } else {
      toast.success(`${changes.length} change${changes.length === 1 ? "" : "s"} saved`)
      setDrafts({})
    }
  }

  return (
    <div className="space-y-2 pt-2">
      <div className="flex items-center justify-between gap-2 rounded-lg bg-muted/40 px-3 py-2">
        <span className="text-xs text-muted-foreground">
          {changes.length ? `${changes.length} unsaved change${changes.length === 1 ? "" : "s"}` : "Edit prices or availability, then press Save."}
        </span>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" className="h-8" disabled={!changes.length || saving} onClick={() => setDrafts({})}>
            Discard
          </Button>
          <Button size="sm" className="h-8" disabled={!changes.length || invalidPrice || saving} onClick={saveAll}>
            {saving && <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />}
            Save changes
          </Button>
        </div>
      </div>

      {garments.map((g) => {
        const d = drafts[g.garment_rate_id]
        const dirty = changes.some((c) => c.id === g.garment_rate_id)
        return (
          <div key={g.garment_rate_id} className={`flex items-center justify-between p-2.5 rounded-lg border bg-background text-sm ${dirty ? "border-brand-500/60" : ""}`}>
            <span className="font-medium">{g.garment_name} <span className="text-muted-foreground font-normal">/ {g.unit}</span></span>
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">₹</span>
              <Input
                type="number"
                min={0}
                step="0.01"
                value={d?.price ?? (g.rate_paise / 100).toFixed(2)}
                className="h-8 w-24"
                onChange={(e) => setDraft(g.garment_rate_id, { price: e.target.value })}
              />
              <Switch
                checked={d?.available ?? g.is_available}
                onCheckedChange={(checked) => setDraft(g.garment_rate_id, { available: checked })}
              />
              <Button variant="ghost" size="sm" className="h-8 px-2 text-danger hover:text-danger" onClick={() => deleteRate.mutate({ serviceId, garmentTypeId: g.garment_rate_id })}>
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )
      })}
      {garments.length === 0 && <p className="text-xs text-muted-foreground py-2">No garment rates yet.</p>}

      <div className="flex items-center gap-2 pt-1">
        <Input placeholder="Garment name (e.g. Shirt)" value={newGarmentName} onChange={(e) => setNewGarmentName(e.target.value)} className="h-8 flex-1" />
        <Input type="number" placeholder="₹ rate" value={newRate} onChange={(e) => setNewRate(e.target.value)} className="h-8 w-24" />
        <Button
          size="sm"
          className="h-8"
          disabled={!newGarmentName.trim() || !newRate || addRate.isPending}
          onClick={() => {
            const rupees = parseFloat(newRate)
            if (Number.isNaN(rupees)) return
            addRate.mutate(
              { serviceId, payload: { garment_type_name: newGarmentName.trim(), rate_paise: Math.round(rupees * 100) } },
              { onSuccess: () => { setNewGarmentName(""); setNewRate("") } }
            )
          }}
        >
          Add
        </Button>
      </div>
    </div>
  )
}

export function VendorServicesTab({ vendorId }: { vendorId: string }) {
  const { data, isLoading, isError } = useVendorServicesAdmin(vendorId)
  const { data: categories } = useVendorCategories()
  const createService = useCreateVendorServiceAdmin(vendorId)
  const updateService = useUpdateVendorServiceAdmin(vendorId)
  const deleteService = useDeleteVendorServiceAdmin(vendorId)

  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [addOpen, setAddOpen] = useState(false)
  const [addForm, setAddForm] = useState({ category_id: "", price: "" })
  const [deleteTarget, setDeleteTarget] = useState<VendorCatalogueService | null>(null)
  const [editTarget, setEditTarget] = useState<VendorCatalogueService | null>(null)
  const [editForm, setEditForm] = useState({ name: "", price: "", min_weight_kg: "" })

  const queryClient = useQueryClient()
  const { data: defaults = [] } = useDefaultCatalogue()
  const [draft, setDraft] = useState<ServicesDraft>({})
  const [addingDefaults, setAddingDefaults] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [downloading, setDownloading] = useState(false)
  const [importing, setImporting] = useState(false)
  const [importOutcome, setImportOutcome] = useState<
    { ok: true; result: RatesImportResult } | { ok: false; message: string; errors: RatesImportRowError[] } | null
  >(null)

  async function handleDownloadTemplate() {
    setDownloading(true)
    try {
      const { blob, filename } = await downloadRatesTemplate(vendorId)
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch {
      toast.error("Couldn't download the template. Please try again.")
    } finally {
      setDownloading(false)
    }
  }

  async function handleImportFile(file: File | undefined) {
    if (fileInputRef.current) fileInputRef.current.value = ""
    if (!file) return
    if (!/\.xlsx$/i.test(file.name)) {
      toast.error("Please choose the .xlsx template file")
      return
    }
    setImporting(true)
    try {
      const result = await importRatesTemplate(vendorId, file)
      queryClient.invalidateQueries({ queryKey: ["vendor-catalogue", vendorId] })
      setImportOutcome({ ok: true, result })
    } catch (e) {
      const err = e as AxiosError<{ message?: string; errors?: RatesImportRowError[] }>
      setImportOutcome({
        ok: false,
        message: err.response?.data?.message ?? "Import failed. Nothing was saved.",
        errors: err.response?.data?.errors ?? [],
      })
    } finally {
      setImporting(false)
    }
  }

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading services…
        </CardContent>
      </Card>
    )
  }

  if (isError || !data) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center gap-2 py-16 text-center">
          <AlertCircle className="h-8 w-8 text-muted-foreground" />
          <p className="text-sm font-semibold">Couldn't load services</p>
        </CardContent>
      </Card>
    )
  }

  function submitAdd() {
    if (!addForm.category_id) return
    createService.mutate(
      {
        category_id: addForm.category_id,
        price_per_piece: addForm.price ? Math.round(parseFloat(addForm.price) * 100) : undefined,
      },
      {
        onSuccess: () => {
          setAddOpen(false)
          setAddForm({ category_id: "", price: "" })
        },
      }
    )
  }

  async function addDefaults() {
    setAddingDefaults(true)
    const failed = await addSelectedServices(vendorId, defaults, draft)
    queryClient.invalidateQueries({ queryKey: ["vendor-catalogue", vendorId] })
    setAddingDefaults(false)
    if (failed.length) toast.error(`Could not add: ${failed.join(", ")}`)
    else {
      toast.success("Services added")
      setDraft({})
    }
  }

  function openEditService(svc: VendorCatalogueService) {
    setEditTarget(svc)
    setEditForm({
      name: svc.name,
      price: (svc.price_per_piece / 100).toFixed(2),
      min_weight_kg: String(svc.min_weight_kg),
    })
  }

  function submitEditService() {
    if (!editTarget) return
    const name = editForm.name.trim()
    if (!name) return
    const rupees = parseFloat(editForm.price)
    const minWeight = parseFloat(editForm.min_weight_kg)
    updateService.mutate(
      {
        serviceId: editTarget.id,
        payload: {
          name,
          price_per_piece: Number.isNaN(rupees) ? undefined : Math.round(rupees * 100),
          min_weight_kg: Number.isNaN(minWeight) ? undefined : minWeight,
        },
      },
      { onSuccess: () => setEditTarget(null) }
    )
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Services & Rates</CardTitle>
              <CardDescription>{data.total} service(s) in this vendor's catalogue</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="hidden"
                onChange={(e) => handleImportFile(e.target.files?.[0])}
              />
              <Button variant="outline" size="sm" className="gap-1.5" onClick={handleDownloadTemplate} disabled={downloading}>
                {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Export template
              </Button>
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => fileInputRef.current?.click()} disabled={importing}>
                {importing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Import rates
              </Button>
              <Button onClick={() => setAddOpen(true)} size="sm" className="gap-1.5">
                <Plus className="h-4 w-4" /> Add service
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {data.services.length === 0 ? (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">No services added yet. Switch on what this vendor offers; default prices are filled in.</p>
              <DefaultServicesPicker draft={draft} onChange={setDraft} />
              <div className="flex justify-end">
                <Button size="sm" disabled={addingDefaults || !Object.values(draft).some((d) => d.selected) || invalidServices(defaults, draft).length > 0} onClick={addDefaults}>
                  {addingDefaults && <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />} Add selected services
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {data.services.map((svc) => {
                const isOpen = expandedId === svc.id
                return (
                  <div key={svc.id} className="rounded-xl border bg-muted/20 overflow-hidden">
                    <div className="flex items-center justify-between p-3 text-sm">
                      <button className="flex items-center gap-2 text-left flex-1" onClick={() => setExpandedId(isOpen ? null : svc.id)}>
                        {isOpen ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                        <div>
                          <p className="font-semibold">{svc.name}</p>
                          <p className="text-xs text-muted-foreground">{svc.category_name} · ₹{(svc.price_per_piece / 100).toFixed(2)} base · min {svc.min_weight_kg}kg</p>
                        </div>
                      </button>
                      <div className="flex items-center gap-3">
                        <Badge className={APPROVAL_STYLES[svc.approval_status] ?? "bg-muted text-muted-foreground border-0"}>
                          {svc.approval_status}
                        </Badge>
                        <div className="flex items-center gap-1.5">
                          <Switch
                            checked={svc.is_available}
                            onCheckedChange={(checked) => updateService.mutate({ serviceId: svc.id, payload: { is_available: checked } })}
                          />
                          <span className="text-xs text-muted-foreground w-14">{svc.is_available ? "Active" : "Hidden"}</span>
                        </div>
                        <Button variant="ghost" size="sm" className="h-8 px-2" onClick={() => openEditService(svc)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="sm" className="h-8 px-2 text-danger hover:text-danger" onClick={() => setDeleteTarget(svc)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    {isOpen && (
                      <div className="px-3 pb-3 border-t bg-background/50">
                        <GarmentRatesPanel vendorId={vendorId} serviceId={svc.id} />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Import result */}
      <Dialog open={!!importOutcome} onOpenChange={(open) => !open && setImportOutcome(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{importOutcome?.ok ? "Import complete" : "Import failed — nothing was saved"}</DialogTitle>
          </DialogHeader>
          {importOutcome?.ok ? (
            <div className="space-y-2 py-2 text-sm">
              <div className="flex items-center gap-2 text-success"><CheckCircle2 className="h-4 w-4" /> Prices are live now.</div>
              <ul className="space-y-1 text-muted-foreground">
                <li>{importOutcome.result.rates_updated} rate(s) updated</li>
                <li>{importOutcome.result.rates_added} new rate(s) added</li>
                <li>{importOutcome.result.services_updated} service(s) updated</li>
                <li>{importOutcome.result.unchanged} row(s) unchanged</li>
              </ul>
            </div>
          ) : importOutcome ? (
            <div className="space-y-2 py-2 text-sm">
              <p className="text-muted-foreground">{importOutcome.message} Fix these rows in Excel and import again.</p>
              {importOutcome.errors.length > 0 && (
                <ul className="max-h-64 space-y-1 overflow-y-auto rounded-lg border bg-muted/30 p-2 text-xs">
                  {importOutcome.errors.map((er, i) => (
                    <li key={i}><span className="font-semibold">{er.sheet} · row {er.row}:</span> {er.message}</li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}
          <DialogFooter>
            <Button onClick={() => setImportOutcome(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add service */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add service</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label>Category</Label>
              <Select value={addForm.category_id} onValueChange={(v) => {
                const preset = defaults.find((c) => c.id === v)?.price_paise
                setAddForm({ category_id: v, price: preset ? (preset / 100).toFixed(2) : "" })
              }}>
                <SelectTrigger><SelectValue placeholder="Choose a category" /></SelectTrigger>
                <SelectContent>
                  {categories?.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Base price (₹, optional)</Label>
              <Input type="number" value={addForm.price} onChange={(e) => setAddForm((f) => ({ ...f, price: e.target.value }))} placeholder="e.g. 50" />
            </div>
            <p className="text-xs text-muted-foreground">All items are added with their default prices; you can change them after.</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={submitAdd} disabled={!addForm.category_id || createService.isPending}>
              {createService.isPending ? "Adding…" : "Add service"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit service */}
      <Dialog open={!!editTarget} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit service</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label>Service name</Label>
              <Input value={editForm.name} onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Laundry Service" />
            </div>
            <div className="space-y-1">
              <Label>Base price (₹)</Label>
              <Input type="number" min={0} step="0.01" value={editForm.price} onChange={(e) => setEditForm((f) => ({ ...f, price: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label>Minimum weight (kg)</Label>
              <Input type="number" min={0} step="0.1" value={editForm.min_weight_kg} onChange={(e) => setEditForm((f) => ({ ...f, min_weight_kg: e.target.value }))} />
            </div>
            <p className="text-xs text-muted-foreground">Admin edits apply immediately and stay approved.</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTarget(null)}>Cancel</Button>
            <Button onClick={submitEditService} disabled={!editForm.name.trim() || updateService.isPending}>
              {updateService.isPending ? "Saving…" : "Save changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete service confirm */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {deleteTarget?.name}?</AlertDialogTitle>
            <AlertDialogDescription>This removes the service and its garment rates from the vendor's live catalogue.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-danger hover:bg-danger/90"
              onClick={() => {
                if (deleteTarget) deleteService.mutate(deleteTarget.id)
                setDeleteTarget(null)
              }}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
