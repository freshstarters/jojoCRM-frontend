import { useEffect, useMemo, useState } from 'react'
import {
  fetchDashboardLayout,
  fetchRecordLayout,
  resetRecordLayout,
  saveRecordLayout,
  saveWorkspaceDashboardLayout,
} from '../service/layoutService.js'
import { OBJECT_LABELS } from '../utils/catalog.js'
import { CardListSkeleton } from './LoadingSkeleton.jsx'
import { Button } from './Button.jsx'
import { Card } from './Card.jsx'
import { FeedbackNotice } from './FeedbackNotice.jsx'
import { Select } from './Select.jsx'
import { RecordLayoutEditorModal } from './crm/RecordLayoutEditorModal.jsx'
import { DashboardLayoutEditorModal } from './dashboard/DashboardLayoutEditorModal.jsx'

export function SettingsLayoutsSection({
  workspace,
  permissions,
  onAuditRecorded,
  onSessionExpired,
}) {
  const workspaceSlug = workspace?.slug
  const canEditLayouts = Boolean(
    permissions?.is_owner || permissions?.switches?.theme_and_layouts,
  )

  const objectOptions = useMemo(() => {
    const enabled = Array.isArray(workspace?.enabled_object_keys)
      ? workspace.enabled_object_keys
      : ['account', 'contact', 'lead', 'deal']
    const base = enabled
      .filter((k) => Boolean(OBJECT_LABELS[k]))
      .map((k) => ({
        value: k,
        label: k === 'contact' ? workspace?.contact_label || 'Contact' : OBJECT_LABELS[k].label,
      }))
    return base.length ? base : [{ value: 'account', label: 'Account' }]
  }, [workspace])

  const [selectedObjectKey, setSelectedObjectKey] = useState(
    () => objectOptions[0]?.value || 'account',
  )
  const [dashLayout, setDashLayout] = useState(null)
  const [recLayout, setRecLayout] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const [dashModalOpen, setDashModalOpen] = useState(false)
  const [recModalOpen, setRecModalOpen] = useState(false)

  useEffect(() => {
    if (!workspaceSlug) return undefined
    let cancelled = false
    Promise.all([
      fetchDashboardLayout(workspaceSlug),
      fetchRecordLayout(workspaceSlug, selectedObjectKey),
    ])
      .then(([dashRes, recRes]) => {
        if (cancelled) return
        if (dashRes.response.status === 401 || recRes.response.status === 401) {
          onSessionExpired?.()
          return
        }
        if (!dashRes.response.ok) {
          setError(dashRes.data?.error || 'Could not load dashboard layout.')
        } else {
          setError('')
          setDashLayout(dashRes.data)
        }
        if (!recRes.response.ok) {
          setError(recRes.data?.error || 'Could not load record layout.')
        } else {
          setRecLayout(recRes.data)
        }
      })
      .catch(() => {
        if (!cancelled) setError('Network error while loading workspace layouts.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [workspaceSlug, selectedObjectKey, onSessionExpired])

  async function handleSaveDashboardDefault(widgets) {
    setSaving(true)
    setNotice('')
    try {
      const { response, data } = await saveWorkspaceDashboardLayout(workspaceSlug, widgets)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error)
          return { ok: false, error: '' }
        }
        return { ok: false, error: data?.error || 'Could not save workspace default layout.' }
      }
      setDashLayout(data)
      setNotice('Workspace default dashboard layout updated.')
      onAuditRecorded?.()
      return { ok: true }
    } catch {
      return { ok: false, error: 'Network error while saving dashboard layout.' }
    } finally {
      setSaving(false)
    }
  }

  async function handleSaveRecordLayout(sections) {
    setSaving(true)
    setNotice('')
    try {
      const { response, data } = await saveRecordLayout(workspaceSlug, selectedObjectKey, sections)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error)
          return { ok: false, error: '' }
        }
        return { ok: false, error: data?.error || 'Could not save record layout.' }
      }
      setRecLayout(data)
      setNotice(`Saved ${selectedObjectKey} record layout.`)
      onAuditRecorded?.()
      return { ok: true }
    } catch {
      return { ok: false, error: 'Network error while saving record layout.' }
    } finally {
      setSaving(false)
    }
  }

  async function handleResetRecordLayout() {
    setSaving(true)
    setNotice('')
    try {
      const { response, data } = await resetRecordLayout(workspaceSlug, selectedObjectKey)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error)
          return { ok: false, error: '' }
        }
        return { ok: false, error: data?.error || 'Could not reset record layout.' }
      }
      setRecLayout(data)
      setNotice(`Reset ${selectedObjectKey} record layout to default.`)
      onAuditRecorded?.()
      return { ok: true }
    } catch {
      return { ok: false, error: 'Network error while resetting record layout.' }
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <FeedbackNotice tone="danger" message={error} onDismiss={() => setError('')} />
      <FeedbackNotice tone="success" message={notice} onDismiss={() => setNotice('')} />

      {!canEditLayouts ? (
        <FeedbackNotice
          tone="info"
          message="Read-only preview: only the workspace owner or a role with Theme & layouts access can modify workspace default layouts."
        />
      ) : null}

      <Card className="rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-main">Workspace Default Dashboard</h2>
            <p className="text-xs text-sub mt-0.5">
              Define the baseline widget grid shown to members who have not customized their own dashboard.
            </p>
          </div>
          {canEditLayouts && dashLayout ? (
            <Button
              type="button"
              variant="primary"
              onClick={() => setDashModalOpen(true)}
              className="px-3 py-1.5 text-xs"
            >
              Configure Widgets
            </Button>
          ) : null}
        </div>

        {loading && !dashLayout ? (
          <CardListSkeleton count={3} label="Loading dashboard layout" />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {(dashLayout?.workspace_default_widgets || []).map((w) => (
              <div
                key={w.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl crm-subtle border crm-border text-xs"
              >
                <span className="font-medium text-main truncate">{w.title}</span>
                <span className="badge badge-neutral text-[10px] shrink-0">
                  {w.type} · {w.span}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-main">Record Page Sections &amp; Fields</h2>
            <p className="text-xs text-sub mt-0.5">
              Reorder sections and fields on record inspector drawers across your workspace.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-44">
              <Select
                id="settings-layout-object-select"
                ariaLabel="Select object for record layout"
                value={selectedObjectKey}
                onChange={setSelectedObjectKey}
                options={objectOptions}
              />
            </div>
            {canEditLayouts && recLayout ? (
              <Button
                type="button"
                variant="primary"
                onClick={() => setRecModalOpen(true)}
                className="px-3 py-1.5 text-xs"
              >
                Edit Record Layout
              </Button>
            ) : null}
          </div>
        </div>

        {loading && !recLayout ? (
          <CardListSkeleton count={3} label="Loading record layout" />
        ) : (
          <div className="space-y-3">
            {(recLayout?.sections || []).map((sec) => (
              <div key={sec.id} className="rounded-xl crm-subtle border crm-border p-3 space-y-2">
                <div className="text-xs font-semibold text-main">{sec.title}</div>
                <div className="flex flex-wrap gap-1.5">
                  {(sec.fields || []).map((f) => (
                    <span key={f.key} className="badge badge-neutral text-[11px]">
                      {f.label}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {dashModalOpen && dashLayout ? (
        <DashboardLayoutEditorModal
          open={dashModalOpen}
          onClose={() => setDashModalOpen(false)}
          initialWidgets={dashLayout.workspace_default_widgets || []}
          widgetCatalog={dashLayout.widget_catalog || []}
          saving={saving}
          onSaveWorkspaceDefault={handleSaveDashboardDefault}
        />
      ) : null}

      {recModalOpen && recLayout ? (
        <RecordLayoutEditorModal
          open={recModalOpen}
          onClose={() => setRecModalOpen(false)}
          objectLabel={
            objectOptions.find((o) => o.value === selectedObjectKey)?.label || selectedObjectKey
          }
          initialSections={recLayout.sections || []}
          isCustomized={Boolean(recLayout.is_customized)}
          saving={saving}
          onSave={handleSaveRecordLayout}
          onReset={handleResetRecordLayout}
        />
      ) : null}
    </div>
  )
}
