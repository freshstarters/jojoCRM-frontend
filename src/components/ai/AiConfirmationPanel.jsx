import { useState } from 'react'
import { Button } from '../Button.jsx'
import { Checkbox } from '../Checkbox.jsx'
import { ArrowRightIcon } from '../Icons.jsx'
import { Select } from '../Select.jsx'

export function AiConfirmationPanel({
  run,
  busy = false,
  onConfirm,
  onDecline,
  onOpenMailboxSettings,
}) {
  const proposed = run?.proposed_action || {}
  const kind = proposed.kind || ''

  const [actionMode, setActionMode] = useState(proposed.default_mode || 'note')
  const [emailTo, setEmailTo] = useState(proposed.to || '')
  const [emailSubject, setEmailSubject] = useState(proposed.subject || '')
  const [emailBody, setEmailBody] = useState(proposed.body || '')
  const [noteSummary, setNoteSummary] = useState(proposed.note_summary || proposed.body || '')
  const [taskSummary, setTaskSummary] = useState(proposed.summary || '')

  const [fieldDrafts, setFieldDrafts] = useState(() => {
    const map = {}
    for (const f of proposed.fields || []) {
      map[f.key] = f.proposed ?? ''
    }
    return map
  })

  const [enableTableKeys, setEnableTableKeys] = useState(() =>
    Array.isArray(proposed.default_enable_table_keys)
      ? [...proposed.default_enable_table_keys]
      : [],
  )
  const [disableTableKeys, setDisableTableKeys] = useState(() =>
    Array.isArray(proposed.default_disable_table_keys)
      ? [...proposed.default_disable_table_keys]
      : [],
  )

  if (!run || run.status !== 'pending_confirmation' || !kind) {
    return null
  }

  if (kind === 'send_or_note') {
    const mailboxConnected = Boolean(proposed.mailbox_connected)
    const canSendEmail = Boolean(proposed.can_send_email)
    const canSaveNote = Boolean(proposed.can_save_note)

    return (
      <div className="p-3.5 rounded-xl border crm-border bg-[var(--bg-subtle)] space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-semibold text-main">Review &amp; confirm before sending or saving</div>
          <span className="badge badge-warn">Awaiting confirmation</span>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant={actionMode === 'email' ? 'primary' : 'secondary'}
            disabled={!canSendEmail || busy}
            onClick={() => setActionMode('email')}
            className="px-2.5 py-1 text-[11px]"
          >
            Send email
          </Button>
          <Button
            type="button"
            variant={actionMode === 'note' ? 'primary' : 'secondary'}
            disabled={!canSaveNote || busy}
            onClick={() => setActionMode('note')}
            className="px-2.5 py-1 text-[11px]"
          >
            Save as note
          </Button>
        </div>

        {!mailboxConnected ? (
          <div className="text-[11px] text-sub">
            Connect a Google or Microsoft mailbox to send emails directly.{' '}
            {onOpenMailboxSettings ? (
              <button
                type="button"
                onClick={onOpenMailboxSettings}
                className="underline font-medium text-main hover:opacity-80 inline-flex items-center gap-1"
              >
                <span>Open Settings</span>
                <ArrowRightIcon />
                <span>Mailbox</span>
              </button>
            ) : null}
          </div>
        ) : null}

        {actionMode === 'email' ? (
          <div className="space-y-2">
            <div>
              <label className="block text-[11px] font-medium text-sub mb-1">To</label>
              <input
                type="email"
                value={emailTo}
                onChange={(e) => setEmailTo(e.target.value)}
                className="crm-input w-full px-2.5 py-1.5 text-xs"
                placeholder="recipient@example.com"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-sub mb-1">Subject</label>
              <input
                type="text"
                value={emailSubject}
                onChange={(e) => setEmailSubject(e.target.value)}
                className="crm-input w-full px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-sub mb-1">Message</label>
              <textarea
                rows={5}
                value={emailBody}
                onChange={(e) => setEmailBody(e.target.value)}
                className="crm-input w-full px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>
        ) : (
          <div>
            <label className="block text-[11px] font-medium text-sub mb-1">Note summary</label>
            <textarea
              rows={4}
              value={noteSummary}
              onChange={(e) => setNoteSummary(e.target.value)}
              className="crm-input w-full px-2.5 py-1.5 text-xs"
            />
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={onDecline}
            className="px-3 py-1.5 text-xs"
          >
            Decline
          </Button>
          <Button
            type="button"
            variant="primary"
            disabled={busy || (actionMode === 'email' && !canSendEmail) || (actionMode === 'note' && !canSaveNote)}
            onClick={() =>
              onConfirm(
                actionMode === 'email'
                  ? { action_mode: 'email', to: emailTo, subject: emailSubject, body: emailBody }
                  : { action_mode: 'note', note_summary: noteSummary },
              )
            }
            className="px-3 py-1.5 text-xs"
          >
            {busy
              ? 'Applying...'
              : actionMode === 'email'
                ? 'Confirm & Send Email'
                : 'Confirm & Save Note'}
          </Button>
        </div>
      </div>
    )
  }

  if (kind === 'create_task') {
    return (
      <div className="p-3.5 rounded-xl border crm-border bg-[var(--bg-subtle)] space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-semibold text-main">Save suggested next step as a task?</div>
          <span className="badge badge-warn">Awaiting confirmation</span>
        </div>
        <div>
          <label className="block text-[11px] font-medium text-sub mb-1">Task summary</label>
          <textarea
            rows={2}
            value={taskSummary}
            onChange={(e) => setTaskSummary(e.target.value)}
            className="crm-input w-full px-2.5 py-1.5 text-xs"
          />
        </div>
        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="secondary" disabled={busy} onClick={onDecline} className="px-3 py-1.5 text-xs">
            Decline
          </Button>
          <Button
            type="button"
            variant="primary"
            disabled={busy || !taskSummary.trim()}
            onClick={() => onConfirm({ summary: taskSummary })}
            className="px-3 py-1.5 text-xs"
          >
            {busy ? 'Saving...' : 'Confirm & Save Task'}
          </Button>
        </div>
      </div>
    )
  }

  if (kind === 'create_record' || kind === 'update_record') {
    const fields = proposed.fields || []
    const isCreate = kind === 'create_record'
    return (
      <div className="p-3.5 rounded-xl border crm-border bg-[var(--bg-subtle)] space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-semibold text-main">
            {isCreate
              ? `Confirm new ${proposed.object_label || proposed.object_key}`
              : `Confirm updates to ${proposed.record_label || proposed.object_label || proposed.object_key}`}
          </div>
          <span className="badge badge-warn">Awaiting confirmation</span>
        </div>

        <div className="space-y-2.5">
          {fields.map((f) => {
            const val = fieldDrafts[f.key]
            const hasOptions = Array.isArray(f.options) && f.options.length > 0
            return (
              <div key={f.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] font-medium text-sub">{f.label}</label>
                  {!isCreate && f.current !== undefined && f.current !== null && f.current !== '' ? (
                    <span className="text-[10px] text-sub truncate max-w-[14rem]">
                      Current: {String(f.current)}
                    </span>
                  ) : null}
                </div>
                {f.type === 'checkbox' ? (
                  <Checkbox
                    checked={Boolean(val)}
                    onChange={(e) => setFieldDrafts((prev) => ({ ...prev, [f.key]: Boolean(e?.target?.checked) }))}
                    label="Enabled"
                  />
                ) : hasOptions ? (
                  <Select
                    value={String(val ?? '')}
                    onChange={(nextVal) => setFieldDrafts((prev) => ({ ...prev, [f.key]: nextVal }))}
                    options={f.options.map((opt) => ({ value: String(opt), label: String(opt) }))}
                    className="w-full"
                  />
                ) : f.type === 'textarea' ? (
                  <textarea
                    rows={4}
                    value={String(val ?? '')}
                    onChange={(e) => setFieldDrafts((prev) => ({ ...prev, [f.key]: e.target.value }))}
                    className="crm-input w-full px-2.5 py-1.5 text-xs"
                  />
                ) : (
                  <input
                    type={f.type === 'number' ? 'number' : 'text'}
                    value={val ?? ''}
                    onChange={(e) => setFieldDrafts((prev) => ({ ...prev, [f.key]: e.target.value }))}
                    className="crm-input w-full px-2.5 py-1.5 text-xs"
                  />
                )}
              </div>
            )
          })}
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" disabled={busy} onClick={onDecline} className="px-3 py-1.5 text-xs">
            Decline
          </Button>
          <Button
            type="button"
            variant="primary"
            disabled={busy || fields.length === 0}
            onClick={() => onConfirm({ fields: fieldDrafts })}
            className="px-3 py-1.5 text-xs"
          >
            {busy ? 'Applying...' : isCreate ? 'Confirm & Create' : 'Confirm & Apply'}
          </Button>
        </div>
      </div>
    )
  }

  if (kind === 'apply_workspace_setup') {
    const canApply = run.result?.can_apply !== false
    if (!canApply) {
      return null
    }
    const recTables = Array.isArray(run.result?.recommended_tables)
      ? run.result.recommended_tables
      : []
    const optOffTables = Array.isArray(run.result?.optional_tables_off)
      ? run.result.optional_tables_off
      : []
    const candidateEnable = recTables.filter((t) => !t.currently_enabled)
    const candidateDisable = optOffTables.filter((t) => t.currently_enabled && t.can_disable)

    return (
      <div className="p-3.5 rounded-xl border crm-border bg-[var(--bg-subtle)] space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-semibold text-main">Review &amp; apply workspace setup recommendations</div>
          <span className="badge badge-warn">Awaiting confirmation</span>
        </div>

        {candidateEnable.length > 0 ? (
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-sub">
              Tables to turn on
            </div>
            <div className="space-y-1">
              {candidateEnable.map((t) => {
                const checked = enableTableKeys.includes(t.key)
                return (
                  <Checkbox
                    key={t.key}
                    checked={checked}
                    onChange={(e) => {
                      const nextChecked = Boolean(e?.target?.checked)
                      setEnableTableKeys((prev) =>
                        nextChecked
                          ? Array.from(new Set([...prev, t.key]))
                          : prev.filter((k) => k !== t.key),
                      )
                    }}
                    label={`${t.label}${t.reason ? ` — ${t.reason}` : ''}`}
                  />
                )
              })}
            </div>
          </div>
        ) : null}

        {candidateDisable.length > 0 ? (
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-sub">
              Empty tables to turn off
            </div>
            <div className="space-y-1">
              {candidateDisable.map((t) => {
                const checked = disableTableKeys.includes(t.key)
                return (
                  <Checkbox
                    key={t.key}
                    checked={checked}
                    onChange={(e) => {
                      const nextChecked = Boolean(e?.target?.checked)
                      setDisableTableKeys((prev) =>
                        nextChecked
                          ? Array.from(new Set([...prev, t.key]))
                          : prev.filter((k) => k !== t.key),
                      )
                    }}
                    label={`${t.label}${t.reason ? ` — ${t.reason}` : ''}`}
                  />
                )
              })}
            </div>
          </div>
        ) : null}

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={onDecline}
            className="px-3 py-1.5 text-xs"
          >
            Decline
          </Button>
          <Button
            type="button"
            variant="primary"
            disabled={busy}
            onClick={() =>
              onConfirm({
                switch_primary_business_type: Boolean(proposed.switch_primary_default),
                apply_contact_label: Boolean(proposed.apply_contact_label_default),
                enable_table_keys: enableTableKeys,
                disable_table_keys: disableTableKeys,
              })
            }
            className="px-3 py-1.5 text-xs"
          >
            {busy ? 'Applying...' : 'Confirm & Apply'}
          </Button>
        </div>
      </div>
    )
  }

  return null
}
