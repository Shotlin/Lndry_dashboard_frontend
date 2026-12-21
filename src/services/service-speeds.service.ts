import api from "@/lib/api"
import type { ApiResponse } from "@/types"
import type { ServiceSpeed, ServiceSpeedPayload } from "@/types/service-speed.types"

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
