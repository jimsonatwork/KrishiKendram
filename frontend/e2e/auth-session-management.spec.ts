import { expect, test, type Page } from '@playwright/test'

function createSession(id: string, isCurrent = false) {
  const now = new Date().toISOString()
  return {
    id,
    userAgent: 'Acceptance browser ' + id,
    createdAt: now,
    lastUsedAt: now,
    expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    isCurrent,
  }
}

async function openSessionsPage(page: Page) {
  const payload = btoa(JSON.stringify({ userId: 'admin-1', role: 'SUPER_ADMIN' }))
  await page.addInitScript((tokenPayload: string) => {
    localStorage.setItem('accessToken', 'e30.' + tokenPayload + '.sig')
    localStorage.removeItem('refreshToken')
  }, payload)

  let sessions = [createSession('current-session', true), createSession('other-session')]
  await page.route('**/api/v1/**', async (route: any) => {
    const path = new URL(route.request().url()).pathname.replace('/api/v1', '')
    const method = route.request().method()
    if (path === '/ai/conversations/voice-intents') {
      return route.fulfill({ json: { intents: [], navigationPrefixes: [], restrictedIntents: [], cropTerminology: null } })
    }
    if (path === '/ai/conversations/status') {
      return route.fulfill({ json: {
        enabled: false, ready: false, canGenerate: false, productionReady: false,
        evaluationOnly: true, providerId: 'test', modelId: 'none', modelVersion: 'none',
        status: 'disabled', mode: 'local', cloudFallback: false, databaseWriteAllowed: false,
        runtime: { reachable: false, modelInstalled: false },
      } })
    }
    if (path === '/auth/me') {
      return route.fulfill({ json: { id: 'admin-1', name: 'Admin User', role: 'SUPER_ADMIN', status: 'ACTIVE' } })
    }
    if (path === '/auth/refresh') {
      return route.fulfill({ status: 401, json: { message: 'No refresh token in fixture.' } })
    }
    if (path === '/auth/sessions' && method === 'GET') {
      return route.fulfill({ json: sessions })
    }
    if (path.startsWith('/auth/sessions/') && method === 'DELETE') {
      const sessionId = path.split('/').pop()
      sessions = sessions.filter((session) => session.id !== sessionId)
      return route.fulfill({ json: { message: 'Session revoked successfully' } })
    }
    if (path === '/auth/sessions/revoke-others' && method === 'POST') {
      const revokedCount = sessions.filter((session) => !session.isCurrent).length
      sessions = sessions.filter((session) => session.isCurrent)
      return route.fulfill({ json: { revokedCount } })
    }
    return route.fulfill({ json: [] })
  })

  await page.goto('/app/security/sessions')
}

test('user can review active devices and revoke one device', async ({ page }) => {
  await openSessionsPage(page)
  await expect(page.getByRole('heading', { name: 'Signed-in devices' })).toBeVisible()
  await expect(page.getByText('This device')).toBeVisible()
  await expect(page.getByText('Acceptance browser other-session')).toBeVisible()

  page.on('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Sign out device' }).click()

  await expect(page.getByRole('status')).toContainText('Device session revoked.')
  await expect(page.getByText('1 active')).toBeVisible()
  await expect(page.getByText('Acceptance browser other-session')).toHaveCount(0)
})

test('user can revoke all other devices and keep the current device', async ({ page }) => {
  await openSessionsPage(page)
  page.on('dialog', (dialog) => dialog.accept())

  await page.getByRole('button', { name: 'Sign out other devices' }).click()

  await expect(page.getByRole('status')).toContainText('Signed out 1 other device session(s).')
  await expect(page.getByText('1 active')).toBeVisible()
  await expect(page.getByText('This device')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Sign out device' })).toHaveCount(0)
})
