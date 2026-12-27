"use client"

import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { uploadImage } from "@/services/uploads.service"
import { getVendorItems, updateVendorItem, type VendorItem } from "@/services/vendor-catalogue.service"

function Row({ item }: { item: VendorItem }) {
  const client = useQueryClient()
  const [name, setName] = useState(item.name)
  const save = useMutation({
    mutationFn: (body: { name?: string; is_active?: boolean; image_url?: string | null }) => updateVendorItem(item.id, body),
    onSuccess: () => {
      toast.success("Item saved")
      client.invalidateQueries({ queryKey: ["vendor-items"] })
      client.invalidateQueries({ queryKey: ["garment-types"] })
    },
    onError: () => toast.error("Couldn't save the item"),
  })
  const [uploading, setUploading] = useState(false)
  const changePhoto = async (file?: File) => {
    if (!file) return
    setUploading(true)
    try {
      const { url } = await uploadImage(file, undefined, "vendor-items")
      save.mutate({ image_url: url })
    } catch {
      toast.error("Couldn't upload the photo")
    } finally {
      setUploading(false)
    }
  }
  const renamed = name.trim().length >= 2 && name.trim() !== item.name

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border p-2.5 text-sm">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={item.image_url || "/lndry-assets/no_image.png"} alt={item.image_url ? `${item.name} photo` : "No image"} className="h-10 w-10 rounded-md object-cover" />
      <label className="cursor-pointer text-xs font-medium text-brand-600 underline focus-within:ring-2">
        {uploading ? "Uploading…" : item.image_url ? "Change photo" : "Add photo"}
        <input type="file" accept="image/*" className="sr-only" aria-label={`Photo of ${item.name}`} disabled={uploading || save.isPending}
          onChange={(e) => { changePhoto(e.target.files?.[0]); e.target.value = "" }} />
      </label>
      {item.image_url && (
        <button type="button" className="text-xs text-muted-foreground underline" disabled={uploading || save.isPending} onClick={() => save.mutate({ image_url: null })}>Remove photo</button>
      )}
      <Input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className="h-8 w-56" aria-label="Item name" />
      {renamed && <Button size="sm" className="h-8" disabled={save.isPending} onClick={() => save.mutate({ name: name.trim() })}>Rename</Button>}
      <span className="flex-1 text-muted-foreground">
        {item.category_name}{item.service_name ? ` · ${item.service_name}` : ""} · {item.rate_paise ? `₹${item.rate_paise / 100} / ${item.unit}` : item.unit} · added by {item.vendor_name} on{" "}
        {new Date(item.created_at).toLocaleDateString("en-IN")}
      </span>
      <span className="text-xs text-muted-foreground">{item.is_active ? "In use" : "Off"}</span>
      <Switch checked={item.is_active} disabled={save.isPending} onCheckedChange={(v) => save.mutate({ is_active: v })} aria-label={`Use ${item.name}`} />
    </div>
  )
}

/** Items vendors added themselves. They are live at once; this is where admins check them. */
export function VendorAddedItems() {
  const { data: items = [] } = useQuery({ queryKey: ["vendor-items"], queryFn: getVendorItems })
  if (!items.length) return null
  return (
    <Card>
      <CardHeader>
        <CardTitle>Added by vendors</CardTitle>
        <CardDescription>New items vendors added. They can be billed straight away; rename one, correct its photo, or switch it off to stop it everywhere.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {items.map((item) => <Row key={`${item.id}-${item.name}`} item={item} />)}
      </CardContent>
    </Card>
  )
}
