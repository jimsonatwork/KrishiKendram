import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '@/lib/api'
import { useAuthStore } from '@/stores/auth.store'

type OrganizationSummary = {
  id: string
  role: string
  organization: {
    id: string
    name: string
    slug: string
    description: string | null
    type: string
    status: string
    ownerId: string
  }
}

type OrganizationDetail = {
  id: string
  name: string
  slug: string
  description: string | null
  type: string
  status: string
  ownerId: string
  memberships: Array<{
    id: string
    userId: string
    role: string
    status: string
    user: { id: string; memberId: string | null; name: string; role: string }
  }>
}

type Invitation = {
  id: string
  email: string
  role: string
  status: string
  deliveryStatus: string
  expiresAt: string
  createdAt: string
  invitedBy: { id: string; name: string }
}

const memberRoles = ['MANAGER', 'MEMBER', 'VIEWER']

export function OrganizationsPage() {
  const { accessToken, user } = useAuthStore()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const invitationToken = searchParams.get('token') ?? ''

  const [organizations, setOrganizations] = useState<OrganizationSummary[]>([])
  const [organization, setOrganization] = useState<OrganizationDetail | null>(null)
  const [invitations, setInvitations] = useState<Invitation[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [createName, setCreateName] = useState('')
  const [createDescription, setCreateDescription] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState('MEMBER')
  const [inviteLink, setInviteLink] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const currentMembership = useMemo(
    () => organization?.memberships.find((member) => member.userId === user?.id),
    [organization, user?.id],
  )
  const isOwner = organization?.ownerId === user?.id
  const canManage = isOwner || currentMembership?.role === 'ADMIN'

  const refresh = useCallback(async (preferredId?: string) => {
    if (!accessToken) return
    const mine = await api.organizations(accessToken)
    setOrganizations(mine)
    const nextId = preferredId ?? selectedId ?? mine[0]?.organization.id ?? ''
    if (!nextId || !mine.some((item) => item.organization.id === nextId)) {
      setSelectedId('')
      setOrganization(null)
      setInvitations([])
      return
    }
    const [detail, pending] = await Promise.all([
      api.organization(nextId, accessToken),
      api.organizationInvitations(nextId, accessToken).catch(() => [] as Invitation[]),
    ])
    setSelectedId(nextId)
    setOrganization(detail)
    setInvitations(pending)
  }, [accessToken, selectedId])

  useEffect(() => {
    void refresh().catch((cause) => setError(cause instanceof Error ? cause.message : 'Unable to load organizations.'))
  }, [refresh])

  const run = async (action: () => Promise<unknown>, success: string) => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await action()
      setNotice(success)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The organization action failed.')
    } finally {
      setBusy(false)
    }
  }

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!accessToken) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const created = await api.createOrganization({
        name: createName,
        description: createDescription || undefined,
      }, accessToken) as { id: string }
      setCreateName('')
      setCreateDescription('')
      setNotice('Organization created. You are its owner.')
      await refresh(created.id)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to create organization.')
    } finally {
      setBusy(false)
    }
  }

  const handleAccept = async () => {
    if (!accessToken || !invitationToken) return
    await run(async () => {
      await api.acceptOrganizationInvitation(invitationToken, accessToken)
      navigate('/app/organizations', { replace: true })
      await refresh()
    }, 'Invitation accepted. You have joined the organization.')
  }

  const handleInvite = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!accessToken || !organization) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await api.inviteOrganizationMember(organization.id, {
        email: inviteEmail,
        role: inviteRole,
      }, accessToken)
      setInviteLink(result.inviteLink)
      setInviteEmail('')
      setNotice(result.deliveryStatus === 'SENT'
        ? 'Invitation email sent. You can also copy the invitation link.'
        : 'Invitation created. Email delivery is not configured; copy and share the link securely.')
      await refresh(organization.id)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to invite this person.')
    } finally {
      setBusy(false)
    }
  }

  const handleCopyLink = async () => {
    if (!inviteLink) return
    try {
      await navigator.clipboard.writeText(inviteLink)
      setNotice('Invitation link copied.')
    } catch {
      setError('Clipboard access is unavailable. Copy the link from the field below.')
    }
  }

  const handleRoleChange = async (memberUserId: string, role: string) => {
    if (!accessToken || !organization) return
    await run(async () => {
      await api.updateOrganizationMemberRole(organization.id, memberUserId, role, accessToken)
      await refresh(organization.id)
    }, 'Member role updated.')
  }

  const handleRemove = async (memberUserId: string) => {
    if (!accessToken || !organization) return
    await run(async () => {
      await api.removeOrganizationMember(organization.id, memberUserId, accessToken)
      await refresh(organization.id)
    }, 'Member access removed. Membership history was retained.')
  }

  const handleRevoke = async (invitationId: string) => {
    if (!accessToken || !organization) return
    await run(async () => {
      await api.revokeOrganizationInvitation(organization.id, invitationId, accessToken)
      await refresh(organization.id)
    }, 'Invitation revoked.')
  }

  const handleTransfer = async (memberUserId: string) => {
    if (!accessToken || !organization) return
    await run(async () => {
      await api.transferOrganizationOwnership(organization.id, memberUserId, accessToken)
      await refresh(organization.id)
    }, 'Organization ownership transferred. Your role is now administrator.')
  }

  const handleLeave = async () => {
    if (!accessToken || !organization) return
    await run(async () => {
      await api.leaveOrganization(organization.id, accessToken)
      await refresh()
    }, 'You left the organization.')
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-8">
      <header>
        <p className="text-sm font-medium text-primary">Workspace governance</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Organizations</h1>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          Manage teams, invitations and ownership separately from individual farmer and farm records.
          Membership changes are audited and retained as history.
        </p>
      </header>

      {error && <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</div>}
      {notice && <div role="status" className="rounded-xl border border-primary/30 bg-primary/5 px-4 py-3 text-sm">{notice}</div>}

      {invitationToken && (
        <section className="rounded-2xl border bg-card p-5">
          <h2 className="font-semibold">Organization invitation</h2>
          <p className="mt-1 text-sm text-muted-foreground">Accept this invitation using the account whose email address received it.</p>
          <button type="button" disabled={busy} onClick={() => void handleAccept()} className="mt-4 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50">
            {busy ? 'Please wait…' : 'Accept invitation'}
          </button>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="space-y-4">
          <section className="rounded-2xl border bg-card p-4">
            <h2 className="font-semibold">Your organizations</h2>
            <div className="mt-3 space-y-2">
              {organizations.map((item) => (
                <button
                  type="button"
                  key={item.organization.id}
                  onClick={() => void refresh(item.organization.id)}
                  className={'w-full rounded-xl border px-3 py-3 text-left transition ' + (selectedId === item.organization.id ? 'border-primary bg-primary/5' : 'hover:bg-muted/50')}
                >
                  <span className="block truncate text-sm font-medium">{item.organization.name}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">{item.role} · {item.organization.type}</span>
                </button>
              ))}
              {organizations.length === 0 && <p className="text-sm text-muted-foreground">No organization memberships yet.</p>}
            </div>
          </section>

          <section className="rounded-2xl border bg-card p-4">
            <h2 className="font-semibold">Create an organization</h2>
            <form onSubmit={handleCreate} className="mt-3 space-y-3">
              <input required minLength={2} maxLength={100} value={createName} onChange={(event) => setCreateName(event.target.value)} placeholder="Organization name" className="h-10 w-full rounded-lg border bg-background px-3 text-sm" />
              <textarea maxLength={500} value={createDescription} onChange={(event) => setCreateDescription(event.target.value)} placeholder="Short description (optional)" rows={3} className="w-full rounded-lg border bg-background px-3 py-2 text-sm" />
              <button disabled={busy} className="w-full rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50">Create organization</button>
            </form>
          </section>
        </aside>

        <main className="min-w-0 space-y-5">
          {organization ? (
            <>
              <section className="rounded-2xl border bg-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-xl font-semibold">{organization.name}</h2>
                    <p className="mt-1 text-xs text-muted-foreground">{organization.slug} · {organization.type} · {currentMembership?.role}</p>
                    {organization.description && <p className="mt-3 text-sm text-muted-foreground">{organization.description}</p>}
                  </div>
                  {currentMembership?.role !== 'OWNER' && (
                    <button type="button" disabled={busy} onClick={() => void handleLeave()} className="rounded-lg border px-3 py-2 text-sm hover:bg-muted disabled:opacity-50">Leave organization</button>
                  )}
                </div>
              </section>

              <section className="rounded-2xl border bg-card p-5">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-semibold">Members ({organization.memberships.length})</h2>
                  <span className="text-xs text-muted-foreground">Owner-managed roles</span>
                </div>
                <div className="mt-4 divide-y">
                  {organization.memberships.map((member) => (
                    <div key={member.id} className="flex flex-wrap items-center gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{member.user.name}</p>
                        <p className="text-xs text-muted-foreground">{member.user.memberId || member.user.id} · {member.role}</p>
                      </div>
                      {canManage && member.role !== 'OWNER' && (
                        <>
                          <select
                            aria-label={'Role for ' + member.user.name}
                            value={member.role}
                            disabled={busy || (!isOwner && member.role === 'ADMIN')}
                            onChange={(event) => void handleRoleChange(member.userId, event.target.value)}
                            className="h-9 rounded-lg border bg-background px-2 text-xs"
                          >
                            {memberRoles.concat(isOwner ? ['ADMIN'] : []).map((role) => <option key={role} value={role}>{role}</option>)}
                          </select>
                          <button type="button" disabled={busy} onClick={() => void handleRemove(member.userId)} className="rounded-lg border px-3 py-2 text-xs hover:bg-muted disabled:opacity-50">Remove</button>
                          {isOwner && (
                            <button type="button" disabled={busy} onClick={() => void handleTransfer(member.userId)} className="rounded-lg border px-3 py-2 text-xs hover:bg-muted disabled:opacity-50">Make owner</button>
                          )}
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </section>

              {canManage && (
                <>
                  <section className="rounded-2xl border bg-card p-5">
                    <h2 className="font-semibold">Invite a member</h2>
                    <form onSubmit={handleInvite} className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_150px_auto]">
                      <input type="email" required maxLength={254} value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} placeholder="Email address" className="h-10 rounded-lg border bg-background px-3 text-sm" />
                      <select value={inviteRole} onChange={(event) => setInviteRole(event.target.value)} className="h-10 rounded-lg border bg-background px-3 text-sm">
                        <option value="MEMBER">Member</option>
                        <option value="MANAGER">Manager</option>
                        {isOwner && <option value="ADMIN">Administrator</option>}
                        <option value="VIEWER">Viewer</option>
                      </select>
                      <button disabled={busy} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50">Create invite</button>
                    </form>
                    {inviteLink && (
                      <div className="mt-4 space-y-2">
                        <p className="text-xs text-muted-foreground">Share this private, seven-day invitation link with the intended recipient.</p>
                        <div className="flex flex-wrap gap-2">
                          <input readOnly value={inviteLink} className="h-10 min-w-0 flex-1 rounded-lg border bg-muted/30 px-3 text-xs" />
                          <button type="button" onClick={() => void handleCopyLink()} className="rounded-lg border px-3 py-2 text-sm hover:bg-muted">Copy link</button>
                        </div>
                      </div>
                    )}
                  </section>

                  <section className="rounded-2xl border bg-card p-5">
                    <h2 className="font-semibold">Pending invitations ({invitations.length})</h2>
                    <div className="mt-3 divide-y">
                      {invitations.map((invitation) => (
                        <div key={invitation.id} className="flex flex-wrap items-center gap-3 py-3">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">{invitation.email}</p>
                            <p className="text-xs text-muted-foreground">{invitation.role} · {invitation.deliveryStatus} · expires {new Date(invitation.expiresAt).toLocaleDateString()}</p>
                          </div>
                          <button type="button" disabled={busy} onClick={() => void handleRevoke(invitation.id)} className="rounded-lg border px-3 py-2 text-xs hover:bg-muted disabled:opacity-50">Revoke</button>
                        </div>
                      ))}
                      {invitations.length === 0 && <p className="py-3 text-sm text-muted-foreground">No pending invitations.</p>}
                    </div>
                  </section>
                </>
              )}
            </>
          ) : (
            <section className="flex min-h-64 items-center justify-center rounded-2xl border border-dashed bg-card p-8 text-center">
              <div>
                <h2 className="font-semibold">Start an organization workspace</h2>
                <p className="mt-2 max-w-md text-sm text-muted-foreground">Create a team to manage shared membership and responsibilities. Your personal farm ownership remains separate.</p>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  )
}
