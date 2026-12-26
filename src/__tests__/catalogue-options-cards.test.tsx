import React from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"

// Radix Switch measures itself; jsdom has no ResizeObserver.
globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }

const get = vi.fn(), add = vi.fn(), update = vi.fn()
vi.mock("@/services/catalogue-options.service", () => ({
  getCatalogueOptions: () => get(),
  addCatalogueOption: (...a: unknown[]) => add(...a),
  updateCatalogueOption: (...a: unknown[]) => update(...a),
}))
const { CatalogueOptionsCards } = await import("@/components/vendors/CatalogueOptionsCards")

const options = {
  services: [{ id: "s1", name: "Dry Clean", is_active: true, vendor_name: null }],
  units: [{ id: "u1", code: "set", name: "Set", is_active: true, vendor_name: "Shop A" }],
  vendor_categories: [],
}
const show = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><CatalogueOptionsCards /></QueryClientProvider>)

describe("CatalogueOptionsCards", () => {
  beforeEach(() => {
    cleanup()
    for (const f of [get, add, update]) f.mockReset().mockResolvedValue(undefined)
    get.mockResolvedValue(options)
  })

  it("adds a service, renames it and switches a unit off", async () => {
    show()
    fireEvent.change(await screen.findByLabelText("New entry for Services"), { target: { value: " Starch " } })
    fireEvent.click(screen.getAllByRole("button", { name: "Add" })[0])
    await waitFor(() => expect(add).toHaveBeenCalledWith("services", "Starch"))

    fireEvent.change(screen.getByLabelText("Name of Dry Clean"), { target: { value: "Dry Cleaning" } })
    fireEvent.click(screen.getByRole("button", { name: "Rename" }))
    await waitFor(() => expect(update).toHaveBeenCalledWith("services", "s1", { name: "Dry Cleaning" }))

    fireEvent.click(screen.getByRole("switch", { name: "Use Set" }))
    await waitFor(() => expect(update).toHaveBeenCalledWith("units", "u1", { is_active: false }))
  })

  it("says who added an entry, and hides the vendor categories card when there are none", async () => {
    show()
    expect(await screen.findByText("Added by Shop A")).toBeInTheDocument()
    expect(screen.queryByText("Categories added by vendors")).toBeNull()
  })
})
