"use client"

import Link from "next/link"
import { useAuthStore } from "@/store/auth.store"

/** A reminder only: an admin without two-step login keeps full access. */
export function TwoFactorReminder() {
  const user = useAuthStore((s) => s.user)
  if (!user?.totp_required || user.totp_enabled) return null
  return (
    <div role="status" className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
      Two-step login is required for admins.{" "}
      <Link href="/settings/security" className="font-semibold underline">
        Set it up now
      </Link>
    </div>
  )
}
