import React from "react"
import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, fireEvent, cleanup } from "@testing-library/react"

// Radix Switch measures itself; jsdom has no ResizeObserver.
globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }

const save = vi.fn()
let settings: Record<string, { value: unknown }> = {}
vi.mock("next/navigation", () => ({ usePathname: () => "/settings/payments" }))
vi.mock("@tanstack/react-query", () => ({ useQuery: () => ({ data: { activeMode: "TEST" } }) }))
vi.mock("@/hooks/useSettings", () => ({
  useSettings: () => ({ data: settings, isLoading: false, isError: false }),
  useUpdateSettings: () => ({ mutate: save, isPending: false }),
}))
vi.mock("@/hooks/useDashboard", () => ({ usePendingActions: () => ({ data: undefined }) }))
vi.mock("@/hooks/useRBAC", () => ({ useMenuVisibility: (ids: string[]) => Object.fromEntries(ids.map((id) => [id, true])) }))

const { default: PaymentSettingsPage } = await import("@/app/(dashboard)/settings/payments/page")
const { Sidebar } = await import("@/components/layout/Sidebar")

describe("captain payment QR", () => {
  beforeEach(() => { cleanup(); save.mockReset(); settings = {} })

  it("is off until turned on, asks first, and saves at once", () => {
    render(<PaymentSettingsPage />)
    const toggle = screen.getByRole("switch")
    expect(toggle).not.toBeChecked()
    expect(screen.getByText("No real money is collected.")).toBeInTheDocument()
    fireEvent.click(toggle)
    expect(save).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole("button", { name: "Turn on" }))
    expect(save.mock.calls[0][0]).toEqual({ captain_qr_enabled: true })
  })

  it("shows what is saved and can be turned off", () => {
    settings = { captain_qr_enabled: { value: true } }
    render(<PaymentSettingsPage />)
    expect(screen.getByRole("switch")).toBeChecked()
    fireEvent.click(screen.getByRole("switch"))
    fireEvent.click(screen.getByRole("button", { name: "Turn off" }))
    expect(save.mock.calls[0][0]).toEqual({ captain_qr_enabled: false })
  })

  it("is in the side menu, right below Access and audit", () => {
    render(<Sidebar />)
    const items = screen.getAllByRole("menuitem")
    expect(items.at(-2)).toHaveTextContent("Access and audit")
    expect(items.at(-1)).toHaveTextContent("Payment settings")
    expect(items.at(-1)).toHaveAttribute("href", "/settings/payments")
  })
})
