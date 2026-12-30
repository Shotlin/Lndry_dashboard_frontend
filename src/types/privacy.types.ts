/** A privacy request (correction, complaint, access) raised by a user. */
export interface PrivacyRequest {
  id: string
  reference: string
  type: "CORRECTION" | "GRIEVANCE" | "ACCESS" | "OTHER"
  status: "OPEN" | "RESOLVED" | "REJECTED" | (string & {})
  message: string
  created_at: string
  due_at: string | null
  response: string | null
  user_name?: string | null
  user_phone?: string | null
}

export interface DataBreach {
  id: string
  title: string
  description: string
  detected_at: string
  affected_scope: string
  status?: string | null
  report_due_at: string | null
  board_informed_at: string | null
  board_report_at: string | null
  users_informed_at: string | null
  notes: string | null
}

export interface NewDataBreach {
  title: string
  description: string
  detected_at: string
  affected_scope: string
}

export type DataBreachUpdate = Partial<
  Pick<DataBreach, "status" | "board_informed_at" | "board_report_at" | "users_informed_at" | "notes">
>
