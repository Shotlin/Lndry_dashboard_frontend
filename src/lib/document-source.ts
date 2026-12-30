/**
 * A stored document address is either an old public URL, or a route on our own
 * API that needs the admin's sign-in.
 *
 * Returns the path to request through the API client (relative to its base URL),
 * or null for a public URL. Only our own API ever gets the sign-in token.
 */
export function apiDocumentPath(
  url: string | null | undefined,
  apiBase: string = process.env.NEXT_PUBLIC_API_URL ?? "",
): string | null {
  const value = url?.trim()
  if (!value) return null
  let base: URL | null = null
  try {
    base = new URL(apiBase)
  } catch {
    base = null
  }
  const basePath = (base?.pathname ?? "/api/v1").replace(/\/+$/, "")

  if (value.startsWith("/")) {
    if (value.startsWith("//") || value.startsWith("/\\")) return null
    if (value.startsWith(`${basePath}/`)) return value.slice(basePath.length)
    return value.startsWith("/media/") ? null : value
  }
  if (!base) return null
  try {
    const target = new URL(value)
    if (target.origin !== base.origin || !target.pathname.startsWith(`${basePath}/`)) return null
    return target.pathname.slice(basePath.length) + target.search
  } catch {
    return null
  }
}
