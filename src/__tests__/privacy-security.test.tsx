import React from "react"
import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, fireEvent, cleanup } from "@testing-library/react"

import { apiDocumentPath } from "@/lib/document-source"
import { breachCountdown } from "@/lib/breach-countdown"
import { isMenuItemAllowed } from "@/lib/permissions"
import { useAuthStore } from "@/store/auth.store"
import api from "@/lib/api"

const cancelMutate = vi.fn()
const setupTotp = vi.fn()
let requests: Record<string, unknown>[] = []

vi.mock("@/hooks/usePermissions", () => ({ usePermissions: () => ({ can: () => true, permissions: [] }) }))
vi.mock("@/hooks/useAccountDeletion", () => ({
  useAccountDeletionRequests: () => ({ data: { requests, pagination: { totalPages: 1 }, counts: {} }, isLoading: false }),
  useApproveAccountDeletion: () => ({ mutate: vi.fn(), isPending: false }),
  useRejectAccountDeletion: () => ({ mutate: vi.fn(), isPending: false }),
  useCancelAccountDeletion: () => ({ mutate: cancelMutate, isPending: false }),
}))
vi.mock("@/hooks/usePrivacy", () => ({
  usePrivacyRequests: () => ({
    data: {
      totalPages: 1,
      rows: [
        { id: "1", reference: "PR-1", type: "GRIEVANCE", status: "OPEN", message: "late", created_at: "2026-01-01T00:00:00Z", due_at: "2026-01-02T00:00:00Z", response: null },
      ],
    },
    isLoading: false,
    isError: false,
  }),
  useRespondToPrivacyRequest: () => ({ mutate: vi.fn(), isPending: false }),
}))
vi.mock("@/services/admin-2fa.service", () => ({
  setupTotp: () => setupTotp(),
  enableTotp: vi.fn(),
  disableTotp: vi.fn(),
  createRecoveryCodes: vi.fn(),
}))

const { default: DeletionPage } = await import("@/app/(dashboard)/account-deletion-requests/page")
const { default: PrivacyPage } = await import("@/app/(dashboard)/privacy-requests/page")
const { default: SecurityPage } = await import("@/app/(dashboard)/settings/security/page")
const { TwoFactorReminder } = await import("@/components/shared/TwoFactorReminder")

const admin = (extra: Record<string, unknown>) =>
  useAuthStore.setState({ user: { id: "a", name: "A", email: "a@x.test", role: "ADMIN", phone: "", ...extra } as never })

beforeEach(() => {
  cleanup()
  cancelMutate.mockReset()
  setupTotp.mockReset()
  requests = []
})

describe("document addresses", () => {
  const base = "https://api.example.test/api/v1"
  it("asks our API for its own routes", () => {
    expect(apiDocumentPath("https://api.example.test/api/v1/riders/1/doc", base)).toBe("/riders/1/doc")
    expect(apiDocumentPath("/api/v1/riders/1/doc", base)).toBe("/riders/1/doc")
  })
  it("keeps public addresses public and never treats another host as our API", () => {
    expect(apiDocumentPath("https://res.cloudinary.com/x/a.jpg", base)).toBeNull()
    expect(apiDocumentPath("https://other.example.test/api/v1/riders/1/doc", base)).toBeNull()
    expect(apiDocumentPath("//other.example.test/a", base)).toBeNull()
    expect(apiDocumentPath("/media/a.jpg", base)).toBeNull()
    expect(apiDocumentPath("private://documents/a.jpg", base)).toBeNull()
  })
})

describe("72 hour countdown", () => {
  const breach = { detected_at: "2026-01-01T00:00:00Z", report_due_at: "2026-01-04T00:00:00Z", board_report_at: null }
  it("counts down, then shows overdue, then stops once the report is sent", () => {
    expect(breachCountdown(breach, Date.parse("2026-01-03T22:30:00Z")).label).toBe("1h 30m left to send the report")
    expect(breachCountdown(breach, Date.parse("2026-01-04T02:00:00Z")).overdue).toBe(true)
    expect(breachCountdown({ ...breach, board_report_at: "2026-01-02T00:00:00Z" }, Date.now()).label).toBe(
      "Report sent in time",
    )
  })
})

describe("menu permissions", () => {
  const staff = { role: "ADMIN_EMPLOYEE", permissions: [] }
  it("hides privacy pages without the permission and keeps login security for every admin", () => {
    expect(isMenuItemAllowed("privacyRequests", staff)).toBe(false)
    expect(isMenuItemAllowed("dataBreaches", staff)).toBe(false)
    expect(isMenuItemAllowed("loginSecurity", staff)).toBe(true)
  })
})

describe("wrong two-step code", () => {
  const rejected = (api.interceptors.response as unknown as { handlers: { rejected: (e: unknown) => Promise<unknown> }[] })
    .handlers[0].rejected
  it("keeps the admin signed in", async () => {
    useAuthStore.setState({ isAuthenticated: true, accessToken: "t" })
    await expect(
      rejected({ response: { status: 401, data: { code: "INVALID_CREDENTIALS" }, headers: {} }, config: { url: "/admin/auth/step-up" } }),
    ).rejects.toBeTruthy()
    expect(useAuthStore.getState().isAuthenticated).toBe(true)
  })
})

describe("two-step login", () => {
  it("reminds only when required and not set up", () => {
    admin({ totp_required: true, totp_enabled: false })
    render(<TwoFactorReminder />)
    expect(screen.getByRole("status")).toHaveTextContent("Set it up now")
    cleanup()
    admin({ totp_required: true, totp_enabled: true })
    render(<TwoFactorReminder />)
    expect(screen.queryByRole("status")).not.toBeInTheDocument()
  })

  it("starts setup only on a click and draws the QR code on the page", async () => {
    admin({ totp_enabled: false })
    setupTotp.mockResolvedValue({ secret: "ABC234", otpauthUrl: "otpauth://totp/LNDRY:a?secret=ABC234" })
    render(<SecurityPage />)
    expect(setupTotp).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole("button", { name: "Set up two-step login" }))
    const img = await screen.findByAltText("QR code for your authenticator app")
    expect(img.getAttribute("src")).toMatch(/^data:image\//)
  })
})

describe("privacy requests", () => {
  it("marks a late open request as overdue", () => {
    render(<PrivacyPage />)
    expect(screen.getByText("Overdue")).toBeInTheDocument()
  })
})

describe("scheduled deletion", () => {
  it("asks before cancelling", () => {
    requests = [
      { id: "d1", status: "APPROVED", customerName: "T", customerPhone: "1", walletBalance: 0, activeOrderCount: 0,
        requestedAt: "2026-01-01T00:00:00Z", scheduledDeletionAt: "2027-01-31T00:00:00Z", blockers: [{ code: "ACTIVE_ORDERS", message: "An order is running" }] },
    ]
    render(<DeletionPage />)
    expect(screen.getByText("Waiting: An order is running")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Cancel deletion" }))
    expect(cancelMutate).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole("button", { name: "Yes, cancel deletion" }))
    expect(cancelMutate.mock.calls[0][0]).toBe("d1")
  })
})
