/**
 * Authentication service connecting to the Spring Boot Backend-CGPS API.
 *
 * Uses JWT Bearer tokens, stored by apiClient.
 * Sign-in is with Google only and ends with an AuthResponse containing
 * accessToken, refreshToken and the UserView.
 */

import { API_BASE, api, clearSession, getGoogleAuthUrl, saveSession } from './apiClient'
import type { AuthResponse, UserView } from '../types/auth'

// Re-export so existing imports keep working
export { getGoogleAuthUrl }
export type { UserView }

// ── Shared types ───────────────────────────────────────────────────────────

export type AuthResult =
  | { ok: true; user: UserView }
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
 * Exchange a Google OAuth code for tokens.
 * POST /api/auth/exchange
 */
export function exchangeGoogleCode(code: string): Promise<AuthResult> {
  // A code works once, and React StrictMode asks twice in development
  if (pendingExchange?.code !== code) {
    pendingExchange = { code, result: requestExchange(code) }
  }
  return pendingExchange.result
}

let pendingExchange: { code: string; result: Promise<AuthResult> } | null = null

async function requestExchange(code: string): Promise<AuthResult> {
  if (!code?.trim()) return { ok: false, message: 'OAuth code is missing.' }

  try {
    const res = await fetch(
      `${API_BASE}/api/auth/exchange`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: code.trim() }),
      },
    )

    if (res.ok) {
      const body = (await res.json()) as AuthResponse
      saveSession(body)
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
 * Retrieves the currently authenticated user, or null if that fails.
 * GET /api/user/me
 */
export async function getCurrentUser(): Promise<UserView | null> {
  try {
    return await api<UserView>('GET', '/api/user/me')
  } catch {
    return null
  }
}

/** PATCH /api/user/me. Signing in with Google again does not overwrite the name. */
export const changeDisplayName = (displayName: string) =>
  api<UserView>('PATCH', '/api/user/me', { displayName })

/**
 * Fetches the campus welcome message, personalised when signed in.
 * GET /api/campus/welcome
 */
export async function getCampusWelcome(): Promise<string> {
  try {
    const data = await api<{ message?: string }>('GET', '/api/campus/welcome')
    return data.message || 'Welcome to Campus GPS!'
  } catch {
    return 'Welcome to Campus GPS!'
  }
}

/**
 * Ends the user session and revokes the refresh token.
 * POST /api/auth/logout
 */
export async function logout(): Promise<void> {
  const refreshToken = clearSession()
  if (!refreshToken) return
  try {
    await fetch(`${API_BASE}/api/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    })
  } catch {
    // best-effort: the session is already gone on this device
  }
}
