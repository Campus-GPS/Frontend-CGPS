/**
 * Fetch wrapper and session store for the Backend-CGPS API.
 *
 * - The session is kept in sessionStorage, so a reload keeps the user signed in (a passenger may still be
 *   in a queue) while closing the tab ends it. Each tab has its own session on purpose: a refresh token
 *   works once, so tabs sharing one would sign each other out.
 * - The access token is refreshed before it expires. Simultaneous callers share one refresh request.
 */

import type { AuthResponse, UserView } from '../types/auth'

export const API_BASE = (
  (import.meta.env.VITE_API_URL as string | undefined) || 'http://localhost:8080'
).replace(/\/+$/, '')

const STORAGE_KEY = 'cgps.session'
const REFRESH_MARGIN_MS = 30_000

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

// ── Session store ──────────────────────────────────────────────────────────

interface Session {
  accessToken: string
  refreshToken: string
  expiresAt: number // epoch milliseconds
  user: UserView
}

let session: Session | null = loadSession()
let refreshing: Promise<string> | null = null
let sessionExpiredListener: (() => void) | null = null

function loadSession(): Session | null {
  try {
    const stored = sessionStorage.getItem(STORAGE_KEY)
    return stored ? (JSON.parse(stored) as Session) : null
  } catch {
    return null // storage blocked or unreadable: start signed out
  }
}

function storeSession(next: Session | null): void {
  session = next
  try {
    if (next) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    else sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // storage blocked: the session lives in memory until the page is reloaded
  }
}

/** Call this after every sign-in. */
export function saveSession(auth: AuthResponse): void {
  storeSession({
    accessToken: auth.accessToken,
    refreshToken: auth.refreshToken,
    expiresAt: Date.now() + auth.expiresIn * 1000,
    user: auth.user,
  })
}

/** Forgets the session and returns its refresh token, so that the caller can revoke it. */
export function clearSession(): string | null {
  const refreshToken = session?.refreshToken ?? null
  storeSession(null)
  return refreshToken
}

export function getSessionUser(): UserView | null {
  return session?.user ?? null
}

/** Stores changed user details. Returns false if this user is no longer the one signed in. */
export function updateSessionUser(user: UserView): boolean {
  if (session?.user.id !== user.id) return false
  storeSession({ ...session, user })
  return true
}

/** Called when the server no longer accepts the session. Returns a function that removes the listener. */
export function onSessionExpired(listener: () => void): () => void {
  sessionExpiredListener = listener
  return () => {
    if (sessionExpiredListener === listener) sessionExpiredListener = null
  }
}

// ── Tokens ─────────────────────────────────────────────────────────────────

/** A token that is valid for at least another 30 seconds. */
export async function getFreshAccessToken(): Promise<string> {
  if (!session) throw new ApiError(401, 'Please sign in')
  if (session.expiresAt - Date.now() > REFRESH_MARGIN_MS) return session.accessToken
  return refreshOnce()
}

function refreshOnce(): Promise<string> {
  if (!session) return Promise.reject(new ApiError(401, 'Please sign in'))
  refreshing ??= refresh(session.refreshToken).finally(() => {
    refreshing = null
  })
  return refreshing
}

async function refresh(refreshToken: string): Promise<string> {
  // No Authorization header: the backend rejects an expired access token even on public endpoints
  const res = await fetch(`${API_BASE}/api/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  })
  const auth = res.ok ? ((await res.json()) as AuthResponse) : null

  // The user signed out, or in again, while we were waiting: leave the newer state alone
  if (session?.refreshToken !== refreshToken) throw new ApiError(401, 'Please sign in')

  if (!auth) {
    if (res.status === 401) {
      storeSession(null)
      sessionExpiredListener?.()
    }
    throw new ApiError(res.status, 'Could not refresh the session')
  }
  saveSession(auth)
  return auth.accessToken
}

// ── Requests ───────────────────────────────────────────────────────────────

/**
 * Calls the API and returns the parsed body, or null for 204. Throws ApiError when the server answers with
 * an error, and fetch's own TypeError when it cannot be reached.
 */
export async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await request(method, path, body)
  return (res.status === 204 ? null : await res.json()) as T
}

/** Downloads a file, such as a PDF. Throws like api(). */
export async function apiFile(path: string): Promise<Blob> {
  return (await request('GET', path)).blob()
}

async function request(method: string, path: string, body?: unknown): Promise<Response> {
  const send = (token: string | null) =>
    fetch(API_BASE + path, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })

  let res = await send(session ? await getFreshAccessToken() : null)
  // Rejected although it should still be valid, for example because the device clock changed
  if (res.status === 401 && session) res = await send(await refreshOnce())

  if (!res.ok) {
    // 401 and 403 have no body. Other errors look like { status, title, detail }.
    const problem = (await res.json().catch(() => null)) as { detail?: string } | null
    throw new ApiError(res.status, problem?.detail ?? 'Something went wrong')
  }
  return res
}

/** Whether the server is up. A server that is starting may hold the request, fail it or answer 5xx. */
export async function pingServer(): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/api/campus/welcome`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(60_000),
    })
    return res.status < 500
  } catch {
    return false
  }
}

/** Returns the Google OAuth redirect URL. */
export function getGoogleAuthUrl(): string {
  return `${API_BASE}/oauth2/authorization/google`
}
