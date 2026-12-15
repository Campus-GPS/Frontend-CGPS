export interface UserView {
  id: string
  email: string
  displayName: string
  role: string // "USER" | "ADMIN"
  provider: string // "EMAIL" | "GOOGLE"
}

/** Returned by every sign-in endpoint and by /api/auth/refresh. */
export interface AuthResponse {
  accessToken: string
  refreshToken: string
  expiresIn: number // seconds, normally 900
  tokenType: string
  user: UserView
}
