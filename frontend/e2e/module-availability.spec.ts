import { expect, test } from '@playwright/test'

test('authenticated farmer sees disabled module status while retaining existing farm read access', async ({ page }) => {
  const payload = btoa(JSON.stringify({ userId: 'farmer-1', role: 'FARMER' }))
  await page.addInitScript((tokenPayload) => {
    localStorage.setItem('accessToken', 'e30.' + tokenPayload + '.sig')
    localStorage.removeItem('refreshToken')
  }, payload)

  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname.replace('/api/v1', '')
    const method = request.method()

    if (path === '/auth/me') {
      return route.fulfill({ json: {
        id: 'farmer-1', memberId: 'KK-FARMER-1', name: 'Test Farmer',
        email: 'farmer@example.test', mobile: null, role: 'FARMER',
        status: 'ACTIVE', preferredLanguage: 'en', preferredInputMethod: 'MIXED',
        profileCompletion: 100, isVerified: true,
      } })
    }
    if (path === '/auth/refresh') {
      return route.fulfill({ status: 401, json: { message: 'No refresh token in fixture.' } })
    }
    if (path === '/registry/modules/status' && method === 'GET') {
      return route.fulfill({ json: [
        { moduleId: 'platform', lifecycle: 'ACTIVE', operational: true, unavailableDependencies: [] },
        { moduleId: 'farms', lifecycle: 'DISABLED', operational: false, unavailableDependencies: [] },
        { moduleId: 'livestock', lifecycle: 'ACTIVE', operational: true, unavailableDependencies: [] },
        { moduleId: 'marketplace', lifecycle: 'ACTIVE', operational: true, unavailableDependencies: [] },
        { moduleId: 'inventory', lifecycle: 'ACTIVE', operational: true, unavailableDependencies: [] },
        { moduleId: 'finance', lifecycle: 'ACTIVE', operational: true, unavailableDependencies: [] },
        { moduleId: 'notifications', lifecycle: 'ACTIVE', operational: true, unavailableDependencies: [] },
        { moduleId: 'reports', lifecycle: 'ACTIVE', operational: true, unavailableDependencies: [] },
      ] })
    }
    if (path === '/ai/conversations/voice-intents') {
      return route.fulfill({ json: { intents: [], navigationPrefixes: [], restrictedIntents: [], cropTerminology: null } })
    }
    if (path === '/ai/conversations/status') {
      return route.fulfill({ json: {
        enabled: false, ready: false, canGenerate: false, productionReady: false,
        evaluationOnly: true, providerId: null, modelId: null, modelVersion: null,
        status: 'DISABLED', mode: 'LOCAL', cloudFallback: false,
        databaseWriteAllowed: false, runtime: { reachable: false, modelInstalled: false },
      } })
    }
    if (path === '/farms/my' && method === 'GET') {
      return route.fulfill({ json: [{
        id: 'farm-1', name: 'Existing Test Farm', type: 'Crop Farm',
        location: 'Hyderabad', area: 2, unit: 'acres', assets: [], records: [],
      }] })
    }
    return route.fulfill({ json: [] })
  })

  await page.goto('/app/farms')

  await expect(page.getByRole('link', { name: /My Farms.*module disabled/i })).toBeVisible()
  await expect(page.getByRole('status')).toContainText('My Farms is disabled')
  await expect(page.getByRole('heading', { name: 'Existing Test Farm' }).first()).toBeVisible()
})
