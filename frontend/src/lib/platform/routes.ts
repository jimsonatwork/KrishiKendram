export type AppRouteAudience = 'PUBLIC' | 'AUTHENTICATED' | 'SUPER_ADMIN' | 'PLATFORM_ADMIN'

export type AppRouteDefinition = {
  key: string
  path: string
  label: string
  audience: AppRouteAudience
  /** Canonical Registry lifecycle owner. Child workspaces inherit this module. */
  moduleId?: string
  /** Parent workspace for routes rendered as submodules. */
  parentKey?: string
}

export const APP_ROUTES: readonly AppRouteDefinition[] = [
  { key: 'landing', path: '/', label: 'Home', audience: 'PUBLIC' },
  { key: 'login', path: '/login', label: 'Sign in', audience: 'PUBLIC' },
  { key: 'register', path: '/register', label: 'Get started', audience: 'PUBLIC' },
  { key: 'dashboard', path: '/app', label: 'Dashboard', audience: 'AUTHENTICATED', moduleId: 'platform' },
  { key: 'godMode', path: '/app/god-mode', label: 'System Control', audience: 'SUPER_ADMIN', moduleId: 'platform' },
  { key: 'validationPolicy', path: '/app/validation-policy', label: 'Validation Policy', audience: 'SUPER_ADMIN', moduleId: 'platform' },
  { key: 'farms', path: '/app/farms', label: 'My Farms', audience: 'AUTHENTICATED', moduleId: 'farms' },
  { key: 'crops', path: '/app/crops', label: 'Crops', audience: 'AUTHENTICATED', moduleId: 'farms' },
  { key: 'inventory', path: '/app/inventory', label: 'Inventory', audience: 'AUTHENTICATED', moduleId: 'inventory' },
  { key: 'finance', path: '/app/finance', label: 'Finance', audience: 'AUTHENTICATED', moduleId: 'finance' },
  { key: 'reports', path: '/app/reports', label: 'Reports', audience: 'AUTHENTICATED', moduleId: 'reports' },
  { key: 'notifications', path: '/app/notifications', label: 'Notifications', audience: 'AUTHENTICATED', moduleId: 'notifications' },
  { key: 'securitySessions', path: '/app/security/sessions', label: 'Security & Sessions', audience: 'AUTHENTICATED', moduleId: 'platform' },
  { key: 'profile', path: '/app/profile', label: 'My Profile', audience: 'AUTHENTICATED', moduleId: 'platform' },
  { key: 'organizations', path: '/app/organizations', label: 'Organizations', audience: 'AUTHENTICATED', moduleId: 'platform' },
  { key: 'livestock', path: '/app/livestock', label: 'Livestock', audience: 'AUTHENTICATED', moduleId: 'livestock' },
  { key: 'marketplace', path: '/app/marketplace', label: 'Marketplace', audience: 'AUTHENTICATED', moduleId: 'marketplace' },
  { key: 'shop', path: '/app/shop', label: 'Shop & Compare', audience: 'AUTHENTICATED', moduleId: 'marketplace', parentKey: 'marketplace' },
  { key: 'activities', path: '/app/activities', label: 'Activities', audience: 'AUTHENTICATED', moduleId: 'platform' },
  { key: 'history', path: '/app/history', label: 'History', audience: 'AUTHENTICATED', moduleId: 'platform' },
  { key: 'intake', path: '/app/intake', label: 'AI Intake', audience: 'AUTHENTICATED', moduleId: 'platform' },
  { key: 'users', path: '/app/users', label: 'Users', audience: 'SUPER_ADMIN', moduleId: 'platform' },
  { key: 'roles', path: '/app/roles', label: 'Roles', audience: 'SUPER_ADMIN', moduleId: 'platform' },
  { key: 'audit', path: '/app/audit', label: 'Audit', audience: 'SUPER_ADMIN', moduleId: 'platform' },
  { key: 'permissions', path: '/app/permissions', label: 'Permissions', audience: 'PLATFORM_ADMIN', moduleId: 'platform' },
  { key: 'resources', path: '/app/resources', label: 'Resources', audience: 'SUPER_ADMIN', moduleId: 'platform' },
  { key: 'modules', path: '/app/modules', label: 'Modules', audience: 'PLATFORM_ADMIN', moduleId: 'platform' },
  { key: 'capabilities', path: '/app/capabilities', label: 'Capabilities', audience: 'SUPER_ADMIN', moduleId: 'platform' },
  { key: 'database', path: '/app/database', label: 'Database', audience: 'SUPER_ADMIN', moduleId: 'platform' },
  { key: 'connections', path: '/app/connections', label: 'Infrastructure & Connections', audience: 'SUPER_ADMIN', moduleId: 'platform' },
  { key: 'access', path: '/app/access', label: 'Per-user / Per-module Access', audience: 'SUPER_ADMIN', moduleId: 'platform' },
  { key: 'system', path: '/app/system', label: 'System', audience: 'SUPER_ADMIN', moduleId: 'platform' },
]

export const APP_PATH = Object.fromEntries(APP_ROUTES.map((route) => [route.key, route.path])) as Record<string, string>

export function routeForPath(path: string): AppRouteDefinition | undefined {
  const exact = APP_ROUTES.find((route) => route.path === path)
  if (exact) return exact

  // Nested workspace URLs inherit the most specific registered route owner.
  // Exclude the /app dashboard root so it cannot capture every application path.
  return APP_ROUTES
    .filter((route) => route.path !== '/app' && path.startsWith(`${route.path}/`))
    .sort((left, right) => right.path.length - left.path.length)[0]
}

export function routesWithoutModuleOwner(): AppRouteDefinition[] {
  return APP_ROUTES.filter((route) => route.audience !== 'PUBLIC' && !route.moduleId)
}

export function routesForModule(moduleId: string): AppRouteDefinition[] {
  return APP_ROUTES.filter((route) => route.moduleId === moduleId)
}

export function canRenderRoute(route: AppRouteDefinition, role: string): boolean {
  if (route.audience === 'PUBLIC') return true
  if (route.audience === 'SUPER_ADMIN') return role === 'SUPER_ADMIN'
  if (route.audience === 'PLATFORM_ADMIN') return role === 'ADMIN' || role === 'SUPER_ADMIN'
  return Boolean(role)
}
