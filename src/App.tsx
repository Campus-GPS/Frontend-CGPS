import { useEffect, useState } from 'react'
import AuthPage from './pages/AuthPage'
import HomePage from './pages/HomePage'
import AdminDashboardPage from './pages/AdminDashboardPage'
import AdminLogsPage from './pages/AdminLogsPage'
import AdminSettingsPage from './pages/AdminSettingsPage'
import LegalPage from './pages/LegalPage'
import MessageCard from './components/MessageCard'
import {
  getCurrentUser,
  exchangeGoogleCode,
  logout,
} from './services/authService'
import type { UserView } from './services/authService'
import { getSessionUser, onSessionExpired, updateSessionUser } from './services/apiClient'
import { useQueue } from './hooks/useQueue'
import { useWakeLock } from './hooks/useWakeLock'

export type PageRoute =
  | 'login'
  | 'home'
  | 'callback'
  | 'admin-dashboard'
  | 'admin-logs'
  | 'admin-settings'
  | 'privacy'
  | 'terms'

function routeFromPath(path: string): PageRoute {
  const clean = path.replace(/\/+$/, '')
  if (clean === '/home') return 'home'
  if (clean === '/auth/callback') return 'callback'
  if (clean === '/admin') return 'admin-dashboard'
  if (clean === '/admin/logs' || clean === '/admin/queue') return 'admin-logs' // queue: the old address
  if (clean === '/admin/settings') return 'admin-settings'
  if (clean === '/privacy') return 'privacy'
  if (clean === '/terms') return 'terms'
  // Everything else, including the old /signup, opens the sign-in page
  return 'login'
}

function App() {
  const [path, setPath] = useState(window.location.pathname)
  const [currentUser, setCurrentUser] = useState<UserView | null>(getSessionUser)
  // Lives here rather than on the home page, so that GPS keeps going while the user is on another page
  const queue = useQueue(currentUser?.id)
  useWakeLock(queue.view.kind === 'waiting')
  const [signInError, setSignInError] = useState<string | null>(null)

  // Keep path synced with browser history
  useEffect(() => {
    const onPopState = () => setPath(window.location.pathname)
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  // Update the stored user on load
  useEffect(() => {
    if (!getSessionUser()) return
    void getCurrentUser().then((user) => {
      if (user) handleUserChange(user)
    })
  }, [])

  useEffect(
    () =>
      onSessionExpired(() => {
        setCurrentUser(null)
        const route = routeFromPath(window.location.pathname)
        if (route === 'home' || route.startsWith('admin-')) navigate('/login')
      }),
    [],
  )

  // Ensure root URL opens /login as the default landing view
  useEffect(() => {
    const clean = path.replace(/\/+$/, '')
    if (clean === '' || clean === '/') {
      window.history.replaceState(null, '', '/login')
    }
  }, [path])

  // Handle /auth/callback, where the backend sends the user after Google sign-in
  useEffect(() => {
    if (routeFromPath(path) !== 'callback') return

    let cancelled = false
    async function run() {
      const code = new URLSearchParams(window.location.search).get('code') ?? ''
      const res = await exchangeGoogleCode(code)
      if (cancelled) return
      if (res.ok) {
        setCurrentUser(res.user)
        // Replaces the address, so that Back does not return to a used code
        window.history.replaceState(null, '', '/home')
        setPath('/home')
      } else {
        setSignInError(res.message)
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [path])

  function handleUserChange(user: UserView) {
    // Someone else may have signed in while the request was under way
    if (updateSessionUser(user)) setCurrentUser(user)
  }

  function navigate(to: string) {
    window.history.pushState(null, '', to)
    setPath(to)
  }

  function handleSignOut() {
    setCurrentUser(null) // also stops queue tracking
    void logout()
    navigate('/login')
  }

  const currentRoute = routeFromPath(path)

  // ── Sign-in progress ───────────────────────────────────────
  if (currentRoute === 'callback') {
    return signInError ? (
      <MessageCard
        title="Sign-in failed"
        action={{ label: 'Back to sign in', onClick: () => navigate('/login') }}
      >
        {signInError}
      </MessageCard>
    ) : (
      <MessageCard title="Signing you in">Completing Google sign-in...</MessageCard>
    )
  }

  // ── Privacy policy and terms, open to everyone ─────────────
  if (currentRoute === 'privacy' || currentRoute === 'terms') {
    return (
      <LegalPage
        document={currentRoute}
        onNavigate={navigate}
        backTo={currentUser ? '/home' : '/login'}
      />
    )
  }

  // ── Admin pages (guarded) ──────────────────────────────────
  if (
    currentRoute === 'admin-dashboard' ||
    currentRoute === 'admin-logs' ||
    currentRoute === 'admin-settings'
  ) {
    if (currentUser?.role !== 'ADMIN') {
      return (
        <MessageCard
          title="Access restricted"
          action={
            currentUser
              ? { label: 'Back to home', onClick: () => navigate('/home') }
              : { label: 'Sign in', onClick: () => navigate('/login') }
          }
        >
          {currentUser
            ? 'You need an admin account to open this page.'
            : 'Please sign in with an admin account to open this page.'}
        </MessageCard>
      )
    }

    const AdminPage = {
      'admin-dashboard': AdminDashboardPage,
      'admin-logs': AdminLogsPage,
      'admin-settings': AdminSettingsPage,
    }[currentRoute]
    return <AdminPage onNavigate={navigate} user={currentUser} />
  }

  // ── Home page ──────────────────────────────────────────────
  if (currentRoute === 'home') {
    return (
      <HomePage
        onNavigate={navigate}
        user={currentUser}
        queue={queue}
        onSignOut={handleSignOut}
        onUserChange={handleUserChange}
      />
    )
  }

  // ── Sign-in page ───────────────────────────────────────────
  return <AuthPage onNavigate={navigate} />
}

export default App
