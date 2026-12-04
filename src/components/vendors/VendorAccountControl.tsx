"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { Loader2, Power, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { adminDeleteVendor, adminSetVendorActive } from "@/services/vendors.service"

export function VendorAccountControl({ vendorId, name, isActive }: { vendorId: string; name: string; isActive: boolean }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  const run = async (confirmText: string, action: () => Promise<void>, after?: () => void) => {
    if (!window.confirm(confirmText)) return
    setBusy(true)
    setError("")
    try {
      await action()
      await queryClient.invalidateQueries()
      after?.()
    } catch (err: any) {
      setError(err?.response?.data?.message || "Action failed. Please try again.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {busy && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
      <Button
        variant="outline"
        size="sm"
        disabled={busy}
        onClick={() =>
          run(
            isActive
              ? `Deactivate "${name}"? Customers will not see it and its staff cannot log in.`
              : `Activate "${name}" again?`,
            () => adminSetVendorActive(vendorId, !isActive)
          )
        }
      >
        <Power className="mr-1.5 h-4 w-4" />
        {isActive ? "Deactivate" : "Activate"}
      </Button>
      <Button
        variant="outline"
        size="sm"
        className="text-danger hover:text-danger"
        disabled={busy}
        onClick={() =>
          run(
            `Delete "${name}"? It is removed from all lists and its staff lose access. You cannot undo this from the dashboard.`,
            () => adminDeleteVendor(vendorId),
            () => router.push("/vendors")
          )
        }
      >
        <Trash2 className="mr-1.5 h-4 w-4" />
        Delete
      </Button>
      {error && <span className="text-xs text-danger">{error}</span>}
    </div>
  )
}
