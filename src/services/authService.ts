/**
 * Authentication service connecting to the Spring Boot Backend-CGPS API.
 *
 * Uses JWT Bearer tokens stored in memory (via apiClient).
 * All sign-in flows end with an AuthResponse containing
 * accessToken, refreshToken and the UserView.
 */

import {
  api,
  clearTokens,
  getGoogleAuthUrl,
  getTokens,
  setTokens,
} from './apiClient'

// Re-export so existing imports keep working
export { getGoogleAuthUrl }

// ── Shared types ───────────────────────────────────────────────────────────

export interface UserView {
  id: string
  email: string
  displayName: string
  role: string        // "USER" | "ADMIN"
  provider: string    // "EMAIL" | "GOOGLE"
}

export interface AuthResponse {
  accessToken: string
  refreshToken: string
  expiresIn: number
  tokenType: string
  user: UserView
}

export interface LoginInput {
  email: string
}

export interface SignupInput {
  name: string
  email: string
}

export type AuthResult =
  | { ok: true; message?: string; user?: UserView }
  | { ok: false; message: string }

// ── Helpers ────────────────────────────────────────────────────────────────

function extractError(data: Record<string, unknown> | null, fallback: string): string {
  if (!data) return fallback
  return (
    (data.detail as string) ||
    (data.message as string) ||
    (data.title as string) ||
    fallback
  )
}

// ── Auth functions ─────────────────────────────────────────────────────────

/**
 * Direct email login — authenticates an existing user and returns tokens.
 * POST /api/auth/login
 */
export async function login(input: LoginInput): Promise<AuthResult> {
  const email = input.email.trim()
  if (!email) return { ok: false, message: 'Email is required.' }

  try {
    const res = await fetch(
      `${(import.meta.env.VITE_API_URL as string | undefined) || ''}/api/auth/login`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      },
    )

    if (res.ok) {
      const body = (await res.json()) as AuthResponse
      setTokens({
        accessToken: body.accessToken,
        refreshToken: body.refreshToken,
      })
      return { ok: true, user: body.user, message: 'Logged in successfully!' }
    }

    if (res.status === 404) {
      return { ok: false, message: 'No account found with that email. Please register first.' }
    }

    const errData = await res.json().catch(() => null)
    return { ok: false, message: extractError(errData, `Login failed (${res.status})`) }
  } catch (err: unknown) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Could not connect to the server.',
    }
  }
}

/**
 * Register — sends a one-time sign-in link to the email.
 * POST /api/auth/register   → 202
 */
export async function signup(input: SignupInput): Promise<AuthResult> {
  const email = input.email.trim()
  const displayName = input.name.trim()
  if (!email) return { ok: false, message: 'Email is required.' }

  try {
    const res = await fetch(
      `${(import.meta.env.VITE_API_URL as string | undefined) || ''}/api/auth/register`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, displayName }),
      },
    )

    if (res.status === 202 || res.status === 200) {
      const data = await res.json().catch(() => null)
      return {
        ok: true,
        message:
          data?.message ||
          `A sign-in link has been sent to ${email}. Check your inbox!`,
      }
    }

    if (res.status === 429) {
      return {
        ok: false,
        message: 'A link was already sent recently. Please wait 5 minutes and try again.',
      }
    }

    const errData = await res.json().catch(() => null)
    return { ok: false, message: extractError(errData, `Registration failed (${res.status})`) }
  } catch (err: unknown) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Could not connect to the server.',
    }
  }
}

/**
 * Verify magic link token — creates account on first use.
 * POST /api/auth/verify   → 202 with AuthResponse
 */
export async function verifyMagicLink(token: string): Promise<AuthResult> {
  if (!token?.trim()) return { ok: false, message: 'Token is missing or invalid.' }

  try {
    const res = await fetch(
      `${(import.meta.env.VITE_API_URL as string | undefined) || ''}/api/auth/verify`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: token.trim() }),
      },
    )

    if (res.ok || res.status === 202) {
      const body = (await res.json()) as AuthResponse
      setTokens({
        accessToken: body.accessToken,
        refreshToken: body.refreshToken,
      })
      return { ok: true, user: body.user }
    }

    const errData = await res.json().catch(() => null)
    return {
      ok: false,
      message: extractError(
        errData,
        'The sign-in link is invalid, expired, or has already been used.',
      ),
    }
  } catch (err: unknown) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Verification failed.',
    }
  }
}

/**
 * Exchange a Google OAuth code for tokens.
 * POST /api/auth/exchange
 */
export async function exchangeGoogleCode(code: string): Promise<AuthResult> {
  if (!code?.trim()) return { ok: false, message: 'OAuth code is missing.' }

  try {
    const res = await fetch(
      `${(import.meta.env.VITE_API_URL as string | undefined) || ''}/api/auth/exchange`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: code.trim() }),
      },
    )

    if (res.ok) {
      const body = (await res.json()) as AuthResponse
      setTokens({
        accessToken: body.accessToken,
        refreshToken: body.refreshToken,
      })
      return { ok: true, user: body.user }
    }

    const errData = await res.json().catch(() => null)
    return {
      ok: false,
      message: extractError(errData, 'Google sign-in failed. Please try again.'),
    }
  } catch (err: unknown) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Google sign-in failed.',
    }
  }
}

/**
 * Retrieves the currently authenticated user via Bearer token.
 * GET /api/user/me
 */
export async function getCurrentUser(): Promise<UserView | null> {
  if (!getTokens()) return null

  try {
    const res = await api('/api/user/me')
    if (res.ok) return (await res.json()) as UserView
    return null
  } catch {
    return null
  }
}

/**
 * Fetches the campus welcome message. Optionally sends Bearer token for personalisation.
 * GET /api/campus/welcome
 */
export async function getCampusWelcome(): Promise<string> {
  try {
    const res = await api('/api/campus/welcome')
    if (res.ok) {
      const data = await res.json()
      return data?.message || 'Welcome to Campus GPS!'
    }
    return 'Welcome to Campus GPS!'
  } catch {
    return 'Welcome to Campus GPS!'
  }
}

/**
 * Ends the user session by revoking the refresh token.
 * POST /api/auth/logout
 */
export async function logout(): Promise<boolean> {
  const t = getTokens()
  try {
    if (t?.refreshToken) {
      await fetch(
        `${(import.meta.env.VITE_API_URL as string | undefined) || ''}/api/auth/logout`,
        {
          method: 'POST',
          headers: { refresh_token: t.refreshToken },
        },
      )
    }
  } catch {
    // best-effort
  } finally {
    clearTokens()
  }
  return true
}
