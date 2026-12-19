import { useEffect, useState } from 'react'
import { CheckCircle2, CircleUserRound, Save } from 'lucide-react'
import { api } from '@/lib/api'
import { useAuthStore } from '@/stores/auth.store'
import { PrivacyConsentSection } from './PrivacyConsentSection'

type Profile = {
  id: string
  memberId?: string | null
  name: string
  email: string | null
  mobile: string | null
  role: string
  status: string
  preferredLanguage: string | null
  preferredInputMethod: 'VOICE' | 'MANUAL' | 'IMAGE' | 'VIDEO' | 'MIXED'
  profileCompletion: number
  isVerified: boolean
}

export function ProfilePage() {
  const token = useAuthStore((state) => state.accessToken)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [name, setName] = useState('')
  const [language, setLanguage] = useState('en')
  const [inputMethod, setInputMethod] = useState<Profile['preferredInputMethod']>('MIXED')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [newMobile, setNewMobile] = useState('')
  const [challengeCode, setChallengeCode] = useState('')
  const [pendingChannel, setPendingChannel] = useState<'EMAIL' | 'MOBILE' | null>(null)
  const [contactBusy, setContactBusy] = useState(false)
  const [contactNotice, setContactNotice] = useState('')
  const [contactError, setContactError] = useState('')

  useEffect(() => {
    let active = true
    if (!token) { setLoading(false); return }
    void api.myProfile(token).then((value: Profile) => {
      if (!active) return
      setProfile(value)
      setName(value.name || '')
      setLanguage(value.preferredLanguage || 'en')
      setInputMethod(value.preferredInputMethod || 'MIXED')
    }).catch((cause) => {
      if (active) setError(cause instanceof Error ? cause.message : 'Unable to load your profile.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [token])

  const save = async () => {
    if (!token || saving) return
    setSaving(true); setError(''); setNotice('')
    try {
      const updated = await api.updateMyProfile({ name, preferredLanguage: language, preferredInputMethod: inputMethod }, token) as Profile
      setProfile(updated)
      setName(updated.name || '')
      setLanguage(updated.preferredLanguage || 'en')
      setInputMethod(updated.preferredInputMethod || 'MIXED')
      setNotice('Profile preferences saved.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save your profile.')
    } finally { setSaving(false) }
  }

  const requestContactChange = async (channel: 'EMAIL' | 'MOBILE') => {
    if (!token || contactBusy) return
    const value = channel === 'EMAIL' ? newEmail : newMobile
    if (!value.trim()) return
    setContactBusy(true); setContactError(''); setContactNotice('')
    try {
      const result = await api.requestMyContactChange({ channel, value: value.trim() }, token)
      setPendingChannel(channel)
      setChallengeCode('')
      setContactNotice(result.message || 'Verification code sent. Your current contact remains active until verification.')
    } catch (cause) {
      setContactError(cause instanceof Error ? cause.message : 'Unable to send a verification code.')
    } finally { setContactBusy(false) }
  }

  const confirmContactChange = async () => {
    if (!token || !pendingChannel || contactBusy || !challengeCode.trim()) return
    setContactBusy(true); setContactError(''); setContactNotice('')
    try {
      const result = await api.confirmMyContactChange(challengeCode.trim(), token)
      const updated = await api.myProfile(token) as Profile
      setProfile(updated); setNewEmail(''); setNewMobile(''); setChallengeCode(''); setPendingChannel(null)
      setContactNotice(result.message || 'Contact verified and updated.')
    } catch (cause) {
      setContactError(cause instanceof Error ? cause.message : 'Unable to verify this contact.')
    } finally { setContactBusy(false) }
  }

  return <main className="mx-auto w-full max-w-4xl space-y-6 p-4 md:p-6">
    <header className="flex items-start gap-3">
      <div className="rounded-xl bg-primary/10 p-3 text-primary"><CircleUserRound className="size-6" /></div>
      <div><p className="text-sm font-medium text-primary">Your account</p><h1 className="text-2xl font-semibold tracking-tight">Personal profile</h1><p className="mt-1 text-sm text-muted-foreground">Manage your display name and interaction preferences.</p></div>
    </header>
    {error && <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">{error}</div>}
    {notice && <div role="status" className="flex items-center gap-2 rounded-lg border border-emerald-600/30 bg-emerald-600/5 p-3 text-sm text-emerald-700"><CheckCircle2 className="size-4" />{notice}</div>}
    {loading ? <div className="rounded-xl border p-6 text-sm text-muted-foreground">Loading profile…</div> : profile ? <>
      <section className="grid gap-4 rounded-xl border bg-card p-4 sm:grid-cols-2">
        <div><p className="text-xs text-muted-foreground">Member ID</p><p className="mt-1 font-medium">{profile.memberId || 'Not assigned'}</p></div>
        <div><p className="text-xs text-muted-foreground">Account role / status</p><p className="mt-1 font-medium">{profile.role} · {profile.status}</p></div>
        <div><p className="text-xs text-muted-foreground">Current email</p><p className="mt-1 font-medium">{profile.email || 'Not provided'}</p></div>
        <div><p className="text-xs text-muted-foreground">Current mobile</p><p className="mt-1 font-medium">{profile.mobile || 'Not provided'}</p></div>
      </section>
      <PrivacyConsentSection />
      <section className="space-y-4 rounded-xl border bg-card p-4">
        <div><h2 className="font-semibold">Verify a new contact</h2><p className="mt-1 text-xs text-muted-foreground">Your current contact stays active until the new email or mobile is verified. Codes expire in 15 minutes.</p></div>
        {contactError && <div role="alert" className="text-sm text-destructive">{contactError}</div>}
        {contactNotice && <div role="status" className="text-sm text-emerald-700">{contactNotice}</div>}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm">New email address<input type="email" autoComplete="email" maxLength={254} value={newEmail} onChange={(event) => setNewEmail(event.target.value)} className="h-10 rounded-md border bg-background px-3" placeholder="you@example.com" /></label>
          <div className="flex items-end"><button type="button" disabled={contactBusy || !newEmail.trim()} onClick={() => void requestContactChange('EMAIL')} className="h-10 rounded-md border px-4 text-sm disabled:opacity-50">Send email code</button></div>
          <label className="grid gap-1 text-sm">New mobile number<input type="tel" autoComplete="tel" maxLength={30} value={newMobile} onChange={(event) => setNewMobile(event.target.value)} className="h-10 rounded-md border bg-background px-3" placeholder="Mobile number" /></label>
          <div className="flex items-end"><button type="button" disabled={contactBusy || !newMobile.trim()} onClick={() => void requestContactChange('MOBILE')} className="h-10 rounded-md border px-4 text-sm disabled:opacity-50">Send mobile code</button></div>
        </div>
        {pendingChannel && <div className="flex flex-col gap-3 border-t pt-3 sm:flex-row sm:items-end"><label className="grid flex-1 gap-1 text-sm">6-digit code sent to your new {pendingChannel.toLowerCase()}<input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={challengeCode} onChange={(event) => setChallengeCode(event.target.value.replace(/[^0-9]/g, '').slice(0, 6))} className="h-10 rounded-md border bg-background px-3 tracking-widest" /></label><button type="button" disabled={contactBusy || challengeCode.length !== 6} onClick={() => void confirmContactChange()} className="h-10 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50">{contactBusy ? 'Verifying…' : 'Verify and update'}</button></div>}
      </section>
      <section className="space-y-4 rounded-xl border bg-card p-4">
        <div><h2 className="font-semibold">Profile preferences</h2><p className="mt-1 text-xs text-muted-foreground">Update your display name and interaction preferences.</p></div>
        <label className="grid gap-1 text-sm">Display name<input className="h-10 rounded-md border bg-background px-3" value={name} maxLength={200} onChange={(event) => setName(event.target.value)} /></label>
        <label className="grid gap-1 text-sm">Preferred language<select className="h-10 rounded-md border bg-background px-3" value={language} onChange={(event) => setLanguage(event.target.value)}><option value="en">English</option><option value="hi">हिन्दी</option><option value="te">తెలుగు</option><option value="ta">தமிழ்</option><option value="kn">ಕನ್ನಡ</option><option value="ml">മലയാളം</option><option value="bn">বাংলা</option><option value="mr">मराठी</option><option value="gu">ગુજરાતી</option><option value="pa">ਪੰਜਾਬੀ</option></select></label>
        <label className="grid gap-1 text-sm">Preferred input method<select className="h-10 rounded-md border bg-background px-3" value={inputMethod} onChange={(event) => setInputMethod(event.target.value as Profile['preferredInputMethod'])}><option value="MIXED">Mixed (recommended)</option><option value="VOICE">Voice</option><option value="MANUAL">Manual / keyboard</option><option value="IMAGE">Photo / image</option><option value="VIDEO">Video</option></select></label>
        <div className="flex justify-end"><button type="button" onClick={() => void save()} disabled={saving || !name.trim()} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"><Save className="size-4" />{saving ? 'Saving…' : 'Save profile'}</button></div>
      </section>
    </> : <div className="rounded-xl border p-6 text-sm text-muted-foreground">Your profile could not be loaded.</div>}
  </main>
}
