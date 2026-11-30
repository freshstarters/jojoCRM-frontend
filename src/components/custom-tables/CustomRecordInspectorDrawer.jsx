import { useEffect, useState } from 'react'
import { isFieldHidden, isFieldReadOnly } from '../../service/crmService.js'
import { Button } from '../Button.jsx'
import { Checkbox } from '../Checkbox.jsx'
import { DateTimePicker } from '../DateTimePicker.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { NumberInput } from '../NumberInput.jsx'
import { Select } from '../Select.jsx'
import { RecordInspectorDrawer } from '../crm/RecordInspectorDrawer.jsx'
import { RecordRelationPicker } from '../crm/RecordRelationPicker.jsx'

export function CustomRecordInspectorDrawer({
  open,
  table = null,
  record = null,
  fieldRights = {},
  relationTargets = [],
  workspaceSlug = '',
  userTimezone = 'Africa/Accra',
  assignees = [],
  roles = [],
  permissions = null,
  loading = false,
  saving = false,
  deleting = false,
  error = '',
  notice = '',
  canUpdate = false,
  canDelete = false,
  canManageScripts = false,
  rerunningScripts = false,
  auditRefreshKey = 0,
  onClose,
  onSave,
  onDelete,
  onRerunScripts,
  onActivityChanged,
  onOpenLinkedRecord,
  onSessionExpired,
}) {
  const fields = table?.fields || []
  const [draftValues, setDraftValues] = useState({})
  const [visibility, setVisibility] = useState('workspace')
  const [sharedRoleId, setSharedRoleId] = useState('')

  useEffect(() => {
    if (!record) return
    const next = {}
    for (const field of fields) {
      if (field.field_type === 'script') continue
      const current = record?.values?.[field.key] ?? record?.[field.key]
      next[field.key] = field.field_type === 'checkbox' ? Boolean(current) : current ?? ''
    }
    setDraftValues(next)
    setVisibility(record.visibility || 'workspace')
    setSharedRoleId(record.shared_role_id ? String(record.shared_role_id) : '')
  }, [record, fields])

  const targetLabelMap = {}
  for (const t of relationTargets || []) {
    targetLabelMap[t.object_key] = t.label
  }

  function handleSave(e) {
    e?.preventDefault?.()
    if (!canUpdate || saving) return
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
      const val = draftValues[field.key]
      if (field.field_type === 'relation') {
        payload.values[field.key] = val ? Number(val) : null
      } else {
        payload.values[field.key] = val
      }
    }
    onSave?.(payload)
  }

  return (
    <RecordInspectorDrawer
      open={open}
      onClose={onClose}
      objectKey={table?.object_key || ''}
      objectLabel={table?.name || 'Custom Row'}
      assignees={assignees}
      roles={roles}
      workspaceSlug={workspaceSlug}
      userTimezone={userTimezone}
      permissions={permissions}
      record={record}
      loading={loading}
      saving={saving}
      deleting={deleting}
      error={error}
      notice={notice}
      canUpdate={canUpdate}
      canDelete={canDelete}
      sharingValue={{ visibility, shared_role_id: sharedRoleId }}
      onSharingChange={(next) => {
        if ('visibility' in next) setVisibility(next.visibility)
        if ('shared_role_id' in next) setSharedRoleId(next.shared_role_id)
      }}
      onSave={handleSave}
      onDelete={onDelete}
      onActivityChanged={onActivityChanged}
      auditRefreshKey={auditRefreshKey}
      onOpenLinkedRecord={onOpenLinkedRecord}
      onSessionExpired={onSessionExpired}
      badgeText={record?.code || ''}
    >
      <div className="space-y-3 text-xs">
        {fields.some((f) => f.field_type === 'script') && canUpdate && canManageScripts && onRerunScripts ? (
          <div className="flex items-center justify-between gap-2 pb-1">
            <span className="text-[11px] text-sub">
              Computed script fields update automatically on save.
            </span>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={rerunningScripts || saving}
              onClick={onRerunScripts}
            >
              {rerunningScripts ? 'Running...' : 'Re-run Scripts'}
            </Button>
          </div>
        ) : null}
        {fields.map((field) => {
          if (isFieldHidden(fieldRights, field.key)) return null
          const readOnly = !canUpdate || isFieldReadOnly(fieldRights, field.key)

          if (field.field_type === 'script') {
            const scriptVal = record?.values?.[field.key] ?? record?.[field.key]
            const meta = record?.script_meta?.[field.key] || null
            const hasError = meta?.status === 'error'
            const displayVal =
              scriptVal === null || scriptVal === undefined || scriptVal === ''
                ? '—'
                : typeof scriptVal === 'boolean'
                  ? scriptVal
                    ? 'Yes'
                    : 'No'
                  : String(scriptVal)
            return (
              <div key={field.id} className="p-2.5 rounded-xl crm-subtle border crm-border space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-body">{field.label}</span>
                  <div className="flex items-center gap-1.5">
                    {meta?.duration_ms !== undefined ? (
                      <span className="text-[10px] text-sub num-tabular">
                        {meta.duration_ms} ms
                      </span>
                    ) : null}
                    <span className={`badge ${hasError ? 'badge-danger' : 'badge-info'} text-[10px]`}>
                      {hasError ? 'Error' : 'Script'}
                    </span>
                  </div>
                </div>
                <div className="text-xs font-semibold text-main num-tabular break-all">
                  {displayVal}
                </div>
                {hasError && meta?.error ? (
                  <FeedbackNotice tone="danger" message={meta.error} />
                ) : null}
                {field.script_expression ? (
                  <div className="text-[10px] font-mono text-sub truncate" title={field.script_expression}>
                    {field.script_expression}
                  </div>
                ) : null}
              </div>
            )
          }

          if (field.field_type === 'long_text') {
            return (
              <div key={field.id}>
                <label className="block font-medium text-body mb-1">{field.label}</label>
                <textarea
                  rows={3}
                  disabled={readOnly}
                  value={draftValues[field.key] ?? ''}
                  onChange={(e) =>
                    setDraftValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                  }
                  className="crm-input w-full px-3 py-2"
                />
              </div>
            )
          }

          if (field.field_type === 'number') {
            return (
              <div key={field.id}>
                <label className="block font-medium text-body mb-1">{field.label}</label>
                <NumberInput
                  disabled={readOnly}
                  value={draftValues[field.key] ?? ''}
                  onChange={(nextVal) =>
                    setDraftValues((prev) => ({ ...prev, [field.key]: nextVal }))
                  }
                  className="crm-input w-full px-3 py-2"
                />
              </div>
            )
          }

          if (field.field_type === 'date') {
            return (
              <div key={field.id}>
                <label className="block font-medium text-body mb-1">{field.label}</label>
                <DateTimePicker
                  mode="date"
                  disabled={readOnly}
                  value={draftValues[field.key] ?? ''}
                  onChange={(nextVal) =>
                    setDraftValues((prev) => ({ ...prev, [field.key]: nextVal }))
                  }
                />
              </div>
            )
          }

          if (field.field_type === 'single_select') {
            const opts = (field.options || []).map((opt) => ({ value: opt, label: opt }))
            return (
              <div key={field.id}>
                <label className="block font-medium text-body mb-1">{field.label}</label>
                <Select
                  value={draftValues[field.key] ?? ''}
                  onChange={(nextVal) =>
                    setDraftValues((prev) => ({ ...prev, [field.key]: nextVal }))
                  }
                  options={[{ value: '', label: 'None' }, ...opts]}
                  disabled={readOnly}
                />
              </div>
            )
          }

          if (field.field_type === 'checkbox') {
            return (
              <div key={field.id} className="pt-1">
                <Checkbox
                  checked={Boolean(draftValues[field.key])}
                  disabled={readOnly}
                  onChange={(e) =>
                    setDraftValues((prev) => ({ ...prev, [field.key]: e.target.checked }))
                  }
                  label={field.label}
                />
              </div>
            )
          }

          if (field.field_type === 'relation') {
            const targetObjKey = field.relation_target_object_key
            const targetLabel = targetLabelMap[targetObjKey] || targetObjKey
            const selectedSummary = record?.relations?.[field.key] || null
            return (
              <div key={field.id}>
                <label className="block font-medium text-body mb-1">{field.label}</label>
                <RecordRelationPicker
                  workspaceSlug={workspaceSlug}
                  objectKey={targetObjKey}
                  objectPluralLabel={`${targetLabel} records`}
                  value={draftValues[field.key] ? String(draftValues[field.key]) : ''}
                  selectedRecord={selectedSummary}
                  allowEmpty={!field.is_required}
                  emptyLabel={`No ${targetLabel}`}
                  placeholder={`Select ${targetLabel}...`}
                  disabled={readOnly}
                  onChange={(nextId) =>
                    setDraftValues((prev) => ({ ...prev, [field.key]: nextId }))
                  }
                  onSessionExpired={onSessionExpired}
                />
              </div>
            )
          }

          return (
            <div key={field.id}>
              <label className="block font-medium text-body mb-1">{field.label}</label>
              <input
                type="text"
                disabled={readOnly}
                maxLength={255}
                value={draftValues[field.key] ?? ''}
                onChange={(e) =>
                  setDraftValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                }
                className="crm-input w-full px-3 py-2"
              />
            </div>
          )
        })}
      </div>
    </RecordInspectorDrawer>
  )
}
