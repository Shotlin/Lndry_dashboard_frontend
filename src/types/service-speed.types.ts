/** Service speed (Regular, Premium Express, Super Express…) — camelCase from the backend */
export interface ServiceSpeed {
  id: string
  name: string
  description: string | null
  /** Basis points over the normal price: 6000 = +60% */
  surchargeBps: number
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
  surchargeBps?: number
  turnaroundHours?: number | null
  appliesToPiece?: boolean
  appliesToWeight?: boolean
  isActive?: boolean
  sortOrder?: number
}
