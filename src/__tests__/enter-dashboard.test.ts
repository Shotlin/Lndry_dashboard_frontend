import { readFileSync } from "node:fs"
import { describe, expect, it, vi } from "vitest"

import { enterDashboard } from "@/lib/enter-dashboard"

describe("opening the dashboard after sign-in", () => {
  it("does a full page load", () => {
    const replace = vi.fn()
    vi.stubGlobal("location", { replace })
    enterDashboard("/dashboard")
    expect(replace).toHaveBeenCalledWith("/dashboard")
    vi.unstubAllGlobals()
  })

  it("is used by every sign-in page instead of a client-side push", () => {
    for (const page of ["login", "login/verify-2fa", "change-password"]) {
      const source = readFileSync(`src/app/(auth)/${page}/page.tsx`, "utf8")
      expect(source, page).toContain("enterDashboard(")
      expect(source, page).not.toMatch(/router\.(push|replace)\((redirect|"\/dashboard")\)/)
    }
  })
})
