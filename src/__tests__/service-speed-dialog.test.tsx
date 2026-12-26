import React from "react"
import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, fireEvent, cleanup } from "@testing-library/react"
import type { ServiceSpeed } from "@/types/service-speed.types"

// Radix Switch measures itself; jsdom has no ResizeObserver.
globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }

const update = vi.fn()
vi.mock("@/hooks/useServiceSpeeds", () => ({
  useCreateServiceSpeed: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateServiceSpeed: () => ({ mutate: update, isPending: false }),
}))
vi.mock("@/hooks/useVendorDetail", () => ({ useSetVendorType: () => ({ mutate: vi.fn(), isPending: false }) }))

const { ServiceSpeedDialog } = await import("@/components/service-speeds/ServiceSpeedDialog")

const speed: ServiceSpeed = {
  id: "s1", name: "Super Express", description: null, feeType: "PERCENT", feePaise: 0, percentBps: 10000,
  turnaroundHours: 8, turnaroundMinHours: null, shoeTurnaroundHours: 24, shoeTurnaroundMinHours: null,
  appliesToPiece: true, appliesToWeight: true, isDefault: false, isActive: true, sortOrder: 20,
  vendorTypeRules: { EXCLUSIVE: { turnaroundHours: 6 } },
}
const sent = () => update.mock.calls[0][0].payload.vendorTypeRules
const save = () => fireEvent.click(screen.getByRole("button", { name: "Update" }))

describe("ServiceSpeedDialog, by vendor type", () => {
  beforeEach(() => { cleanup(); update.mockReset() })

  it("keeps what was saved, and sends only what differs", () => {
    render(<ServiceSpeedDialog open onClose={() => {}} speed={speed} />)
    expect(screen.getByLabelText("Exclusive Clothes to hours")).toHaveValue(6)
    fireEvent.click(screen.getByRole("switch", { name: "Standard vendors" }))
    fireEvent.change(screen.getByLabelText("Partner Shoes to hours"), { target: { value: "30" } })
    save()
    expect(sent()).toEqual({ STANDARD: { enabled: false }, PARTNER: { shoeTurnaroundHours: 30 }, EXCLUSIVE: { turnaroundHours: 6 } })
  })

  it("the normal service can be re-timed for a type, but not switched off", () => {
    render(<ServiceSpeedDialog open onClose={() => {}} speed={{ ...speed, isDefault: true, vendorTypeRules: undefined }} />)
    expect(screen.getByRole("switch", { name: "Standard vendors" })).toBeDisabled()
    fireEvent.change(screen.getByLabelText("Standard Clothes to hours"), { target: { value: "96" } })
    save()
    expect(sent()).toEqual({ STANDARD: { turnaroundHours: 96 } })
  })
})
