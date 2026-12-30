/** The server's message when there is one, else the error's own message. */
export function getErrorMessage(error: unknown): string {
  const message = (error as { response?: { data?: { message?: string } } } | null)?.response?.data?.message
  if (message) return message
  if (error instanceof Error) return error.message
  return "Something went wrong"
}
