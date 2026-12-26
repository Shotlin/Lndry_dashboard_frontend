"use client"

/**
 * Payment settings — the QR a delivery captain may show when the customer cannot pay in the
 * LNDRY app. Stored as `captain_qr_enabled` in the backend's /admin/settings; the backend checks
 * it on every request, so a change applies at once, without an app update.
 */

import { useState } from "react"
import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import { AlertTriangle, Loader2, QrCode } from "lucide-react"

import { PageHeader } from "@/components/shared/PageHeader"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { useSettings, useUpdateSettings } from "@/hooks/useSettings"
import { razorpaySettingsService } from "@/services/razorpay-settings.service"

const KEY = "captain_qr_enabled"

export default function PaymentSettingsPage() {
  const { data: settings, isLoading, isError, refetch } = useSettings()
  const update = useUpdateSettings()
  const razorpay = useQuery({ queryKey: ["razorpay-settings"], queryFn: razorpaySettingsService.get })
  const [confirm, setConfirm] = useState<boolean | null>(null)

  const saved = settings?.[KEY]?.value
  const isOn = saved === true || saved === "true"
  const mode = razorpay.data?.activeMode

  return (
    <div className="space-y-6">
      <PageHeader title="Payment settings" subtitle="How customers can pay when the captain delivers." />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <QrCode className="h-5 w-5 text-brand-500" /> Captain payment QR
            {!isLoading && !isError && <Badge variant={isOn ? "default" : "secondary"}>{isOn ? "On" : "Off"}</Badge>}
          </CardTitle>
          <CardDescription>For a customer who cannot pay in the LNDRY app at the door.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoading ? (
            <Skeleton className="h-12 w-full" />
          ) : isError ? (
            <div className="flex items-center gap-3 text-sm">
              <span>The setting could not be loaded.</span>
              <Button size="sm" variant="outline" onClick={() => refetch()}>Try again</Button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-4 rounded-lg border p-4">
              <Label htmlFor="captain-qr" className="text-sm font-medium leading-snug">
                Let captains show a QR for the exact amount
              </Label>
              <Switch id="captain-qr" checked={isOn} disabled={update.isPending} onCheckedChange={setConfirm} />
            </div>
          )}

          <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
            <li>The captain sees “Show payment QR” on a delivery that is not fully paid.</li>
            <li>The money goes to LNDRY through Razorpay, and the order is marked paid by itself.</li>
            <li>
              A UPI QR for GPay or PhonePe has to be switched on for your account by Razorpay support. Until then the
              QR opens a Razorpay payment page, which the customer scans with the phone camera.
            </li>
          </ul>

          {mode && (
            <p className="flex flex-wrap items-center gap-2 border-t pt-4 text-sm">
              Razorpay is in <Badge variant={mode === "LIVE" ? "default" : "secondary"}>{mode === "LIVE" ? "Live" : "Test"} mode</Badge>
              {mode === "TEST" && <span className="text-amber-700">No real money is collected.</span>}
              <Link href="/settings/razorpay" className="font-medium text-brand-500 hover:underline">
                Change in Razorpay Keys
              </Link>
            </p>
          )}
        </CardContent>
      </Card>

      <Dialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              {confirm ? "Turn on the captain payment QR?" : "Turn off the captain payment QR?"}
            </DialogTitle>
            <DialogDescription>
              {confirm
                ? "All captains can show it from now on. It is saved right away."
                : "Captains can no longer show a QR. A QR that is already on a customer's screen still counts if they pay it."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(null)}>Cancel</Button>
            <Button
              disabled={update.isPending}
              onClick={() => update.mutate({ [KEY]: confirm === true }, { onSettled: () => setConfirm(null) })}
            >
              {update.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {confirm ? "Turn on" : "Turn off"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
