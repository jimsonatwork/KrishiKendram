import { lazy, Suspense, useEffect, useMemo, useState } from 'react'

const UsersPage = lazy(() => import('@/pages/admin/UsersPage').then((m) => ({ default: m.UsersPage })))
const ResourcesPage = lazy(() => import('@/pages/admin/ResourcesPage').then((m) => ({ default: m.ResourcesPage })))
const ModulesPage = lazy(() => import('@/pages/admin/ModulesPage').then((m) => ({ default: m.ModulesPage })))
const CapabilitiesPage = lazy(() => import('@/pages/admin/CapabilitiesPage').then((m) => ({ default: m.CapabilitiesPage })))
const PermissionsPage = lazy(() => import('@/pages/admin/PermissionsPage').then((m) => ({ default: m.PermissionsPage })))
const RolesPage = lazy(() => import('@/pages/admin/RolesPage').then((m) => ({ default: m.RolesPage })))
const AuditPage = lazy(() => import('@/pages/admin/AuditPage').then((m) => ({ default: m.AuditPage })))
const PlatformDashboardPage = lazy(() => import('@/pages/admin/PlatformDashboardPage').then((m) => ({ default: m.PlatformDashboardPage })))
const GodModePage = lazy(() => import('@/pages/admin/GodModePage').then((m) => ({ default: m.GodModePage })))
const ValidationPolicyPage = lazy(() => import('@/pages/admin/ValidationPolicyPage').then((m) => ({ default: m.ValidationPolicyPage })))

import type { FormEvent, ReactNode } from 'react'
import {
  BrowserRouter,
  Link,
  Navigate,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  BarChart3,
  Bell,
  Cable,
  Boxes,
  CheckCircle2,
  ChevronRight,
  CircleUserRound,
  Cloud,
  Database,
  FileClock,
  FileText,
  LayoutDashboard,
  Leaf,
  LogOut,
  Menu,
  PanelLeft,
  Package,
  Plus,
  Settings,
  Sun,
  Moon,
  Palette,
  PawPrint,
  Shield,
  ShieldCheck,
  Store,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Sprout,
  Tractor,
  Users,
  Wheat,
  X,
} from 'lucide-react'
import { motion } from 'motion/react'

import { Button } from '@/components/ui/button'
import { SensitiveInput } from '@/components/security/SensitiveInput'
import { VoiceAgent } from '@/components/ui/VoiceAgent'
import { api } from '@/lib/api'
import { platformRegistry } from '@/lib/platform/registry'
import { APP_PATH, canRenderRoute, routeForPath } from '@/lib/platform/routes'
import {
  useAuthStore,
  type AuthUser,
} from '@/stores/auth.store'
import { useThemeStore } from '@/stores/theme.store'
const SystemPage = lazy(() => import('@/pages/admin/SystemPage').then((m) => ({ default: m.SystemPage })))
const DatabasePage = lazy(() => import('@/pages/admin/DatabasePage').then((m) => ({ default: m.DatabasePage })))
const ConnectionsPage = lazy(() => import('@/pages/admin/ConnectionsPage').then((m) => ({ default: m.ConnectionsPage })))
const AccessPage = lazy(() => import('@/pages/admin/AccessPage').then((m) => ({ default: m.AccessPage })))
const FarmsPage = lazy(() => import('@/pages/farms/FarmsPage').then((m) => ({ default: m.FarmsPage })))
const CropsPage = lazy(() => import('@/pages/crops/CropsPage').then((m) => ({ default: m.CropsPage })))
const InventoryPage = lazy(() => import('@/pages/inventory/InventoryPage').then((m) => ({ default: m.InventoryPage })))
const FinancePage = lazy(() => import('@/pages/finance/FinancePage').then((m) => ({ default: m.FinancePage })))
const LivestockPage = lazy(() => import('@/pages/livestock/LivestockPage').then((m) => ({ default: m.LivestockPage })))
const MarketplacePage = lazy(() => import('@/pages/marketplace/MarketplacePage').then((m) => ({ default: m.MarketplacePage })))
const ShoppingPage = lazy(() => import('@/pages/marketplace/ShoppingPage').then((m) => ({ default: m.ShoppingPage })))
const ReportsPage = lazy(() => import('@/pages/reports/ReportsPage').then((m) => ({ default: m.ReportsPage })))
const NotificationsPage = lazy(() => import('@/pages/notifications/NotificationsPage').then((m) => ({ default: m.NotificationsPage })))
const SessionsPage = lazy(() => import('@/pages/security/SessionsPage').then((m) => ({ default: m.SessionsPage })))
const ProfilePage = lazy(() => import('@/pages/account/ProfilePage').then((m) => ({ default: m.ProfilePage })))
const PasswordRecoveryPage = lazy(() => import('@/pages/PasswordRecoveryPage'))
const OrganizationsPage = lazy(() => import('@/pages/organizations/OrganizationsPage').then((m) => ({ default: m.OrganizationsPage })))
const ActivitiesPage = lazy(() => import('@/pages/activity/ActivitiesPage').then((m) => ({ default: m.ActivitiesPage })))
const HistoryPage = lazy(() => import('@/pages/activity/HistoryPage').then((m) => ({ default: m.HistoryPage })))
const AIIntakePage = lazy(() => import('@/pages/intake/AIIntakePage').then((m) => ({ default: m.AIIntakePage })))
/* =========================================================
   TYPES
========================================================= */

type Farm = {
  id: string
  name: string
  type?: string
  location?: string
  area?: number | null
  unit?: string
  assets?: FarmAsset[]
  records?: FarmRecord[]
}

type FarmAsset = {
  id: string
  name?: string
  type?: string
  quantity?: number
  unit?: string
}

type FarmRecord = {
  id: string
  category?: string
  title?: string
  description?: string
}

type Crop = {
  id: string
  farmId?: string
  name: string
  variety?: string
  season?: string
  status?: string
  sowingDate?: string
  harvestDate?: string
  area?: number | null
  unit?: string
  notes?: string
  farm?: {
    id: string
    name: string
  }
}

/* =========================================================
   CONSTANTS
========================================================= */

/* =========================================================
   HELPERS
========================================================= */

function formatEnum(value?: string) {
  if (!value) return '—'

  return value
    .toLowerCase()
    .split('_')
    .map(
      (part) =>
        part.charAt(0).toUpperCase() + part.slice(1),
    )
    .join(' ')
}

/* =========================================================
   BRAND
========================================================= */

function Brand({
  compact = false,
}: {
  compact?: boolean
}) {
  return (
    <Link
      to="/"
      className="flex items-center gap-3"
    >
      <div className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
        <Sprout className="size-5" />
      </div>

      {!compact && (
        <div>
          <div className="font-semibold tracking-tight">
            KrishiKendram
          </div>

          <div className="text-[11px] text-muted-foreground">
            Smart Farm Management
          </div>
        </div>
      )}
    </Link>
  )
}

/* =========================================================
   APPEARANCE CONTROL
========================================================= */

function AppearanceControl() {
  const [open, setOpen] = useState(false)

  const mode = useThemeStore((state) => state.mode)
  const colourTheme = useThemeStore(
    (state) => state.colourTheme,
  )
  const setMode = useThemeStore(
    (state) => state.setMode,
  )
  const setColourTheme = useThemeStore(
    (state) => state.setColourTheme,
  )
  const visualEffects = useThemeStore(
    (state) => state.visualEffects,
  )
  const setVisualEffects = useThemeStore(
    (state) => state.setVisualEffects,
  )

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className={`flex size-9 items-center justify-center rounded-lg border transition ${
          open
            ? 'border-primary bg-primary/10 text-primary'
            : 'border-transparent text-muted-foreground hover:bg-muted hover:text-foreground'
        }`}
        aria-label="Appearance settings"
        aria-expanded={open}
        title="Appearance"
      >
        <Palette className="size-5" />
      </button>

      {open && (
        <div className="absolute right-0 top-11 z-50 w-72 rounded-xl border bg-background p-4 shadow-xl">
          <div className="mb-4">
            <div className="text-sm font-semibold">
              Appearance
            </div>

            <div className="text-xs text-muted-foreground">
              Customize your workspace
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <div className="mb-2 text-xs font-medium text-muted-foreground">
                Mode
              </div>

              <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
                {(
                  [
                    ['system', 'System', Settings],
                    ['light', 'Light', Sun],
                    ['dark', 'Dark', Moon],
                  ] as const
                ).map(([value, label, Icon]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setMode(value)}
                    className={`flex flex-col items-center gap-1 rounded-md px-2 py-2 text-xs transition ${
                      mode === value
                        ? 'bg-background text-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Icon className="size-4" />
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between gap-3 text-xs font-medium text-muted-foreground">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="size-3.5" />
                  Visual effects
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={visualEffects}
                  onClick={() => setVisualEffects(!visualEffects)}
                  className={`relative h-5 w-9 rounded-full transition ${
                    visualEffects ? 'bg-primary' : 'bg-muted-foreground/30'
                  }`}
                  title="Toggle visual effects for performance"
                >
                  <span className={`absolute top-0.5 size-4 rounded-full bg-white shadow-sm transition-transform ${visualEffects ? 'translate-x-4' : 'translate-x-0.5'}`} />
                </button>
              </div>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Turn off ambient motion, glow and depth effects on slower devices.
              </p>
            </div>

            <div>
              <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Palette className="size-3.5" />
                Colour theme
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['krishi', 'Krishi'],
                    ['ocean', 'Ocean'],
                    ['harvest', 'Harvest'],
                    ['midnight', 'Midnight'],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setColourTheme(value)}
                    className={`rounded-lg border px-3 py-2 text-left text-sm transition ${
                      colourTheme === value
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'hover:bg-muted'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/* =========================================================
   LANDING
========================================================= */

function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 md:px-6">
          <Brand />

          <div className="flex items-center gap-2">
            <Link to="/login">
              <Button variant="ghost">
                Sign in
              </Button>
            </Link>

            <Link to="/register">
              <Button>
                Get started
                <ArrowRight />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden border-b">
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_top_right,var(--primary)/12%,transparent_40%)]" />

          <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-7xl items-center gap-12 px-4 py-20 md:grid-cols-2 md:px-6">
            <motion.div
              initial={{
                opacity: 0,
                y: 20,
              }}
              animate={{
                opacity: 1,
                y: 0,
              }}
              transition={{
                duration: 0.5,
              }}
            >
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border bg-muted/50 px-3 py-1.5 text-xs font-medium">
                <span className="size-1.5 rounded-full bg-primary" />
                Smart Farm Management
              </div>

              <h1 className="max-w-3xl text-5xl font-semibold tracking-tight md:text-7xl">
                Your farm.
                <br />
                Your data.
                <br />
                <span className="text-primary">
                  Your intelligence.
                </span>
              </h1>

              <p className="mt-6 max-w-2xl text-base leading-7 text-muted-foreground md:text-lg">
                Manage farms, crops, livestock, assets,
                activities and records from one connected
                platform built for modern agriculture.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link to="/register">
                  <Button size="lg">
                    Create your account
                    <ArrowRight />
                  </Button>
                </Link>

                <Link to="/login">
                  <Button
                    variant="outline"
                    size="lg"
                  >
                    Sign in
                  </Button>
                </Link>
              </div>
            </motion.div>

            <motion.div
              initial={{
                opacity: 0,
                scale: 0.96,
              }}
              animate={{
                opacity: 1,
                scale: 1,
              }}
              transition={{
                duration: 0.6,
                delay: 0.1,
              }}
              className="relative"
            >
              <div className="rounded-3xl border bg-card p-4 shadow-2xl shadow-primary/5">
                <div className="rounded-2xl border bg-muted/30 p-5">
                  <div className="mb-5 flex items-center justify-between">
                    <div>
                      <div className="text-sm font-medium">
                        Farm intelligence
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Connected operational data
                      </div>
                    </div>

                    <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <BarChart3 className="size-5" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <FeatureMiniCard
                      icon={<Wheat />}
                      label="Crops"
                      value="Connected"
                    />

                    <FeatureMiniCard
                      icon={<Tractor />}
                      label="Assets"
                      value="Tracked"
                    />

                    <FeatureMiniCard
                      icon={<Database />}
                      label="Records"
                      value="Centralized"
                    />

                    <FeatureMiniCard
                      icon={<ShieldCheck />}
                      label="Security"
                      value="Authorized"
                    />
                  </div>

                  <div className="mt-3 rounded-xl border bg-background p-4">
                    <div className="flex items-center gap-3">
                      <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Leaf className="size-4" />
                      </div>

                      <div className="min-w-0">
                        <div className="text-sm font-medium">
                          Connected farm context
                        </div>

                        <div className="truncate text-xs text-muted-foreground">
                          Land → crops → assets → activities
                        </div>
                      </div>

                      <CheckCircle2 className="ml-auto size-4 text-primary" />
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-20 md:px-6">
          <div className="max-w-2xl">
            <div className="text-sm font-medium text-primary">
              One connected system
            </div>

            <h2 className="mt-2 text-3xl font-semibold tracking-tight">
              Built around the farm, not isolated modules.
            </h2>

            <p className="mt-3 text-muted-foreground">
              KrishiKendram is designed to connect operational
              information so the system can understand what is
              happening across your farm.
            </p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            <FeatureCard
              icon={<Sprout />}
              title="Farm operations"
              description="Manage farms, crops, assets and day-to-day operational information."
            />

            <FeatureCard
              icon={<FileClock />}
              title="History & records"
              description="Keep a connected history of observations, activities and events."
            />

            <FeatureCard
              icon={<ShieldCheck />}
              title="Secure by design"
              description="Authorization is enforced by the backend before data reaches the application."
            />
          </div>
        </section>
      </main>
    </div>
  )
}

function FeatureMiniCard({
  icon,
  label,
  value,
}: {
  icon: ReactNode
  label: string
  value: string
}) {
  return (
    <div className="rounded-xl border bg-background p-4">
      <div className="mb-3 flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary [&_svg]:size-4">
        {icon}
      </div>

      <div className="text-xs text-muted-foreground">
        {label}
      </div>

      <div className="mt-1 text-sm font-medium">
        {value}
      </div>
    </div>
  )
}

function FeatureCard({
  icon,
  title,
  description,
}: {
  icon: ReactNode
  title: string
  description: string
}) {
  return (
    <div className="rounded-2xl border bg-card p-6 transition-shadow hover:shadow-md">
      <div className="mb-5 flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary [&_svg]:size-5">
        {icon}
      </div>

      <h3 className="font-semibold">
        {title}
      </h3>

      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        {description}
      </p>
    </div>
  )
}

/* =========================================================
   AUTH PAGES
========================================================= */

function AuthPage({
  mode,
}: {
  mode: 'login' | 'register'
}) {
  const navigate = useNavigate()
  const { login, isLoading } = useAuthStore()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  const isLogin = mode === 'login'

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()

    setError('')

    try {
      if (isLogin) {
        await login(email, password)
        navigate('/app', {
          replace: true,
        })
        return
      }

      await api.register({
        name,
        email,
        password,
      })

      navigate('/login', {
        replace: true,
      })
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isLogin
            ? 'Login failed'
            : 'Registration failed',
      )
    }
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex h-16 max-w-7xl items-center px-4 md:px-6">
          <Brand />
        </div>
      </header>

      <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-10">
        <motion.div
          initial={{
            opacity: 0,
            y: 15,
          }}
          animate={{
            opacity: 1,
            y: 0,
          }}
          className="w-full max-w-md"
        >
          <div className="mb-8 text-center">
            <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
              {isLogin ? (
                <ShieldCheck className="size-6" />
              ) : (
                <Sprout className="size-6" />
              )}
            </div>

            <h1 className="text-2xl font-semibold tracking-tight">
              {isLogin
                ? 'Welcome back'
                : 'Create your account'}
            </h1>

            <p className="mt-2 text-sm text-muted-foreground">
              {isLogin
                ? 'Sign in to continue to your farm workspace.'
                : 'Start building your connected farm workspace.'}
            </p>
          </div>

          <div className="rounded-2xl border bg-card p-6 shadow-sm">
            <form
              onSubmit={handleSubmit}
              className="space-y-5"
            >
              {!isLogin && (
                <Field
                  label="Name"
                  value={name}
                  onChange={setName}
                  placeholder="Your name"
                  required
                />
              )}

              <Field
                label="Email"
                type="email"
                value={email}
                onChange={setEmail}
                placeholder="you@example.com"
                required
              />

              <Field
                label="Password"
                type="password"
                value={password}
                onChange={setPassword}
                placeholder="••••••••"
                required
                minLength={6}
              />

              {error && (
                <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                  {error}
                </div>
              )}

              <Button
                type="submit"
                className="w-full"
                size="lg"
                disabled={isLoading}
              >
                {isLoading
                  ? 'Please wait...'
                  : isLogin
                    ? 'Sign in'
                    : 'Create account'}
              </Button>
            </form>

            {isLogin && (
              <div className="mt-3 text-right text-sm">
                <Link to="/forgot-password" className="font-medium text-primary hover:underline">
                  Forgot password?
                </Link>
              </div>
            )}

            <div className="mt-6 border-t pt-5 text-center text-sm text-muted-foreground">
              {isLogin ? (
                <>
                  Don't have an account?{' '}
                  <Link
                    to="/register"
                    className="font-medium text-primary hover:underline"
                  >
                    Create one
                  </Link>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <Link
                    to="/login"
                    className="font-medium text-primary hover:underline"
                  >
                    Sign in
                  </Link>
                </>
              )}
            </div>
          </div>
        </motion.div>
      </main>
    </div>
  )
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
  required = false,
  minLength,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  type?: string
  required?: boolean
  minLength?: number
}) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium">
        {label}
      </label>

      {type === 'password' ? (
        <SensitiveInput
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          required={required}
          minLength={minLength}
        />
      ) : (
        <input
          type={type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          required={required}
          minLength={minLength}
          className="h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
        />
      )}
    </div>
  )
}

/* =========================================================
   SESSION GATE
========================================================= */

function SessionGate() {
  const {
    initialize,
    isInitialized,
    isLoading,
    user,
  } = useAuthStore()

  useEffect(() => {
    if (!isInitialized) {
      void initialize()
    }
  }, [initialize, isInitialized])

  if (!isInitialized || isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="text-center">
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
            <Sprout className="size-6 animate-pulse" />
          </div>

          <p className="text-sm text-muted-foreground">
            Restoring your session...
          </p>
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
      />
    )
  }

  return <PortalLayout user={user} />
}

/* =========================================================
   PORTAL LAYOUT
========================================================= */

type NavItem = {
  label: string
  href: string
  icon: ReactNode
}

function PortalLayout({
  user,
}: {
  user: AuthUser
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const currentRoute = routeForPath(location.pathname)
  const { logout } = useAuthStore()
  const accessToken = useAuthStore((state) => state.accessToken)
  const [moduleStatuses, setModuleStatuses] = useState<Record<string, { lifecycle: string; operational: boolean; unavailableDependencies: string[] }>>({})

  useEffect(() => {
    if (!accessToken) { setModuleStatuses({}); return }
    let active = true
    platformRegistry.moduleStatuses(accessToken)
      .then((statuses) => {
        if (active) setModuleStatuses(Object.fromEntries(statuses.map((status) => [status.moduleId, status])))
      })
      .catch(() => { if (active) setModuleStatuses({}) })
    return () => { active = false }
  }, [accessToken])

  const moduleStatusForPath = (path: string) => {
    const moduleId = routeForPath(path)?.moduleId
    return moduleId ? moduleStatuses[moduleId] : undefined
  }
  const currentModuleStatus = currentRoute?.moduleId ? moduleStatuses[currentRoute.moduleId] : undefined

  const [mobileOpen, setMobileOpen] =
    useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try { return localStorage.getItem('kk-sidebar-collapsed') !== 'false' } catch { return true }
  })

  const toggleSidebar = () => {
    setSidebarCollapsed((collapsed) => {
      const next = !collapsed
      try { localStorage.setItem('kk-sidebar-collapsed', String(next)) } catch { /* Sidebar preference is optional. */ }
      return next
    })
  }

  const isAdmin =
    user.role === 'SUPER_ADMIN'

  const navigation = useMemo<NavItem[]>(
    () =>
      isAdmin
        ? [
            {
              label: 'System Control',
              href: '/app/god-mode',
              icon: <Sparkles />,
            },
            {
              label: 'Platform',
              href: '/app',
              icon: <LayoutDashboard />,
            },
            {
              label: 'Validation Policy',
              href: '/app/validation-policy',
              icon: <ShieldCheck />,
            },
            {
              label: 'Users',
              href: '/app/users',
              icon: <Users />,
            },
            {
              label: 'Roles',
              href: '/app/roles',
              icon: <Shield />,
            },
            {
              label: 'Audit',
              href: '/app/audit',
              icon: <Activity />,
            },
            {
              label: 'Permissions',
              href: '/app/permissions',
              icon: <ShieldCheck />,
            },
            {
              label: 'Resources',
              href: '/app/resources',
              icon: <Database />,
            },
            {
              label: 'Modules',
              href: '/app/modules',
              icon: <Boxes />,
            },
            {
              label: 'Capabilities',
              href: '/app/capabilities',
              icon: <SlidersHorizontal />,
            },
            {
              label: 'Database',
              href: '/app/database',
              icon: <Database />,
            },
            {
              label: 'Infrastructure & Connections',
              href: '/app/connections',
              icon: <Cable />,
            },
            {
              label: 'Per-user / Per-module Access',
              href: '/app/access',
              icon: <ShieldCheck />,
            },
            {
              label: 'System',
              href: '/app/system',
              icon: <Settings />,
            },
            {
              label: 'Security & Sessions',
              href: '/app/security/sessions',
              icon: <ShieldCheck />,
            },
            {
              label: 'Organizations',
              href: '/app/organizations',
              icon: <Users />,
            },
            {
              label: 'My Profile',
              href: '/app/profile',
              icon: <CircleUserRound />,
            },
          ]
        : [
            {
              label: 'Dashboard',
              href: '/app',
              icon: <LayoutDashboard />,
            },
            {
              label: 'My Farms',
              href: '/app/farms',
              icon: <Sprout />,
            },
            {
              label: 'Crops',
              href: '/app/crops',
              icon: <Wheat />,
            },
            {
              label: 'Reports',
              href: '/app/reports',
              icon: <FileText />,
            },
            {
              label: 'Notifications',
              href: '/app/notifications',
              icon: <Bell />,
            },
            {
              label: 'Livestock',
              href: '/app/livestock',
              icon: <PawPrint />,
            },
            {
              label: 'Marketplace',
              href: '/app/marketplace',
              icon: <Store />,
            },
            {
              label: 'Shop & Compare',
              href: '/app/shop',
              icon: <ShoppingBag />,
            },
            {
              label: 'Inventory',
              href: '/app/inventory',
              icon: <Boxes />,
            },
            {
              label: 'Finance',
              href: '/app/finance',
              icon: <BarChart3 />,
            },
            {
              label: 'Activities',
              href: '/app/activities',
              icon: <Activity />,
            },
            {
              label: 'History',
              href: '/app/history',
              icon: <FileClock />,
            },
            {
              label: 'AI Intake',
              href: '/app/intake',
              icon: <Cloud />,
            },
            {
              label: 'Security & Sessions',
              href: '/app/security/sessions',
              icon: <ShieldCheck />,
            },
            {
              label: 'Organizations',
              href: '/app/organizations',
              icon: <Users />,
            },
            {
              label: 'My Profile',
              href: '/app/profile',
              icon: <CircleUserRound />,
            },
            ...(user.role === 'ADMIN' ? [
              {
                label: 'Modules',
                href: '/app/modules',
                icon: <Boxes />,
              },
              {
                label: 'Permissions',
                href: '/app/permissions',
                icon: <ShieldCheck />,
              },
            ] : []),
          ],
    [isAdmin, user.role],
  )

  const handleLogout = async () => {
    await logout()
  }

  let content: ReactNode = isAdmin ? (
    <AdminDashboard user={user} />
  ) : (
    <FarmerDashboard user={user} />
  )

  if (location.pathname === '/app/god-mode' && isAdmin) {
    content = <GodModePage />
  } else if (location.pathname === '/app/validation-policy' && isAdmin) {
    content = <ValidationPolicyPage />
  } else if (location.pathname === '/app' && isAdmin) {
    content = <PlatformDashboardPage />
  } else if (location.pathname === '/app/farms') {
    content = <FarmsPage />
  } else if (location.pathname === '/app/crops') {
    content = <CropsPage />
  } else if (location.pathname === '/app/inventory') {
    content = <InventoryPage />
  } else if (location.pathname === '/app/finance') {
    content = <FinancePage />
  } else if (location.pathname === '/app/reports') {
    content = <ReportsPage />
  } else if (location.pathname === '/app/notifications') {
    content = <NotificationsPage />
  } else if (location.pathname === '/app/security/sessions') {
    content = <SessionsPage />
  } else if (location.pathname === '/app/profile') {
    content = <ProfilePage />
  } else if (location.pathname.startsWith('/app/organizations')) {
    content = <OrganizationsPage />
  } else if (location.pathname === '/app/livestock') {
    content = <LivestockPage />
  } else if (location.pathname === '/app/marketplace') {
    content = <MarketplacePage />
  } else if (location.pathname === '/app/shop') {
    content = <ShoppingPage />
  } else if (
    location.pathname === '/app/activities'
  ) {
    content = <ActivitiesPage />
  } else if (
    location.pathname === '/app/history'
  ) {
    content = <HistoryPage />
  } else if (
    location.pathname === '/app/intake'
  ) {
    content = <AIIntakePage />
  } else if (location.pathname === '/app/users') {
  content = <UsersPage />
  } else if (location.pathname === '/app/roles') {
    content = <RolesPage />
  } else if (location.pathname === '/app/audit') {
    content = <AuditPage />
  } else if (
    location.pathname === '/app/permissions'
  ) {
    content = <PermissionsPage />
  } else if (
    location.pathname === '/app/resources'
  ) {
    content = <ResourcesPage />
  } else if (location.pathname === '/app/modules') {
    content = <ModulesPage />
  } else if (location.pathname === '/app/capabilities') {
    content = <CapabilitiesPage />
  } else if (location.pathname === '/app/database') {
    content = <DatabasePage />
  } else if (location.pathname === '/app/connections') {
    content = <ConnectionsPage />
  } else if (location.pathname === '/app/access') {
    content = <AccessPage />
  } else if (location.pathname === '/app/system') {
    content = <SystemPage />
  }

  if (currentRoute && !canRenderRoute(currentRoute, user.role)) {
    content = <Navigate to={APP_PATH.dashboard} replace />
  }

  return (
    <div className="kk-app-shell min-h-screen bg-muted/30">
      {mobileOpen && (
        <button
          aria-label="Close navigation"
          className="fixed inset-0 z-40 bg-black/30 md:hidden"
          onClick={() =>
            setMobileOpen(false)
          }
        />
      )}

      <aside
        className={`kk-sidebar fixed inset-y-0 left-0 z-50 flex flex-col border-r bg-background transition-[width,transform] duration-200 md:translate-x-0 ${sidebarCollapsed ? 'w-16' : 'w-72'} ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className={`flex h-16 items-center border-b ${sidebarCollapsed ? 'justify-center px-3' : 'px-5'}`}>
          <Brand compact={sidebarCollapsed} />

          <Button
            variant="ghost"
            size="icon"
            className={`ml-auto md:hidden ${sidebarCollapsed ? 'hidden' : ''}`}
            aria-label="Close navigation menu"
            onClick={() =>
              setMobileOpen(false)
            }
          >
            <X />
          </Button>
        </div>

        <div className={`border-b ${sidebarCollapsed ? 'px-2 py-3' : 'px-5 py-4'}`}>
          <div className={`rounded-xl border bg-muted/30 ${sidebarCollapsed ? 'flex justify-center p-2' : 'p-3'}`}>
            <div className={`flex items-center ${sidebarCollapsed ? 'justify-center' : 'gap-3'}`}>
              <div title={sidebarCollapsed ? user.name : undefined} className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-primary/10 text-primary">
                {isAdmin ? (
                  <img src="/super-admin.svg" alt="Super Admin" className="size-full object-cover" />
                ) : (
                  <CircleUserRound className="size-5" />
                )}
              </div>

              {!sidebarCollapsed && <div className="min-w-0">
                <div className="truncate text-sm font-medium">{user.name}</div>
                <div className="truncate text-xs text-muted-foreground">{formatEnum(user.role)}</div>
              </div>}
            </div>
          </div>
        </div>
        <nav className={`flex-1 space-y-1 overflow-y-auto ${sidebarCollapsed ? 'p-2' : 'p-4'}`}>
          {!sidebarCollapsed && <div className="mb-3 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {isAdmin ? 'Platform control' : 'Farm workspace'}
          </div>}

          {navigation.map((item) => (
            <NavLink
              key={item.href}
              to={item.href}
              end={item.href === '/app'}
              onClick={() =>
                setMobileOpen(false)
              }
              title={sidebarCollapsed ? `${item.label}${moduleStatusForPath(item.href)?.operational === false ? ' (module disabled)' : ''}` : undefined}
              aria-label={`${item.label}${moduleStatusForPath(item.href)?.operational === false ? ', module disabled' : moduleStatusForPath(item.href)?.lifecycle === 'DEPRECATED' ? ', deprecated module' : ''}`}
              className={({ isActive }) =>
                `flex items-center rounded-xl text-sm font-medium transition ${sidebarCollapsed ? 'justify-center px-0 py-2.5' : 'gap-3 px-3 py-2.5'} ${
                  isActive
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`
              }
            >
              <span className="[&_svg]:size-[18px]">
                {item.icon}
              </span>

              {!sidebarCollapsed && item.label}
              {!sidebarCollapsed && moduleStatusForPath(item.href)?.operational === false && <span className="ml-auto rounded-md border px-1.5 py-0.5 text-[10px] font-medium">Disabled</span>}
              {!sidebarCollapsed && moduleStatusForPath(item.href)?.lifecycle === 'DEPRECATED' && <span className="ml-auto rounded-md border px-1.5 py-0.5 text-[10px] font-medium">Legacy</span>}

              {!sidebarCollapsed && <ChevronRight className="ml-auto size-4 opacity-40" />}
            </NavLink>
          ))}
        </nav>

        <div className={`border-t ${sidebarCollapsed ? 'p-2' : 'p-4'}`}>
          <Button
            variant="ghost"
            size={sidebarCollapsed ? 'icon' : 'default'}
            title={sidebarCollapsed ? 'Sign out' : undefined}
            aria-label="Sign out"
            className={`text-muted-foreground hover:text-destructive ${sidebarCollapsed ? 'mx-auto flex' : 'w-full justify-start gap-3'}`}
            onClick={handleLogout}
          >
            <LogOut />
            {!sidebarCollapsed && 'Sign out'}
          </Button>
        </div>
      </aside>

        <div className={`min-h-screen transition-[padding] duration-200 ${sidebarCollapsed ? 'md:pl-16' : 'md:pl-72'}`}>
        <header className="kk-topbar sticky top-0 z-30 flex h-16 items-center justify-between border-b bg-background/90 px-4 backdrop-blur md:px-8">
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label="Open navigation menu"
            onClick={() =>
              setMobileOpen(true)
            }
          >
            <Menu />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            className="hidden md:inline-flex"
            title={sidebarCollapsed ? 'Expand navigation' : 'Collapse navigation'}
            aria-label={sidebarCollapsed ? 'Expand navigation' : 'Collapse navigation'}
            onClick={toggleSidebar}
          >
            <PanelLeft className="size-5" />
          </Button>

          <div className="hidden md:block">
            <div className="text-sm font-medium">
              {isAdmin
                ? 'Platform administration'
                : 'Farm workspace'}
            </div>

            <div className="text-xs text-muted-foreground">
              Secure operational workspace
            </div>
          </div>

<div className="ml-auto flex items-center gap-2">
  <AppearanceControl />

  <Button
    variant="ghost"
    size="icon"
    aria-label="Notifications"
    onClick={() => navigate('/app/notifications')}
  >
    <Bell />
  </Button>

  <div className="hidden text-right sm:block">
              <div className="text-sm font-medium">
                {user.name}
              </div>

              <div className="text-xs text-muted-foreground">
                {formatEnum(user.role)}
              </div>
            </div>

            <div className="flex size-9 items-center justify-center rounded-full border bg-muted">
              <CircleUserRound className="size-5" />
            </div>
          </div>
        </header>

        <main className="kk-main mx-auto max-w-[1600px] p-4 md:p-8">
          {currentModuleStatus?.operational === false && <div role="status" className="mb-4 rounded-xl border border-amber-500/40 bg-amber-500/5 p-3 text-sm"><strong>{currentRoute?.label ?? 'This workspace'} is disabled.</strong> New changes are blocked by platform policy. Existing records and permitted history remain available for review.</div>}
          <Suspense fallback={<div className="flex min-h-[40vh] items-center justify-center text-sm text-muted-foreground">Loading workspace...</div>}>
            {content}
          </Suspense>
        </main>
        <VoiceAgent role={user.role} />
      </div>
    </div>
  )
}

/* =========================================================
   FARMER DASHBOARD
========================================================= */

function FarmerDashboard({
  user,
}: {
  user: AuthUser
}) {
  const navigate = useNavigate()
  const [farms, setFarms] = useState<Farm[]>([])
  const [crops, setCrops] = useState<Crop[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token =
      localStorage.getItem('accessToken')

    if (!token) return

    Promise.all([
      api.farms(token),
      api.crops(token),
    ])
      .then(([farmResult, cropResult]) => {
        setFarms(farmResult)
        setCrops(cropResult)
      })
      .catch(() => {
        setFarms([])
        setCrops([])
      })
      .finally(() => {
        setLoading(false)
      })
  }, [])

  const assetCount = farms.reduce(
    (total, farm) =>
      total + (farm.assets?.length ?? 0),
    0,
  )

  const recordCount = farms.reduce(
    (total, farm) =>
      total + (farm.records?.length ?? 0),
    0,
  )

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Farm workspace"
        title={`Good day, ${user.name}`}
        description="Here is the current picture of your farm operations."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          icon={<Sprout />}
          label="Farms"
          value={loading ? '—' : String(farms.length)}
          href="/app/farms"
        />

        <MetricCard
          icon={<Wheat />}
          label="Crops"
          value={loading ? '—' : String(crops.length)}
          href="/app/crops"
        />

        <MetricCard
          icon={<Package />}
          label="Assets"
          value={loading ? '—' : String(assetCount)}
          href="/app/farms"
        />

        <MetricCard
          icon={<FileText />}
          label="Records"
          value={loading ? '—' : String(recordCount)}
          href="/app/history"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <section className="rounded-2xl border bg-card p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-semibold">
                Farm overview
              </h2>

              <p className="mt-1 text-sm text-muted-foreground">
                Your connected farm entities.
              </p>
            </div>

            <Link to="/app/farms">
              <Button
                variant="outline"
                size="sm"
              >
                View farms
                <ArrowRight />
              </Button>
            </Link>
          </div>

          <div className="mt-6 space-y-3">
            {farms.length === 0 ? (
              <EmptyState
                icon={<Sprout />}
                title="No farms yet"
                description="Create your first farm to start building your operational context."
                action={
                  <Link to="/app/farms">
                    <Button>
                      <Plus />
                      Add farm
                    </Button>
                  </Link>
                }
              />
            ) : (
              farms.slice(0, 4).map((farm) => (
                <button
                  key={farm.id}
                  type="button"
                  onClick={() => navigate('/app/farms?farmId=' + encodeURIComponent(farm.id))}
                  aria-label={'Open ' + farm.name}
                  className="flex w-full items-center gap-4 rounded-xl border p-4 text-left transition hover:border-primary/50 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                >
                  <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Sprout className="size-5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">
                      {farm.name}
                    </div>

                    <div className="mt-1 text-xs text-muted-foreground">
                      {farm.location ||
                        'Location not specified'}
                      {farm.area !== null &&
                      farm.area !== undefined
                        ? ` · ${farm.area} ${farm.unit || ''}`
                        : ''}
                    </div>
                  </div>

                  <ChevronRight className="size-4 text-muted-foreground" />
                </button>
              ))
            )}
          </div>
        </section>

        <section className="rounded-2xl border bg-card p-6">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Cloud className="size-5" />
            </div>

            <div>
              <h2 className="font-semibold">
                Intelligence
              </h2>

              <p className="text-sm text-muted-foreground">
                Connected farm context
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-xl border bg-muted/30 p-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />

              <div>
                <div className="text-sm font-medium">
                  Data foundation ready
                </div>

                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  Farms, crops, assets and records can form
                  the operational context used by future
                  KrishiKendram intelligence features.
                </p>
              </div>
            </div>
          </div>

          <Link to="/app/intake">
            <Button
              variant="outline"
              className="mt-4 w-full"
            >
              Open AI Intake
              <ArrowRight />
            </Button>
          </Link>
        </section>
      </div>
    </div>
  )
}

/* =========================================================
   ADMIN DASHBOARD
========================================================= */

function AdminDashboard({
  user,
}: {
  user: AuthUser
}) {
  const [platformStats, setPlatformStats] = useState({
    resources: 0,
    modules: 0,
    capabilities: 0,
    fields: 0,
  })

  useEffect(() => {
    const token = localStorage.getItem('accessToken')

    if (!token) return

    Promise.all([
      platformRegistry.resources(token),
      platformRegistry.modules(token),
      platformRegistry.fields(token),
    ])
      .then(([resources, modules, fields]) => {
        setPlatformStats({
          resources: resources.length,
          modules: modules.length,
          capabilities: resources.reduce(
            (total, resource) => total + (resource.capabilities?.length ?? 0),
            0,
          ),
          fields: fields.length,
        })
      })
      .catch(() => {
        setPlatformStats({ resources: 0, modules: 0, capabilities: 0, fields: 0 })
      })
  }, [])

  const adminCards = [
    {
      label: 'Users',
      description:
        'Manage platform users and account status.',
      icon: <Users />,
      href: '/app/users',
    },
    {
      label: 'Roles',
      description:
        'Define platform role structure.',
      icon: <Shield />,
      href: '/app/roles',
    },
    {
      label: 'Permissions',
      description:
        'Control resource-level authorization.',
      icon: <ShieldCheck />,
      href: '/app/permissions',
    },
    {
      label: 'Resources',
      description:
        'Inspect registered platform resources.',
      icon: <Database />,
      href: '/app/resources',
    },
  ]

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Platform control"
        title="Super Admin"
description={`Welcome, ${user.name}. Manage the KrishiKendram platform from one secure control surface.`}
      />

      <div className="relative overflow-hidden rounded-2xl border bg-card p-6 shadow-sm">
        <div className="pointer-events-none absolute -right-16 -top-16 size-40 rounded-full bg-[radial-gradient(circle,color-mix(in_oklch,var(--ai)_24%,transparent),transparent_68%)] blur-2xl" />
        <div className="relative flex flex-col gap-5 md:flex-row md:items-center">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <ShieldCheck className="size-6" />
          </div>

          <div className="flex-1">
            <div className="font-semibold">
              Platform authorization
            </div>

            <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
              Administrative controls are separated from
              farmer operations. The backend remains the
              authoritative security boundary for every
              protected resource.
            </p>
          </div>

          <div className="rounded-xl border bg-muted/30 px-4 py-3">
            <div className="text-xs text-muted-foreground">
              Current role
            </div>

            <div className="mt-1 text-sm font-semibold">
              {formatEnum(user.role)}
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['Modules', platformStats.modules],
          ['Resources', platformStats.resources],
          ['Capabilities', platformStats.capabilities],
          ['Field contracts', platformStats.fields],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl border bg-card/80 p-4 backdrop-blur-sm">
            <div className="text-xs text-muted-foreground">{label}</div>
            <div className="mt-2 text-2xl font-semibold tracking-tight">{value}</div>
            <div className="mt-1 text-[11px] text-muted-foreground">Registry-backed context</div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {adminCards.map((card) => (
          <Link
            key={card.href}
            to={card.href}
            className="group rounded-2xl border bg-card p-6 transition-all hover:-translate-y-0.5 hover:shadow-md"
          >
            <div className="flex items-start gap-4">
              <div className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary [&_svg]:size-5">
                {card.icon}
              </div>

              <div className="flex-1">
                <div className="font-semibold">
                  {card.label}
                </div>

                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  {card.description}
                </p>
              </div>

              <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-1" />
            </div>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <AdminStatusCard
          icon={<Database />}
          title="Resource registry"
          value="Ready"
        />

        <AdminStatusCard
          icon={<ShieldCheck />}
          title="Authorization"
          value="Centralized"
        />

        <AdminStatusCard
          icon={<Activity />}
          title="Platform status"
          value={formatEnum(user.status)}
        />
      </div>
    </div>
  )
}

function AdminStatusCard({
  icon,
  title,
  value,
}: {
  icon: ReactNode
  title: string
  value: string
}) {
  return (
    <div className="rounded-2xl border bg-card p-5">
      <div className="flex items-center gap-3">
        <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary [&_svg]:size-4">
          {icon}
        </div>

        <div>
          <div className="text-xs text-muted-foreground">
            {title}
          </div>

          <div className="mt-1 text-sm font-semibold">
            {value}
          </div>
        </div>
      </div>
    </div>
  )
}

/* =========================================================
   PAGE COMPONENTS
========================================================= */

function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div>
        {eyebrow && (
          <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-primary">
            {eyebrow}
          </div>
        )}

        <h1 className="text-3xl font-semibold tracking-tight">
          {title}
        </h1>

        {description && (
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            {description}
          </p>
        )}
      </div>

      {action}
    </div>
  )
}

function MetricCard({
  icon,
  label,
  value,
  href,
}: {
  icon: ReactNode
  label: string
  value: string
  href: string
}) {
  return (
    <Link
      to={href}
      className="group rounded-2xl border bg-card p-5 transition-all hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="flex items-center justify-between">
        <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary [&_svg]:size-5">
          {icon}
        </div>

        <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-1" />
      </div>

      <div className="mt-6 text-xs text-muted-foreground">
        {label}
      </div>

      <div className="mt-1 text-3xl font-semibold tracking-tight">
        {value}
      </div>
    </Link>
  )
}

function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="rounded-xl border border-dashed p-8 text-center">
      <div className="mx-auto flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary [&_svg]:size-5">
        {icon}
      </div>

      <h3 className="mt-4 font-medium">
        {title}
      </h3>

      <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
        {description}
      </p>

      {action && (
        <div className="mt-5">
          {action}
        </div>
      )}
    </div>
  )
}

/* =========================================================
   FARMS
========================================================= */



/* =========================================================
   SHARED FORM COMPONENTS
========================================================= */









/* =========================================================
========================================================= */


/* =========================================================
   APP
========================================================= */

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={<Landing />}
        />

        <Route
          path="/login"
          element={<AuthPage mode="login" />}
        />

        <Route
          path="/register"
          element={
            <AuthPage mode="register" />
          }
        />

        <Route
          path="/forgot-password"
          element={<PasswordRecoveryPage />}
        />

        <Route
          path="/reset-password"
          element={<PasswordRecoveryPage />}
        />

        <Route
          path="/app/*"
          element={<SessionGate />}
        />

        <Route
          path="*"
          element={
            <Navigate
              to="/"
              replace
            />
          }
        />
      </Routes>
    </BrowserRouter>
  )
}

export default App
