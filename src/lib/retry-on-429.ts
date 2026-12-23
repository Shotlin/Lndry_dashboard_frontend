type RateLimited = { response?: { status?: number; headers?: Record<string, string> } }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * Retries a call that was rejected with HTTP 429. A rate-limit rejection happens before the
 * request reaches the handler, so repeating it can never create a duplicate record.
 */
export async function retryOn429<T>(fn: () => Promise<T>, attempts = 3): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await fn()
    } catch (err) {
      const e = err as RateLimited
      if (e?.response?.status !== 429 || i >= attempts - 1) throw err
      const retryAfter = Number(e.response?.headers?.["retry-after"])
      await sleep((Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter, 10) : 2 * (i + 1)) * 1000)
    }
  }
}
