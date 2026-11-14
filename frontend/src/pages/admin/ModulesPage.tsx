import { useEffect, useMemo, useState } from 'react'
import { Boxes, CheckCircle2, CircleOff, History, Network, RefreshCw, ShieldAlert } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { platformRegistry } from '@/lib/platform/registry'
import type { ModuleDefinition, ModuleLifecycleStatus, ResourceDefinition } from '@/lib/platform/contracts'
import { useAuthStore } from '@/stores/auth.store'
import { MarketplaceGovernancePanel } from './MarketplaceGovernancePanel'

type LifecycleHistoryItem = {
  id: string
  actorId: string | null
  description: string | null
  metadata: Record<string, unknown>
  createdAt: string
}

function lifecycleLabel(value: string) {
  return value.charAt(0) + value.slice(1).toLowerCase()
}

export function ModulesPage() {
  const token = useAuthStore((state) => state.accessToken)
  const role = useAuthStore((state) => state.user?.role ?? '')
  const isSuperAdmin = role === 'SUPER_ADMIN'
  const [modules, setModules] = useState<ModuleDefinition[]>([])
  const [resources, setResources] = useState<ResourceDefinition[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [statuses, setStatuses] = useState<Record<string, ModuleLifecycleStatus>>({})
  const [history, setHistory] = useState<LifecycleHistoryItem[]>([])
  const [refreshNonce, setRefreshNonce] = useState(0)

  const refresh = () => setRefreshNonce((value) => value + 1)

  useEffect(() => {
    if (!token) return
    setLoading(true)
    setError(null)
    platformRegistry.superControlModules(token)
      .then((data) => {
        setModules(data.modules)
        setResources(data.resources)
        setStatuses(Object.fromEntries(data.statuses.filter(Boolean).map((status) => [status.moduleId, status])))
        setSelected((current) => current && data.modules.some((module) => module.id === current)
          ? current
          : data.modules[0]?.id ?? null)
      })
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'Unable to load module contracts.'))
      .finally(() => setLoading(false))
  }, [token, refreshNonce])

  useEffect(() => {
    if (!token || !selected) {
      setHistory([])
      return
    }
    platformRegistry.moduleLifecycleHistory(token, selected)
      .then(setHistory)
      .catch(() => setHistory([]))
  }, [token, selected, refreshNonce])

  const selectedModule = modules.find((module) => module.id === selected) ?? null
  const selectedStatus = selected ? statuses[selected] : undefined
  const moduleResources = useMemo(
    () => resources.filter((resource) => resource.module === selected),
    [resources, selected],
  )

  const changeLifecycle = async (next: ModuleDefinition['lifecycle']) => {
    if (!token || !selectedModule || saving) return
    if (reason.trim().length < 8) {
      setError('Enter a meaningful reason (at least 8 characters) before changing module state.')
      return
    }
    if (next !== 'ACTIVE' && !window.confirm(
      next === 'DISABLED'
        ? 'Disable this module? Existing records remain available for authorized read and history access.'
        : 'Deprecate this module? Existing records and history will be preserved.',
    )) return

    setSaving(true)
    setError(null)
    setMessage(null)
    try {
      const result = await platformRegistry.updateModuleLifecycle(token, selectedModule.id, next, reason.trim())
      setReason('')
      setMessage(`${selectedModule.name} changed to ${lifecycleLabel(result.lifecycle)} - version ${result.version}. Change recorded in audit history.`)
      refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Module lifecycle change failed.')
    } finally {
      setSaving(false)
    }
  }

  const rollbackLifecycle = async (targetVersion: number) => {
    if (!token || !selectedModule || saving) return
    if (reason.trim().length < 8) {
      setError('Enter a meaningful rollback reason (at least 8 characters).')
      return
    }
    if (!window.confirm('Restore the state immediately before this recorded change? The rollback itself will create a new version and audit event.')) return
    setSaving(true)
    setError(null)
    setMessage(null)
    try {
      const result = await platformRegistry.rollbackModuleLifecycle(token, selectedModule.id, targetVersion, reason.trim())
      setReason('')
      setMessage(`${selectedModule.name} restored to ${lifecycleLabel(result.lifecycle)} - new version ${result.version}. Rollback recorded in audit history.`)
      refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Module lifecycle rollback failed.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Platform control</div>
        <div className="flex items-center justify-between gap-3">
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Modules</h1>
          <Button type="button" variant="outline" size="sm" onClick={refresh} disabled={loading || saving} title="Refresh modules">
            <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          Canonical module lifecycle and dependency control. Admin can activate or disable modules; deprecation is reserved for Super Admin and God Mode.
        </p>
      </div>

      <MarketplaceGovernancePanel />

      {error && <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{error}</div>}
      {message && <div role="status" className="rounded-xl border bg-muted/30 p-4 text-sm">{message}</div>}

      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        <section className="rounded-2xl border bg-card p-4">
          <div className="mb-4 flex items-center gap-2"><Boxes className="size-4 text-primary" /><h2 className="font-semibold">Registered modules</h2></div>
          <div className="space-y-1">
            {modules.map((module) => (
              <Button key={module.id} variant={selected === module.id ? 'secondary' : 'ghost'} className="w-full justify-start" onClick={() => { setSelected(module.id); setMessage(null); setError(null) }}>
                <Boxes className="size-4" />{module.name}
                <span className="ml-auto text-[10px] text-muted-foreground">{module.lifecycle}</span>
              </Button>
            ))}
            {!loading && modules.length === 0 && <div className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">No registered modules.</div>}
          </div>
        </section>

        <section className="space-y-6">
          {!selectedModule ? (
            <div className="flex min-h-80 items-center justify-center rounded-2xl border bg-card text-sm text-muted-foreground">
              {loading ? 'Loading module contracts?' : 'Select a module.'}
            </div>
          ) : (
            <>
              <div className="rounded-2xl border bg-card p-6">
                <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                  <div>
                    <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Module ID</div>
                    <h2 className="mt-1 text-2xl font-semibold">{selectedModule.name}</h2>
                    <p className="mt-1 font-mono text-xs text-muted-foreground">{selectedModule.id}</p>
                  </div>
                  <div className="flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm">
                    {selectedStatus?.operational ? <CheckCircle2 className="size-4" /> : <CircleOff className="size-4" />}
                    {selectedStatus?.operational ? 'Operational' : 'Blocked'} ? {lifecycleLabel(selectedModule.lifecycle)}
                  </div>
                </div>
              </div>

              {selectedStatus && !selectedStatus.operational && (
                <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-5 text-sm">
                  <div className="font-semibold text-destructive">Dependency gate</div>
                  <div className="mt-1 text-muted-foreground">This module is not operational because required dependencies are unavailable.</div>
                  <div className="mt-3 flex flex-wrap gap-2">{selectedStatus.unavailableDependencies.map((dependency) => <span key={dependency} className="rounded-full border px-2 py-1 font-mono text-xs">{dependency}</span>)}</div>
                </div>
              )}

              <div className="rounded-2xl border bg-card p-5">
                <div className="flex items-center gap-2"><ShieldAlert className="size-4 text-primary" /><h3 className="font-semibold">Lifecycle controls</h3></div>
                <p className="mt-1 text-sm text-muted-foreground">Disabling blocks new mutations. Authorized reads, activity and history remain available. No records are deleted.</p>
                <label className="mt-4 block text-xs font-medium" htmlFor="module-lifecycle-reason">Reason for change</label>
                <textarea id="module-lifecycle-reason" className="mt-1 min-h-20 w-full rounded-lg border bg-background p-3 text-sm" maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Explain the operational reason (8?500 characters)." />
                <div className="mt-3 flex flex-wrap gap-2">
                  {selectedModule.lifecycle !== 'ACTIVE' && <Button size="sm" disabled={saving} onClick={() => void changeLifecycle('ACTIVE')}>{saving ? 'Saving?' : 'Activate module'}</Button>}
                  {selectedModule.lifecycle !== 'DISABLED' && <Button size="sm" variant="outline" disabled={saving || selectedModule.id === 'platform'} onClick={() => void changeLifecycle('DISABLED')}>Disable module</Button>}
                  {isSuperAdmin && selectedModule.lifecycle === 'ACTIVE' && <Button size="sm" variant="outline" disabled={saving || selectedModule.id === 'platform'} onClick={() => void changeLifecycle('DEPRECATED')}>Deprecate module</Button>}
                </div>
                {selectedModule.id === 'platform' && <p className="mt-2 text-xs text-muted-foreground">The platform root is protected and cannot be disabled or deprecated.</p>}
                {!isSuperAdmin && <p className="mt-2 text-xs text-muted-foreground">Admin can activate or disable. Deprecation remains a Super Admin/God Mode action.</p>}
              </div>

              <div className="grid gap-6 xl:grid-cols-2">
                <div className="rounded-2xl border bg-card p-6">
                  <div className="mb-4 flex items-center gap-2"><Network className="size-4 text-primary" /><h3 className="font-semibold">Dependencies</h3></div>
                  {selectedModule.dependencies?.length ? (
                    <div className="space-y-2">{selectedModule.dependencies.map((dependency) => (
                      <div key={dependency} className="rounded-xl border p-3 font-mono text-sm">{dependency}</div>
                    ))}</div>
                  ) : <p className="text-sm text-muted-foreground">No declared dependencies.</p>}
                </div>

                <div className="rounded-2xl border bg-card p-6">
                  <h3 className="font-semibold">Registered resources</h3>
                  <p className="mt-1 text-sm text-muted-foreground">Resources currently attached to this module.</p>
                  <div className="mt-4 space-y-2">
                    {moduleResources.map((resource) => <div key={resource.name} className="rounded-xl border px-3 py-2 text-sm">{resource.name}</div>)}
                    {moduleResources.length === 0 && <p className="text-sm text-muted-foreground">No resources registered.</p>}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border bg-card p-5">
                <div className="mb-3 flex items-center gap-2"><History className="size-4 text-primary" /><h3 className="font-semibold">Lifecycle history</h3></div>
                <div className="space-y-2">
                  {history.map((event) => <div key={event.id} className="rounded-lg border p-3"><div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0 flex-1"><div className="text-sm">{event.description ?? 'Module lifecycle updated'}</div><div className="mt-1 text-xs text-muted-foreground">{new Date(event.createdAt).toLocaleString()} ? Actor {event.actorId ?? 'system'} ? Version {String(event.metadata.version ?? '?')}</div><div className="mt-1 text-xs text-muted-foreground">Reason: {String(event.metadata.reason ?? 'Not recorded')}</div></div><Button size="sm" variant="outline" disabled={saving || (role === 'ADMIN' && event.metadata.from === 'DEPRECATED')} onClick={() => void rollbackLifecycle(Number(event.metadata.version))}>Rollback before v{String(event.metadata.version ?? '?')}</Button></div></div>)}
                  {!history.length && <p className="text-sm text-muted-foreground">No lifecycle changes recorded yet.</p>}
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
