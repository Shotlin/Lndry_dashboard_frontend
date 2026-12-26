import api from "@/lib/api"
import type { ApiResponse } from "@/types"

/** A service (Dry Clean), a unit (Piece) or a category. vendor_name is set when a laundry added it. */
export interface CatalogueOption {
  id: string
  name: string
  /** Units only: what items store. */
  code?: string
  is_active: boolean
  vendor_name: string | null
}

export interface CatalogueOptions {
  services: CatalogueOption[]
  units: CatalogueOption[]
  vendor_categories: CatalogueOption[]
}

export type OptionKind = "services" | "units" | "categories"

export async function getCatalogueOptions(): Promise<CatalogueOptions> {
  const { data } = await api.get<ApiResponse<CatalogueOptions>>("/admin/catalogue-options")
  return data.data
}

export async function addCatalogueOption(kind: "services" | "units", name: string): Promise<void> {
  await api.post(`/admin/catalogue-options/${kind}`, { name })
}

export async function updateCatalogueOption(kind: OptionKind, id: string, body: { name?: string; is_active?: boolean }): Promise<void> {
  await api.patch(`/admin/catalogue-options/${kind}/${id}`, body)
}
