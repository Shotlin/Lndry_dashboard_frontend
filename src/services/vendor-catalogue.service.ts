import api from "@/lib/api"
import type { ApiResponse } from "@/types"

// Admin equivalents of a vendor's own self-service catalogue endpoints —
// same vendorId-first core on the backend (vendors.service.js), so shapes
// match exactly. Distinct from vendor-services.service.ts, which is the
// separate cross-vendor "services awaiting review" queue.

export interface ServiceCategory {
  id: string
  name: string
  slug: string
  description?: string
  image_url?: string
  sort_order?: number
}

export interface VendorCatalogueService {
  id: string
  name: string
  description?: string | null
  status: string
  is_available: boolean
  category_id: string
  category_name?: string
  price_per_piece: number
  min_weight_kg: number
  approval_status: "PENDING" | "APPROVED" | "REJECTED"
  rejection_reason?: string | null
  latest_override_reason?: string | null
  latest_override_at?: string | null
}

export interface GarmentRate {
  garment_rate_id: string
  garment_name: string
  unit: string
  rate_paise: number
  is_available: boolean
  vendor_service_id: string
  override_reason?: string | null
  override_at?: string | null
}

export interface VendorCatalogueServiceDetails {
  category: { id: string; name: string }
  service: VendorCatalogueService
  garments: GarmentRate[]
}

export async function getVendorCategories(): Promise<ServiceCategory[]> {
  const { data } = await api.get<ApiResponse<ServiceCategory[]>>("/vendor/categories")
  return data.data || []
}

export async function getVendorServicesAdmin(
  vendorId: string,
  params?: { status?: string; category_id?: string }
): Promise<{ services: VendorCatalogueService[]; total: number }> {
  const { data } = await api.get<ApiResponse<VendorCatalogueService[]>>(`/vendors/admin/${vendorId}/services`, { params })
  return { services: data.data || [], total: (data as unknown as { total?: number }).total ?? data.data?.length ?? 0 }
}

export async function createVendorServiceAdmin(
  vendorId: string,
  payload: { category_id: string; name?: string; description?: string; price_per_piece?: number; min_weight_kg?: number }
): Promise<VendorCatalogueService> {
  const { data } = await api.post<ApiResponse<VendorCatalogueService>>(`/vendors/admin/${vendorId}/services`, payload)
  return data.data
}

export async function getVendorServiceDetailsAdmin(vendorId: string, serviceId: string): Promise<VendorCatalogueServiceDetails> {
  const { data } = await api.get<ApiResponse<VendorCatalogueServiceDetails>>(`/vendors/admin/${vendorId}/services/${serviceId}`)
  return data.data
}

export async function updateVendorServiceAdmin(
  vendorId: string,
  serviceId: string,
  payload: { name?: string; description?: string; price_per_piece?: number; min_weight_kg?: number; is_available?: boolean }
): Promise<VendorCatalogueService> {
  const { data } = await api.patch<ApiResponse<VendorCatalogueService>>(`/vendors/admin/${vendorId}/services/${serviceId}`, payload)
  return data.data
}

export async function deleteVendorServiceAdmin(vendorId: string, serviceId: string): Promise<void> {
  await api.delete(`/vendors/admin/${vendorId}/services/${serviceId}`)
}

export async function addGarmentRateAdmin(
  vendorId: string,
  serviceId: string,
  payload: { garment_type_id?: string; garment_type_name?: string; rate_unit?: string; rate_paise: number }
) {
  const { data } = await api.post(`/vendors/admin/${vendorId}/services/${serviceId}/garment-rates`, payload)
  return data.data
}

export async function updateGarmentRateAdmin(
  vendorId: string,
  serviceId: string,
  garmentTypeId: string,
  payload: { rate_paise?: number; is_available?: boolean }
): Promise<void> {
  await api.patch(`/vendors/admin/${vendorId}/services/${serviceId}/garment-rates/${garmentTypeId}`, payload)
}

export async function deleteGarmentRateAdmin(vendorId: string, serviceId: string, garmentTypeId: string): Promise<void> {
  await api.delete(`/vendors/admin/${vendorId}/services/${serviceId}/garment-rates/${garmentTypeId}`)
}

// ── Excel template export / import ──

export interface RatesImportResult {
  services_updated: number
  rates_updated: number
  rates_added: number
  unchanged: number
}

export interface RatesImportRowError {
  sheet: string
  row: number
  message: string
}

/** Downloads the vendor's services & rates workbook (returns the file blob + suggested filename). */
export async function downloadRatesTemplate(vendorId: string): Promise<{ blob: Blob; filename: string }> {
  const response = await api.get(`/vendors/admin/${vendorId}/services-rates/template`, {
    responseType: "blob",
    timeout: 60_000,
  })
  const disposition = String(response.headers["content-disposition"] ?? "")
  const match = /filename="?([^";]+)"?/i.exec(disposition)
  return { blob: response.data as Blob, filename: match?.[1] ?? "services-rates-template.xlsx" }
}

/** Uploads a filled workbook. All-or-nothing: on validation failure the server rejects with a per-row error list. */
export async function importRatesTemplate(vendorId: string, file: File): Promise<RatesImportResult> {
  const form = new FormData()
  form.append("file", file)
  const { data } = await api.post<ApiResponse<RatesImportResult>>(`/vendors/admin/${vendorId}/services-rates/import`, form, {
    timeout: 120_000,
  })
  return data.data
}

// ── Default price list (new vendor onboarding) ──

export interface DefaultCategory {
  id: string
  name: string
  price_paise: number
  garments: { id: string; name: string; unit: string; rate_paise: number }[]
}

export interface SheetCategory {
  category_id: string
  selected: boolean
  price_paise: number
  garments: { id: string; rate_paise: number; offered: boolean }[]
}

export async function getDefaultCatalogue(): Promise<DefaultCategory[]> {
  const { data } = await api.get<ApiResponse<DefaultCategory[]>>("/vendors/admin/default-catalogue")
  return data.data || []
}

export async function downloadDefaultPriceSheet(): Promise<Blob> {
  const response = await api.get("/vendors/admin/default-catalogue/template", { responseType: "blob", timeout: 60_000 })
  return response.data as Blob
}

export async function parseDefaultPriceSheet(file: File): Promise<SheetCategory[]> {
  const form = new FormData()
  form.append("file", file)
  const { data } = await api.post<ApiResponse<SheetCategory[]>>("/vendors/admin/default-catalogue/parse", form, { timeout: 120_000 })
  return data.data
}

export async function bulkGarmentRatesAdmin(
  vendorId: string,
  serviceId: string,
  garment_rates: { garment_type_id: string; rate_paise: number; is_available: boolean }[]
): Promise<void> {
  await api.post(`/vendors/admin/${vendorId}/services/${serviceId}/garment-rates/bulk`, { garment_rates })
}

// ── Items vendors added themselves ──

export interface VendorItem {
  id: string
  name: string
  unit: string
  is_active: boolean
  created_at: string
  image_url: string | null
  category_name: string | null
  service_name: string | null
  vendor_name: string
  rate_paise: number | null
}

export async function getVendorItems(): Promise<VendorItem[]> {
  const { data } = await api.get<ApiResponse<VendorItem[]>>("/vendors/admin/vendor-items")
  return data.data || []
}

export async function updateVendorItem(id: string, body: { name?: string; is_active?: boolean; image_url?: string | null }): Promise<void> {
  await api.patch(`/vendors/admin/vendor-items/${id}`, body)
}
