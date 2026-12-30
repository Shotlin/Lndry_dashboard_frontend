import api from "@/lib/api"
import type { ApiResponse } from "@/types"

export interface TotpSetup {
  secret: string
  otpauthUrl: string
  recoveryCodes?: string[]
}

/** Starts setup. It replaces any earlier unfinished secret, so call it only on a click. */
export async function setupTotp(): Promise<TotpSetup> {
  const { data } = await api.post<ApiResponse<TotpSetup>>("/admin/auth/2fa/setup")
  return data.data
}

export async function enableTotp(code: string): Promise<void> {
  await api.post("/admin/auth/2fa/verify-and-enable", { code })
}

export async function disableTotp(code: string): Promise<void> {
  await api.post("/admin/auth/2fa/disable", { code })
}

/** A new set of recovery codes; the old ones stop working. */
export async function createRecoveryCodes(code: string): Promise<string[]> {
  const { data } = await api.post<ApiResponse<{ codes: string[] }>>("/admin/auth/2fa/recovery-codes", { code })
  return data.data.codes
}
