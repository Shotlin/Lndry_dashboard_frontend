"use client"

import { useRef, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { toast } from "sonner"
import { ChevronDown, ChevronUp, Download, Loader2, Upload } from "lucide-react"
import type { AxiosError } from "axios"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { retryOn429 } from "@/lib/retry-on-429"
import {
  bulkGarmentRatesAdmin,
  createVendorServiceAdmin,
  downloadDefaultPriceSheet,
  getDefaultCatalogue,
  parseDefaultPriceSheet,
  type DefaultCategory,
  type RatesImportRowError,
} from "@/services/vendor-catalogue.service"

/** Only what the admin changed; anything missing keeps the default price. Rupees are kept as typed. */
export type ServicesDraft = Record<string, {
  selected?: boolean
  price?: string
  garments?: Record<string, { rate?: string; offered?: boolean }>
}>

const rupees = (paise: number) => (paise / 100).toFixed(2)
const toPaise = (value: string) => Math.round(Number(value) * 100)
/** The price that would be saved (the typed one, else the default) must be above 0. */
const badPrice = (typed: string | undefined, defaultPaise: number) => !(typed !== undefined ? Number(typed) > 0 : defaultPaise > 0)
const shown = (paise: number) => (paise > 0 ? rupees(paise) : "")

export function useDefaultCatalogue() {
  return useQuery({ queryKey: ["default-catalogue"], queryFn: getDefaultCatalogue, staleTime: 60_000 })
}

/** Names of selected services with an empty or zero price; creating is blocked while there are any. */
export function invalidServices(categories: DefaultCategory[], draft: ServicesDraft): string[] {
  return categories
    .filter((c) => {
      const d = draft[c.id]
      // A base price left empty by default is allowed; a typed one must be above 0.
      return d?.selected && ((d.price !== undefined && badPrice(d.price, c.price_paise)) || c.garments.some((g) => d.garments?.[g.id]?.offered !== false && badPrice(d.garments?.[g.id]?.rate, g.rate_paise)))
    })
    .map((c) => c.name)
}

/** Adds the selected services to a vendor. Returns the names of any that could not be saved. */
export async function addSelectedServices(vendorId: string, categories: DefaultCategory[], draft: ServicesDraft) {
  const failed: string[] = []
  for (const c of categories) {
    const d = draft[c.id]
    if (!d?.selected) continue
    try {
      // The server fills every item with its default price; only the edits are sent after that.
      const service = await retryOn429(() => createVendorServiceAdmin(vendorId, {
        category_id: c.id,
        price_per_piece: d.price !== undefined ? toPaise(d.price) : c.price_paise || undefined,
      }))
      const changes = c.garments.flatMap((g) => {
        const edit = d.garments?.[g.id]
        const rate = edit?.rate !== undefined && Number(edit.rate) > 0 ? toPaise(edit.rate) : g.rate_paise
        const offered = edit?.offered !== false
        return rate !== g.rate_paise || !offered ? [{ garment_type_id: g.id, rate_paise: rate, is_available: offered }] : []
      })
      if (changes.length) await retryOn429(() => bulkGarmentRatesAdmin(vendorId, service.id, changes))
    } catch {
      failed.push(c.name)
    }
  }
  return failed
}

export function DefaultServicesPicker({ draft, onChange }: { draft: ServicesDraft; onChange: (next: ServicesDraft) => void }) {
  const { data: categories, isLoading, isError, refetch } = useDefaultCatalogue()
  const [openId, setOpenId] = useState<string | null>(null)
  const [busy, setBusy] = useState<"download" | "upload" | null>(null)
  const [sheetErrors, setSheetErrors] = useState<string[]>([])
  const fileRef = useRef<HTMLInputElement>(null)

  if (isLoading) return <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading default prices…</p>
  if (isError || !categories) return <Button type="button" variant="outline" size="sm" onClick={() => refetch()}>Couldn&apos;t load default prices. Try again</Button>

  const patch = (id: string, next: Partial<ServicesDraft[string]>) => onChange({ ...draft, [id]: { ...draft[id], ...next } })
  const patchGarment = (cid: string, gid: string, next: { rate?: string; offered?: boolean }) =>
    patch(cid, { garments: { ...draft[cid]?.garments, [gid]: { ...draft[cid]?.garments?.[gid], ...next } } })
  const allSelected = categories.every((c) => draft[c.id]?.selected)

  async function download() {
    setBusy("download")
    try {
      const url = URL.createObjectURL(await downloadDefaultPriceSheet())
      const a = document.createElement("a")
      a.href = url
      a.download = "new-vendor-price-sheet.xlsx"
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch {
      toast.error("Couldn't download the price sheet. Please try again.")
    } finally {
      setBusy(null)
    }
  }

  async function upload(file: File | undefined) {
    if (fileRef.current) fileRef.current.value = ""
    if (!file) return
    setBusy("upload")
    setSheetErrors([])
    try {
      const rows = await parseDefaultPriceSheet(file)
      onChange(Object.fromEntries(rows.map((row) => [row.category_id, {
        selected: row.selected,
        price: row.price_paise > 0 ? rupees(row.price_paise) : undefined,
        garments: Object.fromEntries(row.garments.map((g) => [g.id, { rate: rupees(g.rate_paise), offered: g.offered }])),
      }])))
      toast.success(`Sheet read: ${rows.filter((r) => r.selected).length} service(s) selected. Check the prices below.`)
    } catch (e) {
      const err = e as AxiosError<{ message?: string; errors?: RatesImportRowError[] }>
      toast.error(err.response?.data?.message ?? "Couldn't read the sheet.")
      setSheetErrors((err.response?.data?.errors ?? []).map((x) => `${x.sheet} · row ${x.row}: ${x.message}`))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => onChange(Object.fromEntries(categories.map((c) => [c.id, { ...draft[c.id], selected: !allSelected }])))}>
          {allSelected ? "Remove all" : "Select all services"}
        </Button>
        <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={download} disabled={busy !== null}>
          {busy === "download" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Excel price sheet
        </Button>
        <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => fileRef.current?.click()} disabled={busy !== null}>
          {busy === "upload" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Upload filled sheet
        </Button>
        <input ref={fileRef} type="file" accept=".xlsx" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
      </div>

      {sheetErrors.length > 0 && (
        <ul className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-danger/40 p-2 text-xs text-danger">
          {sheetErrors.map((m) => <li key={m}>{m}</li>)}
        </ul>
      )}

      {categories.map((c) => {
        const d = draft[c.id]
        const open = openId === c.id
        return (
          <div key={c.id} className="rounded-lg border">
            <div className="flex items-center gap-3 p-3 text-sm">
              <Switch checked={!!d?.selected} onCheckedChange={(selected) => patch(c.id, { selected })} aria-label={`Add ${c.name}`} />
              <button type="button" className="flex flex-1 items-center justify-between gap-2 text-left" onClick={() => setOpenId(open ? null : c.id)}>
                <span><span className="font-semibold">{c.name}</span> <span className="text-muted-foreground">· {c.garments.length} items</span></span>
                {open ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
              </button>
              <label className="flex items-center gap-1.5">
                <span className="text-xs text-muted-foreground">Base ₹</span>
                <Input type="number" min={0} step="0.01" className="h-8 w-24" value={d?.price ?? shown(c.price_paise)} onChange={(e) => patch(c.id, { price: e.target.value })} />
              </label>
            </div>
            {open && (
              <div className="grid gap-2 border-t p-3 sm:grid-cols-2">
                {c.garments.map((g) => {
                  const edit = d?.garments?.[g.id]
                  const offered = edit?.offered !== false
                  return (
                    <div key={g.id} className="flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-sm">
                      <span className={offered ? "" : "text-muted-foreground line-through"}>{g.name} <span className="text-muted-foreground">/ {g.unit}</span></span>
                      <span className="flex items-center gap-2">
                        <span className="text-muted-foreground">₹</span>
                        <Input type="number" min={0} step="0.01" className="h-8 w-24" aria-label={`${g.name} price`} disabled={!offered}
                          placeholder="Price" value={edit?.rate ?? shown(g.rate_paise)} onChange={(e) => patchGarment(c.id, g.id, { rate: e.target.value })} />
                        <Switch checked={offered} onCheckedChange={(v) => patchGarment(c.id, g.id, { offered: v })} aria-label={`Offer ${g.name}`} />
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
