import { useMemo, useState } from 'react'
import { isFieldHidden, isFieldReadOnly } from '../../service/crmService.js'
import { Button } from '../Button.jsx'
import { Checkbox } from '../Checkbox.jsx'
import { DateTimePicker } from '../DateTimePicker.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { Modal } from '../Modal.jsx'
import { NumberInput } from '../NumberInput.jsx'
import { Select } from '../Select.jsx'
import { RecordRelationPicker } from '../crm/RecordRelationPicker.jsx'
import { RecordSharingControl } from '../crm/RecordSharingControl.jsx'

export function CustomRecordModal({
  open,
  mode = 'create',
  table = null,
  record = null,
  fieldRights = {},
  relationTargets = [],
  workspaceSlug = '',
  roles = [],
  saving = false,
  error = '',
  onClose,
  onSubmit,
  onSessionExpired,
}) {
  const isEdit = mode === 'edit' && Boolean(record)
  const fields = useMemo(() => table?.fields || [], [table?.fields])

  const [values, setValues] = useState({})
  const [visibility, setVisibility] = useState('workspace')
  const [sharedRoleId, setSharedRoleId] = useState('')
  const openSyncKey = open ? `${mode}:${table?.object_key || ''}:${record?.id || ''}` : ''
  const [prevOpenSyncKey, setPrevOpenSyncKey] = useState('')

  if (openSyncKey && prevOpenSyncKey !== openSyncKey) {
    setPrevOpenSyncKey(openSyncKey)
    const nextValues = {}
    for (const field of fields) {
      if (field.field_type === 'script') continue
      if (isEdit) {
        const current = record?.values?.[field.key] ?? record?.[field.key]
        nextValues[field.key] =
          field.field_type === 'checkbox' ? Boolean(current) : current ?? ''
      } else {
        nextValues[field.key] = field.field_type === 'checkbox' ? false : ''
      }
    }
    setValues(nextValues)
    setVisibility(isEdit ? record.visibility || 'workspace' : 'workspace')
    setSharedRoleId(
      isEdit && record.shared_role_id ? String(record.shared_role_id) : '',
    )
  } else if (!openSyncKey && prevOpenSyncKey) {
    setPrevOpenSyncKey('')
  }

  const targetLabelMap = {}
  for (const t of relationTargets || []) {
    targetLabelMap[t.object_key] = t.label
  }

  function handleSubmit(e) {
    e.preventDefault()
    const payload = {
      values: {},
      visibility,
      shared_role_id: visibility === 'role' && sharedRoleId ? Number(sharedRoleId) : null,
    }
    for (const field of fields) {
      if (field.field_type === 'script') continue
      if (isFieldHidden(fieldRights, field.key) || isFieldReadOnly(fieldRights, field.key)) {
        continue
      }
      const val = values[field.key]
      if (field.field_type === 'relation') {
        payload.values[field.key] = val ? Number(val) : null
      } else {
        payload.values[field.key] = val
      }
    }
    onSubmit?.(payload)
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? `Edit ${table?.name || 'Row'}` : `New ${table?.name || 'Row'}`}
      subtitle={table?.description || `Enter values for ${table?.name || 'this row'}.`}
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
        {fields.map((field) => {
          if (isFieldHidden(fieldRights, field.key)) return null
          const readOnly = isFieldReadOnly(fieldRights, field.key)
          const labelSuffix = field.is_required && !field.is_primary ? ' *' : field.is_primary ? ' *' : ''

          if (field.field_type === 'script') {
            return (
              <div key={field.id} className="p-2.5 rounded-xl crm-subtle border crm-border">
                <div className="font-medium text-body">{field.label}</div>
                <div className="text-[11px] text-sub mt-0.5">
                  Computed script field (executes automatically in S5.2).
                </div>
              </div>
            )
          }

          if (field.field_type === 'long_text') {
            return (
              <div key={field.id}>
                <label className="block font-medium text-body mb-1" htmlFor={`cr_${field.key}`}>
                  {field.label}
                  {labelSuffix}
                </label>
                <textarea
                  id={`cr_${field.key}`}
                  rows={3}
                  required={field.is_required}
                  disabled={readOnly}
                  value={values[field.key] ?? ''}
                  onChange={(e) =>
                    setValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                  }
                  className="crm-input w-full px-3 py-2"
                />
              </div>
            )
          }

          if (field.field_type === 'number') {
            return (
              <div key={field.id}>
                <label className="block font-medium text-body mb-1" htmlFor={`cr_${field.key}`}>
                  {field.label}
                  {labelSuffix}
                </label>
                <NumberInput
                  id={`cr_${field.key}`}
                  required={field.is_required}
                  disabled={readOnly}
                  value={values[field.key] ?? ''}
                  onChange={(nextVal) =>
                    setValues((prev) => ({ ...prev, [field.key]: nextVal }))
                  }
                  className="crm-input w-full px-3 py-2"
                />
              </div>
            )
          }

          if (field.field_type === 'date') {
            return (
              <div key={field.id}>
                <label className="block font-medium text-body mb-1">
                  {field.label}
                  {labelSuffix}
                </label>
                <DateTimePicker
                  mode="date"
                  value={values[field.key] ?? ''}
                  disabled={readOnly}
                  onChange={(nextVal) =>
                    setValues((prev) => ({ ...prev, [field.key]: nextVal }))
                  }
                />
              </div>
            )
          }

          if (field.field_type === 'single_select') {
            const opts = (field.options || []).map((opt) => ({ value: opt, label: opt }))
            return (
              <div key={field.id}>
                <label className="block font-medium text-body mb-1">
                  {field.label}
                  {labelSuffix}
                </label>
                <Select
                  value={values[field.key] ?? ''}
                  onChange={(nextVal) =>
                    setValues((prev) => ({ ...prev, [field.key]: nextVal }))
                  }
                  options={[{ value: '', label: 'Select an option...' }, ...opts]}
                  disabled={readOnly}
                />
              </div>
            )
          }

          if (field.field_type === 'checkbox') {
            return (
              <div key={field.id} className="pt-1">
                <Checkbox
                  checked={Boolean(values[field.key])}
                  disabled={readOnly}
                  onChange={(e) =>
                    setValues((prev) => ({ ...prev, [field.key]: e.target.checked }))
                  }
                  label={field.label}
                />
              </div>
            )
          }

          if (field.field_type === 'relation') {
            const targetObjKey = field.relation_target_object_key
            const targetLabel = targetLabelMap[targetObjKey] || targetObjKey
            const selectedSummary = isEdit ? record?.relations?.[field.key] || null : null
            return (
              <div key={field.id}>
                <label className="block font-medium text-body mb-1">
                  {field.label}
                  {labelSuffix}
                </label>
                <RecordRelationPicker
                  workspaceSlug={workspaceSlug}
                  objectKey={targetObjKey}
                  objectPluralLabel={`${targetLabel} records`}
                  value={values[field.key] ? String(values[field.key]) : ''}
                  selectedRecord={selectedSummary}
                  allowEmpty={!field.is_required}
                  emptyLabel={`No ${targetLabel}`}
                  placeholder={`Select ${targetLabel}...`}
                  disabled={readOnly}
                  onChange={(nextId) =>
                    setValues((prev) => ({ ...prev, [field.key]: nextId }))
                  }
                  onSessionExpired={onSessionExpired}
                />
              </div>
            )
          }

          return (
            <div key={field.id}>
              <label className="block font-medium text-body mb-1" htmlFor={`cr_${field.key}`}>
                {field.label}
                {labelSuffix}
              </label>
              <input
                id={`cr_${field.key}`}
                type="text"
                required={field.is_required}
                disabled={readOnly}
                maxLength={255}
                value={values[field.key] ?? ''}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                }
                className="crm-input w-full px-3 py-2"
              />
            </div>
          )
        })}

        {(!isEdit || record?.can_manage_sharing) && (
          <RecordSharingControl
            idPrefix="custom-record-sharing"
            visibility={visibility}
            sharedRoleId={sharedRoleId}
            roles={roles}
            disabled={saving}
            onChange={(next) => {
              if ('visibility' in next) setVisibility(next.visibility)
              if ('shared_role_id' in next) setSharedRoleId(next.shared_role_id)
            }}
          />
        )}

        <FeedbackNotice tone="danger" message={error} />

        <div className="flex items-center justify-end gap-2 pt-2 border-t crm-border">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? 'Saving...' : isEdit ? 'Save Changes' : `Create ${table?.name || 'Row'}`}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
