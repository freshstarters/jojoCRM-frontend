import { useCallback, useEffect, useState } from 'react'
import { Button } from '../components/Button.jsx'
import { Card } from '../components/Card.jsx'
import { FeedbackNotice } from '../components/FeedbackNotice.jsx'
import { RefreshButton } from '../components/RefreshButton.jsx'
import { Subtabs } from '../components/Subtabs.jsx'
import { JojoIcon } from '../components/ai/JojoIcon.jsx'
import { WorkspaceSetupAdvisorModal } from '../components/ai/WorkspaceSetupAdvisorModal.jsx'
import { DashboardLayoutEditorModal } from '../components/dashboard/DashboardLayoutEditorModal.jsx'
import { DashboardWidgetCard } from '../components/dashboard/DashboardWidgetCard.jsx'
import { createCrmRecord, fetchDashboardSummary, updateCrmRecord } from '../service/crmService.js'
import { apiPatch } from '../utils/api.js'
import {
  fetchDashboardLayout,
  resetUserDashboardLayout,
  saveUserDashboardLayout,
  saveWorkspaceDashboardLayout,
} from '../service/layoutService.js'

const PERIOD_TABS = [
  { id: 'this_month', label: 'This Month' },
  { id: 'quarter', label: 'Quarter' },
  { id: 'ytd', label: 'YTD' },
  { id: 'all_time', label: 'All Time' },
]

function getTimeOfDayGreeting(timeZone = 'Africa/Accra') {
  try {
    const hourStr = new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      hour12: false,
      timeZone: timeZone || 'Africa/Accra',
    }).format(new Date())
    const hour = Number(hourStr)
    if (Number.isFinite(hour)) {
      if (hour < 12) return 'Good morning'
      if (hour < 17) return 'Good afternoon'
      return 'Good evening'
    }
  } catch {
    // Fallback to browser local hour when timezone lookup fails
  }
  const localHour = new Date().getHours()
  if (localHour < 12) return 'Good morning'
  if (localHour < 17) return 'Good afternoon'
  return 'Good evening'
}

export function DashboardPane({
  workspace,
  user,
  permissions,
  permissionsRevision = 0,
  onSelectPane,
  onOpenRecord,
  onOpenAuditLog,
  onAuditRecorded,
  onWorkspaceUpdated,
  onSessionExpired,
}) {
  const canManagePacks = Boolean(permissions?.can_manage_packs ?? permissions?.is_owner)
  const [advisorOpen, setAdvisorOpen] = useState(false)
  const [dismissingAdvisor, setDismissingAdvisor] = useState(false)
  const [advisorNotice, setAdvisorNotice] = useState('')
  const showSetupBanner = canManagePacks && !workspace?.setup_advisor_dismissed_at
  const workspaceSlug = workspace?.slug
  const contactLabel = workspace?.contact_label || 'Contact'
  const contactPlural = workspace?.contact_plural_label || 'Contacts'
  const userTimezone = user?.timezone || 'Africa/Accra'
  const firstName = user?.full_name?.trim()
    ? user.full_name.trim().split(/\s+/)[0]
    : (user?.email?.split('@')[0] || 'there')

  const [dashboardData, setDashboardData] = useState(null)
  const [layoutData, setLayoutData] = useState(null)
  const [period, setPeriod] = useState('all_time')
  const [selectedPipelineId, setSelectedPipelineId] = useState('all')
  const [loading, setLoading] = useState(Boolean(workspaceSlug))
  const [error, setError] = useState('')
  const [taskError, setTaskError] = useState('')
  const [layoutError, setLayoutError] = useState('')
  const [savingLayout, setSavingLayout] = useState(false)
  const [editorOpen, setEditorOpen] = useState(false)
  const [dragIndex, setDragIndex] = useState(null)
  const [dragOverIndex, setDragOverIndex] = useState(null)
  const [togglingTaskIds, setTogglingTaskIds] = useState({})
  const [creatingTask, setCreatingTask] = useState(false)
  const [refreshTick, setRefreshTick] = useState(0)

  const loadSummary = useCallback(() => {
    setLoading(true)
    setError('')
    setTaskError('')
    setRefreshTick((prev) => prev + 1)
  }, [])

  useEffect(() => {
    if (!workspaceSlug) return undefined
    let cancelled = false

    fetchDashboardSummary(workspaceSlug, {
      period,
      pipelineId: selectedPipelineId,
      force: refreshTick > 0,
    })
      .then(({ response, data }) => {
        if (cancelled) return
        if (!response.ok) {
          if (response.status === 401) {
            onSessionExpired?.(data?.error || data?.detail)
            return
          }
          setError(data?.error || data?.detail || 'Could not load dashboard summary.')
          return
        }
        setDashboardData(data)
        setError('')
      })
      .catch(() => {
        if (!cancelled) {
          setError('Network error while loading dashboard summary.')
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
  }, [workspaceSlug, period, selectedPipelineId, refreshTick, permissionsRevision, onSessionExpired])

  useEffect(() => {
    if (!workspaceSlug) return undefined
    let cancelled = false

    fetchDashboardLayout(workspaceSlug)
      .then(({ response, data }) => {
        if (cancelled) return
        if (!response.ok) {
          if (response.status === 401) {
            onSessionExpired?.(data?.error || data?.detail)
          }
          return
        }
        setLayoutData(data)
        setLayoutError('')
      })
      .catch(() => {})

    return () => {
      cancelled = true
    }
  }, [workspaceSlug, refreshTick, permissionsRevision, onSessionExpired])

  async function persistWidgetOrder(nextWidgets) {
    if (!workspaceSlug || !Array.isArray(nextWidgets) || !nextWidgets.length) return
    const previous = layoutData
    setLayoutData((prev) =>
      prev ? { ...prev, widgets: nextWidgets, is_customized: true } : prev,
    )
    setSavingLayout(true)
    setLayoutError('')
    try {
      const { response, data } = await saveUserDashboardLayout(workspaceSlug, nextWidgets)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setLayoutData(previous)
        setLayoutError(data?.error || 'Could not save your dashboard widget order.')
        return
      }
      setLayoutData(data)
    } catch {
      setLayoutData(previous)
      setLayoutError('Network error while saving dashboard widget order.')
    } finally {
      setSavingLayout(false)
    }
  }

  function handleMoveWidget(fromIndex, toIndex) {
    const current = layoutData?.widgets || []
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= current.length ||
      toIndex >= current.length
    ) {
      return
    }
    const next = [...current]
    const [moved] = next.splice(fromIndex, 1)
    next.splice(toIndex, 0, moved)
    persistWidgetOrder(next)
  }

  function handleDragStart(event, index) {
    setDragIndex(index)
    if (event?.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move'
      event.dataTransfer.setData('text/plain', String(index))
    }
  }

  function handleDragOver(event, index) {
    event.preventDefault()
    if (dragOverIndex !== index) {
      setDragOverIndex(index)
    }
  }

  function handleDrop(event, dropIndex) {
    event.preventDefault()
    const sourceIndex = dragIndex
    setDragIndex(null)
    setDragOverIndex(null)
    if (sourceIndex !== null && sourceIndex !== dropIndex) {
      handleMoveWidget(sourceIndex, dropIndex)
    }
  }

  function handleDragEnd() {
    setDragIndex(null)
    setDragOverIndex(null)
  }

  async function handleResetUserLayout() {
    if (!workspaceSlug || savingLayout) return
    setSavingLayout(true)
    setLayoutError('')
    try {
      const { response, data } = await resetUserDashboardLayout(workspaceSlug)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setLayoutError(data?.error || 'Could not reset dashboard layout.')
        return
      }
      setLayoutData(data)
    } catch {
      setLayoutError('Network error while resetting dashboard layout.')
    } finally {
      setSavingLayout(false)
    }
  }

  async function handleSaveWorkspaceDefault(widgets) {
    if (!workspaceSlug) return { ok: false, error: 'Workspace unavailable.' }
    setSavingLayout(true)
    try {
      const { response, data } = await saveWorkspaceDashboardLayout(workspaceSlug, widgets)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return { ok: false, error: '' }
        }
        return { ok: false, error: data?.error || 'Could not save workspace default layout.' }
      }
      setLayoutData(data)
      onAuditRecorded?.()
      return { ok: true }
    } catch {
      return { ok: false, error: 'Network error while saving workspace default layout.' }
    } finally {
      setSavingLayout(false)
    }
  }

  async function handleToggleTask(item) {
    if (!workspaceSlug || !item?.id || togglingTaskIds[item.id]) return
    const nextCompleted = !item.is_completed
    setTaskError('')
    setTogglingTaskIds((prev) => ({ ...prev, [item.id]: true }))

    try {
      const { response, data } = await updateCrmRecord(workspaceSlug, 'activity', item.id, {
        is_completed: nextCompleted,
      })
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setTaskError(data?.error || data?.detail || 'Could not update task status.')
        return
      }
      onAuditRecorded?.()
      loadSummary()
    } catch {
      setTaskError('Network error while updating task status.')
    } finally {
      setTogglingTaskIds((prev) => {
        const next = { ...prev }
        delete next[item.id]
        return next
      })
    }
  }

  async function handleQuickCreateTask(payload) {
    if (!workspaceSlug || creatingTask) return false
    setTaskError('')
    setCreatingTask(true)
    try {
      const { response, data } = await createCrmRecord(workspaceSlug, 'activity', payload)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return false
        }
        setTaskError(data?.error || data?.detail || 'Could not create task.')
        return false
      }
      onAuditRecorded?.()
      loadSummary()
      return true
    } catch {
      setTaskError('Network error while creating task.')
      return false
    } finally {
      setCreatingTask(false)
    }
  }

  const readableKeys = dashboardData?.readable_object_keys || []

  const primaryAction = (() => {
    if (readableKeys.includes('deal')) {
      return {
        label: 'Open Pipeline',
        onClick: () => onSelectPane?.('deals', 'kanban'),
      }
    }
    if (readableKeys.includes('visit')) {
      return {
        label: 'Open Visits',
        onClick: () => onSelectPane?.('visits'),
      }
    }
    if (readableKeys.includes('appointment')) {
      return {
        label: 'Open Schedule',
        onClick: () => onSelectPane?.('appointments'),
      }
    }
    if (readableKeys.includes('contact')) {
      return {
        label: `Open ${contactPlural}`,
        onClick: () => onSelectPane?.('contacts'),
      }
    }
    return null
  })()

  async function handleDismissSetupBanner() {
    if (!workspaceSlug || dismissingAdvisor) return
    setDismissingAdvisor(true)
    try {
      const { response, data } = await apiPatch(
        `/api/v1/workspaces/${encodeURIComponent(workspaceSlug)}/`,
        { dismiss_setup_advisor: true },
      )
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        return
      }
      if (data?.workspace) {
        onWorkspaceUpdated?.(data)
      }
    } finally {
      setDismissingAdvisor(false)
    }
  }

  return (
    <section id="pane-dashboard" className="w-full space-y-6 my-4 sm:my-6 px-1 sm:px-2">
      {advisorNotice ? <FeedbackNotice tone="success" message={advisorNotice} /> : null}

      {showSetupBanner ? (
        <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="w-8 h-8 rounded-lg bg-[var(--brand-soft)] flex items-center justify-center shrink-0">
              <JojoIcon className="w-4 h-4 text-[var(--brand-text)]" />
            </div>
            <div className="min-w-0 space-y-0.5">
              <div className="text-sm font-semibold text-main">
                Tailor your workspace with Jojo AI Setup Advisor
              </div>
              <p className="text-xs text-sub">
                Describe how your team operates to review recommended starter business type, catalog tables, and Contact label. Nothing changes until you confirm.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="secondary"
              disabled={dismissingAdvisor}
              onClick={handleDismissSetupBanner}
              className="px-3 py-1.5 text-xs"
            >
              {dismissingAdvisor ? 'Dismissing...' : 'Dismiss'}
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={() => setAdvisorOpen(true)}
              className="px-3 py-1.5 text-xs font-semibold"
            >
              Launch Setup Advisor
            </Button>
          </div>
        </Card>
      ) : null}

      {/* Top Action Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-main tracking-tight">
            {getTimeOfDayGreeting(userTimezone)}, {firstName}
          </h1>
          <p className="text-xs text-sub mt-0.5">
            {workspace?.business_type_label || 'Workspace'} overview ·{' '}
            <span className="num-tabular">{dashboardData?.total_records ?? 0}</span> accessible
            records
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Subtabs
            tabs={PERIOD_TABS}
            activeTab={period}
            onChange={(nextPeriod) => {
              setPeriod(nextPeriod)
              setLoading(true)
            }}
            ariaLabel="Dashboard time period"
          />
          {layoutData?.is_customized ? (
            <Button
              type="button"
              variant="secondary"
              disabled={savingLayout}
              onClick={handleResetUserLayout}
              className="px-3 py-1.5 text-xs"
            >
              Reset Layout
            </Button>
          ) : null}
          {layoutData?.can_edit_workspace_default ? (
            <Button
              type="button"
              variant="secondary"
              onClick={() => setEditorOpen(true)}
              className="px-3 py-1.5 text-xs"
            >
              Edit Default Layout
            </Button>
          ) : null}
          <RefreshButton
            onClick={loadSummary}
            loading={loading}
            label="Refresh dashboard summary"
          />
          {onOpenAuditLog ? (
            <Button
              type="button"
              variant="secondary"
              onClick={onOpenAuditLog}
              className="px-3 py-1.5 text-xs"
            >
              Audit Log
            </Button>
          ) : null}
          {primaryAction ? (
            <Button
              type="button"
              variant="primary"
              onClick={primaryAction.onClick}
              className="px-3 py-1.5 text-xs"
            >
              {primaryAction.label}
            </Button>
          ) : null}
        </div>
      </div>

      {error ? (
        <FeedbackNotice tone="danger" message={error} onDismiss={() => setError('')} />
      ) : null}
      {taskError ? (
        <FeedbackNotice tone="danger" message={taskError} onDismiss={() => setTaskError('')} />
      ) : null}
      {layoutError ? (
        <FeedbackNotice tone="danger" message={layoutError} onDismiss={() => setLayoutError('')} />
      ) : null}

      {loading && !dashboardData ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((slot) => (
            <Card key={slot} className="rounded-xl p-4 h-32 animate-pulse">
              <div className="h-3 w-24 rounded crm-subtle" />
              <div className="h-6 w-32 rounded crm-subtle mt-3" />
            </Card>
          ))}
        </div>
      ) : !dashboardData ? (
        <Card className="p-5">
          <p className="text-xs text-sub">Dashboard metrics unavailable.</p>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {(layoutData?.widgets || []).map((widget, index, arr) => (
              <DashboardWidgetCard
                key={widget.id}
                widget={widget}
                index={index}
                totalCount={arr.length}
                dashboardData={dashboardData}
                workspaceSlug={workspaceSlug}
                contactLabel={contactLabel}
                contactPlural={contactPlural}
                userTimezone={userTimezone}
                selectedPipelineId={selectedPipelineId}
                onPipelineChange={(nextPid) => {
                  setSelectedPipelineId(nextPid)
                  setLoading(true)
                }}
                togglingTaskIds={togglingTaskIds}
                onToggleTask={handleToggleTask}
                onQuickCreateTask={handleQuickCreateTask}
                creatingTask={creatingTask}
                onSelectPane={onSelectPane}
                onOpenRecord={onOpenRecord}
                onSessionExpired={onSessionExpired}
                isDragging={dragIndex === index}
                isDragOver={dragOverIndex === index && dragIndex !== index}
                onDragStart={handleDragStart}
                onDragOver={handleDragOver}
                onDrop={handleDrop}
                onDragEnd={handleDragEnd}
                onMoveWidget={handleMoveWidget}
              />
            ))}
          </div>
        </>
      )}

      {editorOpen && layoutData ? (
        <DashboardLayoutEditorModal
          open={editorOpen}
          onClose={() => setEditorOpen(false)}
          initialWidgets={layoutData.workspace_default_widgets || layoutData.widgets || []}
          widgetCatalog={layoutData.widget_catalog || []}
          saving={savingLayout}
          onSaveWorkspaceDefault={handleSaveWorkspaceDefault}
        />
      ) : null}
      <WorkspaceSetupAdvisorModal
        open={advisorOpen}
        onClose={() => setAdvisorOpen(false)}
        mode="workspace"
        workspaceSlug={workspaceSlug || ''}
        canManagePacks={canManagePacks}
        initialBusinessType={workspace?.business_type || ''}
        initialContactLabel={workspace?.contact_label || 'Contact'}
        onWorkspaceApplied={(execResult) => {
          setAdvisorNotice(execResult?.message || 'Workspace setup recommendations applied.')
          if (execResult?.workspace) {
            onWorkspaceUpdated?.({ workspace: execResult.workspace })
          }
          onAuditRecorded?.()
          loadSummary()
        }}
        onSessionExpired={onSessionExpired}
      />
    </section>
  )
}
