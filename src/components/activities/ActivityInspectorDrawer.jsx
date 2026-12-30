import { useMemo, useState } from 'react'
import {
  filterWritablePayload,
  isFieldHidden,
  isFieldReadOnly,
} from '../../service/crmService.js'
import { OBJECT_LABELS } from '../../utils/catalog.js'
import { buildAssigneeSelectOptions } from '../../utils/crmFormOptions.js'
import { formatDateTime, toDateTimeLocalValue } from '../../utils/formatters.js'
import { Button } from '../Button.jsx'
import { Checkbox } from '../Checkbox.jsx'
import { DateTimePicker } from '../DateTimePicker.jsx'
import { Select } from '../Select.jsx'
import { FieldLabel } from '../crm/FieldLabel.jsx'
import { RecordInspectorDrawer } from '../crm/RecordInspectorDrawer.jsx'

const ACTIVITY_TYPE_OPTIONS = [
  { value: 'note', label: 'Note' },
  { value: 'task', label: 'Task' },
  { value: 'call', label: 'Call' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'meeting', label: 'Meeting' },
]

const ACTIVITY_BADGE_MAP = {
  note: { label: 'Note', className: 'badge badge-neutral' },
  task: { label: 'Task', className: 'badge badge-warn' },
  call: { label: 'Call', className: 'badge badge-info' },
  meeting: { label: 'Meeting', className: 'badge badge-info' },
  email: { label: 'Email', className: 'badge badge-indigo' },
  sms: { label: 'SMS', className: 'badge badge-teal' },
  whatsapp: { label: 'WhatsApp', className: 'badge badge-success' },
}

export function ActivityInspectorDrawer({
  open,
  onClose,
  workspaceSlug,
  workspace,
  userTimezone = 'Africa/Accra',
  assignees = [],
  roles = [],
  permissions,
  fieldRights = {},
  record,
  loading = false,
  saving = false,
  deleting = false,
  error = '',
  notice = '',
  canUpdate = false,
  canDelete = false,
  onSave,
  onDelete,
  onOpenLinkedRecord,
  onSessionExpired,
}) {
  const [draft, setDraft] = useState(null)

  const active = record
  const values = draft ?? {
    activity_type: active?.activity_type || 'note',
    summary: active?.summary || '',
    due_at: toDateTimeLocalValue(active?.due_at, userTimezone),
    is_completed: Boolean(active?.is_completed),
    assignee_id: active?.assignee_id ? String(active.assignee_id) : '',
  }

  const assigneeOptions = useMemo(
    () => buildAssigneeSelectOptions(assignees, 'Unassigned'),
    [assignees],
  )

  const hideType = isFieldHidden(fieldRights, 'activity_type')
  const hideSummary = isFieldHidden(fieldRights, 'summary')
  const hideDueAt = isFieldHidden(fieldRights, 'due_at')
  const hideCompleted = isFieldHidden(fieldRights, 'is_completed')
  const hideAssignee = isFieldHidden(fieldRights, 'assignee')

  const typeMeta =
    values.activity_type === 'email'
      ? {
          label:
            active?.email_direction === 'inbound'
              ? 'Email · Inbound'
              : active?.email_direction === 'outbound'
                ? 'Email · Outbound'
                : 'Email',
          className: 'badge badge-indigo',
        }
      : values.activity_type === 'sms'
        ? {
            label: active?.sms_direction === 'inbound' ? 'SMS · Inbound' : 'SMS · Outbound',
            className: 'badge badge-teal',
          }
        : values.activity_type === 'whatsapp'
          ? {
              label:
                active?.whatsapp_direction === 'inbound'
                  ? 'WhatsApp · Inbound'
                  : active?.whatsapp_direction === 'outbound'
                    ? 'WhatsApp · Outbound'
                    : 'WhatsApp · Manual',
              className: 'badge badge-success',
            }
          : values.activity_type === 'call' && active?.call_channel === 'whatsapp'
            ? { label: 'WhatsApp Call', className: 'badge badge-success' }
            : ACTIVITY_BADGE_MAP[values.activity_type] || ACTIVITY_BADGE_MAP.note
  const targetMeta = active?.target_object_type
    ? OBJECT_LABELS[active.target_object_type] || { label: active.target_object_type }
    : null
  const targetLabel =
    active?.target_object_type === 'contact'
      ? workspace?.contact_label || 'Contact'
      : targetMeta?.label || active?.target_object_type || 'Record'

  async function handleSave() {
    if (!active || !canUpdate) return
    const rawPayload = {
      activity_type: values.activity_type,
      summary: (values.summary || '').trim(),
      is_completed: Boolean(values.is_completed),
      assignee_id: values.assignee_id ? Number(values.assignee_id) : null,
      due_at: values.activity_type !== 'note' && values.due_at ? values.due_at : null,
    }
    const payload = filterWritablePayload(rawPayload, fieldRights, {
      assignee_id: 'assignee',
    })
    const ok = await onSave?.(payload)
    if (ok) {
      setDraft(null)
    }
  }

  function handleClose() {
    setDraft(null)
    onClose?.()
  }

  return (
    <RecordInspectorDrawer
      open={open}
      onClose={handleClose}
      objectKey="activity"
      objectLabel="Activity"
      workspaceSlug={workspaceSlug}
      userTimezone={userTimezone}
      assignees={assignees}
      roles={roles}
      permissions={permissions}
      record={active}
      loading={loading}
      saving={saving}
      deleting={deleting}
      error={error}
      notice={notice}
      canUpdate={
        canUpdate &&
        active?.activity_type !== 'email' &&
        active?.activity_type !== 'sms' &&
        !active?.whatsapp_is_synced
      }
      canDelete={canDelete}
      onSave={handleSave}
      onDelete={onDelete}
      badgeText={typeMeta.label}
      badgeClassName={typeMeta.className}
      subtitle={
        active?.created_at
          ? `Created ${formatDateTime(active.created_at, userTimezone)}`
          : ''
      }
      onOpenLinkedRecord={onOpenLinkedRecord}
      onSessionExpired={onSessionExpired}
    >
      {active ? (
        <div className="space-y-4">
          {active.target_object_id ? (
            <div className="crm-card p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] uppercase tracking-wider text-sub">
                  Parent {targetLabel}
                </div>
                <div className="text-xs font-medium text-main truncate">
                  {active.target_label || `${targetLabel} #${active.target_object_id}`}
                </div>
              </div>
              {active.target_pane_id && onOpenLinkedRecord ? (
                <Button
                  type="button"
                  variant="secondary"
                  className="px-2.5 py-1 text-xs shrink-0"
                  onClick={() => {
                    handleClose()
                    onOpenLinkedRecord(active.target_pane_id, active.target_object_id)
                  }}
                >
                  Open record
                </Button>
              ) : null}
            </div>
          ) : null}

          {active.activity_type === 'email' ? (
            <div className="space-y-3">
              <div className="crm-subtle p-3 space-y-1.5 text-xs">
                <div>
                  <span className="text-sub">Subject: </span>
                  <span className="font-medium text-main">{active.email_subject || active.summary}</span>
                </div>
                {active.email_from ? (
                  <div>
                    <span className="text-sub">From: </span>
                    <span className="text-main">
                      {active.email_from}
                      {active.email_provider ? ` (${active.email_provider})` : ''}
                    </span>
                  </div>
                ) : null}
                {Array.isArray(active.email_to) && active.email_to.length > 0 ? (
                  <div>
                    <span className="text-sub">To: </span>
                    <span className="text-main">{active.email_to.join(', ')}</span>
                  </div>
                ) : null}
                {Array.isArray(active.email_cc) && active.email_cc.length > 0 ? (
                  <div>
                    <span className="text-sub">CC: </span>
                    <span className="text-main">{active.email_cc.join(', ')}</span>
                  </div>
                ) : null}
                {Array.isArray(active.email_bcc) && active.email_bcc.length > 0 ? (
                  <div>
                    <span className="text-sub">BCC: </span>
                    <span className="text-main">{active.email_bcc.join(', ')}</span>
                  </div>
                ) : null}
                {active.sent_at ? (
                  <div>
                    <span className="text-sub">
                      {active.email_direction === 'inbound' ? 'Received: ' : 'Sent: '}
                    </span>
                    <span className="text-main num-tabular">{formatDateTime(active.sent_at, userTimezone)}</span>
                  </div>
                ) : null}
                {Number(active.email_attachment_count || 0) > 0 ? (
                  <div>
                    <span className="text-sub">Attachments: </span>
                    <span className="text-main">
                      {active.email_attachment_count}{' '}
                      {active.email_attachment_count === 1 ? 'file' : 'files'} in mailbox — not stored in CRM
                    </span>
                  </div>
                ) : null}
              </div>
              {active.email_body ? (
                <div>
                  <FieldLabel label="Message" />
                  <div className="crm-subtle p-3 text-xs text-main whitespace-pre-wrap leading-relaxed">
                    {active.email_body}
                  </div>
                </div>
              ) : null}
            </div>
          ) : active.activity_type === 'sms' ? (
            <div className="space-y-3">
              <div className="crm-subtle p-3 space-y-1.5 text-xs">
                {active.sms_from_phone ? (
                  <div>
                    <span className="text-sub">From: </span>
                    <span className="font-medium text-main num-tabular">{active.sms_from_phone}</span>
                  </div>
                ) : null}
                {active.sms_sender_id ? (
                  <div>
                    <span className="text-sub">Sender ID: </span>
                    <span className="font-medium text-main">{active.sms_sender_id}</span>
                  </div>
                ) : null}
                {active.sms_to_phone ? (
                  <div>
                    <span className="text-sub">To: </span>
                    <span className="text-main num-tabular">{active.sms_to_phone}</span>
                  </div>
                ) : null}
                {active.sms_segments ? (
                  <div>
                    <span className="text-sub">Cost: </span>
                    <span className="text-main num-tabular">
                      {active.sms_segments} {active.sms_segments === 1 ? 'segment' : 'segments'}
                      {active.sms_cost_ghs != null ? ` · GHS ${active.sms_cost_ghs}` : ''}
                    </span>
                  </div>
                ) : null}
                {active.sent_at ? (
                  <div>
                    <span className="text-sub">
                      {active.sms_direction === 'inbound' ? 'Received: ' : 'Sent: '}
                    </span>
                    <span className="text-main num-tabular">{formatDateTime(active.sent_at, userTimezone)}</span>
                  </div>
                ) : null}
              </div>
              {active.sms_body ? (
                <div>
                  <FieldLabel label="SMS message" />
                  <div className="crm-subtle p-3 text-xs text-main whitespace-pre-wrap leading-relaxed">
                    {active.sms_body}
                  </div>
                </div>
              ) : null}
            </div>
          ) : active.activity_type === 'whatsapp' ? (
            <div className="space-y-3">
              <div className="crm-subtle p-3 space-y-1.5 text-xs">
                {active.whatsapp_from_phone ? (
                  <div>
                    <span className="text-sub">From: </span>
                    <span className="font-medium text-main num-tabular">{active.whatsapp_from_phone}</span>
                  </div>
                ) : null}
                {active.whatsapp_to_phone ? (
                  <div>
                    <span className="text-sub">To: </span>
                    <span className="text-main num-tabular">{active.whatsapp_to_phone}</span>
                  </div>
                ) : null}
                {active.whatsapp_status ? (
                  <div>
                    <span className="text-sub">Status: </span>
                    <span className="text-main uppercase">{active.whatsapp_status}</span>
                  </div>
                ) : null}
                {active.sent_at ? (
                  <div>
                    <span className="text-sub">
                      {active.whatsapp_direction === 'inbound' ? 'Received: ' : 'Sent: '}
                    </span>
                    <span className="text-main num-tabular">{formatDateTime(active.sent_at, userTimezone)}</span>
                  </div>
                ) : null}
              </div>
              {active.whatsapp_body || active.summary ? (
                <div>
                  <FieldLabel label="WhatsApp message" />
                  <div className="crm-subtle p-3 text-xs text-main whitespace-pre-wrap leading-relaxed">
                    {active.whatsapp_body || active.summary}
                  </div>
                </div>
              ) : null}
              {active.audio_file?.stream_url ? (
                <div>
                  <FieldLabel label="Audio recording" />
                  <audio
                    controls
                    preload="none"
                    src={active.audio_file.stream_url}
                    className="w-full h-9 mt-1"
                  />
                </div>
              ) : active.audio_readable === false ? (
                <p className="text-[11px] text-sub">
                  Audio recording attached (file read permission required to play).
                </p>
              ) : null}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {!hideType ? (
                  <div>
                    <FieldLabel label="Type" />
                    <Select
                      ariaLabel="Activity type"
                      value={values.activity_type}
                      options={ACTIVITY_TYPE_OPTIONS}
                      onChange={(val) =>
                        setDraft((prev) => ({ ...(prev ?? values), activity_type: val }))
                      }
                      disabled={!canUpdate || saving || isFieldReadOnly(fieldRights, 'activity_type')}
                    />
                  </div>
                ) : null}

                {!hideAssignee ? (
                  <div>
                    <FieldLabel label="Assignee" />
                    <Select
                      ariaLabel="Assignee"
                      value={values.assignee_id}
                      options={assigneeOptions}
                      onChange={(val) =>
                        setDraft((prev) => ({ ...(prev ?? values), assignee_id: val }))
                      }
                      disabled={!canUpdate || saving || isFieldReadOnly(fieldRights, 'assignee')}
                    />
                  </div>
                ) : null}
              </div>

              {!hideDueAt && values.activity_type !== 'note' ? (
                <div>
                  <FieldLabel label="Due date & time" />
                  <DateTimePicker
                    value={values.due_at}
                    onChange={(val) =>
                      setDraft((prev) => ({ ...(prev ?? values), due_at: val }))
                    }
                    userTimezone={userTimezone}
                    disabled={!canUpdate || saving || isFieldReadOnly(fieldRights, 'due_at')}
                  />
                </div>
              ) : null}

              {!hideCompleted && values.activity_type === 'task' ? (
                <div className="pt-1">
                  <Checkbox
                    checked={Boolean(values.is_completed)}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...(prev ?? values), is_completed: Boolean(e?.target?.checked) }))
                    }
                    disabled={!canUpdate || saving || isFieldReadOnly(fieldRights, 'is_completed')}
                    label="Mark task as completed"
                  />
                </div>
              ) : null}

              {!hideSummary ? (
                <div>
                  <FieldLabel label="Summary" />
                  <textarea
                    rows={4}
                    className="crm-input w-full px-3 py-2 text-xs"
                    value={values.summary}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...(prev ?? values), summary: e.target.value }))
                    }
                    disabled={!canUpdate || saving || isFieldReadOnly(fieldRights, 'summary')}
                  />
                </div>
              ) : null}
              {active.activity_type === 'call' &&
              (active.call_direction || active.call_status || active.call_duration_seconds != null) ? (
                <div className="crm-subtle p-3 space-y-1 text-xs num-tabular">
                  {active.call_channel ? (
                    <div>
                      <span className="text-sub">Channel: </span>
                      <span className="text-main capitalize">{active.call_channel}</span>
                    </div>
                  ) : null}
                  {active.call_direction ? (
                    <div>
                      <span className="text-sub">Direction: </span>
                      <span className="text-main capitalize">{active.call_direction}</span>
                    </div>
                  ) : null}
                  {active.call_status ? (
                    <div>
                      <span className="text-sub">Status: </span>
                      <span className="text-main capitalize">{active.call_status.replace('_', ' ')}</span>
                    </div>
                  ) : null}
                  {active.call_duration_seconds != null ? (
                    <div>
                      <span className="text-sub">Duration: </span>
                      <span className="text-main">{active.call_duration_seconds}s</span>
                    </div>
                  ) : null}
                </div>
              ) : null}
              {active.audio_file?.stream_url ? (
                <div>
                  <FieldLabel label="Audio recording" />
                  <audio
                    controls
                    preload="none"
                    src={active.audio_file.stream_url}
                    className="w-full h-9 mt-1"
                  />
                </div>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </RecordInspectorDrawer>
  )
}
