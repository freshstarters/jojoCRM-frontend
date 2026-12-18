import { useMemo, useState } from 'react'
import {
  createRecordActivity,
  deleteCrmRecord,
  filterWritablePayload,
  getFieldRights,
  getObjectRights,
  isFieldHidden,
  isFieldReadOnly,
  updateCrmRecord,
} from '../../service/crmService.js'
import { buildAssigneeSelectOptions } from '../../utils/crmFormOptions.js'
import { formatDateTime, toDateTimeLocalValue } from '../../utils/formatters.js'
import { Button } from '../Button.jsx'
import { Checkbox } from '../Checkbox.jsx'
import { DateTimePicker } from '../DateTimePicker.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { Select } from '../Select.jsx'
import { UserAvatar } from '../UserAvatar.jsx'

const ACTIVITY_TYPE_OPTIONS = [
  { value: 'note', label: 'Note' },
  { value: 'task', label: 'Task' },
  { value: 'call', label: 'Call' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'meeting', label: 'Meeting' },
]

const CALL_CHANNEL_OPTIONS = [
  { value: 'phone', label: 'Phone' },
  { value: 'whatsapp', label: 'WhatsApp Call' },
]

const CALL_DIRECTION_OPTIONS = [
  { value: 'outbound', label: 'Outbound' },
  { value: 'inbound', label: 'Inbound' },
]

const CALL_STATUS_OPTIONS = [
  { value: 'completed', label: 'Completed' },
  { value: 'missed', label: 'Missed' },
  { value: 'no_answer', label: 'No answer' },
  { value: 'voicemail', label: 'Voicemail' },
  { value: 'rejected', label: 'Rejected' },
]

function formatDurationSeconds(seconds) {
  if (seconds === null || seconds === undefined || Number.isNaN(Number(seconds))) return ''
  const total = Math.max(0, Number(seconds))
  const mins = Math.floor(total / 60)
  const secs = total % 60
  if (mins === 0) return `${secs}s`
  return `${mins}m ${secs}s`
}

const ACTIVITY_BADGE_MAP = {
  note: { label: 'Note', className: 'badge badge-neutral' },
  task: { label: 'Task', className: 'badge badge-warn' },
  call: { label: 'Call', className: 'badge badge-info' },
  meeting: { label: 'Meeting', className: 'badge badge-info' },
  email: { label: 'Email', className: 'badge badge-indigo' },
  sms: { label: 'SMS', className: 'badge badge-teal' },
  whatsapp: { label: 'WhatsApp', className: 'badge badge-success' },
}

export function ActivityTimeline({
  workspaceSlug,
  objectKey,
  recordId,
  activities = [],
  activitiesTotalCount = null,
  hasMoreActivities = false,
  activitiesReadable = true,
  assignees = [],
  permissions,
  userTimezone = 'Africa/Accra',
  onChanged,
  onSessionExpired,
}) {
  const activityRights = getObjectRights(permissions, 'activity')
  const activityFieldRights = getFieldRights(permissions, 'activity')
  const hideSummary = isFieldHidden(activityFieldRights, 'summary')
  const hideActivityType = isFieldHidden(activityFieldRights, 'activity_type')
  const hideDueAt = isFieldHidden(activityFieldRights, 'due_at')
  const hideAssignee = isFieldHidden(activityFieldRights, 'assignee')
  const hideCompleted = isFieldHidden(activityFieldRights, 'is_completed')
  const canCreateWithFields =
    activityRights.canCreate &&
    !hideSummary &&
    !isFieldReadOnly(activityFieldRights, 'summary') &&
    !hideActivityType &&
    !isFieldReadOnly(activityFieldRights, 'activity_type')

  const assigneeOptions = useMemo(
    () => buildAssigneeSelectOptions(assignees, 'Unassigned'),
    [assignees],
  )

  const [newType, setNewType] = useState('note')
  const [newSummary, setNewSummary] = useState('')
  const [newDueAt, setNewDueAt] = useState('')
  const [newAssigneeId, setNewAssigneeId] = useState('')
  const [newCallChannel, setNewCallChannel] = useState('phone')
  const [newCallDirection, setNewCallDirection] = useState('outbound')
  const [newCallStatus, setNewCallStatus] = useState('completed')
  const [newCallDuration, setNewCallDuration] = useState('')
  const [newAudioFile, setNewAudioFile] = useState(null)
  const [savingNew, setSavingNew] = useState(false)

  const [editingId, setEditingId] = useState(null)
  const [editType, setEditType] = useState('note')
  const [editSummary, setEditSummary] = useState('')
  const [editDueAt, setEditDueAt] = useState('')
  const [editAssigneeId, setEditAssigneeId] = useState('')
  const [editCompleted, setEditCompleted] = useState(false)
  const [savingEdit, setSavingEdit] = useState(false)

  const [busyId, setBusyId] = useState(null)
  const [error, setError] = useState('')

  async function handleAddActivity(event) {
    event.preventDefault()
    if (!workspaceSlug || !recordId || !activityRights.canCreate) return
    const trimmed = newSummary.trim()
    if (!trimmed) {
      setError('Enter an activity summary before logging.')
      return
    }

    setError('')
    setSavingNew(true)
    try {
      const rawPayload = {
        activity_type: newType,
        summary: trimmed,
        assignee_id: newAssigneeId ? Number(newAssigneeId) : null,
      }
      if (newType !== 'note' && newDueAt) {
        rawPayload.due_at = newDueAt
      }
      if (newType === 'call') {
        rawPayload.call_channel = newCallChannel
        rawPayload.call_direction = newCallDirection
        rawPayload.call_status = newCallStatus
        if (newCallDuration !== '') {
          rawPayload.call_duration_seconds = Number(newCallDuration)
        }
      }
      const payload = filterWritablePayload(rawPayload, activityFieldRights, {
        assignee_id: 'assignee',
      })
      const { response, data } = await createRecordActivity(
        workspaceSlug,
        objectKey,
        recordId,
        payload,
        newType === 'call' || newType === 'whatsapp' ? newAudioFile : null,
      )
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not log activity.')
        return
      }
      setNewSummary('')
      setNewDueAt('')
      setNewAssigneeId('')
      setNewCallDuration('')
      setNewAudioFile(null)
      onChanged?.()
    } catch {
      setError('Unable to reach the server while logging activity.')
    } finally {
      setSavingNew(false)
    }
  }

  function startEditing(act) {
    setError('')
    setEditingId(act.id)
    setEditType(act.activity_type || 'note')
    setEditSummary(act.summary || '')
    setEditDueAt(toDateTimeLocalValue(act.due_at, userTimezone))
    setEditAssigneeId(act.assignee_id ? String(act.assignee_id) : '')
    setEditCompleted(Boolean(act.is_completed))
  }

  async function handleSaveEdit(actId) {
    if (!workspaceSlug || !activityRights.canUpdate) return
    const trimmed = editSummary.trim()
    if (!trimmed) {
      setError('Activity summary cannot be empty.')
      return
    }

    setError('')
    setSavingEdit(true)
    try {
      const rawPayload = {
        activity_type: editType,
        summary: trimmed,
        is_completed: editCompleted,
        assignee_id: editAssigneeId ? Number(editAssigneeId) : null,
        due_at: editType !== 'note' && editDueAt ? editDueAt : null,
      }
      const payload = filterWritablePayload(rawPayload, activityFieldRights, {
        assignee_id: 'assignee',
      })
      const { response, data } = await updateCrmRecord(
        workspaceSlug,
        'activity',
        actId,
        payload,
      )
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not update activity.')
        return
      }
      setEditingId(null)
      onChanged?.()
    } catch {
      setError('Unable to reach the server while updating activity.')
    } finally {
      setSavingEdit(false)
    }
  }

  async function handleToggleTask(act) {
    if (!workspaceSlug || !activityRights.canUpdate) return
    setError('')
    setBusyId(act.id)
    try {
      const { response, data } = await updateCrmRecord(
        workspaceSlug,
        'activity',
        act.id,
        { is_completed: !act.is_completed },
      )
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not update task status.')
        return
      }
      onChanged?.()
    } catch {
      setError('Unable to reach the server while updating task.')
    } finally {
      setBusyId(null)
    }
  }

  async function handleDeleteActivity(actId) {
    if (!workspaceSlug || !activityRights.canDelete) return
    setError('')
    setBusyId(actId)
    try {
      const { response, data } = await deleteCrmRecord(
        workspaceSlug,
        'activity',
        actId,
      )
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not delete activity.')
        return
      }
      if (editingId === actId) setEditingId(null)
      onChanged?.()
    } catch {
      setError('Unable to reach the server while deleting activity.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-3 pt-2 border-t crm-border">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-sub">
          Activity timeline
        </h4>
        <span className="text-[11px] text-sub">Notes, tasks, calls &amp; meetings</span>
      </div>

      <FeedbackNotice tone="danger" message={error} />

      {canCreateWithFields ? (
        <form onSubmit={handleAddActivity} className="space-y-2 text-xs">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="w-full sm:w-28 shrink-0">
              <Select
                ariaLabel="Activity type"
                value={newType}
                onChange={setNewType}
                options={ACTIVITY_TYPE_OPTIONS}
                disabled={savingNew}
              />
            </div>
            <input
              type="text"
              value={newSummary}
              onChange={(e) => setNewSummary(e.target.value)}
              placeholder="Add a note, task, call summary, or meeting..."
              aria-label="Activity summary"
              disabled={savingNew}
              className="crm-input flex-1 px-3 py-1.5 text-xs"
            />
            <Button
              type="submit"
              variant="secondary"
              disabled={savingNew}
              className="px-3 py-1.5 text-xs shrink-0"
            >
              {savingNew ? 'Saving...' : 'Log'}
            </Button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {assignees.length > 0 && !hideAssignee && !isFieldReadOnly(activityFieldRights, 'assignee') ? (
              <Select
                ariaLabel="Activity assignee"
                value={newAssigneeId}
                onChange={setNewAssigneeId}
                options={assigneeOptions}
                disabled={savingNew}
              />
            ) : null}
            {newType !== 'note' && !hideDueAt && !isFieldReadOnly(activityFieldRights, 'due_at') ? (
              <div className="flex items-center gap-2">
                <label
                  htmlFor={`new-activity-due-${objectKey}-${recordId}`}
                  className="text-[11px] text-sub shrink-0"
                >
                  Due:
                </label>
                <div className="flex-1 min-w-0">
                  <DateTimePicker
                    id={`new-activity-due-${objectKey}-${recordId}`}
                    ariaLabel="Activity due date and time"
                    value={newDueAt}
                    onChange={setNewDueAt}
                    disabled={savingNew}
                  />
                </div>
              </div>
            ) : null}
          </div>
          {newType === 'call' ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
              <Select
                ariaLabel="Call channel"
                value={newCallChannel}
                onChange={setNewCallChannel}
                options={CALL_CHANNEL_OPTIONS}
                disabled={savingNew}
              />
              <Select
                ariaLabel="Call direction"
                value={newCallDirection}
                onChange={setNewCallDirection}
                options={CALL_DIRECTION_OPTIONS}
                disabled={savingNew}
              />
              <Select
                ariaLabel="Call status"
                value={newCallStatus}
                onChange={setNewCallStatus}
                options={CALL_STATUS_OPTIONS}
                disabled={savingNew}
              />
              <input
                type="number"
                min="0"
                value={newCallDuration}
                onChange={(e) => setNewCallDuration(e.target.value)}
                placeholder="Duration (sec)"
                aria-label="Call duration in seconds"
                disabled={savingNew}
                className="crm-input px-2.5 py-1 text-xs num-tabular"
              />
            </div>
          ) : null}
          {(newType === 'call' || newType === 'whatsapp') ? (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <label className="text-[11px] text-sub">
                Optional audio recording (audio/*):
              </label>
              <input
                type="file"
                accept="audio/*"
                disabled={savingNew}
                onChange={(e) => setNewAudioFile(e.target.files?.[0] || null)}
                className="text-[11px] text-sub"
              />
            </div>
          ) : null}
        </form>
      ) : (
        <p className="text-[11px] text-sub">
          Your role cannot log new activities.
        </p>
      )}

      {!activitiesReadable || !activityRights.canRead ? (
        <div className="crm-subtle px-3 py-2.5 text-xs text-sub">
          Your role does not have read permission for activities.
        </div>
      ) : activities.length === 0 ? (
        <div className="crm-subtle px-3 py-2.5 text-xs text-sub">
          No activities yet.
        </div>
      ) : (
        <div className="space-y-2">
          {activities.map((act) => {
            const isEditing = editingId === act.id
            const isTask = act.activity_type === 'task'
            const isEmail = act.activity_type === 'email'
            const isSms = act.activity_type === 'sms'
            const isWhatsApp = act.activity_type === 'whatsapp'
            const isCall = act.activity_type === 'call'
            const isSynced = Boolean(act.whatsapp_is_synced)
            const isBusy = busyId === act.id
            const badge = isEmail
              ? {
                  label:
                    act.email_direction === 'inbound'
                      ? 'Email · Inbound'
                      : act.email_direction === 'outbound'
                        ? 'Email · Outbound'
                        : 'Email',
                  className: 'badge badge-indigo',
                }
              : isSms
                ? {
                    label:
                      act.sms_direction === 'inbound'
                        ? 'SMS · Inbound'
                        : act.sms_sender_id
                          ? `SMS · ${act.sms_sender_id}`
                          : 'SMS · Outbound',
                    className: 'badge badge-teal',
                  }
                : isWhatsApp
                  ? {
                      label:
                        act.whatsapp_direction === 'inbound'
                          ? 'WhatsApp · Inbound'
                          : act.whatsapp_direction === 'outbound'
                            ? 'WhatsApp · Outbound'
                            : 'WhatsApp · Manual',
                      className: 'badge badge-success',
                    }
                  : isCall && act.call_channel === 'whatsapp'
                    ? {
                        label: 'WhatsApp Call',
                        className: 'badge badge-success',
                      }
                : ACTIVITY_BADGE_MAP[act.activity_type] || {
                    label: act.activity_type || 'Activity',
                    className: 'badge badge-neutral',
                  }

            return (
              <div key={act.id} className="crm-subtle p-3 space-y-2 text-xs">
                {isEditing ? (
                  <div className="space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <Select
                        ariaLabel="Edit activity type"
                        value={editType}
                        onChange={setEditType}
                        options={ACTIVITY_TYPE_OPTIONS}
                        disabled={savingEdit}
                      />
                      {editType !== 'note' ? (
                        <DateTimePicker
                          ariaLabel="Edit activity due date and time"
                          value={editDueAt}
                          onChange={setEditDueAt}
                          disabled={savingEdit}
                        />
                      ) : null}
                    </div>
                    {assignees.length > 0 ? (
                      <Select
                        ariaLabel="Edit activity assignee"
                        value={editAssigneeId}
                        onChange={setEditAssigneeId}
                        options={assigneeOptions}
                        disabled={savingEdit}
                      />
                    ) : null}
                    <textarea
                      rows={2}
                      value={editSummary}
                      onChange={(e) => setEditSummary(e.target.value)}
                      disabled={savingEdit}
                      className="crm-input w-full px-2.5 py-1.5 text-xs"
                    />
                    {editType === 'task' ? (
                      <Checkbox
                        checked={editCompleted}
                        onChange={(e) => setEditCompleted(e.target.checked)}
                        disabled={savingEdit}
                        label="Mark task completed"
                        className="text-xs text-main"
                      />
                    ) : null}
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={savingEdit}
                        onClick={() => setEditingId(null)}
                        className="px-2.5 py-1 text-[11px]"
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        variant="primary"
                        disabled={savingEdit}
                        onClick={() => handleSaveEdit(act.id)}
                        className="px-2.5 py-1 text-[11px]"
                      >
                        {savingEdit ? 'Saving...' : 'Save'}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={
                            isTask && act.is_completed
                              ? 'badge badge-success'
                              : badge.className
                          }
                        >
                          {isTask && act.is_completed ? 'Task · Done' : badge.label}
                        </span>
                        {act.created_by?.email ? (
                          <span className="text-[11px] text-sub">
                            {act.created_by.email}
                          </span>
                        ) : null}
                      </div>
                      <span className="text-[11px] text-sub num-tabular">
                        {formatDateTime((isEmail || isSms || isWhatsApp || (isCall && act.sent_at)) && act.sent_at ? act.sent_at : act.created_at, userTimezone)}
                      </span>
                    </div>

                    {isEmail ? (
                      <div className="space-y-1.5">
                        <div className="font-medium text-main">
                          {act.email_subject || act.summary || act.display_label}
                        </div>
                        <div className="text-[11px] text-sub space-y-0.5">
                          {act.email_from ? (
                            <div>
                              <span className="font-medium text-main">From:</span> {act.email_from}
                              {act.email_provider ? ` (${act.email_provider})` : ''}
                            </div>
                          ) : null}
                          {Array.isArray(act.email_to) && act.email_to.length > 0 ? (
                            <div>
                              <span className="font-medium text-main">To:</span> {act.email_to.join(', ')}
                            </div>
                          ) : null}
                          {Array.isArray(act.email_cc) && act.email_cc.length > 0 ? (
                            <div>
                              <span className="font-medium text-main">CC:</span> {act.email_cc.join(', ')}
                            </div>
                          ) : null}
                          {Array.isArray(act.email_bcc) && act.email_bcc.length > 0 ? (
                            <div>
                              <span className="font-medium text-main">BCC:</span> {act.email_bcc.join(', ')}
                            </div>
                          ) : null}
                        </div>
                        {act.email_body ? (
                          <div className="text-main leading-relaxed whitespace-pre-wrap pt-1 border-t crm-border">
                            {act.email_body}
                          </div>
                        ) : null}
                        {Number(act.email_attachment_count || 0) > 0 ? (
                          <div className="text-[11px] text-sub">
                            {act.email_attachment_count}{' '}
                            {act.email_attachment_count === 1 ? 'attachment' : 'attachments'} in mailbox — not stored in CRM
                          </div>
                        ) : null}
                      </div>
                    ) : isSms ? (
                      <div className="space-y-1.5">
                        <div className="text-[11px] text-sub flex flex-wrap gap-x-3 gap-y-0.5 num-tabular">
                          {act.sms_from_phone ? (
                            <span>
                              <span className="font-medium text-main">From:</span> {act.sms_from_phone}
                            </span>
                          ) : null}
                          {act.sms_sender_id ? (
                            <span>
                              <span className="font-medium text-main">Sender ID:</span> {act.sms_sender_id}
                            </span>
                          ) : null}
                          {act.sms_to_phone ? (
                            <span>
                              <span className="font-medium text-main">To:</span> {act.sms_to_phone}
                            </span>
                          ) : null}
                          {act.sms_segments ? (
                            <span>
                              {act.sms_segments} {act.sms_segments === 1 ? 'segment' : 'segments'}
                              {act.sms_cost_ghs != null ? ` · GHS ${act.sms_cost_ghs}` : ''}
                            </span>
                          ) : null}
                        </div>
                        {act.sms_body ? (
                          <div className="text-main leading-relaxed whitespace-pre-wrap pt-1 border-t crm-border">
                            {act.sms_body}
                          </div>
                        ) : (
                          <p className="text-main leading-relaxed">{act.summary ?? act.display_label}</p>
                        )}
                      </div>
                    ) : isWhatsApp ? (
                      <div className="space-y-1.5">
                        <div className="text-[11px] text-sub flex flex-wrap gap-x-3 gap-y-0.5 num-tabular">
                          {act.whatsapp_from_phone ? (
                            <span>
                              <span className="font-medium text-main">From:</span> {act.whatsapp_from_phone}
                            </span>
                          ) : null}
                          {act.whatsapp_to_phone ? (
                            <span>
                              <span className="font-medium text-main">To:</span> {act.whatsapp_to_phone}
                            </span>
                          ) : null}
                          {act.whatsapp_status ? (
                            <span className="uppercase">{act.whatsapp_status}</span>
                          ) : null}
                        </div>
                        {act.whatsapp_body ? (
                          <div className="text-main leading-relaxed whitespace-pre-wrap pt-1 border-t crm-border">
                            {act.whatsapp_body}
                          </div>
                        ) : (
                          <p className="text-main leading-relaxed">{act.summary ?? act.display_label}</p>
                        )}
                        {act.audio_file?.stream_url ? (
                          <div className="pt-1">
                            <audio
                              controls
                              preload="none"
                              src={act.audio_file.stream_url}
                              className="w-full h-8"
                            />
                          </div>
                        ) : act.audio_readable === false ? (
                          <div className="text-[11px] text-sub">
                            Audio recording attached (file read permission required to play).
                          </div>
                        ) : null}
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <p
                          className={`text-main leading-relaxed ${
                            isTask && act.is_completed ? 'line-through opacity-70' : ''
                          }`}
                        >
                          {act.summary ?? act.display_label}
                        </p>
                        {isCall && (act.call_direction || act.call_status || act.call_duration_seconds != null) ? (
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-sub num-tabular">
                            {act.call_direction ? (
                              <span className="capitalize">{act.call_direction}</span>
                            ) : null}
                            {act.call_status ? (
                              <span className="badge badge-neutral capitalize">{act.call_status.replace('_', ' ')}</span>
                            ) : null}
                            {act.call_duration_seconds != null ? (
                              <span>Duration: {formatDurationSeconds(act.call_duration_seconds)}</span>
                            ) : null}
                          </div>
                        ) : null}
                        {act.audio_file?.stream_url ? (
                          <div className="pt-1">
                            <audio
                              controls
                              preload="none"
                              src={act.audio_file.stream_url}
                              className="w-full h-8"
                            />
                          </div>
                        ) : act.audio_readable === false ? (
                          <div className="text-[11px] text-sub">
                            Audio recording attached (file read permission required to play).
                          </div>
                        ) : null}
                      </div>
                    )}

                    {act.due_at || act.assignee?.email ? (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-sub num-tabular">
                        {act.due_at ? (
                          <span>
                            Scheduled: {formatDateTime(act.due_at, userTimezone)}
                          </span>
                        ) : null}
                        {act.assignee?.email ? (
                          <span className="inline-flex items-center gap-1.5">
                            <UserAvatar
                              size="xs"
                              email={act.assignee.email}
                              avatarUrl={act.assignee.avatar_url}
                            />
                            <span>Assignee: {act.assignee.email}</span>
                          </span>
                        ) : null}
                      </div>
                    ) : null}

                    {(activityRights.canUpdate || activityRights.canDelete) ? (
                      <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1">
                        {isTask && activityRights.canUpdate && !hideCompleted && !isFieldReadOnly(activityFieldRights, 'is_completed') ? (
                          <Button
                            type="button"
                            variant="secondary"
                            disabled={isBusy}
                            onClick={() => handleToggleTask(act)}
                            className="px-2 py-0.5 text-[11px]"
                          >
                            {act.is_completed ? 'Reopen' : 'Complete'}
                          </Button>
                        ) : null}
                        {activityRights.canUpdate && !isEmail && !isSms && !isSynced ? (
                          <Button
                            type="button"
                            variant="secondary"
                            disabled={isBusy}
                            onClick={() => startEditing(act)}
                            className="px-2 py-0.5 text-[11px]"
                          >
                            Edit
                          </Button>
                        ) : null}
                        {activityRights.canDelete ? (
                          <Button
                            type="button"
                            variant="secondary"
                            disabled={isBusy}
                            onClick={() => handleDeleteActivity(act.id)}
                            className="px-2 py-0.5 text-[11px] text-rose-600"
                          >
                            Delete
                          </Button>
                        ) : null}
                      </div>
                    ) : null}
                  </>
                )}
              </div>
            )
          })}
          {hasMoreActivities ? (
            <div className="crm-subtle px-3 py-2 text-[11px] text-sub">
              Showing latest {activities.length} of {activitiesTotalCount} activities.
            </div>
          ) : null}
        </div>
      )}
    </div>
  )
}
