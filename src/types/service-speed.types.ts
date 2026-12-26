import type { VendorType } from "@/services/vendors.service"

/** One vendor type's own settings. Anything left out follows the express type itself. */
export interface VendorTypeRule {
  enabled?: boolean
  turnaroundMinHours?: number
  turnaroundHours?: number
  shoeTurnaroundMinHours?: number
  shoeTurnaroundHours?: number
}
export type VendorTypeRules = Partial<Record<VendorType, VendorTypeRule>>

/** Express type (Premium Express, Super Express…) — camelCase from the backend */
export interface ServiceSpeed {
  id: string
  name: string
  description: string | null
  feeType: "FLAT" | "PERCENT"
  /** Flat fee in paise: 12000 = ₹120 (0 for a percentage) */
  feePaise: number
  /** Share of the express items: 6000 = 60% (0 for a flat fee) */
  percentBps: number
  turnaroundHours: number | null
  shoeTurnaroundHours: number | null
  turnaroundMinHours: number | null
  shoeTurnaroundMinHours: number | null
  appliesToPiece: boolean
  appliesToWeight: boolean
  isDefault: boolean
  isActive: boolean
  sortOrder: number
  /** Missing until the backend with migration 165 is live */
  vendorTypeRules?: VendorTypeRules
}

export interface ServiceSpeedPayload {
  name?: string
  description?: string | null
  feeType?: "FLAT" | "PERCENT"
  feePaise?: number
  percentBps?: number
  turnaroundHours?: number | null
  shoeTurnaroundHours?: number | null
  turnaroundMinHours?: number | null
  shoeTurnaroundMinHours?: number | null
  appliesToPiece?: boolean
  appliesToWeight?: boolean
  isActive?: boolean
  sortOrder?: number
  vendorTypeRules?: VendorTypeRules
}
