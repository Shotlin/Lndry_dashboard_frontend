import React from "react"
import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, fireEvent, cleanup } from "@testing-library/react"
import type { VendorServiceSpeed } from "@/types/service-speed.types"

globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }

const save = vi.fn()
let speeds: VendorServiceSpeed[] = []
vi.mock("@/hooks/useServiceSpeeds", () => ({
  useVendorServiceSpeeds: () => ({ data: speeds, isLoading: false, isError: false, refetch: vi.fn() }),
  useSaveVendorServiceSpeed: () => ({ mutate: save, isPending: false }),
}))
vi.mock("@/hooks/usePermissions", () => ({ usePermissions: () => ({ can: () => true }) }))

const { VendorServiceSpeedsTab } = await import("@/components/vendors/VendorServiceSpeedsTab")

const none = { turnaroundHours: null, turnaroundMinHours: null, shoeTurnaroundHours: null, shoeTurnaroundMinHours: null }
const express: VendorServiceSpeed = {
  id: "e", name: "Premium Express", description: null, feeType: "PERCENT", feePaise: 0, percentBps: 6000,
  turnaroundHours: 24, turnaroundMinHours: null, shoeTurnaroundHours: 48, shoeTurnaroundMinHours: null,
  appliesToPiece: true, appliesToWeight: true, isDefault: false, isActive: true, sortOrder: 1,
  given: true, enabled: false, onlyThisVendor: false, customFeeType: null, defaultFeeType: "PERCENT", defaultFeePaise: 0, defaultPercentBps: 6000,
  ownTimes: none, standardTimes: { ...none, turnaroundHours: 24, shoeTurnaroundHours: 48 },
}
const sent = () => save.mock.calls.at(-1)![0]
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })

describe("VendorServiceSpeedsTab", () => {
  beforeEach(() => { cleanup(); save.mockReset(); speeds = [express] })

  it("sets a price and time for this vendor only, blank times staying standard", () => {
    render(<VendorServiceSpeedsTab vendorId="v" />)
    fireEvent.click(screen.getByRole("button", { name: "Edit Premium Express" }))
    expect(screen.queryByLabelText("Name")).toBeNull()
    fireEvent.click(screen.getByRole("switch", { name: /Own price/ }))
    type("Extra (%)", "80")
    type("Clothes from hours", "48")
    type("Clothes delivery (hours)", "96")
    fireEvent.click(screen.getByRole("button", { name: "Save" }))
    expect(sent()).toEqual({ id: "e", payload: { feeType: "PERCENT", percentBps: 8000, turnaroundMinHours: 48, turnaroundHours: 96, shoeTurnaroundMinHours: null, shoeTurnaroundHours: null } })
  })

  it("gives, takes away and turns on a service", () => {
    render(<VendorServiceSpeedsTab vendorId="v" />)
    fireEvent.click(screen.getByRole("button", { name: "Turn on" }))
    expect(sent()).toEqual({ id: "e", payload: { enabled: true } })
    fireEvent.click(screen.getByRole("switch", { name: "Give Premium Express to this vendor" }))
    expect(sent()).toEqual({ id: "e", payload: { given: false } })
  })

  it("makes a service only this vendor has", () => {
    render(<VendorServiceSpeedsTab vendorId="v" />)
    fireEvent.click(screen.getByRole("button", { name: "New service" }))
    type("Name", "Night Express")
    fireEvent.click(screen.getByRole("button", { name: "Flat ₹" }))
    type("Fee (₹)", "150")
    type("Clothes delivery (hours)", "10")
    fireEvent.click(screen.getByRole("button", { name: "Save" }))
    expect(sent()).toEqual({ id: null, payload: { name: "Night Express", feeType: "FLAT", feePaise: 15000, turnaroundMinHours: null, turnaroundHours: 10, shoeTurnaroundMinHours: null, shoeTurnaroundHours: null } })
  })

  it("the normal service has times but no price and no switch", () => {
    speeds = [{ ...express, name: "Regular", isDefault: true, feeType: "FLAT", percentBps: 0, enabled: true }]
    render(<VendorServiceSpeedsTab vendorId="v" />)
    expect(screen.queryByRole("switch")).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "Edit Regular" }))
    type("Clothes delivery (hours)", "120")
    fireEvent.click(screen.getByRole("button", { name: "Save" }))
    expect(sent().payload).toEqual({ turnaroundMinHours: null, turnaroundHours: 120, shoeTurnaroundMinHours: null, shoeTurnaroundHours: null })
  })
})
