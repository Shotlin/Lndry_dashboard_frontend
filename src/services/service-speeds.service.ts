import api from "@/lib/api"
import type { ApiResponse } from "@/types"
import type { ServiceSpeed, ServiceSpeedPayload, VendorServiceSpeed, VendorServiceSpeedPayload } from "@/types/service-speed.types"

export async function getServiceSpeeds() {
  const { data } = await api.get<ApiResponse<{ speeds: ServiceSpeed[] }>>("/admin/service-speeds")
  return data.data.speeds
}

export async function createServiceSpeed(payload: ServiceSpeedPayload) {
  const { data } = await api.post<ApiResponse<{ speed: ServiceSpeed }>>("/admin/service-speeds", payload)
  return data.data.speed
}

export async function updateServiceSpeed(id: string, payload: ServiceSpeedPayload) {
  const { data } = await api.patch<ApiResponse<{ speed: ServiceSpeed }>>(`/admin/service-speeds/${id}`, payload)
  return data.data.speed
}

// One vendor's own services, prices and times.

export async function getVendorServiceSpeeds(vendorId: string) {
  const { data } = await api.get<ApiResponse<{ speeds: VendorServiceSpeed[] }>>(`/admin/service-speeds/vendor/${vendorId}`)
  return data.data.speeds
}

/** Without an id: a new service only this vendor has. */
export async function saveVendorServiceSpeed(vendorId: string, id: string | null, payload: VendorServiceSpeedPayload) {
  const url = `/admin/service-speeds/vendor/${vendorId}`
  const { data } = id
    ? await api.put<ApiResponse<{ speed: VendorServiceSpeed }>>(`${url}/${id}`, payload)
    : await api.post<ApiResponse<{ speed: VendorServiceSpeed }>>(url, payload)
  return data.data.speed
}
