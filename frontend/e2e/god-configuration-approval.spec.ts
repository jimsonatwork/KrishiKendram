import { expect, test } from '@playwright/test'

async function setupApprovalQueue(page: import('@playwright/test').Page) {
  const tokenPayload = btoa(JSON.stringify({ userId: 'super-admin-1', role: 'SUPER_ADMIN' }))
  await page.addInitScript((payload) => {
    localStorage.setItem('accessToken', 'e30.' + payload + '.sig')
    localStorage.removeItem('refreshToken')
  }, tokenPayload)

  const user = {
    id: 'super-admin-1', memberId: 'KK-SUPER-ADMIN', name: 'Administrative Super Admin',
    email: 'super-admin@example.test', mobile: null, role: 'SUPER_ADMIN', status: 'ACTIVE',
    preferredLanguage: 'en', preferredInputMethod: 'TEXT', profileCompletion: 100,
    isVerified: true, lastLoginAt: '2026-11-09T00:00:00.000Z',
    lastSeenAt: '2026-11-09T00:00:00.000Z', createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-11-09T00:00:00.000Z',
  }
  let approvals = [{
    id: 'approval-runtime-1', stableId: 'runtime.application', action: 'UPDATE',
    requestedVersion: 4, reason: 'Enable runtime after approved maintenance window',
    requestedAt: '2026-11-09T09:00:00.000Z', expiresAt: '2026-11-16T09:00:00.000Z',
    requestedBy: { id: 'god-1', name: 'God Mode Requester', email: 'god@example.test' },
    configuration: { name: 'Runtime & Application', category: 'Runtime', riskLevel: 'HIGH', version: 4 },
  }]
  const decisions: Array<{ decision: string; reason: string }> = []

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
    if (path === '/admin/god-mode/overview' || path === '/registry/filesystem' || path === '/registry/credential-artifacts') return route.fulfill({ json: null })
    if (path === '/admin/super-control/overview') return route.fulfill({ json: { overview: { users: 3, activeUsers: 3, modules: 10, resources: 30, fields: 190, permissions: 170, permissionCoverage: 99 } } })
    if (path === '/admin/super-control/roles') return route.fulfill({ json: [{ role: 'SUPER_ADMIN', userCount: 2, permissionCount: 170 }] })
    if (path === '/admin/super-control/roles/SUPER_ADMIN/permissions') return route.fulfill({ json: [] })
    if (path === '/admin/super-control/governance-approvals' && method === 'GET') return route.fulfill({ json: approvals })
    if (path === '/admin/super-control/governance-approvals/approval-runtime-1/decision' && method === 'POST') {
      decisions.push(request.postDataJSON())
      approvals = []
      return route.fulfill({ json: { approval: { id: 'approval-runtime-1', status: decisions[0].decision === 'APPROVE' ? 'APPROVED' : 'REJECTED' } } })
    }
    return route.fulfill({ json: [] })
  })
  await page.goto('/app/system')
  await expect(page.getByRole('heading', { name: 'Super Admin Control Plane' })).toBeVisible({ timeout: 15_000 })
  await expect(page.getByText('1 pending')).toBeVisible({ timeout: 15_000 })
  return decisions
}

test('administrative Super Admin can independently approve and apply a high-risk God configuration request', async ({ page }) => {
  const decisions = await setupApprovalQueue(page)
  await expect(page.getByText('Runtime & Application')).toBeVisible()
  await expect(page.getByText('Enable runtime after approved maintenance window')).toBeVisible()
  await expect(page.getByText('Requested by God Mode Requester / god@example.test')).toBeVisible()
  await page.getByLabel('Independent decision reason (8-500 characters)').fill('Reviewed maintenance evidence and approved the requested runtime change')
  await page.getByRole('button', { name: 'Approve and apply' }).click()
  await expect(page.getByText('Approved and applied. Configuration and audit committed together.')).toBeVisible()
  await expect(page.getByText('0 pending')).toBeVisible()
  expect(decisions).toEqual([{
    decision: 'APPROVE',
    reason: 'Reviewed maintenance evidence and approved the requested runtime change',
  }])
})

test('administrative Super Admin can reject a high-risk God configuration request with an audited reason', async ({ page }) => {
  const decisions = await setupApprovalQueue(page)
  await page.getByLabel('Independent decision reason (8-500 characters)').fill('Rejected because the proposed change lacks the required rollback evidence')
  await page.getByRole('button', { name: 'Reject' }).click()
  await expect(page.getByText('Request rejected and audit recorded.')).toBeVisible()
  expect(decisions).toEqual([{
    decision: 'REJECT',
    reason: 'Rejected because the proposed change lacks the required rollback evidence',
  }])
})
