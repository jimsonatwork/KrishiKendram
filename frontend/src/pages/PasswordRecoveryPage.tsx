import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '@/lib/api'

export default function PasswordRecoveryPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const token = searchParams.get('token') ?? ''
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setMessage('')
    if (token && password !== confirmPassword) {
      setError('The passwords do not match.')
      return
    }

    setBusy(true)
    try {
      if (token) {
        const result = await api.resetPassword(token, password)
        setMessage(result.message)
        window.setTimeout(() => navigate('/login', { replace: true }), 1800)
      } else {
        const result = await api.requestPasswordRecovery(email)
        setMessage(result.message)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to complete the request.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 px-4 py-10">
      <section className="w-full max-w-md rounded-2xl border bg-card p-6 shadow-sm">
        <Link to="/login" className="text-sm font-medium text-primary hover:underline">
          ← Back to sign in
        </Link>
        <div className="mt-6">
          <h1 className="text-2xl font-semibold tracking-tight">
            {token ? 'Choose a new password' : 'Recover your password'}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {token
              ? 'Set a new password for your KrishiKendram account.'
              : 'Enter the email address linked to your account. If it matches an account, we will send a secure recovery link.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {!token ? (
            <label className="block text-sm font-medium">
              Email address
              <input
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="mt-2 h-11 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                placeholder="you@example.com"
              />
            </label>
          ) : (
            <>
              <label className="block text-sm font-medium">
                New password
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="mt-2 h-11 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </label>
              <label className="block text-sm font-medium">
                Confirm new password
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  className="mt-2 h-11 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </label>
            </>
          )}

          {error && (
            <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          )}
          {message && (
            <p role="status" className="rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-sm">
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="h-11 w-full rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? 'Please wait…' : token ? 'Reset password' : 'Send recovery link'}
          </button>
        </form>
      </section>
    </main>
  )
}
