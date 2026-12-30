"use client"

import { useState } from "react"
import qrcode from "qrcode-generator"
import { toast } from "sonner"
import { PageHeader } from "@/components/shared/PageHeader"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { getErrorMessage } from "@/lib/error-message"
import { createRecoveryCodes, disableTotp, enableTotp, setupTotp, type TotpSetup } from "@/services/admin-2fa.service"
import { useAuthStore } from "@/store/auth.store"

/** Drawn in the browser: the secret is never sent to another service. */
function qrDataUrl(text: string): string {
  const qr = qrcode(0, "M")
  qr.addData(text)
  qr.make()
  return qr.createDataURL(5, 2)
}

function CodeInput({
  value,
  onChange,
  recovery = false,
}: {
  value: string
  onChange: (v: string) => void
  /** Also accept a recovery code. */
  recovery?: boolean
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor="security-code">
        {recovery ? "Authenticator code, or a recovery code to turn off" : "6 digit code from your authenticator app"}
      </Label>
      <Input
        id="security-code"
        inputMode={recovery ? "text" : "numeric"}
        autoComplete="one-time-code"
        maxLength={recovery ? 8 : 6}
        className="max-w-[180px] text-center font-mono text-lg tracking-widest"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(recovery ? /\s/g : /\D/g, ""))}
      />
    </div>
  )
}

function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const copy = () =>
    navigator.clipboard
      .writeText(codes.join("\n"))
      .then(() => toast.success("Codes copied"))
      .catch(() => toast.error("Could not copy. Select the codes and copy them."))

  return (
    <Card className="space-y-3 border-amber-300 p-6">
      <h2 className="font-semibold text-foreground">Your recovery codes</h2>
      <p className="text-sm text-muted-foreground">
        Keep them in a safe place. Each code works once if you lose your phone. They are shown only now.
      </p>
      <ul className="grid grid-cols-2 gap-2 font-mono text-sm">
        {codes.map((c) => (
          <li key={c} className="rounded-md bg-muted px-3 py-1.5">
            {c}
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={copy}>
          Copy codes
        </Button>
        <Button size="sm" onClick={onDone}>
          I have saved them
        </Button>
      </div>
    </Card>
  )
}

export default function SecuritySettingsPage() {
  const user = useAuthStore((s) => s.user)
  const enabled = !!user?.totp_enabled
  const [setup, setSetup] = useState<TotpSetup | null>(null)
  const [codes, setCodes] = useState<string[] | null>(null)
  const [code, setCode] = useState("")
  const [busy, setBusy] = useState(false)

  async function run(task: () => Promise<void>) {
    setBusy(true)
    try {
      await task()
      setCode("")
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const setEnabled = (value: boolean) =>
    useAuthStore.setState((s) => (s.user ? { user: { ...s.user, totp_enabled: value } } : {}))

  const start = () => run(async () => setSetup(await setupTotp()))
  const enable = () =>
    run(async () => {
      await enableTotp(code)
      setEnabled(true)
      setCodes(setup?.recoveryCodes ?? null)
      setSetup(null)
      toast.success("Two-step login is on")
    })
  const disable = () =>
    run(async () => {
      await disableTotp(code)
      setEnabled(false)
      setCodes(null)
      toast.success("Two-step login is off")
    })
  const newCodes = () => run(async () => setCodes(await createRecoveryCodes(code)))

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title="Login Security" subtitle="Ask for a code from your phone each time you sign in." />

      {!enabled && user?.totp_required && (
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          Two-step login is required for admins. Please set it up now.
        </p>
      )}

      {codes && <RecoveryCodes codes={codes} onDone={() => setCodes(null)} />}

      <Card className="space-y-4 p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-foreground">Two-step login</h2>
          <Badge variant={enabled ? "default" : "outline"}>{enabled ? "On" : "Off"}</Badge>
        </div>

        {enabled ? (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Enter a code to make new recovery codes or to turn two-step login off.
            </p>
            <CodeInput recovery value={code} onChange={setCode} />
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" disabled={busy || code.length !== 6} onClick={newCodes}>
                New recovery codes
              </Button>
              <Button variant="destructive" disabled={busy || code.length < 6} onClick={disable}>
                Turn off
              </Button>
            </div>
          </div>
        ) : setup ? (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Scan this picture with an authenticator app, or type the key into the app.
            </p>
            <img src={qrDataUrl(setup.otpauthUrl)} alt="QR code for your authenticator app" className="rounded-md border" />
            <p className="text-sm">
              Key: <span className="break-all font-mono">{setup.secret}</span>
            </p>
            <CodeInput value={code} onChange={setCode} />
            <div className="flex gap-2">
              <Button disabled={busy || code.length !== 6} onClick={enable}>
                Turn on
              </Button>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => {
                  setSetup(null)
                  setCode("")
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              You need an authenticator app on your phone, for example Google Authenticator.
            </p>
            <Button disabled={busy} onClick={start}>
              Set up two-step login
            </Button>
          </div>
        )}
      </Card>
    </div>
  )
}
