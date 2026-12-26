import api from "@/lib/api"
import type { ApiResponse } from "@/types"

export interface GarmentTypeAdmin {
  id: string
  name: string
  slug: string
  category_id: string | null
  category_name: string | null
  /** The garment without its service: "Shirt" for "Shirt (Steam Iron)". */
  garment_name?: string | null
  service_type_id?: string | null
  service_name?: string | null
  unit: string
  cost_price: number | null
  thumbnail_url: string | null
  is_active: boolean
  created_at: string
}

export interface CreateGarmentTypePayload {
  name: string
  categoryId: string
  /** A unit's code, from the admin's list of units. */
  unit: string
  /** With a service picked, `name` is the plain garment; the server adds the service where needed. */
  serviceTypeId?: string
  costPrice?: number
  thumbnailUrl?: string
  isActive?: boolean
}

export interface UpdateGarmentTypePayload {
  name?: string
  categoryId?: string
  unit?: string
  serviceTypeId?: string
  costPrice?: number
  thumbnailUrl?: string
  isActive?: boolean
}

function normalizeGarmentType(row: GarmentTypeAdmin): GarmentTypeAdmin {
  return {
    ...row,
    // Postgres numeric columns arrive as strings over JSON — coerce once
    // here so every consumer gets a real number, never string concatenation.
    cost_price: row.cost_price == null ? null : Number(row.cost_price),
  }
}

export const garmentTypesService = {
  async getAll(categoryId?: string): Promise<GarmentTypeAdmin[]> {
    const { data } = await api.get<ApiResponse<GarmentTypeAdmin[]>>("/garment-types", {
      params: { limit: 100, ...(categoryId ? { category: categoryId } : {}) },
    })
    return Array.isArray(data.data) ? data.data.map(normalizeGarmentType) : []
  },

  async create(payload: CreateGarmentTypePayload): Promise<GarmentTypeAdmin> {
    const { data } = await api.post<ApiResponse<GarmentTypeAdmin>>("/garment-types", payload)
    return normalizeGarmentType(data.data)
  },

  async update(id: string, payload: UpdateGarmentTypePayload): Promise<GarmentTypeAdmin> {
    const { data } = await api.put<ApiResponse<GarmentTypeAdmin>>(`/garment-types/${id}`, payload)
    return normalizeGarmentType(data.data)
  },

  async delete(id: string): Promise<void> {
    await api.delete(`/garment-types/${id}`)
  },
}
