import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button } from '../components/Button.jsx'
import { Card } from '../components/Card.jsx'
import { FeedbackNotice } from '../components/FeedbackNotice.jsx'
import { ClearFilterIcon } from '../components/Icons.jsx'
import { RefreshButton } from '../components/RefreshButton.jsx'
import { Switch } from '../components/Switch.jsx'
import { AutomationEditorModal } from '../components/automations/AutomationEditorModal.jsx'
import { AutomationInspectorDrawer } from '../components/automations/AutomationInspectorDrawer.jsx'
import { useToast } from '../hooks/useToast.js'
import {
  WORKSPACE_UNPAID_TOOLTIP,
  isWorkspaceReadOnly,
} from '../service/crmService.js'
import {
  createAutomation,
  deleteAutomation,
  fetchAutomationDetail,
  fetchAutomationTargetRecords,
  fetchAutomations,
  getExecutionStatusBadge,
  getTriggerLabel,
  getVisibilityLabel,
  runAutomationOnce,
  runScheduledAutomationsNow,
  updateAutomation,
} from '../service/automationService.js'

export function AutomationsPane({
  workspace,
  permissions,
  onAuditRecorded,
  onNotificationsChanged,
  onSessionExpired,
}) {
  const { showToast } = useToast()
  const [rules, setRules] = useState([])
  const [metadata, setMetadata] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingRule, setEditingRule] = useState(null)
  const [saving, setSaving] = useState(false)
  const [inspectorRule, setInspectorRule] = useState(null)
  const [executions, setExecutions] = useState([])
  const [targetRecords, setTargetRecords] = useState([])
  const [loadingExecutions, setLoadingExecutions] = useState(false)
  const [runningRuleId, setRunningRuleId] = useState(null)
  const [runningScheduled, setRunningScheduled] = useState(false)

  const slug = workspace?.slug || ''
  const workspaceReadOnly = isWorkspaceReadOnly(permissions)
  const canManage =
    !workspaceReadOnly &&
    Boolean(permissions?.switches?.automations || metadata?.can_manage)
  const canManageRaw = Boolean(
    permissions?.switches?.automations || metadata?.can_manage,
  )
  const canManageUnattendedAgent = Boolean(
    permissions?.is_owner ||
      permissions?.switches?.unattended_agent ||
      metadata?.can_manage_unattended_agent
  )

  const loadRules = useCallback(async () => {
    if (!slug) return
    setLoading(true)
    setError('')
    try {
      const { response, data } = await fetchAutomations(slug)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not load automations.')
        return
      }
      setRules(data?.rules || [])
      setMetadata(data?.metadata || null)
    } catch {
      setError('Network error while loading automations.')
    } finally {
      setLoading(false)
    }
  }, [slug, onSessionExpired])

  useEffect(() => {
    if (!slug) return undefined
    let cancelled = false
    fetchAutomations(slug)
      .then(({ response, data }) => {
        if (cancelled) return
        if (!response.ok) {
          if (response.status === 401) {
            onSessionExpired?.(data?.error || data?.detail)
            return
          }
          setError(data?.error || 'Could not load automations.')
          return
        }
        setRules(data?.rules || [])
        setMetadata(data?.metadata || null)
        setError('')
      })
      .catch(() => {
        if (!cancelled) setError('Network error while loading automations.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [slug, onSessionExpired])

  const openInspector = useCallback(
    async (rule) => {
      setInspectorRule(rule)
      setLoadingExecutions(true)
      setTargetRecords([])
      try {
        const [detailRes, targetsRes] = await Promise.all([
          fetchAutomationDetail(slug, rule.id),
          rule.trigger_object_key
            ? fetchAutomationTargetRecords(slug, rule.id).catch(() => null)
            : Promise.resolve(null),
        ])
        if (detailRes.response.ok && detailRes.data) {
          setInspectorRule(detailRes.data.rule || rule)
          setExecutions(detailRes.data.executions || [])
        }
        if (targetsRes?.response?.ok && targetsRes.data) {
          setTargetRecords(targetsRes.data.records || [])
        }
      } catch {
        // ignore transient error
      } finally {
        setLoadingExecutions(false)
      }
    },
    [slug]
  )

  async function handleSaveRule(payload, setFormError) {
    setSaving(true)
    try {
      const { response, data } = editingRule
        ? await updateAutomation(slug, editingRule.id, payload)
        : await createAutomation(slug, payload)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setFormError?.(data?.error || 'Could not save automation rule.')
        return
      }
      if ((data?.warnings || []).length > 0) {
        showToast(data.warnings[0], { tone: 'warn' })
      } else {
        showToast(editingRule ? 'Automation rule updated.' : 'Automation rule created.', {
          tone: 'success',
        })
      }
      setEditorOpen(false)
      setEditingRule(null)
      await loadRules()
      if (inspectorRule && data?.rule?.id === inspectorRule.id) {
        await openInspector(data.rule)
      }
      onAuditRecorded?.()
    } catch {
      setFormError?.('Network error while saving rule.')
    } finally {
      setSaving(false)
    }
  }

  async function handleQuickToggle(rule, nextVal) {
    if (!canManage) return
    try {
      const { response, data } = await updateAutomation(slug, rule.id, { is_active: nextVal })
      if (!response.ok) {
        showToast(data?.error || 'Could not toggle rule.', { tone: 'danger' })
        return
      }
      showToast(nextVal ? 'Automation switched on.' : 'Automation switched off.', { tone: 'info' })
      await loadRules()
      if (inspectorRule?.id === rule.id && data?.rule) {
        setInspectorRule(data.rule)
      }
      onAuditRecorded?.()
    } catch {
      showToast('Network error while toggling rule.', { tone: 'danger' })
    }
  }

  async function handleQuickSave(ruleId, patch, setDrawerError) {
    setSaving(true)
    try {
      const { response, data } = await updateAutomation(slug, ruleId, patch)
      if (!response.ok) {
        setDrawerError?.(data?.error || 'Could not save changes.')
        return
      }
      showToast('Automation rule saved.', { tone: 'success' })
      await loadRules()
      if (data?.rule) {
        setInspectorRule(data.rule)
      }
      onAuditRecorded?.()
    } catch {
      setDrawerError?.('Network error while saving rule.')
    } finally {
      setSaving(false)
    }
  }

  async function handleRunOnce(rule, targetRecordId = null) {
    setRunningRuleId(rule.id)
    try {
      const payload = targetRecordId ? { record_id: targetRecordId } : {}
      const { response, data } = await runAutomationOnce(slug, rule.id, payload)
      if (!response.ok) {
        showToast(data?.error || 'Could not run automation.', { tone: 'danger' })
        return
      }
      const ex = data?.execution
      showToast(
        `Ran "${rule.name}" (${ex?.matched_branch || 'none'} branch: ${ex?.status || 'done'}).`,
        { tone: ex?.status === 'success' ? 'success' : 'warn' }
      )
      await loadRules()
      await openInspector(rule)
      onNotificationsChanged?.()
    } catch {
      showToast('Network error while running automation.', { tone: 'danger' })
    } finally {
      setRunningRuleId(null)
    }
  }

  async function handleDeleteRule(rule) {
    try {
      const { response, data } = await deleteAutomation(slug, rule.id)
      if (!response.ok) {
        showToast(data?.error || 'Could not delete rule.', { tone: 'danger' })
        return
      }
      showToast('Automation rule deleted.', { tone: 'info' })
      setInspectorRule(null)
      await loadRules()
      onAuditRecorded?.()
    } catch {
      showToast('Network error while deleting rule.', { tone: 'danger' })
    }
  }

  async function handleRunScheduled() {
    setRunningScheduled(true)
    try {
      const { response, data } = await runScheduledAutomationsNow(slug, {})
      if (!response.ok) {
        showToast(data?.error || 'Could not run scheduled automations.', { tone: 'danger' })
        return
      }
      showToast(
        `Scheduled check complete: ${data?.executed ?? 0} executed, ${data?.skipped ?? 0} skipped.`,
        { tone: 'info' }
      )
      await loadRules()
      onNotificationsChanged?.()
    } catch {
      showToast('Network error while running scheduled automations.', { tone: 'danger' })
    } finally {
      setRunningScheduled(false)
    }
  }

  const filteredRules = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return rules
    return rules.filter(
      (r) =>
        (r.name || '').toLowerCase().includes(q) ||
        (r.trigger_type || '').toLowerCase().includes(q) ||
        (r.trigger_object_key || '').toLowerCase().includes(q)
    )
  }, [rules, search])

  const activeCount = rules.filter((r) => r.is_active).length
  const totalRuns = rules.reduce((acc, r) => acc + Number(r.run_count || 0), 0)

  return (
    <section id="pane-automations" className="space-y-5 w-full">
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-3 pb-4 border-b crm-border">
        <div>
          <h1 className="text-xl font-semibold text-main tracking-tight">Automations</h1>
          <p className="text-xs text-sub mt-0.5">
            If/else rules for starter objects, custom tables, scripts, email, notifications, and webhooks.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <RefreshButton onClick={loadRules} loading={loading} />
          {canManage || (workspaceReadOnly && canManageRaw) ? (
            <>
              <Button
                type="button"
                variant="secondary"
                disabled={workspaceReadOnly || runningScheduled}
                data-tooltip={workspaceReadOnly ? WORKSPACE_UNPAID_TOOLTIP : undefined}
                onClick={handleRunScheduled}
                className="px-3 py-1.5 text-xs"
              >
                {runningScheduled ? 'Checking...' : 'Run scheduled'}
              </Button>
              <Button
                type="button"
                variant="primary"
                disabled={workspaceReadOnly}
                data-tooltip={workspaceReadOnly ? WORKSPACE_UNPAID_TOOLTIP : undefined}
                onClick={() => {
                  setEditingRule(null)
                  setEditorOpen(true)
                }}
                className="px-3 py-1.5 text-xs"
              >
                New Automation
              </Button>
            </>
          ) : (
            <span className="badge badge-neutral">Read-only (Automations switch off)</span>
          )}
        </div>
      </div>

      {error ? <FeedbackNotice message={error} tone="danger" /> : null}

      <div className="flex flex-wrap items-start gap-4">
        <Card className="p-4 w-max max-w-xs min-w-[11rem] h-[6.75rem] overflow-hidden">
          <span className="text-xs font-medium text-sub">Rules</span>
          <div className="mt-1 text-xl font-bold text-main num-tabular">{rules.length}</div>
          <span className="text-[11px] text-sub">Rules you can see</span>
        </Card>
        <Card className="p-4 w-max max-w-xs min-w-[11rem] h-[6.75rem] overflow-hidden">
          <span className="text-xs font-medium text-sub">Switched on</span>
          <div className="mt-1 text-xl font-bold text-main num-tabular">{activeCount}</div>
          <span className="text-[11px] text-sub">Off rules refuse to run</span>
        </Card>
        <Card className="p-4 w-max max-w-xs min-w-[11rem] h-[6.75rem] overflow-hidden">
          <span className="text-xs font-medium text-sub">Total runs</span>
          <div className="mt-1 text-xl font-bold text-main num-tabular">{totalRuns}</div>
          <span className="text-[11px] text-sub">Logged in execution history</span>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="px-4 py-3 border-b crm-border flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2">
          <span className="text-xs text-sub min-w-0">
            No loops or custom code steps. Max one S5.2 script action per branch.
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search rules..."
              className="crm-input px-3 py-1.5 text-xs w-44"
            />
            {search.trim() ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => setSearch('')}
                className="px-2.5 py-1.5 text-xs inline-flex items-center gap-1.5 shrink-0"
              >
                <ClearFilterIcon />
                <span>Clear filters</span>
              </Button>
            ) : null}
            <span className="text-xs font-semibold text-main num-tabular shrink-0">
              {filteredRules.length} shown
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b crm-border text-[11px] font-semibold uppercase text-sub crm-subtle">
                <th className="py-3 px-4">Rule</th>
                <th className="py-3 px-4">Trigger</th>
                <th className="py-3 px-4">Switch</th>
                <th className="py-3 px-4">Last run</th>
                <th className="py-3 px-4">Sharing</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y crm-border text-xs">
              {loading && rules.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 px-4 text-sub text-center">
                    Loading automations...
                  </td>
                </tr>
              ) : filteredRules.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 px-4 text-sub text-center">
                    No automation rules yet.
                  </td>
                </tr>
              ) : (
                filteredRules.map((rule) => {
                  const statusBadge = getExecutionStatusBadge(rule.last_run_status)
                  return (
                    <tr
                      key={rule.id}
                      className="hover:bg-[var(--bg-hover)] cursor-pointer"
                      onClick={() => openInspector(rule)}
                    >
                      <td className="py-3 px-4">
                        <div className="font-semibold text-main">{rule.name}</div>
                        {rule.description ? (
                          <div className="text-[11px] text-sub truncate max-w-xs">
                            {rule.description}
                          </div>
                        ) : null}
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-body">{getTriggerLabel(rule.trigger_type)}</div>
                        {rule.trigger_object_key ? (
                          <div className="text-[11px] text-sub">{rule.trigger_object_key}</div>
                        ) : null}
                      </td>
                      <td
                        className="py-3 px-4"
                        onClick={(e) => {
                          e.stopPropagation()
                        }}
                      >
                        <Switch
                          checked={rule.is_active}
                          disabled={!canManage || (rule.has_agent_action && !canManageUnattendedAgent)}
                          ariaLabel={`Toggle ${rule.name}`}
                          onChange={(nextVal) => handleQuickToggle(rule, nextVal)}
                        />
                      </td>
                      <td className="py-3 px-4">
                        <span className={`badge ${statusBadge.cls}`}>{statusBadge.label}</span>
                        {rule.last_run_at ? (
                          <div className="text-[11px] text-sub mt-0.5">
                            {new Date(rule.last_run_at).toLocaleDateString()}
                          </div>
                        ) : null}
                      </td>
                      <td className="py-3 px-4">
                        <span className="badge badge-neutral">{getVisibilityLabel(rule)}</span>
                      </td>
                      <td
                        className="py-3 px-4 text-right"
                        onClick={(e) => {
                          e.stopPropagation()
                        }}
                      >
                        <Button
                          type="button"
                          variant="secondary"
                          className="px-2.5 py-1 text-[11px]"
                          onClick={() => openInspector(rule)}
                        >
                          Inspect
                        </Button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <AutomationEditorModal
        open={editorOpen}
        rule={editingRule}
        metadata={metadata}
        saving={saving}
        onClose={() => {
          setEditorOpen(false)
          setEditingRule(null)
        }}
        onSave={handleSaveRule}
      />

      <AutomationInspectorDrawer
        open={Boolean(inspectorRule)}
        rule={inspectorRule}
        workspaceName={workspace?.name || ''}
        executions={executions}
        loadingExecutions={loadingExecutions}
        canManage={canManage}
        canManageUnattendedAgent={canManageUnattendedAgent}
        targetRecords={targetRecords}
        roles={metadata?.roles || []}
        running={runningRuleId === inspectorRule?.id}
        saving={saving}
        onClose={() => setInspectorRule(null)}
        onSaveQuick={handleQuickSave}
        onEditFull={(r) => {
          setEditingRule(r)
          setEditorOpen(true)
        }}
        onRunOnce={handleRunOnce}
        onDelete={handleDeleteRule}
      />
    </section>
  )
}
