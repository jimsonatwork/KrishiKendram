import { expect, test } from '@playwright/test'

test('user can grant, revoke and review purpose-scoped privacy consent history', async ({ page }) => {
  const payload = btoa(JSON.stringify({ userId: 'farmer-1', role: 'FARMER' }))
  await page.addInitScript((tokenPayload) => {
    localStorage.setItem('accessToken', 'e30.' + tokenPayload + '.sig')
    localStorage.removeItem('refreshToken')
  }, payload)

  const profile = {
    id: 'farmer-1', memberId: 'KK-FARMER-1', name: 'Test Farmer',
    email: 'farmer@example.test', mobile: '+919999000000', role: 'FARMER',
    status: 'ACTIVE', preferredLanguage: 'en', preferredInputMethod: 'MIXED',
    profileCompletion: 100, isVerified: true,
  }
  const purposes = [
    'AI_ASSISTANCE',
    'CROSS_MODULE_DATA_SHARING',
    'ANALYTICS',
    'PROMOTIONAL_COMMUNICATIONS',
  ] as const
  const current = purposes.map((purpose) => ({
    purpose, policyVersion: '2026-11-16', granted: false, decision: 'NOT_SET',
  }))
  const history: Array<{ id: string; purpose: string; decision: string; policyVersion: string; createdAt: string }> = []
  const decisions: Array<{ purpose: string; granted: boolean }> = []

  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname.replace('/api/v1', '')
    const method = request.method()

    if (path === '/auth/me') return route.fulfill({ json: profile })
    if (path === '/auth/refresh') return route.fulfill({ status: 401, json: { message: 'No refresh token in fixture.' } })
    if (path === '/users/me' && method === 'GET') return route.fulfill({ json: profile })
    if (path === '/users/me/privacy-consents' && method === 'GET') {
      return route.fulfill({ json: { current: [...current], history: [...history] } })
    }
    if (path === '/users/me/privacy-consents' && method === 'POST') {
      const body = request.postDataJSON() as { purpose: typeof purposes[number]; granted: boolean }
      decisions.push(body)
      const item = current.find((entry) => entry.purpose === body.purpose)
      if (item) {
        item.granted = body.granted
        item.decision = body.granted ? 'GRANTED' : 'REVOKED'
      }
      history.unshift({
        id: 'consent-' + history.length,
        purpose: body.purpose,
        decision: body.granted ? 'GRANTED' : 'REVOKED',
        policyVersion: '2026-11-16',
        createdAt: new Date(Date.now() + history.length).toISOString(),
      })
      return route.fulfill({ json: { accepted: true } })
    }
    if (path === '/registry/modules/status') return route.fulfill({ json: [
      { moduleId: 'platform', lifecycle: 'ACTIVE', operational: true, unavailableDependencies: [] },
      { moduleId: 'farms', lifecycle: 'ACTIVE', operational: true, unavailableDependencies: [] },
      { moduleId: 'livestock', lifecycle: 'ACTIVE', operational: true, unavailableDependencies: [] },
      { moduleId: 'marketplace', lifecycle: 'ACTIVE', operational: true, unavailableDependencies: [] },
      { moduleId: 'inventory', lifecycle: 'ACTIVE', operational: true, unavailableDependencies: [] },
      { moduleId: 'finance', lifecycle: 'ACTIVE', operational: true, unavailableDependencies: [] },
      { moduleId: 'notifications', lifecycle: 'ACTIVE', operational: true, unavailableDependencies: [] },
      { moduleId: 'reports', lifecycle: 'ACTIVE', operational: true, unavailableDependencies: [] },
    ] })
    if (path === '/ai/conversations/voice-intents') return route.fulfill({ json: { intents: [], navigationPrefixes: [], restrictedIntents: [], cropTerminology: null } })
    if (path === '/ai/conversations/status') return route.fulfill({ json: {
      enabled: false, ready: false, canGenerate: false, productionReady: false,
      evaluationOnly: true, providerId: null, modelId: null, modelVersion: null,
      status: 'DISABLED', mode: 'LOCAL', cloudFallback: false,
      databaseWriteAllowed: false, runtime: { reachable: false, modelInstalled: false },
    } })
    return route.fulfill({ json: [] })
  })

  await page.goto('/app/profile')
  await expect(page.getByRole('heading', { name: 'Privacy and data-use preferences' })).toBeVisible()

  await page.getByRole('button', { name: 'Allow' }).first().click()
  await expect(page.getByRole('status')).toContainText('Preference updated.')
  expect(decisions).toEqual([{ purpose: 'AI_ASSISTANCE', granted: true }])
  await expect(page.getByText('Decision history (1)')).toBeVisible()
  await page.getByText('Decision history (1)').click()
  await expect(page.getByText(/AI ASSISTANCE - GRANTED/)).toBeVisible()

  await page.getByRole('button', { name: 'Off' }).first().click()
  await expect(page.getByRole('status')).toContainText('Preference updated.')
  expect(decisions).toEqual([
    { purpose: 'AI_ASSISTANCE', granted: true },
    { purpose: 'AI_ASSISTANCE', granted: false },
  ])
  await expect(page.getByText('Decision history (2)')).toBeVisible()
  await expect(page.getByText(/AI ASSISTANCE - REVOKED/)).toBeVisible()

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Privacy and data-use preferences' })).toBeVisible()
  await expect(page.getByText('Policy v2026-11-16 - Revoked')).toBeVisible()
  await expect(page.getByText('Decision history (2)')).toBeVisible()
})
