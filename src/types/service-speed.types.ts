/** Express type (Premium Express, Super Express…) — camelCase from the backend */
export interface ServiceSpeed {
  id: string
  name: string
  description: string | null
  /** Flat fee in paise: 12000 = ₹120 */
  feePaise: number
  turnaroundHours: number | null
  appliesToPiece: boolean
  appliesToWeight: boolean
  isDefault: boolean
  isActive: boolean
  sortOrder: number
}

export interface ServiceSpeedPayload {
  name?: string
  description?: string | null
  feePaise?: number
  turnaroundHours?: number | null
  appliesToPiece?: boolean
  appliesToWeight?: boolean
  isActive?: boolean
  sortOrder?: number
}
