/**
 * Open a signed-in page with a full page load.
 *
 * A client-side `router.push` can reuse a "please sign in" redirect the router
 * saved while the visitor was signed out, which leaves them on the login page
 * after a successful sign-in. Pass only paths that are already checked
 * (see `resolveRedirectTarget`).
 */
export function enterDashboard(path: string): void {
  window.location.replace(path)
}
