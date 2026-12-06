import { useMemo, useState } from 'react'
import {
  createCrmRecord,
  filterWritablePayload,
  getObjectRights,
  isFieldHidden,
  isFieldReadOnly,
} from '../../service/crmService.js'
import { OBJECT_LABELS } from '../../utils/catalog.js'
import { buildAssigneeSelectOptions } from '../../utils/crmFormOptions.js'
import { Button } from '../Button.jsx'
import { DateTimePicker } from '../DateTimePicker.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { Modal } from '../Modal.jsx'
import { Select } from '../Select.jsx'
import { FieldLabel } from '../crm/FieldLabel.jsx'
import { RecordRelationPicker } from '../crm/RecordRelationPicker.jsx'

const ACTIVITY_TYPE_OPTIONS = [
  { value: 'task', label: 'Task' },
  { value: 'note', label: 'Note' },
  { value: 'call', label: 'Call' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'meeting', label: 'Meeting' },
]

const TARGET_TYPE_KEYS = [
  'account',
  'contact',
  'lead',
  'deal',
  'job',
  'appointment',
  'visit',
  'ticket',
  'campaign',
  'product',
  'invoice',
  'payment',
  'contract',
  'customer_subscription',
  'policy',
]

export function ActivityFormModal({
  open,
  workspace,
  permissions,
  fieldRights = {},
  assignees = [],
  userTimezone = 'Africa/Accra',
  onClose,
  onCreated,
  onSessionExpired,
}) {
  const workspaceSlug = workspace?.slug
  const enabledObjectKeys = workspace?.enabled_object_keys
  const contactLabel = workspace?.contact_label || 'Contact'

  const enabledSet = useMemo(() => {
    const keys = Array.isArray(enabledObjectKeys)
      ? enabledObjectKeys
      : ['account', 'contact']
    return new Set(keys)
  }, [enabledObjectKeys])

  const targetTypeOptions = useMemo(() => {
    return TARGET_TYPE_KEYS.filter(
      (key) => enabledSet.has(key) && getObjectRights(permissions, key).canRead,
    ).map((key) => ({
      value: key,
      label: key === 'contact' ? contactLabel : OBJECT_LABELS[key]?.label || key,
    }))
  }, [enabledSet, permissions, contactLabel])

  const assigneeOptions = useMemo(
    () => buildAssigneeSelectOptions(assignees, 'Unassigned'),
    [assignees],
  )

  const [activityType, setActivityType] = useState('task')
  const [targetObjectType, setTargetObjectType] = useState('')
  const [targetObjectId, setTargetObjectId] = useState('')
  const [summary, setSummary] = useState('')
  const [dueAt, setDueAt] = useState('')
  const [assigneeId, setAssigneeId] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const effectiveTargetType = targetObjectType || targetTypeOptions[0]?.value || ''

  const hideType = isFieldHidden(fieldRights, 'activity_type')
  const hideSummary = isFieldHidden(fieldRights, 'summary')
  const hideDueAt = isFieldHidden(fieldRights, 'due_at')
  const hideAssignee = isFieldHidden(fieldRights, 'assignee')

  function handleClose() {
    if (saving) return
    setError('')
    onClose?.()
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (!workspaceSlug) return
    if (!effectiveTargetType || !targetObjectId) {
      setError('Select a parent record before saving.')
      return
    }
    const trimmedSummary = summary.trim()
    if (!hideSummary && !trimmedSummary) {
      setError('Enter a summary for this activity.')
      return
    }

    setError('')
    setSaving(true)
    try {
      const rawPayload = {
        activity_type: activityType,
        target_object_type: effectiveTargetType,
        target_object_id: Number(targetObjectId),
        summary: trimmedSummary,
        assignee_id: assigneeId ? Number(assigneeId) : null,
      }
      if (activityType !== 'note' && dueAt) {
        rawPayload.due_at = dueAt
      }
      const payload = {
        target_object_type: rawPayload.target_object_type,
        target_object_id: rawPayload.target_object_id,
        ...filterWritablePayload(rawPayload, fieldRights, {
          assignee_id: 'assignee',
        }),
      }
      const { response, data } = await createCrmRecord(workspaceSlug, 'activity', payload)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not create activity.')
        return
      }
      setSummary('')
      setDueAt('')
      setAssigneeId('')
      setTargetObjectId('')
      onCreated?.(data?.record)
      onClose?.()
    } catch {
      setError('Unable to reach the server while creating activity.')
    } finally {
      setSaving(false)
    }
  }

  const selectedTargetMeta = OBJECT_LABELS[effectiveTargetType] || { label: effectiveTargetType }

  return (
    <Modal
      open={open}
      title="New activity"
      subtitle="Log a task, note, call, or meeting on any CRM record."
      onClose={handleClose}
      footer={
        <>
          <Button type="button" variant="secondary" onClick={handleClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="new-activity-form"
            disabled={saving || targetTypeOptions.length === 0}
          >
            {saving ? 'Saving...' : 'Save activity'}
          </Button>
        </>
      }
    >
      <form id="new-activity-form" onSubmit={handleSubmit} className="space-y-4">
        {error ? <FeedbackNotice type="error" message={error} /> : null}

        {targetTypeOptions.length === 0 ? (
          <FeedbackNotice
            type="warning"
            message="You do not have read access to any parent CRM objects in this workspace."
          />
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel label="Parent object" required />
            <Select
              ariaLabel="Parent object"
              value={effectiveTargetType}
              options={targetTypeOptions}
              onChange={(val) => {
                setTargetObjectType(val)
                setTargetObjectId('')
              }}
              disabled={saving || targetTypeOptions.length === 0}
            />
          </div>

          <div>
            <FieldLabel label={selectedTargetMeta.label || 'Parent record'} required />
            <RecordRelationPicker
              ariaLabel="Parent record"
              workspaceSlug={workspaceSlug}
              objectKey={effectiveTargetType}
              objectPluralLabel={selectedTargetMeta.label || 'records'}
              value={targetObjectId}
              allowEmpty={false}
              placeholder="Select record..."
              onChange={(val) => setTargetObjectId(val)}
              disabled={saving || !effectiveTargetType}
              onSessionExpired={onSessionExpired}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {!hideType ? (
            <div>
              <FieldLabel label="Activity type" required />
              <Select
                ariaLabel="Activity type"
                value={activityType}
                options={ACTIVITY_TYPE_OPTIONS}
                onChange={setActivityType}
                disabled={saving || isFieldReadOnly(fieldRights, 'activity_type')}
              />
            </div>
          ) : null}

          {!hideAssignee ? (
            <div>
              <FieldLabel label="Assignee" />
              <Select
                ariaLabel="Assignee"
                value={assigneeId}
                options={assigneeOptions}
                onChange={setAssigneeId}
                disabled={saving || isFieldReadOnly(fieldRights, 'assignee')}
              />
            </div>
          ) : null}
        </div>

        {!hideDueAt && activityType !== 'note' ? (
          <div>
            <FieldLabel label="Due date & time" />
            <DateTimePicker
              value={dueAt}
              onChange={setDueAt}
              userTimezone={userTimezone}
              disabled={saving || isFieldReadOnly(fieldRights, 'due_at')}
            />
          </div>
        ) : null}

        {!hideSummary ? (
          <div>
            <FieldLabel label="Summary" required />
            <textarea
              rows={3}
              className="crm-input w-full px-3 py-2 text-xs"
              placeholder="Describe the task, call notes, or meeting agenda..."
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              disabled={saving || isFieldReadOnly(fieldRights, 'summary')}
            />
          </div>
        ) : null}
      </form>
    </Modal>
  )
}
