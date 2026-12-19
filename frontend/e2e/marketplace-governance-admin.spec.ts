import { expect, test } from '@playwright/test'

const policy = {
  version: 2,
  feesEnabled: false,
  buyerFeePercent: 0,
  sellerCommissionPercent: 0,
  taxEnabled: false,
  taxPercent: 0,
  taxReviewRequired: true,
  taxReviewReference: null,
  currency: 'INR',
}

const taxProfile = {
  id: 'tax-profile-1',
  sellerJurisdictionCode: 'IN-AP',
  buyerJurisdictionCode: 'IN-AP',
  category: 'OTHER',
  taxCode: 'GST-OTHER',
  taxName: 'General goods GST',
  taxBase: 'SUBTOTAL',
  basisPoints: 1800,
  effectiveFrom: '2026-11-01T00:00:00.000Z',
  effectiveTo: null,
  status: 'DRAFT',
  reviewReference: null,
  version: 1,
}

async function setup(page: import('@playwright/test').Page, role: 'ADMIN' | 'SUPER_ADMIN') {
  const tokenPayload = btoa(JSON.stringify({ userId: role.toLowerCase() + '-1', role }))
  await page.addInitScript((payload) => {
    localStorage.setItem('accessToken', 'e30.' + payload + '.sig')
    localStorage.removeItem('refreshToken')
  }, tokenPayload)

  const user = {
    id: role.toLowerCase() + '-1', memberId: 'KK-' + role, name: role,
    email: role.toLowerCase() + '@example.test', mobile: null, role, status: 'ACTIVE',
    preferredLanguage: 'en', preferredInputMethod: 'TEXT', profileCompletion: 100,
    isVerified: true, lastLoginAt: '2026-11-01T00:00:00.000Z',
    lastSeenAt: '2026-11-01T00:00:00.000Z', createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  }
  let currentPolicy = { ...policy }
  let profiles = [{ ...taxProfile }]
  const policyWrites: any[] = []
  const profileCreates: any[] = []
  const approvals: any[] = []
  const retirements: any[] = []

  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname.replace('/api/v1', '')
    const method = request.method()
    if (path === '/auth/me') return route.fulfill({ json: user })
    if (path === '/auth/refresh') return route.fulfill({ status: 401, json: { message: 'No refresh token.' } })
    if (path === '/ai/conversations/voice-intents') return route.fulfill({ json: {
      registryId: 'KK-AI-REGISTRY-001', manifestId: 'KK-AI-VOICE-INTENTS-001',
      manifestVersion: 1, navigationPrefixes: [], authorizationSource: 'TEST_FIXTURE',
      cropTerminology: null, privilegedIntentsAvailable: false, restrictedIntents: [], intents: [],
    } })
    if (path === '/ai/conversations/status') return route.fulfill({ json: {
      enabled: false, ready: false, canGenerate: false, productionReady: false,
      evaluationOnly: true, providerId: null, modelId: null, modelVersion: null,
      status: 'DISABLED', mode: 'LOCAL', cloudFallback: false,
      databaseWriteAllowed: false, runtime: { reachable: false, modelInstalled: false },
    } })
    if (path === '/platform/god-mode/overview' || path === '/platform/filesystem' || path === '/platform/credential-artifacts') return route.fulfill({ json: null })
    if (path === '/admin/super-control/overview') return route.fulfill({ json: { overview: { users: 1, activeUsers: 1, modules: 10, resources: 20, fields: 30, permissions: 100, permissionCoverage: 100 } } })
    if (path === '/admin/super-control/modules' && method === 'GET') return route.fulfill({ json: {
      modules: [{ id: 'platform', name: 'Platform', lifecycle: 'ACTIVE' }, { id: 'marketplace', name: 'Marketplace', lifecycle: 'ACTIVE' }],
      statuses: [{ moduleId: 'platform', lifecycle: 'ACTIVE', operational: true, unavailableDependencies: [] }, { moduleId: 'marketplace', lifecycle: 'ACTIVE', operational: true, unavailableDependencies: [] }],
      resources: [],
    } })
    if (path.endsWith('/lifecycle/history') && method === 'GET') return route.fulfill({ json: [] })
    if (path === '/admin/super-control/roles') return route.fulfill({ json: [{ role: 'ADMIN', userCount: 1, permissionCount: 10 }, { role: 'SUPER_ADMIN', userCount: 1, permissionCount: 20 }] })
    if (path.startsWith('/admin/super-control/roles/') && path.endsWith('/permissions')) return route.fulfill({ json: [] })
    if (path === '/admin/super-control/governance-approvals') return route.fulfill({ json: [] })
    if (path === '/marketplace/commerce-policy' && method === 'GET') return route.fulfill({ json: currentPolicy })
    if (path === '/marketplace/commerce-policy' && method === 'PATCH') {
      const body = request.postDataJSON()
      policyWrites.push(body)
      currentPolicy = { ...currentPolicy, ...body, version: currentPolicy.version + 1 }
      return route.fulfill({ json: currentPolicy })
    }
    if (path === '/marketplace/tax-profiles' && method === 'GET') return route.fulfill({ json: profiles })
    if (path === '/marketplace/tax-profiles' && method === 'POST') {
      const body = request.postDataJSON()
      profileCreates.push(body)
      profiles = [...profiles, { ...taxProfile, id: 'tax-profile-new', ...body, status: 'DRAFT' }]
      return route.fulfill({ json: profiles[profiles.length - 1] })
    }
    if (path === '/marketplace/tax-profiles/tax-profile-1/approve' && method === 'PATCH') {
      const body = request.postDataJSON()
      approvals.push(body)
      profiles = profiles.map((item) => item.id === 'tax-profile-1' ? { ...item, status: 'APPROVED', reviewReference: body.reviewReference } : item)
      return route.fulfill({ json: profiles[0] })
    }
    if (path === '/marketplace/tax-profiles/tax-profile-1/retire' && method === 'PATCH') {
      const body = request.postDataJSON()
      retirements.push(body)
      profiles = profiles.map((item) => item.id === 'tax-profile-1' ? { ...item, status: 'RETIRED' } : item)
      return route.fulfill({ json: profiles[0] })
    }
    return route.fulfill({ json: [] })
  })

  await page.goto('/app/modules')
  await expect(page.getByRole('heading', { name: 'Modules', exact: true })).toBeVisible({ timeout: 15000 })
  await expect(page.getByRole('heading', { name: 'Fees, commissions and tax profiles' })).toBeVisible({ timeout: 15000 })
  return { policyWrites, profileCreates, approvals, retirements }
}

test('Admin can configure buyer/seller fees and create a tax profile draft but cannot approve it', async ({ page }) => {
  const calls = await setup(page, 'ADMIN')
  await page.getByLabel('Buyer fee (%)').fill('1.5')
  await page.getByLabel('Seller commission (%)').fill('2')
  await page.getByLabel('Reason for policy change (8–500 characters)').fill('Approved marketplace fee schedule update')
  await page.getByRole('button', { name: 'Save commerce policy' }).click()
  await expect(page.getByText('Marketplace commerce policy saved and audited.')).toBeVisible()
  expect(calls.policyWrites[0]).toMatchObject({ buyerFeePercent: 1.5, sellerCommissionPercent: 2, reason: 'Approved marketplace fee schedule update' })
  expect(calls.policyWrites[0]).not.toHaveProperty('taxEnabled')

  await page.getByLabel('Tax code').fill('GST-INPUT')
  await page.getByLabel('Tax name').fill('Farm input GST')
  await page.getByLabel('Rate (%)', { exact: true }).fill('5')
  await page.getByRole('button', { name: 'Save draft' }).click()
  await expect(page.getByText(/Tax profile created as DRAFT/)).toBeVisible()
  expect(calls.profileCreates[0]).toMatchObject({ taxCode: 'GST-INPUT', taxName: 'Farm input GST', taxPercent: 5, taxBase: 'SUBTOTAL' })
  await expect(page.getByRole('button', { name: 'Approve' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Retire profile' })).toHaveCount(0)
})

test('Super Admin can apply reviewed tax policy, approve a reviewed profile and retire it with a reason', async ({ page }) => {
  const calls = await setup(page, 'SUPER_ADMIN')
  await page.getByLabel('Enable tax policy').check()
  await page.getByLabel('Legacy tax rate (%)').fill('5')
  await page.getByLabel('Tax review reference (Super Admin only)').fill('LEGAL-REVIEW-2026-11')
  await page.getByLabel('Reason for policy change (8–500 characters)').fill('Apply the legally reviewed tax schedule')
  await page.getByRole('button', { name: 'Save commerce policy' }).click()
  await expect(page.getByText('Marketplace commerce policy saved and audited.')).toBeVisible()
  expect(calls.policyWrites[0]).toMatchObject({ taxEnabled: true, taxPercent: 5, taxReviewReference: 'LEGAL-REVIEW-2026-11' })

  await page.getByPlaceholder('Qualified review reference').fill('TAX-COUNSEL-REVIEW-2026')
  await page.getByRole('button', { name: 'Approve' }).click()
  await expect(page.getByText('Tax profile approved and audit recorded.')).toBeVisible()
  expect(calls.approvals[0]).toMatchObject({ reviewReference: 'TAX-COUNSEL-REVIEW-2026' })

  await page.getByLabel('Retirement reason (5–1000 characters)').fill('Superseded by the revised tax schedule')
  await page.getByRole('button', { name: 'Retire profile' }).click()
  await expect(page.getByText('Tax profile retired; historical orders retain their saved quote snapshots.')).toBeVisible()
  expect(calls.retirements[0]).toMatchObject({ reason: 'Superseded by the revised tax schedule' })
})
