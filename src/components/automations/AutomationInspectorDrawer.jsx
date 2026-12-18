import { useEffect, useState } from 'react'
import {
  getExecutionStatusBadge,
  getTriggerLabel,
  getVisibilityLabel,
} from '../../service/automationService.js'
import { Button } from '../Button.jsx'
import { Drawer } from '../Drawer.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { Select } from '../Select.jsx'
import { Switch } from '../Switch.jsx'
import { WorkspaceLogoMark } from '../WorkspaceLogoMark.jsx'

export function AutomationInspectorDrawer({
  open,
  rule,
  workspaceName = '',
  executions = [],
  loadingExecutions = false,
  canManage = false,
  roles = [],
  onClose,
  onSaveQuick,
  onEditFull,
  onRunOnce,
  onDelete,
  running = false,
  saving = false,
}) {
  const [name, setName] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [visibility, setVisibility] = useState('workspace')
  const [sharedRoleId, setSharedRoleId] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!rule) return undefined
    let cancelled = false
    Promise.resolve().then(() => {
      if (cancelled) return
      setName(rule.name || '')
      setIsActive(Boolean(rule.is_active))
      setVisibility(rule.visibility || 'workspace')
      setSharedRoleId(rule.shared_role_id ? String(rule.shared_role_id) : '')
      setError('')
    })
    return () => {
      cancelled = true
    }
  }, [rule])

  if (!rule) return null

  const lastBadge = getExecutionStatusBadge(rule.last_run_status)

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={rule.name}
      subtitle={`${getTriggerLabel(rule.trigger_type)}${
        rule.trigger_object_key ? ` • ${rule.trigger_object_key}` : ''
      }`}
      headerLeading={
        <div className="flex items-center gap-2">
          <WorkspaceLogoMark workspaceName={workspaceName || 'W'} size="sm" />
          <span className="text-xs font-medium text-sub num-tabular">AUTO-{rule.id}</span>
          <span className="badge badge-neutral">{getVisibilityLabel(rule)}</span>
          <span className={`badge ${lastBadge.cls}`}>{lastBadge.label}</span>
        </div>
      }
      footer={
        <>
          <div>
            {canManage ? (
              <Button
                type="button"
                variant="secondary"
                className="px-3 py-1.5 text-xs text-rose-600"
                onClick={() => onDelete?.(rule)}
              >
                Delete
              </Button>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            {canManage ? (
              <Button
                type="button"
                variant="primary"
                disabled={saving}
                className="px-3 py-1.5 text-xs"
                onClick={() =>
                  onSaveQuick?.(
                    rule.id,
                    {
                      name: name.trim(),
                      is_active: isActive,
                      visibility,
                      shared_role_id:
                        visibility === 'role' && sharedRoleId ? Number(sharedRoleId) : null,
                    },
                    setError
                  )
                }
              >
                {saving ? 'Saving...' : 'Save rule'}
              </Button>
            ) : null}
            <Button type="button" variant="secondary" onClick={onClose} className="px-3 py-1.5 text-xs">
              Close
            </Button>
          </div>
        </>
      }
    >
      <div className="space-y-5">
        {error ? <FeedbackNotice message={error} tone="danger" /> : null}

        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-medium text-body mb-1">Name</label>
            <input
              className="crm-input w-full px-3 py-2"
              disabled={!canManage}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="flex items-center justify-between gap-3">
            <Switch
              checked={isActive}
              disabled={!canManage}
              onChange={setIsActive}
              label={isActive ? 'Switched on' : 'Switched off'}
            />
            <span className="text-[11px] text-sub">
              Runs as: <strong className="text-main">{rule.run_as_role_name || 'Owner'}</strong>
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block font-medium text-body mb-1">Sharing</label>
              <Select
                value={visibility}
                disabled={!canManage}
                options={[
                  { value: 'workspace', label: 'Whole workspace' },
                  { value: 'role', label: 'Specific role' },
                  { value: 'owner', label: 'Owner only' },
                ]}
                onChange={setVisibility}
              />
            </div>
            {visibility === 'role' ? (
              <div>
                <label className="block font-medium text-body mb-1">Shared role</label>
                <Select
                  value={sharedRoleId}
                  disabled={!canManage}
                  options={roles.map((r) => ({ value: String(r.id), label: r.name }))}
                  onChange={setSharedRoleId}
                />
              </div>
            ) : null}
          </div>
        </div>

        {canManage ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="primary"
              disabled={running || !rule.is_active}
              className="px-3 py-1.5 text-xs"
              onClick={() => onRunOnce?.(rule)}
            >
              {running ? 'Running...' : 'Run once'}
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="px-3 py-1.5 text-xs"
              onClick={() => onEditFull?.(rule)}
            >
              Edit trigger & branches
            </Button>
          </div>
        ) : null}

        <div className="crm-subtle p-3 rounded-xl space-y-1.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-main">Branches</span>
            <span className="text-[11px] text-sub num-tabular">
              {(rule.conditions || []).length} condition(s)
            </span>
          </div>
          <p className="text-[11px] text-body">
            If branch: {(rule.if_actions || []).length} action(s) • Else branch:{' '}
            {(rule.else_actions || []).length} action(s)
          </p>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-sub">
              Execution & Refusal History
            </h4>
            <span className="text-[11px] text-sub num-tabular">{executions.length} shown</span>
          </div>

          {loadingExecutions ? (
            <p className="text-xs text-sub">Loading execution history...</p>
          ) : executions.length === 0 ? (
            <p className="text-xs text-sub">No executions recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {executions.map((ex) => {
                const badge = getExecutionStatusBadge(ex.status)
                return (
                  <div key={ex.id} className="crm-subtle p-3 rounded-xl space-y-1.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className={`badge ${badge.cls}`}>{badge.label}</span>
                        <span className="badge badge-info uppercase">{ex.matched_branch}</span>
                        <span className="text-[11px] text-sub num-tabular">{ex.duration_ms}ms</span>
                      </div>
                      <span className="text-[11px] text-sub">
                        {ex.triggered_at ? new Date(ex.triggered_at).toLocaleString() : ''}
                      </span>
                    </div>
                    {ex.trigger_record_label ? (
                      <p className="text-[11px] font-medium text-main">
                        Record: {ex.trigger_record_label}
                      </p>
                    ) : null}
                    {ex.error_message ? (
                      <p className="text-[11px] text-rose-600">{ex.error_message}</p>
                    ) : null}
                    {ex.agent_refusal ? (
                      <p className="text-[11px] text-amber-600">
                        Agent refusal: {ex.agent_refusal}
                      </p>
                    ) : null}
                    {(ex.action_results || []).length > 0 ? (
                      <ul className="space-y-1 pt-1 border-t crm-border">
                        {ex.action_results.map((ar, idx) => (
                          <li key={idx} className="text-[11px] flex items-start justify-between gap-2">
                            <span className="text-body">
                              <strong className="text-main">{ar.action_type}</strong>: {ar.summary}
                              {ar.error ? ` — ${ar.error}` : ''}
                            </span>
                            <span className="text-sub shrink-0">{ar.status}</span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </Drawer>
  )
}
