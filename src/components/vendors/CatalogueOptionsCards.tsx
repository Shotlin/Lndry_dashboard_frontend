"use client"

import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { addCatalogueOption, getCatalogueOptions, updateCatalogueOption, type CatalogueOption, type OptionKind } from "@/services/catalogue-options.service"

/** Services, units and vendor-made categories; shared by this page's cards and the subcategory form. */
export const useCatalogueOptions = () => useQuery({ queryKey: ["catalogue-options"], queryFn: getCatalogueOptions })

const reason = (error: unknown) =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message ?? "Couldn't save. Try again."

function useSave<T>(save: (value: T) => Promise<void>, done: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: save,
    onSuccess: () => {
      toast.success(done)
      client.invalidateQueries({ queryKey: ["catalogue-options"] })
    },
    onError: (error) => toast.error(reason(error)),
  })
}

function Row({ kind, option }: { kind: OptionKind; option: CatalogueOption }) {
  const [name, setName] = useState(option.name)
  const save = useSave((body: { name?: string; is_active?: boolean }) => updateCatalogueOption(kind, option.id, body), "Saved")
  const renamed = name.trim().length >= 2 && name.trim() !== option.name

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border p-2.5 text-sm">
      {kind === "units" ? (
        // Items and past bills store the unit's own word, so it is not renamed.
        <span className="w-56 px-3 font-medium">{option.name}</span>
      ) : (
        <Input value={name} maxLength={kind === "services" ? 60 : 80} onChange={(e) => setName(e.target.value)} className="h-8 w-56" aria-label={`Name of ${option.name}`} />
      )}
      {renamed && <Button size="sm" className="h-8" disabled={save.isPending} onClick={() => save.mutate({ name: name.trim() })}>Rename</Button>}
      <span className="flex-1 text-muted-foreground">{option.vendor_name ? `Added by ${option.vendor_name}` : "All vendors"}</span>
      <span className="text-xs text-muted-foreground">{option.is_active ? "In use" : "Off"}</span>
      <Switch checked={option.is_active} disabled={save.isPending} onCheckedChange={(v) => save.mutate({ is_active: v })} aria-label={`Use ${option.name}`} />
    </div>
  )
}

function OptionsCard({ kind, title, description, options, placeholder }: {
  kind: OptionKind
  title: string
  description: string
  options: CatalogueOption[]
  /** Left out where entries are not created on this card. */
  placeholder?: string
}) {
  const [name, setName] = useState("")
  const add = useSave(async (value: string) => {
    await addCatalogueOption(kind as "services" | "units", value)
    setName("")
  }, "Added")

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {options.map((option) => <Row key={`${option.id}-${option.name}`} kind={kind} option={option} />)}
        {placeholder && (
          <form
            className="flex gap-2 pt-1"
            onSubmit={(e) => {
              e.preventDefault()
              if (name.trim().length >= 2) add.mutate(name.trim())
            }}
          >
            <Input value={name} maxLength={kind === "units" ? 20 : 60} onChange={(e) => setName(e.target.value)} placeholder={placeholder} className="h-9 w-56" aria-label={`New entry for ${title}`} />
            <Button type="submit" size="sm" className="h-9" disabled={add.isPending || name.trim().length < 2}>Add</Button>
          </form>
        )}
      </CardContent>
    </Card>
  )
}

/** The lists behind the vendor app's "New item" form. */
export function CatalogueOptionsCards() {
  const { data, isError, refetch } = useCatalogueOptions()
  if (isError) {
    return (
      <p className="text-sm text-muted-foreground">
        Couldn&apos;t load services and units. <Button variant="link" className="h-auto p-0" onClick={() => refetch()}>Try again</Button>
      </p>
    )
  }
  if (!data) return null
  return (
    <>
      <OptionsCard kind="services" title="Services" options={data.services} placeholder="e.g. Starch"
        description="What a vendor can do to a garment. Switching one off hides it for new items; prices already set keep working." />
      <OptionsCard kind="units" title="Units" options={data.units} placeholder="e.g. Set"
        description="What a price is for. Kg, Sq ft and Metre are weighed or measured; every other unit is counted. To change one, switch it off and add a new one." />
      {data.vendor_categories.length > 0 && (
        <OptionsCard kind="categories" title="Categories added by vendors" options={data.vendor_categories}
          description="Only the vendor who added one can use it. To offer it to everyone, add it as a category above." />
      )}
    </>
  )
}
