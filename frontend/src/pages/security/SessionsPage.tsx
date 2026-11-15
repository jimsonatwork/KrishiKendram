import { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, MonitorSmartphone, RefreshCw, ShieldCheck, XCircle } from 'lucide-react'

import { api, type AuthSession } from '@/lib/api'
import { useAuthStore } from '@/stores/auth.store'

function formatDate(value: string) {
  return new Date(value).toLocaleString()
}

export function SessionsPage() {
  const accessToken = useAuthStore((state) => state.accessToken)
  const [sessions, setSessions] = useState<AuthSession[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const loadSessions = useCallback(async () => {
    if (!accessToken) {
      setSessions([])
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      setSessions(await api.authSessions(accessToken))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load active sessions.')
    } finally {
      setLoading(false)
    }
  }, [accessToken])

  useEffect(() => {
    void loadSessions()
  }, [loadSessions])

  const revokeSession = async (session: AuthSession) => {
    if (!accessToken || session.isCurrent || busy) return
    if (!window.confirm('Sign out this device?')) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await api.revokeAuthSession(accessToken, session.id)
      setNotice('Device session revoked.')
      await loadSessions()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not revoke this session.')
    } finally {
      setBusy(false)
    }
  }

  const revokeOthers = async () => {
    if (!accessToken || busy) return
    if (!window.confirm('Sign out all other devices and keep this device signed in?')) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const result = await api.revokeOtherAuthSessions(accessToken)
      setNotice(`Signed out ${result.revokedCount} other device session(s).`)
      await loadSessions()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not revoke other sessions.')
    } finally {
      setBusy(false)
    }
  }

  const otherSessionCount = sessions.filter((session) => !session.isCurrent).length

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 p-4 md:p-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">Account security</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Signed-in devices</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Review where your account is signed in. You can sign out a device you no longer use.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void loadSessions()}
            disabled={loading || busy}
            className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50"
          >
            <RefreshCw className="size-4" /> Refresh
          </button>
          <button
            type="button"
            onClick={() => void revokeOthers()}
            disabled={busy || otherSessionCount === 0}
            className="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            Sign out other devices
          </button>
        </div>
      </header>

      {error && (
        <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="rounded-lg border border-emerald-600/30 bg-emerald-600/5 p-3 text-sm text-emerald-700">
          {notice}
        </div>
      )}

      <section className="overflow-hidden rounded-xl border bg-card">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div className="flex items-center gap-2 font-medium">
            <ShieldCheck className="size-5 text-primary" />
            Active sessions
          </div>
          <span className="text-sm text-muted-foreground">{sessions.length} active</span>
        </div>

        {loading ? (
          <div className="p-6 text-sm text-muted-foreground">Loading signed-in devices…</div>
        ) : sessions.length === 0 ? (
          <div className="p-6 text-sm text-muted-foreground">No active device sessions were found.</div>
        ) : (
          <ul className="divide-y">
            {sessions.map((session) => (
              <li key={session.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                  <div className="rounded-lg bg-muted p-2">
                    <MonitorSmartphone className="size-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium">{session.userAgent || 'Unknown device or browser'}</p>
                      {session.isCurrent && (
                        <span className="rounded-full bg-emerald-600/10 px-2 py-0.5 text-xs font-medium text-emerald-700">
                          This device
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">Signed in: {formatDate(session.createdAt)}</p>
                    <p className="mt-1 text-xs text-muted-foreground">Last active: {formatDate(session.lastUsedAt)}</p>
                    <p className="mt-1 text-xs text-muted-foreground">Session expires: {formatDate(session.expiresAt)}</p>
                  </div>
                </div>
                {session.isCurrent ? (
                  <span className="inline-flex shrink-0 items-center gap-2 text-sm text-muted-foreground">
                    <CheckCircle2 className="size-4" /> Current session
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => void revokeSession(session)}
                    disabled={busy}
                    className="inline-flex shrink-0 items-center gap-2 self-start rounded-lg border px-3 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50 sm:self-center"
                  >
                    <XCircle className="size-4" /> Sign out device
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="text-xs leading-5 text-muted-foreground">
        Revoking a session blocks both refresh and authenticated API requests for that device. KrishiKendram does not display or store raw IP addresses on this screen.
      </p>
    </main>
  )
}
