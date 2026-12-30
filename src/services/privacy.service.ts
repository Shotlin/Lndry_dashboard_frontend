import api from "@/lib/api"
import type { ApiResponse } from "@/types"
import type { DataBreach, DataBreachUpdate, NewDataBreach, PrivacyRequest } from "@/types/privacy.types"

/** Who a breach message can be sent to. */
export const BREACH_AUDIENCES = [
  { value: "CUSTOMER", label: "Customers" },
  { value: "PARTNER", label: "Laundry partners" },
  { value: "CAPTAIN", label: "Captains" },
  { value: "ALL", label: "Everyone" },
] as const

export type BreachAudience = (typeof BREACH_AUDIENCES)[number]["value"]

export interface PrivacyRequestParams {
  status?: string
  type?: string
  page?: number
  limit?: number
}

/** A list may arrive as `data: []` or as `data: { items | requests | breaches, pagination }`. */
function readList<T>(body: unknown): { rows: T[]; totalPages: number } {
  const b = body as { data?: unknown; pagination?: { totalPages?: number } }
  const data = b?.data as
    | T[]
    | { items?: T[]; requests?: T[]; breaches?: T[]; pagination?: { totalPages?: number } }
    | undefined
  const rows = Array.isArray(data) ? data : data?.items ?? data?.requests ?? data?.breaches ?? []
  const pagination = b?.pagination ?? (Array.isArray(data) ? undefined : data?.pagination)
  return { rows, totalPages: pagination?.totalPages ?? 1 }
}

export async function getPrivacyRequests(params: PrivacyRequestParams) {
  const { data } = await api.get("/admin/privacy/requests", { params })
  return readList<PrivacyRequest>(data)
}

export async function respondToPrivacyRequest(
  id: string,
  body: { response: string; status: "RESOLVED" | "REJECTED" },
) {
  const { data } = await api.post<ApiResponse<PrivacyRequest>>(`/admin/privacy/requests/${id}/respond`, body)
  return data.data
}

export async function getDataBreaches() {
  const { data } = await api.get("/admin/privacy/breaches")
  return readList<DataBreach>(data).rows
}

export async function createDataBreach(body: NewDataBreach) {
  const { data } = await api.post<ApiResponse<DataBreach>>("/admin/privacy/breaches", body)
  return data.data
}

export async function updateDataBreach(id: string, body: DataBreachUpdate) {
  const { data } = await api.patch<ApiResponse<DataBreach>>(`/admin/privacy/breaches/${id}`, body)
  return data.data
}

/** The server asks for step-up; the api client opens the dialog and retries. */
export async function notifyBreachUsers(id: string, body: { message: string; audience: BreachAudience }) {
  const { data } = await api.post<ApiResponse<unknown>>(`/admin/privacy/breaches/${id}/notify-users`, body)
  return data.data
}
