import { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { useAuthStore } from '@/stores/auth.store'
type Purpose = 'AI_ASSISTANCE' | 'CROSS_MODULE_DATA_SHARING' | 'ANALYTICS' | 'PROMOTIONAL_COMMUNICATIONS'
type Item = { purpose: Purpose; policyVersion: string; granted: boolean; decision: string }
type ResponseData = { current: Item[]; history: Array<{ id: string; purpose: string; decision: string; policyVersion: string; createdAt: string }> }
const labels: Record<Purpose, [string, string]> = {
  AI_ASSISTANCE: ['AI assistance', 'Use confirmed information to provide personalized AI assistance.'],
  CROSS_MODULE_DATA_SHARING: ['Cross-module data sharing', 'Share relevant information between your enabled KrishiKendram modules.'],
  ANALYTICS: ['Usage analytics', 'Use platform usage data for service improvement and analytics.'],
  PROMOTIONAL_COMMUNICATIONS: ['Promotional communications', 'Receive optional product, service and programme updates.'],
}
export function PrivacyConsentSection() {
  const token = useAuthStore((state) => state.accessToken)
  const [data, setData] = useState<ResponseData | null>(null)
  const [busy, setBusy] = useState<Purpose | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const load = async () => { if (token) setData(await api.myPrivacyConsents(token) as ResponseData) }
  useEffect(() => {
    let active = true
    if (token) void api.myPrivacyConsents(token).then((value: ResponseData) => { if (active) setData(value) }).catch((e) => { if (active) setError(e instanceof Error ? e.message : 'Unable to load privacy preferences.') })
    return () => { active = false }
  }, [token])
  const change = async (item: Item, granted: boolean) => {
    if (!token || busy) return
    setBusy(item.purpose); setError(''); setNotice('')
    try { await api.setMyPrivacyConsent({ purpose: item.purpose, granted }, token); await load(); setNotice('Preference updated. Your decision history is retained.') }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to update preference.') }
    finally { setBusy(null) }
  }
  return <section className="space-y-4 rounded-xl border bg-card p-4">
    <div><h2 className="font-semibold">Privacy and data-use preferences</h2><p className="mt-1 text-xs text-muted-foreground">Each purpose is separate. Optional preferences can be changed at any time. Your decision history is retained.</p></div>
    {error && <div role="alert" className="text-sm text-destructive">{error}</div>}
    {notice && <div role="status" className="text-sm text-emerald-700">{notice}</div>}
    {!data ? <p className="text-sm text-muted-foreground">Loading privacy preferences...</p> : <div className="space-y-3">
      {data.current.map((item) => <div key={item.purpose} className="flex flex-col gap-3 border-b pb-3 last:border-0 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0"><p className="text-sm font-medium">{labels[item.purpose][0]}</p><p className="mt-1 text-xs text-muted-foreground">{labels[item.purpose][1]}</p><p className="mt-1 text-[11px] text-muted-foreground">Policy v{item.policyVersion} - {item.decision === 'NOT_SET' ? 'Not yet set' : item.granted ? 'Granted' : 'Revoked'}</p></div>
        <div className="flex shrink-0 gap-2"><button type="button" disabled={!!busy} onClick={() => void change(item, false)} aria-pressed={!item.granted} className={`rounded-md border px-3 py-2 text-xs ${!item.granted ? 'bg-muted font-semibold' : ''}`}>Off</button><button type="button" disabled={!!busy} onClick={() => void change(item, true)} aria-pressed={item.granted} className={`rounded-md border px-3 py-2 text-xs ${item.granted ? 'bg-primary text-primary-foreground' : ''}`}>{busy === item.purpose ? 'Saving...' : 'Allow'}</button></div>
      </div>)}
    </div>}
    {data?.history.length ? <details className="rounded-lg bg-muted/40 p-3"><summary className="cursor-pointer text-sm font-medium">Decision history ({data.history.length})</summary><ol className="mt-3 space-y-2">{data.history.map((event) => <li key={event.id} className="text-xs text-muted-foreground">{new Date(event.createdAt).toLocaleString()} - {event.purpose.replaceAll('_', ' ')} - {event.decision} - v{event.policyVersion}</li>)}</ol></details> : null}
  </section>
}
