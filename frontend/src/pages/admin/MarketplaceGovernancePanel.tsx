import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useAuthStore } from '@/stores/auth.store'

type CommercePolicy = {
  version: number
  feesEnabled: boolean
  buyerFeePercent: number
  sellerCommissionPercent: number
  taxEnabled: boolean
  taxPercent: number
  taxReviewRequired: boolean
  taxReviewReference: string | null
  currency: string
}

type TaxProfile = {
  id: string
  sellerJurisdictionCode: string
  buyerJurisdictionCode: string
  category: string
  taxCode: string
  taxName: string
  taxBase: string
  basisPoints: number
  effectiveFrom: string
  effectiveTo: string | null
  status: string
  reviewReference: string | null
  version: number
}

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1'

async function marketplaceAdminRequest<T>(token: string, path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(API_BASE + path, {
    method,
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  const data: any = await response.json().catch(() => null)
  if (!response.ok) {
    const message = Array.isArray(data?.message) ? data.message.join(', ') : data?.message
    throw new Error(typeof message === 'string' ? message : 'Marketplace governance request failed.')
  }
  return data as T
}

export function MarketplaceGovernancePanel() {
  const token = useAuthStore((state) => state.accessToken)
  const role = useAuthStore((state) => state.user?.role ?? '')
  const isAdmin = role === 'ADMIN' || role === 'SUPER_ADMIN'
  const isSuperAdmin = role === 'SUPER_ADMIN'
  const [policy, setPolicy] = useState<CommercePolicy | null>(null)
  const [profiles, setProfiles] = useState<TaxProfile[]>([])
  const [feesEnabled, setFeesEnabled] = useState(false)
  const [buyerFeePercent, setBuyerFeePercent] = useState('0')
  const [sellerCommissionPercent, setSellerCommissionPercent] = useState('0')
  const [taxEnabled, setTaxEnabled] = useState(false)
  const [taxPercent, setTaxPercent] = useState('0')
  const [taxReviewReference, setTaxReviewReference] = useState('')
  const [policyReason, setPolicyReason] = useState('')
  const [sellerJurisdictionCode, setSellerJurisdictionCode] = useState('IN-AP')
  const [buyerJurisdictionCode, setBuyerJurisdictionCode] = useState('IN-AP')
  const [category, setCategory] = useState('OTHER')
  const [taxCode, setTaxCode] = useState('')
  const [taxName, setTaxName] = useState('')
  const [taxBase, setTaxBase] = useState('SUBTOTAL')
  const [draftTaxPercent, setDraftTaxPercent] = useState('0')
  const [effectiveFrom, setEffectiveFrom] = useState(new Date().toISOString().slice(0, 10))
  const [effectiveTo, setEffectiveTo] = useState('')
  const [reviewReferences, setReviewReferences] = useState<Record<string, string>>({})
  const [retireReason, setRetireReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!token || !isAdmin) return
    const [nextPolicy, nextProfiles] = await Promise.all([
      marketplaceAdminRequest<CommercePolicy>(token, '/marketplace/commerce-policy'),
      marketplaceAdminRequest<TaxProfile[]>(token, '/marketplace/tax-profiles'),
    ])
    setPolicy(nextPolicy)
    setProfiles(nextProfiles)
    setFeesEnabled(nextPolicy.feesEnabled)
    setBuyerFeePercent(String(nextPolicy.buyerFeePercent))
    setSellerCommissionPercent(String(nextPolicy.sellerCommissionPercent))
    setTaxEnabled(nextPolicy.taxEnabled)
    setTaxPercent(String(nextPolicy.taxPercent))
    setTaxReviewReference(nextPolicy.taxReviewReference ?? '')
  }, [token, isAdmin])

  useEffect(() => {
    if (!token || !isAdmin) return
    void load().catch((cause) => setError(cause instanceof Error ? cause.message : 'Marketplace governance unavailable.'))
  }, [load, token, isAdmin])

  if (!token || !isAdmin) return null

  const savePolicy = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const reason = policyReason.trim()
    if (reason.length < 8 || reason.length > 500) {
      setError('Enter a policy-change reason between 8 and 500 characters.')
      return
    }
    setBusy(true); setError(null); setFeedback(null)
    try {
      const updated = await marketplaceAdminRequest<CommercePolicy>(token, '/marketplace/commerce-policy', 'PATCH', {
        feesEnabled,
        buyerFeePercent: Number(buyerFeePercent),
        sellerCommissionPercent: Number(sellerCommissionPercent),
        ...(isSuperAdmin ? { taxEnabled, taxPercent: Number(taxPercent), taxReviewReference } : {}),
        reason,
      })
      setPolicy(updated)
      setPolicyReason('')
      setFeedback('Marketplace commerce policy saved and audited.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save Marketplace policy.')
    } finally {
      setBusy(false)
    }
  }

  const createTaxProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true); setError(null); setFeedback(null)
    try {
      await marketplaceAdminRequest(token, '/marketplace/tax-profiles', 'POST', {
        sellerJurisdictionCode: sellerJurisdictionCode.trim().toUpperCase(),
        buyerJurisdictionCode: buyerJurisdictionCode.trim().toUpperCase(),
        category: category.trim().toUpperCase(),
        taxCode: taxCode.trim().toUpperCase(),
        taxName: taxName.trim(),
        taxBase,
        taxPercent: Number(draftTaxPercent),
        effectiveFrom,
        ...(effectiveTo ? { effectiveTo } : {}),
      })
      setTaxCode(''); setTaxName(''); setDraftTaxPercent('0'); setEffectiveTo('')
      await load()
      setFeedback('Tax profile created as DRAFT. A qualified review reference and Super Admin approval are required before use.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to create tax profile.')
    } finally {
      setBusy(false)
    }
  }

  const approveTaxProfile = async (id: string) => {
    const reviewReference = (reviewReferences[id] ?? '').trim()
    if (reviewReference.length < 5 || reviewReference.length > 256) {
      setError('Enter a qualified tax/legal review reference (5–256 characters).')
      return
    }
    setBusy(true); setError(null); setFeedback(null)
    try {
      await marketplaceAdminRequest(token, '/marketplace/tax-profiles/' + encodeURIComponent(id) + '/approve', 'PATCH', { reviewReference })
      await load()
      setReviewReferences((current) => ({ ...current, [id]: '' }))
      setFeedback('Tax profile approved and audit recorded.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to approve tax profile.')
    } finally {
      setBusy(false)
    }
  }

  const retireTaxProfile = async (id: string) => {
    const reason = retireReason.trim()
    if (reason.length < 5 || reason.length > 1000) {
      setError('Enter a retirement reason (5–1000 characters).')
      return
    }
    setBusy(true); setError(null); setFeedback(null)
    try {
      await marketplaceAdminRequest(token, '/marketplace/tax-profiles/' + encodeURIComponent(id) + '/retire', 'PATCH', { reason })
      await load()
      setRetireReason('')
      setFeedback('Tax profile retired; historical orders retain their saved quote snapshots.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to retire tax profile.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="rounded-2xl border bg-card p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Marketplace · Governance</div>
          <h2 className="mt-1 text-xl font-semibold">Fees, commissions and tax profiles</h2>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">Configure buyer/seller charges and maintain dated tax profiles. Drafts never become active until qualified review and Super Admin approval.</p>
        </div>
        <button type="button" disabled={busy} onClick={() => void load().catch((cause) => setError(cause instanceof Error ? cause.message : 'Refresh failed.'))} className="rounded-lg border px-3 py-2 text-xs hover:bg-muted disabled:opacity-50">Refresh</button>
      </div>

      {error && <div role="alert" className="mt-4 rounded-lg border border-destructive/40 p-3 text-sm text-destructive">{error}</div>}
      {feedback && <div role="status" className="mt-4 rounded-lg border p-3 text-sm">{feedback}</div>}

      <form onSubmit={savePolicy} className="mt-5 rounded-xl border p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">Commerce policy {policy ? <span className="text-xs font-normal text-muted-foreground">· version {policy.version} · {policy.currency}</span> : null}</h3>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={feesEnabled} onChange={(event) => setFeesEnabled(event.target.checked)} /> Enable buyer/seller fees</label>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-xs font-medium">Buyer fee (%)
            <input type="number" min="0" max="100" step="0.01" value={buyerFeePercent} onChange={(event) => setBuyerFeePercent(event.target.value)} className="mt-1 h-10 w-full rounded-lg border bg-background px-3 text-sm" />
          </label>
          <label className="text-xs font-medium">Seller commission (%)
            <input type="number" min="0" max="100" step="0.01" value={sellerCommissionPercent} onChange={(event) => setSellerCommissionPercent(event.target.value)} className="mt-1 h-10 w-full rounded-lg border bg-background px-3 text-sm" />
          </label>
          <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" checked={taxEnabled} disabled={!isSuperAdmin} onChange={(event) => setTaxEnabled(event.target.checked)} /> Enable tax policy</label>
          <label className="text-xs font-medium">Legacy tax rate (%)
            <input type="number" min="0" max="100" step="0.01" value={taxPercent} disabled={!isSuperAdmin} onChange={(event) => setTaxPercent(event.target.value)} className="mt-1 h-10 w-full rounded-lg border bg-background px-3 text-sm disabled:opacity-50" />
          </label>
        </div>
        <label className="mt-3 block text-xs font-medium">Tax review reference (Super Admin only)
          <input value={taxReviewReference} disabled={!isSuperAdmin} onChange={(event) => setTaxReviewReference(event.target.value)} maxLength={256} className="mt-1 h-10 w-full rounded-lg border bg-background px-3 text-sm disabled:opacity-50" placeholder="Qualified tax/legal review reference" />
        </label>
        <label className="mt-3 block text-xs font-medium">Reason for policy change (8–500 characters)
          <textarea value={policyReason} onChange={(event) => setPolicyReason(event.target.value)} maxLength={500} rows={2} className="mt-1 w-full rounded-lg border bg-background p-3 text-sm" required />
        </label>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">{policy?.taxReviewRequired ? 'Tax remains review-required until an approved profile/reference is available.' : 'Tax policy has a review reference; verify applicability by jurisdiction/category.'}</p>
          <button type="submit" disabled={busy || policyReason.trim().length < 8} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50">{busy ? 'Saving…' : 'Save commerce policy'}</button>
        </div>
      </form>

      <div className="mt-5 grid gap-4 xl:grid-cols-[1fr_1.2fr]">
        <form onSubmit={createTaxProfile} className="rounded-xl border p-4">
          <h3 className="font-semibold">Create tax profile draft</h3>
          <p className="mt-1 text-xs text-muted-foreground">Jurisdiction/category profiles are effective-dated and saved as DRAFT.</p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <label className="text-xs font-medium">Seller jurisdiction
              <input value={sellerJurisdictionCode} onChange={(event) => setSellerJurisdictionCode(event.target.value)} maxLength={11} required className="mt-1 h-10 w-full rounded-lg border bg-background px-3 text-sm" />
            </label>
            <label className="text-xs font-medium">Buyer jurisdiction
              <input value={buyerJurisdictionCode} onChange={(event) => setBuyerJurisdictionCode(event.target.value)} maxLength={11} required className="mt-1 h-10 w-full rounded-lg border bg-background px-3 text-sm" />
            </label>
            <label className="text-xs font-medium">Category
              <input value={category} onChange={(event) => setCategory(event.target.value)} maxLength={40} required className="mt-1 h-10 w-full rounded-lg border bg-background px-3 text-sm" />
            </label>
            <label className="text-xs font-medium">Tax code
              <input value={taxCode} onChange={(event) => setTaxCode(event.target.value)} maxLength={80} required className="mt-1 h-10 w-full rounded-lg border bg-background px-3 text-sm" />
            </label>
            <label className="col-span-2 text-xs font-medium">Tax name
              <input value={taxName} onChange={(event) => setTaxName(event.target.value)} maxLength={120} required className="mt-1 h-10 w-full rounded-lg border bg-background px-3 text-sm" />
            </label>
            <label className="text-xs font-medium">Rate (%)
              <input type="number" min="0" max="100" step="0.01" value={draftTaxPercent} onChange={(event) => setDraftTaxPercent(event.target.value)} required className="mt-1 h-10 w-full rounded-lg border bg-background px-3 text-sm" />
            </label>
            <label className="text-xs font-medium">Tax base
              <select value={taxBase} onChange={(event) => setTaxBase(event.target.value)} className="mt-1 h-10 w-full rounded-lg border bg-background px-3 text-sm">
                <option value="SUBTOTAL">Subtotal</option>
                <option value="SUBTOTAL_PLUS_BUYER_FEE">Subtotal + buyer fee</option>
                <option value="BUYER_FEE">Buyer fee</option>
                <option value="SELLER_COMMISSION">Seller commission</option>
              </select>
            </label>
            <label className="text-xs font-medium">Effective from
              <input type="date" value={effectiveFrom} onChange={(event) => setEffectiveFrom(event.target.value)} required className="mt-1 h-10 w-full rounded-lg border bg-background px-3 text-sm" />
            </label>
            <label className="text-xs font-medium">Effective to (optional)
              <input type="date" value={effectiveTo} onChange={(event) => setEffectiveTo(event.target.value)} className="mt-1 h-10 w-full rounded-lg border bg-background px-3 text-sm" />
            </label>
          </div>
          <button type="submit" disabled={busy} className="mt-4 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50">Save draft</button>
        </form>

        <div className="rounded-xl border p-4">
          <h3 className="font-semibold">Tax profile review queue</h3>
          <div className="mt-3 max-h-[440px] space-y-3 overflow-auto">
            {profiles.map((profile) => <div key={profile.id} className="rounded-lg border p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div><div className="font-medium">{profile.taxName} <span className="ml-1 rounded border px-1.5 py-0.5 text-[10px]">{profile.status}</span></div><div className="mt-1 text-xs text-muted-foreground">{profile.sellerJurisdictionCode} → {profile.buyerJurisdictionCode} · {profile.category} · {profile.taxCode}</div></div>
                <div className="text-sm font-semibold">{(profile.basisPoints / 100).toFixed(2)}%</div>
              </div>
              <div className="mt-1 text-xs text-muted-foreground">{profile.taxBase} · {new Date(profile.effectiveFrom).toLocaleDateString()} – {profile.effectiveTo ? new Date(profile.effectiveTo).toLocaleDateString() : 'No end date'} · v{profile.version}</div>
              {isSuperAdmin && profile.status === 'DRAFT' && <div className="mt-3 flex flex-wrap gap-2">
                <input value={reviewReferences[profile.id] ?? ''} onChange={(event) => setReviewReferences((current) => ({ ...current, [profile.id]: event.target.value }))} maxLength={256} className="min-w-[180px] flex-1 rounded-lg border bg-background px-3 py-2 text-xs" placeholder="Qualified review reference" />
                <button type="button" disabled={busy || (reviewReferences[profile.id] ?? '').trim().length < 5} onClick={() => void approveTaxProfile(profile.id)} className="rounded-lg bg-primary px-3 py-2 text-xs font-medium text-primary-foreground disabled:opacity-50">Approve</button>
              </div>}
              {isSuperAdmin && profile.status !== 'RETIRED' && <button type="button" disabled={busy || retireReason.trim().length < 5} onClick={() => void retireTaxProfile(profile.id)} className="mt-2 rounded-lg border px-3 py-2 text-xs disabled:opacity-50">Retire profile</button>}
            </div>)}
            {!profiles.length && <p className="text-sm text-muted-foreground">No tax profiles have been created.</p>}
          </div>
          {isSuperAdmin && <label className="mt-3 block text-xs font-medium">Retirement reason (5–1000 characters)
            <textarea value={retireReason} onChange={(event) => setRetireReason(event.target.value)} maxLength={1000} rows={2} className="mt-1 w-full rounded-lg border bg-background p-3 text-sm" />
          </label>}
        </div>
      </div>
    </section>
  )
}
