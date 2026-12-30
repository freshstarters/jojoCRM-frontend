import { useEffect, useMemo, useState } from 'react'
import { useToast } from '../hooks/useToast.js'
import { canUserManageSalesSettings } from '../service/crmService.js'
import {
  createTicketStatus,
  fetchWorkspaceTicketStatuses,
  getTicketStatusBadgeClass,
  getTicketStatusColor,
  removeTicketStatus,
  reorderTicketStatuses,
  updateTicketStatus,
} from '../service/ticketService.js'
import { CardListSkeleton } from './LoadingSkeleton.jsx'
import { Button } from './Button.jsx'
import { Card } from './Card.jsx'
import { FeedbackNotice } from './FeedbackNotice.jsx'
import { ArrowDownIcon, ArrowUpIcon } from './Icons.jsx'
import { Modal } from './Modal.jsx'
import { RefreshButton } from './RefreshButton.jsx'
import { Select } from './Select.jsx'

const DEFAULT_TONE_OPTIONS = [
  { value: 'neutral', label: 'Slate (Neutral)' },
  { value: 'info', label: 'Blue (Info)' },
  { value: 'indigo', label: 'Indigo' },
  { value: 'violet', label: 'Violet' },
  { value: 'teal', label: 'Teal' },
  { value: 'success', label: 'Emerald (Success)' },
  { value: 'warn', label: 'Amber (Warm)' },
  { value: 'orange', label: 'Orange' },
  { value: 'danger', label: 'Rose (Danger)' },
  { value: 'pink', label: 'Pink' },
]

const STATE_OPTIONS = [
  { value: 'open', label: 'Open (Active)' },
  { value: 'closed', label: 'Closed (Resolved)' },
]

export function SettingsTicketStatusesSection({
  workspace,
  permissions,
  onAuditRecorded,
  onSessionExpired,
}) {
  const workspaceSlug = workspace?.slug
  const { showToast } = useToast()
  const [statusData, setStatusData] = useState(null)
  const [loading, setLoading] = useState(Boolean(workspaceSlug))
  const [loadError, setLoadError] = useState('')
  const [refreshTick, setRefreshTick] = useState(0)

  const [actionError, setActionError] = useState('')

  const [draftOrderIds, setDraftOrderIds] = useState(null)
  const [draggedStatusId, setDraggedStatusId] = useState(null)
  const [savingOrder, setSavingOrder] = useState(false)

  const [newName, setNewName] = useState('')
  const [newTone, setNewTone] = useState('info')
  const [newState, setNewState] = useState('open')
  const [adding, setAdding] = useState(false)

  const [editingId, setEditingId] = useState(null)
  const [editName, setEditName] = useState('')
  const [editTone, setEditTone] = useState('info')
  const [editState, setEditState] = useState('open')
  const [savingEdit, setSavingEdit] = useState(false)

  const [removeTarget, setRemoveTarget] = useState(null)
  const [replacementId, setReplacementId] = useState('')
  const [removing, setRemoving] = useState(false)

  useEffect(() => {
    if (!workspaceSlug) return undefined
    let cancelled = false

    fetchWorkspaceTicketStatuses(workspaceSlug, { force: refreshTick > 0 })
      .then(({ response, data }) => {
        if (cancelled) return
        if (!response.ok) {
          if (response.status === 401) {
            onSessionExpired?.(data?.error || data?.detail)
            return
          }
          setLoadError(data?.error || data?.detail || 'Could not load ticket statuses.')
          return
        }
        setLoadError('')
        setStatusData(data)
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError('Network error while loading ticket statuses.')
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [workspaceSlug, refreshTick, onSessionExpired])

  const canManageSettings = useMemo(() => {
    if (statusData?.permissions?.can_manage_sales_settings !== undefined) {
      return Boolean(statusData.permissions.can_manage_sales_settings)
    }
    return canUserManageSalesSettings(permissions)
  }, [statusData, permissions])

  const serverStatuses = useMemo(() => statusData?.statuses || [], [statusData?.statuses])
  const serverOrderIds = useMemo(
    () => serverStatuses.map((item) => item.id),
    [serverStatuses],
  )

  const orderedStatuses = useMemo(() => {
    if (!draftOrderIds) return serverStatuses
    const byId = new Map(serverStatuses.map((item) => [item.id, item]))
    const ordered = draftOrderIds.map((id) => byId.get(id)).filter(Boolean)
    return ordered.length === serverStatuses.length ? ordered : serverStatuses
  }, [draftOrderIds, serverStatuses])

  const isOrderDirty = useMemo(() => {
    if (!draftOrderIds || draftOrderIds.length !== serverOrderIds.length) return false
    return draftOrderIds.some((id, idx) => id !== serverOrderIds[idx])
  }, [draftOrderIds, serverOrderIds])

  const toneOptions = useMemo(() => {
    const raw = statusData?.tone_choices
    const base =
      Array.isArray(raw) && raw.length > 0
        ? raw.map((choice) => ({
            value: choice.value,
            label:
              DEFAULT_TONE_OPTIONS.find((opt) => opt.value === choice.value)?.label ||
              choice.label,
          }))
        : DEFAULT_TONE_OPTIONS
    return base.map((opt) => ({
      ...opt,
      swatchColor: getTicketStatusColor(opt.value),
    }))
  }, [statusData?.tone_choices])

  const isBusy = savingOrder || adding || savingEdit || removing

  function handleRefresh() {
    setLoadError('')
    setActionError('')
    setDraftOrderIds(null)
    setRefreshTick((prev) => prev + 1)
  }

  function moveInOrder(statusId, delta) {
    const ids = (draftOrderIds || serverOrderIds).slice()
    const index = ids.indexOf(statusId)
    const targetIndex = index + delta
    if (index < 0 || targetIndex < 0 || targetIndex >= ids.length) return
    const [moved] = ids.splice(index, 1)
    ids.splice(targetIndex, 0, moved)
    setDraftOrderIds(ids)
    setActionError('')
  }

  function handleDrop(targetId) {
    if (!draggedStatusId || draggedStatusId === targetId) {
      setDraggedStatusId(null)
      return
    }
    const ids = (draftOrderIds || serverOrderIds).slice()
    const fromIdx = ids.indexOf(draggedStatusId)
    const toIdx = ids.indexOf(targetId)
    if (fromIdx < 0 || toIdx < 0) {
      setDraggedStatusId(null)
      return
    }
    const [moved] = ids.splice(fromIdx, 1)
    ids.splice(toIdx, 0, moved)
    setDraftOrderIds(ids)
    setDraggedStatusId(null)
  }

  async function handleSaveOrder() {
    if (!workspaceSlug || !isOrderDirty) return
    setSavingOrder(true)
    setActionError('')
    try {
      const { response, data } = await reorderTicketStatuses(workspaceSlug, draftOrderIds)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setActionError(data?.error || data?.detail || 'Could not reorder ticket statuses.')
        return
      }
      setStatusData(data)
      setDraftOrderIds(null)
      showToast(data?.message || 'Ticket status order updated.', { tone: 'success' })
      onAuditRecorded?.()
    } catch {
      setActionError('Network error while saving status order.')
    } finally {
      setSavingOrder(false)
    }
  }

  async function handleAddStatus(event) {
    event.preventDefault()
    if (!workspaceSlug || !newName.trim()) return
    setAdding(true)
    setActionError('')
    try {
      const { response, data } = await createTicketStatus(workspaceSlug, {
        name: newName.trim(),
        tone: newTone,
        is_closed: newState === 'closed',
      })
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setActionError(data?.error || data?.detail || 'Could not add ticket status.')
        return
      }
      setStatusData(data)
      setDraftOrderIds(null)
      setNewName('')
      setNewTone('info')
      setNewState('open')
      showToast(data?.message || 'Ticket status added.', { tone: 'success' })
      onAuditRecorded?.()
    } catch {
      setActionError('Network error while adding ticket status.')
    } finally {
      setAdding(false)
    }
  }

  async function handleSaveEdit(statusId) {
    if (!workspaceSlug || !editName.trim()) return
    setSavingEdit(true)
    setActionError('')
    try {
      const { response, data } = await updateTicketStatus(workspaceSlug, statusId, {
        name: editName.trim(),
        tone: editTone,
        is_closed: editState === 'closed',
      })
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setActionError(data?.error || data?.detail || 'Could not update ticket status.')
        return
      }
      setStatusData(data)
      setEditingId(null)
      showToast(data?.message || 'Ticket status updated.', { tone: 'success' })
      onAuditRecorded?.()
    } catch {
      setActionError('Network error while updating ticket status.')
    } finally {
      setSavingEdit(false)
    }
  }

  function openRemoveModal(item) {
    const others = orderedStatuses.filter((s) => s.id !== item.id)
    setRemoveTarget(item)
    setReplacementId(others[0] ? String(others[0].id) : '')
    setActionError('')
  }

  async function handleConfirmRemove() {
    if (!workspaceSlug || !removeTarget) return
    setRemoving(true)
    setActionError('')
    try {
      const { response, data } = await removeTicketStatus(
        workspaceSlug,
        removeTarget.id,
        removeTarget.ticket_count > 0 ? replacementId : null,
      )
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setActionError(data?.error || data?.detail || 'Could not remove ticket status.')
        return
      }
      setStatusData(data)
      setDraftOrderIds(null)
      setRemoveTarget(null)
      setReplacementId('')
      showToast(data?.message || 'Ticket status removed.', { tone: 'success' })
      onAuditRecorded?.()
    } catch {
      setActionError('Network error while removing ticket status.')
    } finally {
      setRemoving(false)
    }
  }

  const replacementOptions = useMemo(() => {
    if (!removeTarget) return []
    return orderedStatuses
      .filter((s) => s.id !== removeTarget.id)
      .map((s) => ({
        value: String(s.id),
        label: `${s.name} (${s.is_closed ? 'Closed' : 'Open'})`,
      }))
  }, [orderedStatuses, removeTarget])

  return (
    <div className="space-y-4">
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b crm-border pb-4">
          <div>
            <h2 className="text-sm font-semibold text-main">Ticket Statuses</h2>
            <p className="text-xs text-sub mt-0.5">
              Customize support ticket status labels, badge colors, and Open vs Closed classification. New tickets start at the first status. Renaming syncs existing tickets; removing a status with tickets requires selecting a replacement status.
            </p>
          </div>
          <RefreshButton
            onClick={handleRefresh}
            loading={loading}
            label="Refresh ticket statuses"
          />
        </div>

        {!canManageSettings && !loading ? (
          <FeedbackNotice
            tone="info"
            message="Read-only view: only the workspace Owner or a role with Theme & layouts or Users & roles access can edit ticket statuses."
          />
        ) : null}

        <FeedbackNotice tone="danger" message={loadError || actionError} />

        {loading && !statusData ? (
          <CardListSkeleton count={3} label="Loading ticket statuses" />
        ) : statusData ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-sub">
                <span className="num-tabular font-semibold text-main">
                  {orderedStatuses.length}
                </span>
                <span>configured statuses</span>
                <span>·</span>
                <span className="num-tabular font-semibold text-main">
                  {statusData.total_tickets ?? 0}
                </span>
                <span>tickets across workspace</span>
              </div>

              {canManageSettings && isOrderDirty ? (
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={savingOrder}
                    onClick={() => setDraftOrderIds(null)}
                    className="px-3 py-1.5 text-xs"
                  >
                    Reset order
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    disabled={savingOrder}
                    onClick={handleSaveOrder}
                    className="px-3 py-1.5 text-xs font-medium"
                  >
                    {savingOrder ? 'Saving...' : 'Save order'}
                  </Button>
                </div>
              ) : null}
            </div>

            <div className="space-y-2">
              {orderedStatuses.map((item, idx) => {
                const isEditing = editingId === item.id
                const canDeleteStatus = orderedStatuses.length > 1
                return (
                  <div
                    key={item.id}
                    draggable={canManageSettings && !isEditing && !isBusy}
                    onDragStart={() => setDraggedStatusId(item.id)}
                    onDragOver={(e) => {
                      if (canManageSettings && !isEditing) e.preventDefault()
                    }}
                    onDrop={() => handleDrop(item.id)}
                    className="p-3 rounded-lg border crm-border crm-subtle space-y-2.5 text-xs"
                  >
                    {isEditing ? (
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                        <div className="sm:col-span-4 space-y-1">
                          <label className="block font-medium text-main">Status name</label>
                          <input
                            type="text"
                            maxLength={100}
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            disabled={savingEdit}
                            className="crm-input w-full px-3 py-1.5"
                          />
                        </div>
                        <div className="sm:col-span-3 space-y-1">
                          <label className="block font-medium text-main">Badge tone</label>
                          <Select
                            ariaLabel="Edit ticket status tone"
                            value={editTone}
                            onChange={setEditTone}
                            options={toneOptions}
                            disabled={savingEdit}
                          />
                        </div>
                        <div className="sm:col-span-3 space-y-1">
                          <label className="block font-medium text-main">Queue state</label>
                          <Select
                            ariaLabel="Edit ticket status state"
                            value={editState}
                            onChange={setEditState}
                            options={STATE_OPTIONS}
                            disabled={savingEdit}
                          />
                        </div>
                        <div className="sm:col-span-2 flex items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            variant="secondary"
                            disabled={savingEdit}
                            onClick={() => setEditingId(null)}
                            className="px-2.5 py-1.5 text-xs"
                          >
                            Cancel
                          </Button>
                          <Button
                            type="button"
                            variant="primary"
                            disabled={savingEdit || !editName.trim()}
                            onClick={() => handleSaveEdit(item.id)}
                            className="px-2.5 py-1.5 text-xs"
                          >
                            {savingEdit ? 'Saving...' : 'Save'}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                          <span className="text-[11px] font-semibold text-sub num-tabular w-5">
                            {idx + 1}.
                          </span>
                          <span className={getTicketStatusBadgeClass(item.tone, item.name)}>
                            {item.name}
                          </span>
                          <span className="badge badge-neutral">
                            {item.is_closed ? 'Closed' : 'Open'}
                          </span>
                          {idx === 0 ? (
                            <span className="badge badge-info">Default start</span>
                          ) : null}
                          <span className="text-sub num-tabular">
                            {item.ticket_count ?? 0}{' '}
                            {item.ticket_count === 1 ? 'ticket' : 'tickets'}
                          </span>
                        </div>

                        {canManageSettings ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Button
                              type="button"
                              variant="secondary"
                              disabled={isBusy || idx === 0}
                              onClick={() => moveInOrder(item.id, -1)}
                              className="px-2 py-1 text-xs inline-flex items-center justify-center"
                              aria-label={`Move ${item.name} up`}
                            >
                              <ArrowUpIcon />
                            </Button>
                            <Button
                              type="button"
                              variant="secondary"
                              disabled={isBusy || idx === orderedStatuses.length - 1}
                              onClick={() => moveInOrder(item.id, 1)}
                              className="px-2 py-1 text-xs inline-flex items-center justify-center"
                              aria-label={`Move ${item.name} down`}
                            >
                              <ArrowDownIcon />
                            </Button>
                            <Button
                              type="button"
                              variant="secondary"
                              disabled={isBusy}
                              onClick={() => {
                                setEditingId(item.id)
                                setEditName(item.name)
                                setEditTone(item.tone || 'info')
                                setEditState(item.is_closed ? 'closed' : 'open')
                              }}
                              className="px-2.5 py-1 text-xs"
                            >
                              Edit
                            </Button>
                            <Button
                              type="button"
                              variant="secondary"
                              disabled={isBusy || !canDeleteStatus}
                              onClick={() => openRemoveModal(item)}
                              className="px-2.5 py-1 text-xs text-rose-600"
                            >
                              Remove
                            </Button>
                          </div>
                        ) : null}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            {canManageSettings ? (
              <form
                onSubmit={handleAddStatus}
                className="pt-3 border-t crm-border grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end text-xs"
              >
                <div className="sm:col-span-4 space-y-1">
                  <label htmlFor="newTicketStatusName" className="block font-medium text-main">
                    Add ticket status
                  </label>
                  <input
                    id="newTicketStatusName"
                    type="text"
                    maxLength={100}
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Triage or Escalated"
                    disabled={isBusy}
                    className="crm-input w-full px-3 py-2"
                  />
                </div>
                <div className="sm:col-span-3 space-y-1">
                  <label htmlFor="newTicketStatusTone" className="block font-medium text-main">
                    Tone
                  </label>
                  <Select
                    id="newTicketStatusTone"
                    ariaLabel="New ticket status tone"
                    value={newTone}
                    onChange={setNewTone}
                    options={toneOptions}
                    disabled={isBusy}
                  />
                </div>
                <div className="sm:col-span-3 space-y-1">
                  <label htmlFor="newTicketStatusState" className="block font-medium text-main">
                    Queue state
                  </label>
                  <Select
                    id="newTicketStatusState"
                    ariaLabel="New ticket status state"
                    value={newState}
                    onChange={setNewState}
                    options={STATE_OPTIONS}
                    disabled={isBusy}
                  />
                </div>
                <div className="sm:col-span-2 flex justify-end">
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={isBusy || !newName.trim()}
                    className="w-full sm:w-auto px-4 py-2 text-xs font-medium"
                  >
                    {adding ? 'Adding...' : 'Add status'}
                  </Button>
                </div>
              </form>
            ) : null}
          </>
        ) : null}
      </Card>

      <Modal
        open={Boolean(removeTarget)}
        title={removeTarget ? `Remove "${removeTarget.name}"?` : 'Remove status'}
        subtitle={
          removeTarget?.ticket_count > 0
            ? 'Reassign existing tickets to another status before removing this status'
            : 'Remove this unused status from the workspace'
        }
        onClose={() => {
          if (!removing) setRemoveTarget(null)
        }}
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              disabled={removing}
              onClick={() => setRemoveTarget(null)}
              className="px-3 py-1.5 text-xs"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={
                removing ||
                (removeTarget?.ticket_count > 0 && !replacementId)
              }
              onClick={handleConfirmRemove}
              className="px-3 py-1.5 text-xs font-semibold"
            >
              {removing
                ? 'Removing...'
                : removeTarget?.ticket_count > 0
                  ? 'Reassign & remove'
                  : 'Remove status'}
            </Button>
          </>
        }
      >
        {removeTarget ? (
          <div className="space-y-3 text-xs">
            <FeedbackNotice tone="danger" message={actionError} />
            {removeTarget.ticket_count > 0 ? (
              <>
                <p className="text-sub leading-relaxed">
                  <span className="font-semibold text-main">{removeTarget.name}</span>{' '}
                  is currently assigned to{' '}
                  <span className="font-semibold text-main num-tabular">
                    {removeTarget.ticket_count}{' '}
                    {removeTarget.ticket_count === 1 ? 'ticket' : 'tickets'}
                  </span>
                  . Choose a replacement status before removing it:
                </p>
                <div className="space-y-1">
                  <label
                    htmlFor="replacementTicketStatusSelect"
                    className="block font-medium text-main"
                  >
                    Replacement status
                  </label>
                  <Select
                    id="replacementTicketStatusSelect"
                    ariaLabel="Replacement ticket status"
                    value={replacementId}
                    onChange={setReplacementId}
                    options={replacementOptions}
                    disabled={removing}
                  />
                </div>
              </>
            ) : (
              <p className="text-sub leading-relaxed">
                No tickets currently hold{' '}
                <span className="font-semibold text-main">{removeTarget.name}</span>.
                Removing it updates ticket status choices immediately.
              </p>
            )}
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
