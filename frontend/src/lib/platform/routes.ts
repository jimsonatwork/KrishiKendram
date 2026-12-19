export type AppRouteAudience = 'PUBLIC' | 'AUTHENTICATED' | 'SUPER_ADMIN' | 'PLATFORM_ADMIN'

export type AppRouteDefinition = {
  key: string
  path: string
  label: string
  audience: AppRouteAudience
  /** Parent workspace for routes rendered as submodules. */
  parentKey?: string
}

export const APP_ROUTES: readonly AppRouteDefinition[] = [
  { key: 'landing', path: '/', label: 'Home', audience: 'PUBLIC' },
  { key: 'login', path: '/login', label: 'Sign in', audience: 'PUBLIC' },
  { key: 'register', path: '/register', label: 'Get started', audience: 'PUBLIC' },
  { key: 'dashboard', path: '/app', label: 'Dashboard', audience: 'AUTHENTICATED' },
  { key: 'farms', path: '/app/farms', label: 'My Farms', audience: 'AUTHENTICATED' },
  { key: 'crops', path: '/app/crops', label: 'Crops', audience: 'AUTHENTICATED' },
  { key: 'inventory', path: '/app/inventory', label: 'Inventory', audience: 'AUTHENTICATED' },
  { key: 'finance', path: '/app/finance', label: 'Finance', audience: 'AUTHENTICATED' },
  { key: 'reports', path: '/app/reports', label: 'Reports', audience: 'AUTHENTICATED' },
  { key: 'notifications', path: '/app/notifications', label: 'Notifications', audience: 'AUTHENTICATED' },
  { key: 'securitySessions', path: '/app/security/sessions', label: 'Security & Sessions', audience: 'AUTHENTICATED' },
  { key: 'livestock', path: '/app/livestock', label: 'Livestock', audience: 'AUTHENTICATED' },
  { key: 'marketplace', path: '/app/marketplace', label: 'Marketplace', audience: 'AUTHENTICATED' },
  { key: 'shop', path: '/app/shop', label: 'Shop & Compare', audience: 'AUTHENTICATED', parentKey: 'marketplace' },
  { key: 'activities', path: '/app/activities', label: 'Activities', audience: 'AUTHENTICATED' },
  { key: 'history', path: '/app/history', label: 'History', audience: 'AUTHENTICATED' },
  { key: 'intake', path: '/app/intake', label: 'AI Intake', audience: 'AUTHENTICATED' },
  { key: 'users', path: '/app/users', label: 'Users', audience: 'SUPER_ADMIN' },
  { key: 'roles', path: '/app/roles', label: 'Roles', audience: 'SUPER_ADMIN' },
  { key: 'audit', path: '/app/audit', label: 'Audit', audience: 'SUPER_ADMIN' },
  { key: 'permissions', path: '/app/permissions', label: 'Permissions', audience: 'PLATFORM_ADMIN' },
  { key: 'resources', path: '/app/resources', label: 'Resources', audience: 'SUPER_ADMIN' },
  { key: 'modules', path: '/app/modules', label: 'Modules', audience: 'PLATFORM_ADMIN' },
  { key: 'capabilities', path: '/app/capabilities', label: 'Capabilities', audience: 'SUPER_ADMIN' },
  { key: 'database', path: '/app/database', label: 'Database', audience: 'SUPER_ADMIN' },
  { key: 'connections', path: '/app/connections', label: 'Infrastructure & Connections', audience: 'SUPER_ADMIN' },
  { key: 'access', path: '/app/access', label: 'Per-user / Per-module Access', audience: 'SUPER_ADMIN' },
  { key: 'system', path: '/app/system', label: 'System', audience: 'SUPER_ADMIN' },
]

export const APP_PATH = Object.fromEntries(APP_ROUTES.map((route) => [route.key, route.path])) as Record<string, string>

export function routeForPath(path: string): AppRouteDefinition | undefined {
  return APP_ROUTES.find((route) => route.path === path)
}

export function canRenderRoute(route: AppRouteDefinition, role: string): boolean {
  if (route.audience === 'PUBLIC') return true
  if (route.audience === 'SUPER_ADMIN') return role === 'SUPER_ADMIN'
  if (route.audience === 'PLATFORM_ADMIN') return role === 'ADMIN' || role === 'SUPER_ADMIN'
  return Boolean(role)
}
