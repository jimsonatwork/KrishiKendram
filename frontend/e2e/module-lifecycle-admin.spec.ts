import { expect, test } from '@playwright/test'

test('Admin can manage module lifecycle, inspect audit history and roll back safely', async ({ page }) => {
  test.setTimeout(60_000)
  const payload = btoa(JSON.stringify({ userId: 'admin-1', role: 'ADMIN' }))
  await page.addInitScript((tokenPayload) => {
    localStorage.setItem('accessToken', 'e30.' + tokenPayload + '.sig')
    localStorage.removeItem('refreshToken')
  }, payload)

  const admin = {
    id: 'admin-1', memberId: 'KK-ADMIN', name: 'Platform Admin', email: 'admin@example.com',
    mobile: null, role: 'ADMIN', status: 'ACTIVE', preferredLanguage: 'en',
    preferredInputMethod: 'TEXT', profileCompletion: 100, isVerified: true,
    lastLoginAt: '2026-10-30T08:00:00.000Z', lastSeenAt: '2026-10-30T08:00:00.000Z',
    createdAt: '2026-10-01T08:00:00.000Z', updatedAt: '2026-10-30T08:00:00.000Z',
  }

  let lifecycle: 'ACTIVE' | 'DISABLED' = 'ACTIVE'
  let version = 1
  let permissionReconciliation = {
    summary: { declaredCount: 4, persistedResourcePermissionCount: 2, coveredCount: 2, missingCount: 2, staleCount: 1 },
    declared: [
      { module: 'reports', resource: 'farmReport', action: 'EXPORT', scope: 'OWN', persisted: false, permissionId: null },
      { module: 'reports', resource: 'farmReport', action: 'EXPORT', scope: 'FARM', persisted: false, permissionId: null },
    ],
    stale: [
      { id: 'legacy-farm-record', module: 'farms', resource: 'farmRecord', action: 'UPDATE', scope: 'FARM', assignedRoles: ['FARMER'], accessGrantCount: 0, disposition: 'PRESERVE_UNTIL_REVIEW' },
    ],
  }
  const history: Array<{ id: string; actorId: string; description: string; metadata: Record<string, unknown>; createdAt: string }> = []
  const patchCalls: unknown[] = []
  const rollbackCalls: unknown[] = []

  const moduleData = () => {
    const modules = [
      { id: 'platform', name: 'Platform', lifecycle: 'ACTIVE' as const },
      { id: 'farms', name: 'Farms', lifecycle },
    ]
    return {
      modules,
      statuses: modules.map((module) => ({
        moduleId: module.id,
        lifecycle: module.lifecycle,
        operational: module.lifecycle !== 'DISABLED',
        unavailableDependencies: [],
      })),
      resources: [{ module: 'farms', name: 'farm', model: 'Farm' }],
    }
  }

  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname.replace('/api/v1', '')
    const method = request.method()

    if (path === '/auth/me') return route.fulfill({ json: admin })
    if (path === '/auth/refresh') return route.fulfill({ status: 401, json: { message: 'No refresh token in fixture.' } })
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
    if (path === '/platform/permissions' && method === 'GET') return route.fulfill({ json: [{
      id: 'permission-report-read', module: 'reports', section: null, resource: 'farmReport',
      action: 'READ', scope: 'FARM', inherited: true, registryDeclared: true,
      rolePermissions: [{ role: 'ADMIN' }], fieldPermissions: [],
    }] })
    if (path === '/platform/permissions/reconciliation' && method === 'GET') return route.fulfill({ json: permissionReconciliation })
    if (path === '/platform/permissions/role-grant-reconciliation' && method === 'GET') return route.fulfill({ json: { summary: { declaredRoleGrantCount: 0, persistedRoleGrantCount: 0, coveredCount: 0, missingCount: 0, staleCount: 0 }, declared: [], missing: [], stale: [] } })
    if (path === '/platform/permissions/reconcile-registry' && method === 'POST') {
      const body = request.postDataJSON()
      permissionReconciliation = {
        summary: { declaredCount: 4, persistedResourcePermissionCount: 4, coveredCount: 4, missingCount: 0, staleCount: 1 },
        declared: [
          { module: 'reports', resource: 'farmReport', action: 'EXPORT', scope: 'OWN', persisted: true, permissionId: 'permission-export-own' },
          { module: 'reports', resource: 'farmReport', action: 'EXPORT', scope: 'FARM', persisted: true, permissionId: 'permission-export-farm' },
        ],
        stale: permissionReconciliation.stale,
      }
      return route.fulfill({ json: { createdCount: 2, created: [], roleGrantsChanged: 0, stalePreservedCount: 1, reconciliation: permissionReconciliation } })
    }
    if (path === '/admin/super-control/modules' && method === 'GET') return route.fulfill({ json: moduleData() })
    if (path === '/admin/super-control/modules/farms/lifecycle/history' && method === 'GET') return route.fulfill({ json: history })
    if (path === '/admin/super-control/modules/farms/lifecycle' && method === 'PATCH') {
      const body = request.postDataJSON()
      patchCalls.push(body)
      const from = lifecycle
      lifecycle = body.lifecycle
      version += 1
      history.unshift({
        id: 'audit-' + version,
        actorId: 'admin-1',
        description: 'Module farms changed from ' + from + ' to ' + lifecycle + '.',
        metadata: { version, from, to: lifecycle, reason: body.reason },
        createdAt: new Date().toISOString(),
      })
      return route.fulfill({ json: { id: 'farms', name: 'Farms', lifecycle, version, changedAt: new Date().toISOString(), reason: body.reason } })
    }
    if (path === '/admin/super-control/modules/farms/lifecycle/rollback/2' && method === 'POST') {
      const body = request.postDataJSON()
      rollbackCalls.push(body)
      const from = lifecycle
      lifecycle = 'ACTIVE'
      version += 1
      history.unshift({
        id: 'audit-' + version,
        actorId: 'admin-1',
        description: 'Module farms rolled back from ' + from + ' to ACTIVE.',
        metadata: { version, from, to: lifecycle, reason: body.reason },
        createdAt: new Date().toISOString(),
      })
      return route.fulfill({ json: { id: 'farms', name: 'Farms', lifecycle, version, changedAt: new Date().toISOString(), reason: body.reason } })
    }
    return route.fulfill({ json: [] })
  })

  page.on('dialog', (dialog) => void dialog.accept())

  await page.goto('/app/modules')
  await expect(page.getByRole('heading', { name: 'Modules', exact: true })).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('link', { name: 'Modules' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'God Mode' })).toHaveCount(0)

  await page.getByRole('button', { name: /Farms/ }).click()
  await expect(page.getByRole('heading', { name: 'Farms', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Deprecate module' })).toHaveCount(0)

  await page.getByLabel('Reason for change').fill('Pause farms for a planned maintenance window')
  await page.getByRole('button', { name: 'Disable module' }).click()
  await expect(page.getByText('Farms changed to Disabled - version 2. Change recorded in audit history.')).toBeVisible()
  await expect(page.getByText('Module farms changed from ACTIVE to DISABLED.')).toBeVisible()
  expect(patchCalls).toHaveLength(1)
  expect(patchCalls[0]).toMatchObject({ lifecycle: 'DISABLED', reason: 'Pause farms for a planned maintenance window' })

  await page.getByLabel('Reason for change').fill('Restore the module after maintenance completion')
  await page.getByRole('button', { name: 'Rollback before v2' }).click()
  await expect(page.getByText('Farms restored to Active - new version 3. Rollback recorded in audit history.')).toBeVisible()
  expect(rollbackCalls).toHaveLength(1)
  expect(rollbackCalls[0]).toMatchObject({ reason: 'Restore the module after maintenance completion' })

  await page.getByRole('link', { name: 'Permissions' }).click()
  await expect(page.getByRole('heading', { name: 'Permission Matrix' })).toBeVisible()
  await expect(page.getByText('Assigned roles: FARMER | Direct grants: 0')).toBeVisible()
  await page.getByLabel('Permission reconciliation reason').fill('Align report export permissions with the central Registry')
  await page.getByRole('button', { name: 'Create missing permission records' }).click()
  await expect(page.getByText('Created 2 missing permission records. No role grants were added; 1 stale legacy records were preserved for review.')).toBeVisible()
  await expect(page.getByText('All registry-declared capabilities are persisted.')).toBeVisible()
})
