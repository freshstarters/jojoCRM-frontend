import { useEffect, useState } from 'react'
import { fetchRecordAgentRuns } from '../../service/aiService.js'
import { ArrowRightIcon } from '../Icons.jsx'

const STATUS_BADGES = {
  completed: { label: 'Completed', className: 'badge badge-success' },
  refused: { label: 'Refused', className: 'badge badge-danger' },
  failed: { label: 'Failed', className: 'badge badge-warn' },
}

const REFUSAL_CATEGORY_LABELS = {
  billing: 'Billing',
  roles: 'Roles',
  scripts: 'Scripts',
  automations: 'Automations',
  permission: 'Permission',
  scope: 'Scope',
  policy: 'Policy',
}

function formatTimestamp(isoString, timeZone) {
  if (!isoString) return ''
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: timeZone || 'Africa/Accra',
    }).format(new Date(isoString))
  } catch {
    return new Date(isoString).toLocaleString()
  }
}

export function RecordAgentRunsSection({
  workspaceSlug,
  objectKey,
  recordId,
  userTimezone = 'Africa/Accra',
  refreshKey = 0,
  onSessionExpired,
}) {
  const [runs, setRuns] = useState([])
  const [error, setError] = useState('')
  const [loadedKey, setLoadedKey] = useState('')

  const requestKey =
    workspaceSlug && objectKey && recordId
      ? `${workspaceSlug}:${objectKey}:${recordId}:${refreshKey}`
      : ''

  useEffect(() => {
    if (!requestKey) return undefined
    let cancelled = false
    const activeKey = requestKey

    fetchRecordAgentRuns(workspaceSlug, objectKey, recordId)
      .then(({ response, data }) => {
        if (cancelled) return
        if (!response.ok) {
          if (response.status === 401) {
            onSessionExpired?.(data?.error || data?.detail)
            return
          }
          setError(data?.error || '')
          setRuns([])
          return
        }
        setError('')
        setRuns(Array.isArray(data?.runs) ? data.runs : [])
      })
      .catch(() => {
        if (!cancelled) {
          setError('')
          setRuns([])
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadedKey(activeKey)
        }
      })

    return () => {
      cancelled = true
    }
  }, [requestKey, workspaceSlug, objectKey, recordId, onSessionExpired])

  if (!requestKey || loadedKey !== requestKey || (runs.length === 0 && !error)) {
    return null
  }

  return (
    <div className="pt-3 border-t crm-border space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-semibold text-main">
          Unattended Agent Runs
          <span className="ml-1.5 text-[11px] font-normal text-sub num-tabular">
            ({runs.length})
          </span>
        </div>
      </div>

      {error ? (
        <p className="text-xs text-sub">{error}</p>
      ) : null}

      <div className="space-y-2.5">
        {runs.map((run) => {
          const badge = STATUS_BADGES[run.status] || {
            label: run.status || 'Run',
            className: 'badge badge-neutral',
          }
          const catLabel = run.refusal_category
            ? REFUSAL_CATEGORY_LABELS[run.refusal_category] || run.refusal_category
            : ''
          const fieldChanges = Array.isArray(run.field_changes) ? run.field_changes : []
          const affectedRecords = Array.isArray(run.affected_records) ? run.affected_records : []
          const emailSent = run.email_sent && run.email_sent.to ? run.email_sent : null

          return (
            <div key={run.id} className="crm-subtle p-3 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <span className={badge.className}>{badge.label}</span>
                  {catLabel ? (
                    <span className="badge badge-neutral">{catLabel}</span>
                  ) : null}
                  <span className="font-semibold text-main truncate">
                    {run.rule_name || 'Automation'}
                  </span>
                  {run.acted_as_role_name ? (
                    <span className="text-[11px] text-sub">
                      as {run.acted_as_role_name}
                    </span>
                  ) : null}
                </div>
                <span className="text-[11px] text-sub num-tabular shrink-0">
                  {formatTimestamp(run.created_at, userTimezone)}
                </span>
              </div>

              <div className="space-y-0.5">
                <span className="block text-[10px] uppercase tracking-wider text-sub">
                  Instruction
                </span>
                <p className="text-xs text-body whitespace-pre-wrap">{run.instruction}</p>
              </div>

              {run.status === 'refused' && run.refusal_reason ? (
                <div className="rounded-lg border crm-border px-2.5 py-2 space-y-0.5">
                  <span className="block text-[10px] uppercase tracking-wider text-rose-600 font-semibold">
                    Refused
                  </span>
                  <p className="text-xs text-rose-600">{run.refusal_reason}</p>
                </div>
              ) : null}

              {run.result_summary ? (
                <div className="space-y-0.5">
                  <span className="block text-[10px] uppercase tracking-wider text-sub">
                    Result
                  </span>
                  <p className="text-xs text-main">{run.result_summary}</p>
                </div>
              ) : null}

              {run.error_message ? (
                <p className="text-[11px] text-rose-600">{run.error_message}</p>
              ) : null}

              {fieldChanges.length > 0 ? (
                <div className="space-y-1">
                  <span className="block text-[10px] uppercase tracking-wider text-sub">
                    Field Changes ({fieldChanges.length})
                  </span>
                  <div className="space-y-1">
                    {fieldChanges.map((ch, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border crm-border px-2.5 py-1.5 flex flex-col gap-0.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-medium text-main">
                            {ch.field_label || ch.field}
                          </span>
                          {ch.record_label ? (
                            <span className="text-sub truncate max-w-[12rem]">
                              {ch.record_label}
                            </span>
                          ) : null}
                        </div>
                        <div className="text-[11px] text-sub break-words flex flex-wrap items-center gap-1.5">
                          <span>{ch.previous_value ?? 'None'}</span>
                          <ArrowRightIcon className="w-3 h-3 shrink-0" />
                          <span className="font-medium text-main">
                            {ch.new_value ?? 'None'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {affectedRecords.length > 1 ? (
                <div className="text-[11px] text-sub">
                  Affected records:{' '}
                  {affectedRecords
                    .map((ar) => `${ar.action === 'create' ? 'Created' : 'Updated'} ${ar.record_label || `${ar.object_key}#${ar.record_id}`}`)
                    .join(', ')}
                </div>
              ) : null}

              {emailSent ? (
                <div className="rounded-lg border crm-border px-2.5 py-1.5 text-[11px] space-y-0.5">
                  <span className="block text-[10px] uppercase tracking-wider text-sub">
                    Email Sent
                  </span>
                  <div className="text-main">
                    To <span className="font-medium">{emailSent.to}</span> — {emailSent.subject}
                  </div>
                </div>
              ) : null}
            </div>
          )
        })}
      </div>
    </div>
  )
}
