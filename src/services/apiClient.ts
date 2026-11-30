/**
 * Thin fetch wrapper with JWT Bearer-token management.
 *
 * Tokens live in memory only (no localStorage) — the user signs in again
 * after a page reload, which is safer against XSS.
 *
 * On a 401 the wrapper refreshes once via POST /api/auth/refresh (body-based
 * since the X-Refresh-Token header isn't wired up on the backend yet) and
 * retries the original request.
 */

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) || 'http://localhost:8080'

// ── Token store (in-memory only) ───────────────────────────────────────────

export interface AuthTokens {
  accessToken: string
  refreshToken: string
}

let tokens: AuthTokens | null = null

export function getTokens(): AuthTokens | null {
  return tokens
}

export function setTokens(t: AuthTokens | null): void {
  tokens = t
}

export function clearTokens(): void {
  tokens = null
}

export function isAuthenticated(): boolean {
  return tokens !== null
}

// ── Refresh helper ─────────────────────────────────────────────────────────

async function refreshTokens(): Promise<boolean> {
  if (!tokens?.refreshToken) return false

  try {
    const res = await fetch(`${API_BASE}/api/auth/refresh`, {
      method: 'POST',
      headers: {
        refresh_token: tokens.refreshToken,
      },
    })

    if (!res.ok) {
      clearTokens()
      return false
    }

    const body = await res.json()
    setTokens({
      accessToken: body.accessToken,
      refreshToken: body.refreshToken,
    })
    return true
  } catch {
    clearTokens()
    return false
  }
}

// ── Public api() wrapper ───────────────────────────────────────────────────

export interface ApiOptions extends Omit<RequestInit, 'headers'> {
  headers?: Record<string, string>
}

/**
 * Fetch wrapper that adds the Bearer token and retries once on 401.
 *
 * ```ts
 * const res = await api('/api/admin/queue', { method: 'POST', body: JSON.stringify({...}) })
 * ```
 */
export async function api(
  path: string,
  options: ApiOptions = {},
  retry = true,
): Promise<Response> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...options.headers,
  }

  if (tokens?.accessToken) {
    headers['Authorization'] = `Bearer ${tokens.accessToken}`
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  })

  // Auto-refresh on 401 (once)
  if (res.status === 401 && retry && tokens?.refreshToken) {
    const refreshed = await refreshTokens()
    if (refreshed) {
      return api(path, options, false)
    }
  }

  return res
}

/**
 * Returns the Google OAuth redirect URL.
 */
export function getGoogleAuthUrl(): string {
  return `${API_BASE || 'http://localhost:8080'}/oauth2/authorization/google`
}
