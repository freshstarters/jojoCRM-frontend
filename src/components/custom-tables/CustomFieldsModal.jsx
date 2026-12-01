import { useMemo, useState } from 'react'
import { Button } from '../Button.jsx'
import { Checkbox } from '../Checkbox.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { ArrowDownIcon, ArrowRightIcon, ArrowUpIcon } from '../Icons.jsx'
import { Modal } from '../Modal.jsx'
import { Select } from '../Select.jsx'

const BASE_FIELD_TYPE_OPTIONS = [
  { value: 'text', label: 'Text' },
  { value: 'long_text', label: 'Long text' },
  { value: 'number', label: 'Number' },
  { value: 'date', label: 'Date' },
  { value: 'single_select', label: 'Single-select' },
  { value: 'checkbox', label: 'Checkbox' },
  { value: 'relation', label: 'Many-to-one relation' },
  { value: 'script', label: 'Script' },
]

const RELATION_ON_DELETE_OPTIONS = [
  { value: 'restrict', label: 'Block delete (default)' },
  { value: 'set_null', label: 'Clear reference' },
]

const FIELD_TYPE_BADGE = {
  text: 'Text',
  long_text: 'Long text',
  number: 'Number',
  date: 'Date',
  single_select: 'Single-select',
  checkbox: 'Checkbox',
  relation: 'Many-to-one',
  script: 'Script',
}

export function CustomFieldsModal({
  open,
  table = null,
  relationTargets = [],
  sampleRecords = [],
  canEditSchema = false,
  canManageScripts = false,
  onClose,
  onCreateField,
  onUpdateField,
  onDeleteField,
  onReorderFields,
  onTestScript,
}) {
  const [editingFieldId, setEditingFieldId] = useState(null)
  const [label, setLabel] = useState('')
  const [fieldType, setFieldType] = useState('text')
  const [isRequired, setIsRequired] = useState(false)
  const [optionsText, setOptionsText] = useState('')
  const [relationTarget, setRelationTarget] = useState('')
  const [relationOnDelete, setRelationOnDelete] = useState('restrict')
  const [scriptExpression, setScriptExpression] = useState('')
  const [showScriptHelp, setShowScriptHelp] = useState(false)
  const [testRecordId, setTestRecordId] = useState('')
  const [testingScript, setTestingScript] = useState(false)
  const [testResult, setTestResult] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [confirmDeleteField, setConfirmDeleteField] = useState(null)

  const fields = useMemo(() => table?.fields || [], [table?.fields])

  const targetOptions = useMemo(() => {
    return (relationTargets || [])
      .filter((t) => t.object_key !== table?.object_key)
      .map((t) => ({
        value: t.object_key,
        label: t.is_custom ? `${t.label} (Custom)` : t.label,
      }))
  }, [relationTargets, table?.object_key])

  const fieldTypeOptions = useMemo(() => {
    return BASE_FIELD_TYPE_OPTIONS.map((opt) => ({
      ...opt,
      disabled: opt.value === 'script' && !canManageScripts,
    }))
  }, [canManageScripts])

  function resetForm() {
    setEditingFieldId(null)
    setLabel('')
    setFieldType('text')
    setIsRequired(false)
    setOptionsText('')
    setRelationTarget(targetOptions[0]?.value || '')
    setRelationOnDelete('restrict')
    setScriptExpression('')
    setTestResult(null)
    setTestRecordId(sampleRecords[0]?.id ? String(sampleRecords[0].id) : '')
    setError('')
    setConfirmDeleteField(null)
  }

  async function handleRunTestScript() {
    if (!onTestScript || !testRecordId || !scriptExpression.trim() || testingScript) return
    setTestingScript(true)
    setTestResult(null)
    try {
      const res = await onTestScript({
        record_id: Number(testRecordId),
        script_expression: scriptExpression,
      })
      setTestResult(res)
    } finally {
      setTestingScript(false)
    }
  }

  const openSyncKey = open ? `${table?.object_key || ''}` : ''
  const [prevOpenSyncKey, setPrevOpenSyncKey] = useState('')
  if (openSyncKey && prevOpenSyncKey !== openSyncKey) {
    setPrevOpenSyncKey(openSyncKey)
    setEditingFieldId(null)
    setLabel('')
    setFieldType('text')
    setIsRequired(false)
    setOptionsText('')
    setRelationTarget('')
    setRelationOnDelete('restrict')
    setScriptExpression('')
    setError('')
    setTestRecordId('')
    setTestResult(null)
    setConfirmDeleteField(null)
  } else if (!openSyncKey && prevOpenSyncKey) {
    setPrevOpenSyncKey('')
  }

  function startEdit(field) {
    setEditingFieldId(field.id)
    setLabel(field.label || '')
    setFieldType(field.field_type || 'text')
    setIsRequired(Boolean(field.is_required))
    setOptionsText((field.options || []).join('\n'))
    setRelationTarget(field.relation_target_object_key || '')
    setRelationOnDelete(field.relation_on_delete || 'restrict')
    setScriptExpression(field.script_expression || '')
    setError('')
    setConfirmDeleteField(null)
  }

  const editingField = useMemo(
    () => fields.find((f) => f.id === editingFieldId) || null,
    [fields, editingFieldId],
  )

  async function handleSaveField(e) {
    e.preventDefault()
    if (!canEditSchema || saving) return
    setError('')
    const parsedOptions = optionsText
      .split(/[\n,]+/)
      .map((item) => item.trim())
      .filter(Boolean)

    const payload = {
      label: label.trim(),
      is_required: fieldType === 'checkbox' || fieldType === 'script' ? false : isRequired,
    }
    if (!editingFieldId) {
      payload.field_type = fieldType
      if (fieldType === 'relation') {
        payload.relation_target_object_key = relationTarget
        payload.relation_on_delete = relationOnDelete
      }
    } else if (editingField?.field_type === 'relation') {
      payload.relation_on_delete = relationOnDelete
    }
    if (fieldType === 'single_select') {
      payload.options = parsedOptions
    }
    if (fieldType === 'script') {
      payload.script_expression = scriptExpression
    }

    setSaving(true)
    try {
      const res = editingFieldId
        ? await onUpdateField?.(editingFieldId, payload)
        : await onCreateField?.(payload)
      if (res?.ok === false) {
        setError(res.error || 'Could not save field.')
      } else {
        resetForm()
      }
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteConfirmed(field) {
    setSaving(true)
    setError('')
    try {
      const res = await onDeleteField?.(field.id)
      if (res?.ok === false) {
        setError(res.error || 'Could not delete field.')
      } else {
        resetForm()
      }
    } finally {
      setSaving(false)
    }
  }

  async function handleMove(index, delta) {
    const nextIndex = index + delta
    if (nextIndex < 0 || nextIndex >= fields.length) return
    const nextOrder = [...fields]
    const [moved] = nextOrder.splice(index, 1)
    nextOrder.splice(nextIndex, 0, moved)
    await onReorderFields?.(nextOrder.map((f) => f.id))
  }

  const targetLabelByKey = useMemo(() => {
    const map = {}
    for (const item of relationTargets || []) {
      map[item.object_key] = item.label
    }
    return map
  }, [relationTargets])

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Fields · ${table?.plural_name || 'Custom Table'}`}
      subtitle="Manage columns, many-to-one relations, and field order. Many-to-many is modeled with a third table."
      maxWidthClass="max-w-3xl"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Field list */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold text-main">
              Fields ({fields.length})
            </h4>
            {editingFieldId ? (
              <button
                type="button"
                onClick={resetForm}
                className="text-[11px] font-medium text-brand hover:underline"
              >
                + Add new field
              </button>
            ) : null}
          </div>
          <div className="space-y-1.5 max-h-[24rem] overflow-y-auto pr-1">
            {fields.map((field, index) => {
              const isScript = field.field_type === 'script'
              const canEditThis = canEditSchema && (!isScript || canManageScripts)
              return (
                <div
                  key={field.id}
                  className={`p-2.5 rounded-xl border crm-border flex items-center justify-between gap-2 text-xs ${
                    editingFieldId === field.id ? 'brand-soft' : 'crm-subtle'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-semibold text-main truncate">{field.label}</span>
                      {field.is_primary ? (
                        <span className="badge badge-info text-[10px]">Primary</span>
                      ) : null}
                      {field.is_required && !field.is_primary ? (
                        <span className="badge badge-warn text-[10px]">Required</span>
                      ) : null}
                    </div>
                    <div className="text-[11px] text-sub mt-0.5 flex items-center gap-1.5 flex-wrap">
                      <span>{FIELD_TYPE_BADGE[field.field_type] || field.field_type}</span>
                      {field.field_type === 'relation' && field.relation_target_object_key ? (
                        <span className="inline-flex items-center gap-1">
                          <ArrowRightIcon className="w-3 h-3" />
                          <span>
                            {targetLabelByKey[field.relation_target_object_key] || field.relation_target_object_key}
                          </span>
                        </span>
                      ) : null}
                    </div>
                  </div>
                  {canEditSchema ? (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleMove(index, -1)}
                        disabled={index === 0}
                        className="btn-secondary p-1 disabled:opacity-40 inline-flex items-center justify-center"
                        aria-label={`Move ${field.label} up`}
                        data-tooltip="Move up"
                      >
                        <ArrowUpIcon className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMove(index, 1)}
                        disabled={index === fields.length - 1}
                        className="btn-secondary p-1 disabled:opacity-40 inline-flex items-center justify-center"
                        aria-label={`Move ${field.label} down`}
                        data-tooltip="Move down"
                      >
                        <ArrowDownIcon className="w-3.5 h-3.5" />
                      </button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => startEdit(field)}
                        disabled={!canEditThis}
                      >
                        Edit
                      </Button>
                      {!field.is_primary ? (
                        <Button
                          type="button"
                          variant="danger"
                          size="sm"
                          onClick={() => setConfirmDeleteField(field)}
                          disabled={!canEditThis}
                        >
                          Del
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
        </div>

        {/* Add / Edit / Delete form */}
        <div className="p-3.5 rounded-xl border crm-border crm-subtle space-y-3 text-xs">
          {confirmDeleteField ? (
            <div className="space-y-3">
              <div className="font-semibold text-main">
                Delete field "{confirmDeleteField.label}"?
              </div>
              <p className="text-sub">
                Removing this field will clear its stored values across{' '}
                <span className="font-semibold text-main num-tabular">
                  {table?.record_count ?? 0}
                </span>{' '}
                row(s).
              </p>
              {error ? <FeedbackNotice tone="danger" message={error} /> : null}
              <div className="flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setConfirmDeleteField(null)}
                  disabled={saving}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  onClick={() => handleDeleteConfirmed(confirmDeleteField)}
                  disabled={saving}
                >
                  {saving ? 'Deleting...' : 'Delete Field'}
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSaveField} className="space-y-3">
              <div className="font-semibold text-main">
                {editingFieldId ? `Edit "${editingField?.label}"` : 'Add Field'}
              </div>

              <div>
                <label className="block font-medium text-body mb-1" htmlFor="cfLabel">
                  Field label *
                </label>
                <input
                  id="cfLabel"
                  type="text"
                  required
                  maxLength={100}
                  disabled={!canEditSchema}
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="e.g. Inspection Date"
                  className="crm-input w-full px-3 py-2"
                />
              </div>

              <div>
                <label className="block font-medium text-body mb-1">Field type</label>
                <Select
                  value={fieldType}
                  onChange={setFieldType}
                  options={fieldTypeOptions}
                  disabled={!canEditSchema || Boolean(editingFieldId)}
                />
                {!canManageScripts && !editingFieldId ? (
                  <p className="text-[11px] text-sub mt-1">
                    Script fields require the Scripts switch on your role.
                  </p>
                ) : null}
              </div>

              {fieldType === 'single_select' ? (
                <div>
                  <label className="block font-medium text-body mb-1" htmlFor="cfOptions">
                    Select options (one per line or comma-separated) *
                  </label>
                  <textarea
                    id="cfOptions"
                    rows={3}
                    disabled={!canEditSchema}
                    value={optionsText}
                    onChange={(e) => setOptionsText(e.target.value)}
                    placeholder={'Pass\nPending\nFail'}
                    className="crm-input w-full px-3 py-2"
                  />
                </div>
              ) : null}

              {fieldType === 'relation' ? (
                <div className="space-y-2.5">
                  <div>
                    <label className="block font-medium text-body mb-1">
                      Target object (Many-to-one)
                    </label>
                    <Select
                      value={relationTarget}
                      onChange={setRelationTarget}
                      options={targetOptions}
                      disabled={!canEditSchema || Boolean(editingFieldId)}
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-body mb-1">
                      When target record is deleted
                    </label>
                    <Select
                      value={relationOnDelete}
                      onChange={setRelationOnDelete}
                      options={RELATION_ON_DELETE_OPTIONS}
                      disabled={!canEditSchema}
                    />
                  </div>
                </div>
              ) : null}

              {fieldType === 'script' ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block font-medium text-body" htmlFor="cfScriptExpr">
                      Script expression (1s sandbox)
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowScriptHelp((prev) => !prev)}
                      className="text-[11px] font-medium text-brand hover:underline"
                    >
                      {showScriptHelp ? 'Hide reference' : 'Function reference'}
                    </button>
                  </div>
                  <textarea
                    id="cfScriptExpr"
                    rows={3}
                    disabled={!canEditSchema || !canManageScripts}
                    value={scriptExpression}
                    onChange={(e) => {
                      setScriptExpression(e.target.value)
                      setTestResult(null)
                    }}
                    placeholder="e.g. IF(score >= 80, 'Pass', 'Review')"
                    className="crm-input w-full px-3 py-2 font-mono text-[11px]"
                  />
                  {showScriptHelp ? (
                    <div className="p-2.5 rounded-lg border crm-border bg-[var(--bg-inset)] text-[11px] text-sub space-y-1">
                      <div>
                        <span className="font-semibold text-main">Logic &amp; Math:</span>{' '}
                        IF(cond, a, b), IS_EMPTY(x), COALESCE(...), ROUND, ABS, FLOOR, CEIL, POW
                      </div>
                      <div>
                        <span className="font-semibold text-main">Text &amp; Dates:</span>{' '}
                        CONCAT, UPPER, LOWER, TRIM, LEN, CONTAINS, TODAY(), DATE_ADD(d, days), DATE_DIFF(d1, d2)
                      </div>
                      <div>
                        <span className="font-semibold text-main">Relations &amp; Rollups:</span>{' '}
                        LOOKUP(rel_key, field), SUM/COUNT/MIN/MAX(child_table, field)
                      </div>
                      <div>
                        <span className="font-semibold text-main">Workspace &amp; HTTP:</span>{' '}
                        SET(field, val), GET_RECORD(obj, id, field), WRITE_RECORD(obj, id, field, val), HTTP_GET(url), JSON_GET(res, path)
                      </div>
                    </div>
                  ) : null}
                  {canManageScripts && sampleRecords.length > 0 && onTestScript ? (
                    <div className="p-2.5 rounded-lg border crm-border space-y-2">
                      <div className="text-[11px] font-medium text-body">Test against a row</div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 min-w-0">
                          <Select
                            value={testRecordId}
                            onChange={setTestRecordId}
                            options={sampleRecords.map((r) => ({
                              value: String(r.id),
                              label: `${r.primary_label || r.code || `#${r.id}`}`,
                            }))}
                            disabled={testingScript}
                          />
                        </div>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={testingScript || !scriptExpression.trim() || !testRecordId}
                          onClick={handleRunTestScript}
                        >
                          {testingScript ? 'Running...' : 'Test Script'}
                        </Button>
                      </div>
                      {testResult ? (
                        testResult.ok ? (
                          <div className="text-[11px] text-main flex items-center justify-between gap-2 pt-1">
                            <span>
                              Result:{' '}
                              <span className="font-mono font-semibold">
                                {testResult.value === null || testResult.value === undefined
                                  ? 'null'
                                  : String(testResult.value)}
                              </span>
                            </span>
                            <span className="text-sub num-tabular">{testResult.duration_ms} ms</span>
                          </div>
                        ) : (
                          <FeedbackNotice tone="danger" message={testResult.error || 'Script failed.'} />
                        )
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : null}

              {!editingField?.is_primary && fieldType !== 'checkbox' && fieldType !== 'script' ? (
                <Checkbox
                  checked={isRequired}
                  onChange={(e) => setIsRequired(e.target.checked)}
                  disabled={!canEditSchema}
                  label="Required field"
                />
              ) : null}

              {error ? <FeedbackNotice tone="danger" message={error} /> : null}

              {canEditSchema ? (
                <div className="flex items-center justify-end gap-2 pt-1">
                  {editingFieldId ? (
                    <Button type="button" variant="secondary" size="sm" onClick={resetForm}>
                      Cancel Edit
                    </Button>
                  ) : null}
                  <Button type="submit" variant="primary" size="sm" disabled={saving || !label.trim()}>
                    {saving ? 'Saving...' : editingFieldId ? 'Update Field' : 'Add Field'}
                  </Button>
                </div>
              ) : null}
            </form>
          )}
        </div>
      </div>
    </Modal>
  )
}
