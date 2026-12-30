import type { DataBreach } from "@/types/privacy.types"

const REPORT_WINDOW_MS = 72 * 60 * 60 * 1000

/** Time left to send the Board the full report. */
export function breachCountdown(
  breach: Pick<DataBreach, "detected_at" | "report_due_at" | "board_report_at">,
  now: number,
): { label: string; overdue: boolean } {
  const due = breach.report_due_at
    ? new Date(breach.report_due_at).getTime()
    : new Date(breach.detected_at).getTime() + REPORT_WINDOW_MS
  if (breach.board_report_at) {
    const late = new Date(breach.board_report_at).getTime() > due
    return { label: late ? "Report sent late" : "Report sent in time", overdue: false }
  }
  const minutes = Math.floor(Math.abs(due - now) / 60_000)
  const time = `${Math.floor(minutes / 60)}h ${minutes % 60}m`
  return due >= now
    ? { label: `${time} left to send the report`, overdue: false }
    : { label: `Report overdue by ${time}`, overdue: true }
}
