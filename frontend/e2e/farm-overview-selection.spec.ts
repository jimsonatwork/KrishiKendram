import { expect, test } from '@playwright/test'

test('farm overview cards open the selected farm workspace', async ({ page }) => {
  const payload = btoa(JSON.stringify({ userId: 'farmer-1', role: 'FARMER' }))
  await page.addInitScript((tokenPayload) => {
    localStorage.setItem('accessToken', 'e30.' + tokenPayload + '.sig')
    localStorage.removeItem('refreshToken')
  }, payload)

  const farms = [
    { id: 'farm-1', name: 'ttrt', type: 'Crop Farm', ownerId: 'farmer-1' },
    { id: 'farm-2', name: 'fam name', type: 'Crop Farm', location: 'hyderabd', area: 10, unit: 'acre', ownerId: 'farmer-1' },
    { id: 'farm-3', name: 'Jinse Agro Farm', type: 'Crop Farm', location: 'Hyderabad', area: 66, unit: 'acre', ownerId: 'farmer-1' },
  ]

  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname.replace('/api/v1', '')
    if (path === '/auth/me') return route.fulfill({ json: { id: 'farmer-1', name: 'Farm Owner', role: 'FARMER', status: 'ACTIVE' } })
    if (path === '/auth/refresh') return route.fulfill({ status: 401, json: { message: 'No refresh token in fixture.' } })
    if (path === '/farms/my') return route.fulfill({ json: farms })
    if (path === '/crops') return route.fulfill({ json: [] })
    return route.fulfill({ json: [] })
  })

  await page.goto('/app')
  const farmButton = page.getByRole('button', { name: 'Open Jinse Agro Farm' })
  await expect(farmButton).toBeVisible()
  await farmButton.click()
  await expect(page).toHaveURL(/\/app\/farms\?farmId=farm-3/)
  await expect(page.getByText('Active farm')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Jinse Agro Farm' }).first()).toBeVisible()
})
