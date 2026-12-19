import { expect, test } from '@playwright/test'

test('authenticated user can update only self-service profile preferences and reload them', async ({ page }) => {
  const payload = btoa(JSON.stringify({ userId: 'farmer-1', role: 'FARMER' }))
  await page.addInitScript((tokenPayload) => {
    localStorage.setItem('accessToken', 'e30.' + tokenPayload + '.sig')
    localStorage.removeItem('refreshToken')
  }, payload)

  let profile = {
    id: 'farmer-1', memberId: 'KK-FARMER-1', name: 'Test Farmer',
    email: 'farmer@example.test', mobile: '+919999000000', role: 'FARMER',
    status: 'ACTIVE', preferredLanguage: 'en', preferredInputMethod: 'MIXED',
    profileCompletion: 100, isVerified: true,
  }
  const updates: Array<Record<string, unknown>> = []

  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname.replace('/api/v1', '')
    const method = request.method()

    if (path === '/auth/me') return route.fulfill({ json: profile })
    if (path === '/auth/refresh') return route.fulfill({ status: 401, json: { message: 'No refresh token in fixture.' } })
    if (path === '/users/me' && method === 'GET') return route.fulfill({ json: profile })
    if (path === '/users/me/profile' && method === 'PATCH') {
      const body = request.postDataJSON() as Record<string, unknown>
      updates.push(body)
      profile = { ...profile, ...body }
      return route.fulfill({ json: profile })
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
  await expect(page.getByRole('heading', { name: 'Personal profile' })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Current email' })).toHaveCount(0)
  await expect(page.getByText('farmer@example.test')).toBeVisible()

  await page.getByLabel('Display name').fill('Updated Farmer')
  await page.getByLabel('Preferred language').selectOption('te')
  await page.getByLabel('Preferred input method').selectOption('VOICE')
  await page.getByRole('button', { name: 'Save profile' }).click()

  await expect(page.getByRole('status')).toContainText('Profile preferences saved.')
  expect(updates).toHaveLength(1)
  expect(updates[0]).toEqual({
    name: 'Updated Farmer',
    preferredLanguage: 'te',
    preferredInputMethod: 'VOICE',
  })
  expect(updates[0]).not.toHaveProperty('email')
  expect(updates[0]).not.toHaveProperty('role')

  await page.reload()
  await expect(page.getByLabel('Display name')).toHaveValue('Updated Farmer')
  await expect(page.getByLabel('Preferred language')).toHaveValue('te')
  await expect(page.getByLabel('Preferred input method')).toHaveValue('VOICE')
  await expect(page.getByText('farmer@example.test')).toBeVisible()
})
