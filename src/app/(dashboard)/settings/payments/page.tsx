"use client"

/**
 * Payments settings — enable/disable COD, Razorpay (online), and Wallet at
 * checkout, the COD minimum order amount, and the QR a delivery captain may show. Backed by the generic
 * `LNDRY-backend` /api/v1/admin/settings key/value store (same one the
 * Fastify order-placement gate reads — see PaymentSettingsService), so a
 * save here takes effect on the next checkout immediately, no rebuild.
 */

import { useCallback, useEffect, useState } from "react"
import { AlertTriangle, Banknote, CreditCard, Loader2, QrCode, Save, Wallet } from "lucide-react"

import { PageHeader } from "@/components/shared/PageHeader"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog"
import { useSettings, useUpdateSettings } from "@/hooks/useSettings"

type ToggleKey = "cod_enabled" | "razorpay_enabled" | "wallet_enabled" | "captain_qr_enabled"

interface ToggleConfig {
  key: ToggleKey
  icon: React.ElementType
  label: string
  description: string
  enableTitle: string
  enableBody: string
  disableTitle: string
  disableBody: string
}

const TOGGLES: ToggleConfig[] = [
  {
    key: "cod_enabled",
    icon: Banknote,
    label: "Cash on Delivery",
    description: "Pay with cash when the order arrives.",
    enableTitle: "Enable Cash on Delivery?",
    enableBody:
      "Customers will see Cash on Delivery as a payment option at checkout, subject to the minimum/maximum amount below.",
    disableTitle: "Disable Cash on Delivery?",
    disableBody:
      "Cash on Delivery will be hidden from checkout immediately. Customers will need to pay online or via wallet instead.",
  },
  {
    key: "razorpay_enabled",
    icon: CreditCard,
    label: "Online Payment (Razorpay)",
    description: "UPI, cards, netbanking, and more via Razorpay.",
    enableTitle: "Enable Online Payment?",
    enableBody: "Customers will see Pay Online (Razorpay) as a payment option at checkout.",
    disableTitle: "Disable Online Payment?",
    disableBody:
      "Online payment will be hidden from checkout immediately. Customers will need to pay with COD or wallet instead.",
  },
  {
    key: "wallet_enabled",
    icon: Wallet,
    label: "LNDRY Wallet",
    description: "Pay from the customer's in-app wallet balance.",
    enableTitle: "Enable Wallet Payment?",
    enableBody: "Customers will see LNDRY Wallet as a payment option at checkout.",
    disableTitle: "Disable Wallet Payment?",
    disableBody:
      "Wallet payment will be hidden from checkout immediately. Customers will need to pay with COD or online instead.",
  },
]

const CAPTAIN_QR: ToggleConfig = {
  key: "captain_qr_enabled",
  icon: QrCode,
  label: "Captain payment QR",
  description: "The captain can show a QR for the exact amount when the customer cannot pay in the LNDRY app.",
  enableTitle: "Turn on the captain payment QR?",
  enableBody:
    "Captains will see “Show payment QR” on a delivery that is not paid yet. The money goes to LNDRY through Razorpay and the order is marked paid by itself.",
  disableTitle: "Turn off the captain payment QR?",
  disableBody:
    "Captains can no longer show a QR. A QR that is already on a customer's screen still counts if they pay it.",
}

const COD_MIN_KEY = "cod_min_order_amount"

export default function PaymentsSettingsPage() {
  const { data: settings, isLoading } = useSettings()
  const updateMutation = useUpdateSettings()

  const [draft, setDraft] = useState<Record<string, string | number | boolean>>({})
  const [dirty, setDirty] = useState(false)
  const [pendingToggle, setPendingToggle] = useState<{
    config: ToggleConfig
    nextValue: boolean
  } | null>(null)

  useEffect(() => {
    if (!settings) return
    const initial: Record<string, string | number | boolean> = {}
    for (const key of Object.keys(settings)) {
      initial[key] = settings[key].value
    }
    setDraft(initial)
    setDirty(false)
  }, [settings])

  const handleChange = useCallback((key: string, value: string | number | boolean) => {
    setDraft((prev) => ({ ...prev, [key]: value }))
    setDirty(true)
  }, [])

  function handleSave() {
    if (!settings) return
    const payload: Record<string, string | number | boolean> = {}
    for (const [key, val] of Object.entries(draft)) {
      // A setting that was never saved before has no row yet.
      if (settings[key]?.value !== val) {
        payload[key] = val
      }
    }
    if (Object.keys(payload).length === 0) {
      setDirty(false)
      return
    }
    updateMutation.mutate(payload, { onSuccess: () => setDirty(false) })
  }

  function getBoolValue(key: string): boolean {
    const v = draft[key] ?? settings?.[key]?.value
    return v === true || v === "true"
  }

  function getNumberValue(key: string): number {
    const v = draft[key] ?? settings?.[key]?.value
    const n = Number(v)
    return Number.isFinite(n) ? n : 0
  }

  function renderToggle(toggle: ToggleConfig) {
    const Icon = toggle.icon
    return (
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Icon className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
          <div>
            <Label className="text-sm font-medium">{toggle.label}</Label>
            <p className="text-xs text-muted-foreground">{toggle.description}</p>
          </div>
        </div>
        <Switch
          aria-label={toggle.label}
          checked={getBoolValue(toggle.key)}
          onCheckedChange={(checked) => setPendingToggle({ config: toggle, nextValue: checked })}
        />
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Payments" subtitle="Choose which payment methods customers can use at checkout." />
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-40" />
          </CardHeader>
          <CardContent className="space-y-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Payments" subtitle="Choose which payment methods customers can use at checkout.">
        <div className="flex items-center gap-2">
          {dirty && (
            <Badge variant="secondary" className="text-xs">
              Unsaved changes
            </Badge>
          )}
          <Button onClick={handleSave} disabled={!dirty || updateMutation.isPending}>
            {updateMutation.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            Save changes
          </Button>
        </div>
      </PageHeader>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Payment Methods</CardTitle>
          <CardDescription>
            Toggling a method off hides it from checkout immediately — and the backend rejects any
            order placed with a disabled method, even via a direct API call.
          </CardDescription>
        </CardHeader>
        <Separator />
        <CardContent className="pt-4 space-y-5">
          {TOGGLES.map((toggle, index) => {
            return (
              <div key={toggle.key}>
                {renderToggle(toggle)}

                {toggle.key === "cod_enabled" && (
                  <div className="mt-3 ml-7 space-y-1.5 max-w-xs">
                    <Label className="text-sm">COD Available Above</Label>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        min={0}
                        value={getNumberValue(COD_MIN_KEY)}
                        onChange={(e) => handleChange(COD_MIN_KEY, Number(e.target.value) || 0)}
                        className="max-w-[160px]"
                      />
                      <span className="text-sm text-muted-foreground">₹</span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Orders below this bill total won&apos;t offer Cash on Delivery.
                    </p>
                  </div>
                )}

                {index < TOGGLES.length - 1 && <Separator className="mt-5" />}
              </div>
            )
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">At the door</CardTitle>
          <CardDescription>
            For a customer who cannot pay in the LNDRY app when the captain delivers.
          </CardDescription>
        </CardHeader>
        <Separator />
        <CardContent className="space-y-3 pt-4">
          {renderToggle(CAPTAIN_QR)}
          <p className="ml-7 text-xs text-muted-foreground">
            Uses the Razorpay mode chosen in Settings → Razorpay; in Test mode no real money moves. The UPI QR has to
            be switched on for your account by Razorpay support. Until then the QR opens a Razorpay payment page,
            which the customer scans with the phone camera.
          </p>
        </CardContent>
      </Card>

      {/* Payment method toggle confirmation */}
      <Dialog
        open={pendingToggle !== null}
        onOpenChange={(open) => {
          if (!open) setPendingToggle(null)
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              {pendingToggle?.nextValue
                ? pendingToggle.config.enableTitle
                : pendingToggle?.config.disableTitle}
            </DialogTitle>
            <DialogDescription>
              {pendingToggle?.nextValue
                ? pendingToggle.config.enableBody
                : pendingToggle?.config.disableBody}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingToggle(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!pendingToggle) return
                handleChange(pendingToggle.config.key, pendingToggle.nextValue)
                setPendingToggle(null)
              }}
            >
              Yes, I Agree
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
