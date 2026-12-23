import { render, screen, fireEvent } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { useState } from "react"
import { describe, expect, it, vi } from "vitest"
import * as svc from "@/services/vendor-catalogue.service"
import { DefaultServicesPicker, addSelectedServices, invalidServices, type ServicesDraft } from "@/components/vendors/DefaultServicesPicker"

const catalogue = [{ id: "c1", name: "Men", price_paise: 9900, garments: [
  { id: "g1", name: "Shirt", unit: "piece", rate_paise: 6000 },
  { id: "g2", name: "Coat", unit: "piece", rate_paise: 20000 },
] }]

vi.mock("@/services/vendor-catalogue.service", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/vendor-catalogue.service")>()),
  getDefaultCatalogue: vi.fn(async () => catalogue),
  createVendorServiceAdmin: vi.fn(async () => ({ id: "s1" })),
  bulkGarmentRatesAdmin: vi.fn(async () => undefined),
}))

let latest: ServicesDraft = {}
function Host() {
  const [draft, setDraft] = useState<ServicesDraft>({})
  latest = draft
  return <DefaultServicesPicker draft={draft} onChange={setDraft} />
}

describe("default services picker", () => {
  it("shows default prices, and sends only what was changed", async () => {
    render(<QueryClientProvider client={new QueryClient()}><Host /></QueryClientProvider>)
    fireEvent.click(await screen.findByText("Men"))
    expect((screen.getByLabelText("Shirt price") as HTMLInputElement).value).toBe("60.00")
    expect(screen.getByDisplayValue("99.00")).toBeTruthy()

    fireEvent.click(screen.getByRole("switch", { name: "Add Men" }))
    fireEvent.change(screen.getByLabelText("Shirt price"), { target: { value: "0" } })
    expect(invalidServices(catalogue, latest)).toEqual(["Men"])
    fireEvent.change(screen.getByLabelText("Shirt price"), { target: { value: "75" } })
    expect(invalidServices(catalogue, latest)).toEqual([])

    expect(await addSelectedServices("v1", catalogue, latest)).toEqual([])
    expect(svc.createVendorServiceAdmin).toHaveBeenCalledWith("v1", { category_id: "c1", price_per_piece: 9900 })
    expect(svc.bulkGarmentRatesAdmin).toHaveBeenCalledWith("v1", "s1", [{ garment_type_id: "g1", rate_paise: 7500, is_available: true }])
  })

  it("blocks an item that has no default price until it is priced or switched off", () => {
    const cats = [{ ...catalogue[0], garments: [{ id: "g3", name: "Cape", unit: "piece", rate_paise: 0 }] }]
    expect(invalidServices(cats, { c1: { selected: true } })).toEqual(["Men"])
    expect(invalidServices(cats, { c1: { selected: true, garments: { g3: { rate: "50" } } } })).toEqual([])
    expect(invalidServices(cats, { c1: { selected: true, garments: { g3: { offered: false } } } })).toEqual([])
  })

  it("adds nothing when no service is switched on", async () => {
    vi.mocked(svc.createVendorServiceAdmin).mockClear()
    await addSelectedServices("v1", catalogue, {})
    expect(svc.createVendorServiceAdmin).not.toHaveBeenCalled()
  })
})
