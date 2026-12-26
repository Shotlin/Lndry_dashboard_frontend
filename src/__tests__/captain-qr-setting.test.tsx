import React from "react"
import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, fireEvent, cleanup } from "@testing-library/react"

// Radix Switch measures itself; jsdom has no ResizeObserver.
globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }

const save = vi.fn()
const settings = { cod_enabled: { value: true }, razorpay_enabled: { value: true } }
vi.mock("@/hooks/useSettings", () => ({
  useSettings: () => ({ data: settings, isLoading: false }),
  useUpdateSettings: () => ({ mutate: save, isPending: false }),
}))

const { default: PaymentsSettingsPage } = await import("@/app/(dashboard)/settings/payments/page")

describe("captain payment QR switch", () => {
  beforeEach(() => { cleanup(); save.mockReset() })

  it("is off until turned on, asks first, and saves even though it was never saved before", () => {
    render(<PaymentsSettingsPage />)
    const toggle = screen.getByRole("switch", { name: "Captain payment QR" })
    expect(toggle).not.toBeChecked()
    fireEvent.click(toggle)
    fireEvent.click(screen.getByRole("button", { name: "Yes, I Agree" }))
    fireEvent.click(screen.getByRole("button", { name: /Save changes/ }))
    expect(save.mock.calls[0][0]).toEqual({ captain_qr_enabled: true })
  })
})
