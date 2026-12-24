import { useEffect, useMemo, useState } from 'react'
import {
  ACTION_TYPE_OPTIONS,
  CONDITION_OPERATOR_OPTIONS,
  TRIGGER_OPTIONS,
  VISIBILITY_OPTIONS,
} from '../../service/automationService.js'
import { Button } from '../Button.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { Modal } from '../Modal.jsx'
import { Select } from '../Select.jsx'
import { Switch } from '../Switch.jsx'

function makeEmptyAction(type = 'in_app_notification') {
  if (type === 'create_record') {
    return { type, config: { object_key: '', fieldsJson: '{\n  "summary": ""\n}' } }
  }
  if (type === 'update_record') {
    return { type, config: { object_key: '', record_id: '', fieldsJson: '{\n  "notes": ""\n}' } }
  }
  if (type === 'send_email') {
    return {
      type,
      config: {
        sender_mode: 'transactional',
        to: '{{record.email}}',
        subject: 'Update on {{record.label}}',
        body: 'Hello, {{record.label}} was updated.',
      },
    }
  }
  if (type === 'webhook') {
    return {
      type,
      config: { url: 'https://', method: 'POST', payloadJson: '{}' },
    }
  }
  if (type === 'run_script') {
    return {
      type,
      config: { table_key: '', script_field_key: '', record_id: '' },
    }
  }
  if (type === 'run_agent') {
    return {
      type,
      config: {
        instruction: '',
        allowed_objects: [],
        allow_send_email: false,
        email_sender_mode: 'connected_mailbox',
      },
    }
  }
  return {
    type: 'in_app_notification',
    config: {
      recipient_mode: 'record_owner',
      recipient_user_id: '',
      recipient_role_id: '',
      title: 'Automation alert',
      message: '{{record.label}} matched rule conditions.',
    },
  }
}

function hydrateBranchActions(actions = []) {
  return (actions || []).map((act) => {
    const cfg = act.config || {}
    if (act.type === 'create_record' || act.type === 'update_record') {
      return {
        type: act.type,
        config: {
          ...cfg,
          fieldsJson: JSON.stringify(cfg.fields || {}, null, 2),
        },
      }
    }
    if (act.type === 'webhook') {
      return {
        type: 'webhook',
        config: {
          ...cfg,
          payloadJson: JSON.stringify(cfg.payload || {}, null, 2),
        },
      }
    }
    return { type: act.type, config: { ...cfg } }
  })
}

function serializeBranchActions(actions = []) {
  return actions.map((act) => {
    const cfg = act.config || {}
    if (act.type === 'create_record' || act.type === 'update_record') {
      let fields
      try {
        fields = JSON.parse(cfg.fieldsJson || '{}')
      } catch {
        throw new Error(`Invalid JSON in ${act.type} fields.`)
      }
      return {
        type: act.type,
        config: {
          object_key: cfg.object_key || '',
          ...(act.type === 'update_record' ? { record_id: cfg.record_id || '' } : {}),
          fields,
        },
      }
    }
    if (act.type === 'webhook') {
      let payload
      try {
        payload = cfg.payloadJson ? JSON.parse(cfg.payloadJson) : {}
      } catch {
        throw new Error('Invalid JSON in webhook payload.')
      }
      return {
        type: 'webhook',
        config: {
          url: cfg.url || '',
          method: cfg.method || 'POST',
          payload,
        },
      }
    }
    return { type: act.type, config: { ...cfg } }
  })
}

function isLikelyPrivateOrHttpUrl(rawUrl) {
  const txt = String(rawUrl || '').trim().toLowerCase()
  if (!txt) return false
  if (!txt.startsWith('https://')) return true
  return (
    txt.includes('localhost') ||
    txt.includes('127.0.0.1') ||
    txt.includes('169.254.') ||
    txt.includes('10.') ||
    txt.includes('192.168.') ||
    txt.includes('[::1]')
  )
}

export function AutomationEditorModal({
  open,
  rule,
  metadata,
  onClose,
  onSave,
  saving = false,
}) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [triggerType, setTriggerType] = useState('record_created')
  const [triggerObjectKey, setTriggerObjectKey] = useState('')
  const [fieldChangedKey, setFieldChangedKey] = useState('')
  const [fieldChangedFrom, setFieldChangedFrom] = useState('')
  const [fieldChangedTo, setFieldChangedTo] = useState('')
  const [dateFieldKey, setDateFieldKey] = useState('')
  const [dateOffsetDays, setDateOffsetDays] = useState('0')
  const [conditionMatch, setConditionMatch] = useState('all')
  const [conditions, setConditions] = useState([])
  const [ifActions, setIfActions] = useState([])
  const [elseActions, setElseActions] = useState([])
  const [visibility, setVisibility] = useState('workspace')
  const [sharedRoleId, setSharedRoleId] = useState('')
  const [runAsValue, setRunAsValue] = useState('owner')
  const [formError, setFormError] = useState('')

  const objects = useMemo(() => metadata?.objects || [], [metadata?.objects])
  const scriptFields = metadata?.script_fields || []
  const roles = useMemo(() => metadata?.roles || [], [metadata?.roles])
  const users = metadata?.users || []
  const inventoryEnabled = Boolean(metadata?.inventory_enabled)
  const isOwner = Boolean(metadata?.is_owner)
  const canManageAgent = Boolean(metadata?.can_manage_unattended_agent)
  const agentAllowedObjects = useMemo(
    () => metadata?.agent_allowed_objects || [],
    [metadata?.agent_allowed_objects]
  )
  const aiConfigured = metadata?.ai_configured !== false

  const triggerOptions = useMemo(
    () =>
      TRIGGER_OPTIONS.filter((opt) => opt.value !== 'low_stock' || inventoryEnabled),
    [inventoryEnabled]
  )

  const objectOptions = useMemo(
    () =>
      objects
        .filter((obj) => triggerType === 'low_stock' || obj.object_key !== 'inventory_stock')
        .map((obj) => ({
          value: obj.object_key,
          label: obj.is_custom ? `${obj.label} (Custom)` : obj.label,
        })),
    [objects, triggerType]
  )

  const selectedObjectFields = useMemo(() => {
    const found = objects.find((o) => o.object_key === triggerObjectKey)
    return (found?.fields || []).map((f) => ({ value: f.key, label: f.label }))
  }, [objects, triggerObjectKey])

  useEffect(() => {
    if (!open) return undefined
    let cancelled = false
    Promise.resolve().then(() => {
      if (cancelled) return
      setFormError('')
      if (rule) {
        setName(rule.name || '')
        setDescription(rule.description || '')
        setIsActive(Boolean(rule.is_active))
        setTriggerType(rule.trigger_type || 'record_created')
        setTriggerObjectKey(rule.trigger_object_key || '')
        const cfg = rule.trigger_config || {}
        setFieldChangedKey(cfg.field_key || '')
        setFieldChangedFrom(cfg.from_value ?? '')
        setFieldChangedTo(cfg.to_value ?? '')
        setDateFieldKey(cfg.field_key || '')
        setDateOffsetDays(String(cfg.offset_days ?? 0))
        setConditionMatch(rule.condition_match || 'all')
        setConditions(rule.conditions || [])
        setIfActions(hydrateBranchActions(rule.if_actions || []))
        setElseActions(hydrateBranchActions(rule.else_actions || []))
        setVisibility(rule.visibility || 'workspace')
        setSharedRoleId(rule.shared_role_id ? String(rule.shared_role_id) : '')
        setRunAsValue(
          rule.run_as_is_owner ? 'owner' : rule.run_as_role_id ? String(rule.run_as_role_id) : 'owner'
        )
      } else {
        const defaultObj = objects.find((o) => o.object_key !== 'inventory_stock')?.object_key || ''
        setName('')
        setDescription('')
        setIsActive(true)
        setTriggerType('record_created')
        setTriggerObjectKey(defaultObj)
        setFieldChangedKey('')
        setFieldChangedFrom('')
        setFieldChangedTo('')
        setDateFieldKey('')
        setDateOffsetDays('0')
        setConditionMatch('all')
        setConditions([])
        setIfActions([makeEmptyAction('in_app_notification')])
        setElseActions([])
        setVisibility('workspace')
        setSharedRoleId(roles[0]?.id ? String(roles[0].id) : '')
        setRunAsValue('owner')
      }
    })
    return () => {
      cancelled = true
    }
  }, [open, rule, objects, roles])

  function handleSubmit(event) {
    event.preventDefault()
    setFormError('')
    if (!name.trim()) {
      setFormError('Rule name is required.')
      return
    }
    let triggerConfig = {}
    if (triggerType === 'field_changed') {
      triggerConfig = {
        field_key: fieldChangedKey.trim(),
        from_value: fieldChangedFrom,
        to_value: fieldChangedTo,
      }
    } else if (triggerType === 'date_offset') {
      triggerConfig = {
        field_key: dateFieldKey.trim(),
        offset_days: Number(dateOffsetDays || 0),
      }
    }

    let serializedIf
    let serializedElse
    try {
      serializedIf = serializeBranchActions(ifActions)
      serializedElse = serializeBranchActions(elseActions)
    } catch (err) {
      setFormError(err.message || 'Check action configuration.')
      return
    }

    const payload = {
      name: name.trim(),
      description: description.trim(),
      is_active: isActive,
      trigger_type: triggerType,
      trigger_object_key: triggerType === 'low_stock' ? 'inventory_stock' : triggerObjectKey,
      trigger_config: triggerConfig,
      condition_match: conditionMatch,
      conditions,
      if_actions: serializedIf,
      else_actions: serializedElse,
      visibility,
      shared_role_id: visibility === 'role' && sharedRoleId ? Number(sharedRoleId) : null,
    }
    if (isOwner) {
      if (runAsValue === 'owner') {
        payload.run_as_is_owner = true
      } else {
        payload.run_as_is_owner = false
        payload.run_as_role_id = Number(runAsValue)
      }
    }

    onSave(payload, setFormError)
  }

  function renderBranchEditor(branchLabel, actions, setActions) {
    const scriptCount = actions.filter((a) => a.type === 'run_script').length
    const agentCount = actions.filter((a) => a.type === 'run_agent').length

    function updateAction(idx, patch) {
      setActions((prev) => prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)))
    }
    function updateActionConfig(idx, cfgPatch) {
      setActions((prev) =>
        prev.map((item, i) =>
          i === idx ? { ...item, config: { ...(item.config || {}), ...cfgPatch } } : item
        )
      )
    }

    return (
      <div className="crm-subtle p-3.5 rounded-xl space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-semibold text-main">{branchLabel} actions</h4>
            <p className="text-[11px] text-sub">
              Max 1 S5.2 script action per branch. No loops or custom code steps.
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            className="px-2.5 py-1 text-[11px]"
            onClick={() => setActions((prev) => [...prev, makeEmptyAction('in_app_notification')])}
          >
            Add action
          </Button>
        </div>

        {actions.length === 0 ? (
          <p className="text-[11px] text-sub">No actions in this branch.</p>
        ) : null}

        {agentCount > 1 ? (
          <FeedbackNotice
            tone="warn"
            message="Only the first unattended agent step runs per automation run. Additional agent steps in the same run are skipped."
          />
        ) : null}

        {actions.map((act, idx) => {
          const cfg = act.config || {}
          const availableTypes = ACTION_TYPE_OPTIONS.filter((opt) => {
            if (opt.value === 'run_script') {
              return act.type === 'run_script' || scriptCount === 0
            }
            if (opt.value === 'run_agent') {
              return act.type === 'run_agent' || canManageAgent
            }
            return true
          })
          return (
            <div key={idx} className="crm-card p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="w-52">
                  <Select
                    value={act.type}
                    options={availableTypes}
                    ariaLabel={`${branchLabel} action ${idx + 1} type`}
                    onChange={(nextType) => updateAction(idx, makeEmptyAction(nextType))}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setActions((prev) => prev.filter((_, i) => i !== idx))}
                  className="text-[11px] text-rose-600 hover:underline"
                >
                  Remove
                </button>
              </div>

              {act.type === 'send_email' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="block text-[11px] text-sub mb-1">Sender mode</label>
                    <Select
                      value={cfg.sender_mode || 'transactional'}
                      options={[
                        { value: 'transactional', label: 'Transactional SMTP' },
                        { value: 'connected_mailbox', label: 'Connected Mailbox' },
                      ]}
                      onChange={(val) => updateActionConfig(idx, { sender_mode: val })}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-sub mb-1">To</label>
                    <input
                      className="crm-input w-full px-2.5 py-1.5 text-xs"
                      value={cfg.to || ''}
                      onChange={(e) => updateActionConfig(idx, { to: e.target.value })}
                      placeholder="{{record.email}}"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] text-sub mb-1">Subject</label>
                    <input
                      className="crm-input w-full px-2.5 py-1.5 text-xs"
                      value={cfg.subject || ''}
                      onChange={(e) => updateActionConfig(idx, { subject: e.target.value })}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] text-sub mb-1">Body</label>
                    <textarea
                      rows={2}
                      className="crm-input w-full px-2.5 py-1.5 text-xs"
                      value={cfg.body || ''}
                      onChange={(e) => updateActionConfig(idx, { body: e.target.value })}
                    />
                  </div>
                </div>
              ) : null}

              {act.type === 'in_app_notification' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="block text-[11px] text-sub mb-1">Recipients</label>
                    <Select
                      value={cfg.recipient_mode || 'record_owner'}
                      options={[
                        { value: 'record_owner', label: 'Record owner' },
                        { value: 'rule_owner', label: 'Rule owner' },
                        { value: 'specific_user', label: 'Specific user' },
                        { value: 'role', label: 'Role members' },
                        { value: 'workspace_all', label: 'All workspace users' },
                      ]}
                      onChange={(val) => updateActionConfig(idx, { recipient_mode: val })}
                    />
                  </div>
                  {cfg.recipient_mode === 'specific_user' ? (
                    <div>
                      <label className="block text-[11px] text-sub mb-1">User</label>
                      <Select
                        value={cfg.recipient_user_id ? String(cfg.recipient_user_id) : ''}
                        options={users.map((u) => ({ value: String(u.id), label: u.name || u.email }))}
                        placeholder="Select user..."
                        onChange={(val) => updateActionConfig(idx, { recipient_user_id: Number(val) })}
                      />
                    </div>
                  ) : null}
                  {cfg.recipient_mode === 'role' ? (
                    <div>
                      <label className="block text-[11px] text-sub mb-1">Role</label>
                      <Select
                        value={cfg.recipient_role_id ? String(cfg.recipient_role_id) : ''}
                        options={roles.map((r) => ({ value: String(r.id), label: r.name }))}
                        placeholder="Select role..."
                        onChange={(val) => updateActionConfig(idx, { recipient_role_id: Number(val) })}
                      />
                    </div>
                  ) : null}
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] text-sub mb-1">Title</label>
                    <input
                      className="crm-input w-full px-2.5 py-1.5 text-xs"
                      value={cfg.title || ''}
                      onChange={(e) => updateActionConfig(idx, { title: e.target.value })}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] text-sub mb-1">Message</label>
                    <input
                      className="crm-input w-full px-2.5 py-1.5 text-xs"
                      value={cfg.message || ''}
                      onChange={(e) => updateActionConfig(idx, { message: e.target.value })}
                    />
                  </div>
                </div>
              ) : null}

              {act.type === 'webhook' ? (
                <div className="space-y-2 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] text-sub mb-1">HTTPS URL</label>
                      <input
                        className="crm-input w-full px-2.5 py-1.5 text-xs"
                        value={cfg.url || ''}
                        onChange={(e) => updateActionConfig(idx, { url: e.target.value })}
                        placeholder="https://example.com/hook"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-sub mb-1">Method</label>
                      <Select
                        value={cfg.method || 'POST'}
                        options={['POST', 'PUT', 'PATCH', 'GET', 'DELETE'].map((m) => ({
                          value: m,
                          label: m,
                        }))}
                        onChange={(val) => updateActionConfig(idx, { method: val })}
                      />
                    </div>
                  </div>
                  {isLikelyPrivateOrHttpUrl(cfg.url) ? (
                    <FeedbackNotice
                      tone="warn"
                      message="Private, loopback, link-local, or non-HTTPS URLs are refused at runtime and logged in execution history."
                    />
                  ) : null}
                  <div>
                    <label className="block text-[11px] text-sub mb-1">JSON payload (optional)</label>
                    <textarea
                      rows={2}
                      className="crm-input w-full px-2.5 py-1.5 text-xs font-mono"
                      value={cfg.payloadJson || '{}'}
                      onChange={(e) => updateActionConfig(idx, { payloadJson: e.target.value })}
                    />
                  </div>
                </div>
              ) : null}

              {(act.type === 'create_record' || act.type === 'update_record') ? (
                <div className="space-y-2 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] text-sub mb-1">Target object</label>
                      <Select
                        value={cfg.object_key || ''}
                        options={objectOptions}
                        placeholder={
                          act.type === 'update_record' ? 'Same as trigger object' : 'Select object...'
                        }
                        onChange={(val) => updateActionConfig(idx, { object_key: val })}
                      />
                    </div>
                    {act.type === 'update_record' ? (
                      <div>
                        <label className="block text-[11px] text-sub mb-1">
                          Record ID (blank = triggering record)
                        </label>
                        <input
                          className="crm-input w-full px-2.5 py-1.5 text-xs"
                          value={cfg.record_id || ''}
                          onChange={(e) => updateActionConfig(idx, { record_id: e.target.value })}
                          placeholder="{{record.id}}"
                        />
                      </div>
                    ) : null}
                  </div>
                  <div>
                    <label className="block text-[11px] text-sub mb-1">Fields (JSON)</label>
                    <textarea
                      rows={3}
                      className="crm-input w-full px-2.5 py-1.5 text-xs font-mono"
                      value={cfg.fieldsJson || '{}'}
                      onChange={(e) => updateActionConfig(idx, { fieldsJson: e.target.value })}
                    />
                  </div>
                </div>
              ) : null}

              {act.type === 'run_script' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] text-sub mb-1">S5.2 Custom Table Script Field</label>
                    <Select
                      value={
                        cfg.table_key && cfg.script_field_key
                          ? `${cfg.table_key}::${cfg.script_field_key}`
                          : ''
                      }
                      options={scriptFields.map((sf) => ({
                        value: `${sf.table_key}::${sf.script_field_key}`,
                        label: sf.label,
                      }))}
                      placeholder={
                        scriptFields.length ? 'Select script field...' : 'No S5.2 script fields exist'
                      }
                      onChange={(val) => {
                        const [tk, sk] = String(val || '').split('::')
                        updateActionConfig(idx, { table_key: tk || '', script_field_key: sk || '' })
                      }}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] text-sub mb-1">
                      Target CustomRecord ID (optional when trigger is same table)
                    </label>
                    <input
                      className="crm-input w-full px-2.5 py-1.5 text-xs"
                      value={cfg.record_id || ''}
                      onChange={(e) => updateActionConfig(idx, { record_id: e.target.value })}
                      placeholder="Auto-targets triggering record"
                    />
                  </div>
                </div>
              ) : null}

              {act.type === 'run_agent' ? (
                <div className="space-y-3 text-xs">
                  {!aiConfigured ? (
                    <FeedbackNotice
                      tone="warn"
                      message="AI provider credentials are not configured on the server. This step will fail closed until configured."
                    />
                  ) : null}
                  <div>
                    <label className="block text-[11px] text-sub mb-1">
                      Instruction (supports {'{{record.*}}'} placeholders)
                    </label>
                    <textarea
                      rows={3}
                      className="crm-input w-full px-2.5 py-1.5 text-xs"
                      value={cfg.instruction || ''}
                      onChange={(e) => updateActionConfig(idx, { instruction: e.target.value })}
                      placeholder="e.g. Summarize the issue, update the ticket priority, and create a follow-up task."
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-[11px] text-sub">
                      Objects the agent may change
                    </label>
                    <p className="text-[11px] text-sub">
                      Cannot change billing/commercial records (invoices, payments, subscriptions, contracts, policies), roles, scripts, or automations.
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 pt-1">
                      {agentAllowedObjects.map((obj) => {
                        const current = Array.isArray(cfg.allowed_objects)
                          ? cfg.allowed_objects
                          : []
                        const checked = current.includes(obj.object_key)
                        return (
                          <label
                            key={obj.object_key}
                            className="flex items-center gap-1.5 text-[11px] text-body cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                const next = e.target.checked
                                  ? [...current, obj.object_key]
                                  : current.filter((k) => k !== obj.object_key)
                                updateActionConfig(idx, { allowed_objects: next })
                              }}
                              className="rounded border crm-border"
                            />
                            <span className="truncate">
                              {obj.label}
                              {obj.is_custom ? ' (Custom)' : ''}
                            </span>
                          </label>
                        )
                      })}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 items-center">
                    <Switch
                      checked={Boolean(cfg.allow_send_email)}
                      onChange={(val) => updateActionConfig(idx, { allow_send_email: val })}
                      label="Allow sending email (no confirmation)"
                    />
                    {cfg.allow_send_email ? (
                      <div>
                        <label className="block text-[11px] text-sub mb-1">Email sender mode</label>
                        <Select
                          value={cfg.email_sender_mode || 'connected_mailbox'}
                          options={[
                            { value: 'connected_mailbox', label: 'Connected Mailbox' },
                            { value: 'transactional', label: 'Transactional SMTP' },
                          ]}
                          onChange={(val) => updateActionConfig(idx, { email_sender_mode: val })}
                        />
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>
          )
        })}
      </div>
    )
  }

  return (
    <Modal
      open={open}
      title={rule ? `Edit Automation: ${rule.name}` : 'New Automation Rule'}
      subtitle="Define trigger, field conditions, and if/else actions."
      maxWidthClass="max-w-3xl"
      onClose={onClose}
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose} className="px-3 py-1.5 text-xs">
            Cancel
          </Button>
          <Button
            type="submit"
            form="automation-editor-form"
            variant="primary"
            disabled={saving}
            className="px-3 py-1.5 text-xs"
          >
            {saving ? 'Saving...' : 'Save rule'}
          </Button>
        </>
      }
    >
      <form id="automation-editor-form" onSubmit={handleSubmit} className="space-y-4">
        {formError ? <FeedbackNotice message={formError} tone="danger" /> : null}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-medium text-body mb-1">Rule name</label>
            <input
              className="crm-input w-full px-3 py-2"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Notify owner on high-value deal"
            />
          </div>
          <div className="flex items-end pb-1.5">
            <Switch checked={isActive} onChange={setIsActive} label="Rule switched on" />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-medium text-body mb-1">Description</label>
            <input
              className="crm-input w-full px-3 py-2"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional summary of what this rule automates"
            />
          </div>
        </div>

        <div className="crm-subtle p-3.5 rounded-xl space-y-3 text-xs">
          <h4 className="font-semibold text-main">Trigger</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-sub mb-1">When</label>
              <Select
                value={triggerType}
                options={triggerOptions}
                onChange={(val) => setTriggerType(val)}
              />
            </div>
            {triggerType !== 'low_stock' ? (
              <div>
                <label className="block text-[11px] text-sub mb-1">
                  Object {triggerType === 'daily_schedule' ? '(optional)' : ''}
                </label>
                <Select
                  value={triggerObjectKey}
                  options={objectOptions}
                  placeholder="Select object..."
                  onChange={(val) => setTriggerObjectKey(val)}
                />
              </div>
            ) : (
              <div className="flex items-end pb-1">
                <span className="badge badge-info">Inventory Stock reorder threshold</span>
              </div>
            )}
          </div>

          {triggerType === 'field_changed' ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] text-sub mb-1">Changed field</label>
                {selectedObjectFields.length ? (
                  <Select
                    value={fieldChangedKey}
                    options={selectedObjectFields}
                    placeholder="Select field..."
                    onChange={setFieldChangedKey}
                  />
                ) : (
                  <input
                    className="crm-input w-full px-2.5 py-1.5"
                    value={fieldChangedKey}
                    onChange={(e) => setFieldChangedKey(e.target.value)}
                    placeholder="field_key"
                  />
                )}
              </div>
              <div>
                <label className="block text-[11px] text-sub mb-1">From value (optional)</label>
                <input
                  className="crm-input w-full px-2.5 py-1.5"
                  value={fieldChangedFrom}
                  onChange={(e) => setFieldChangedFrom(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[11px] text-sub mb-1">To value (optional)</label>
                <input
                  className="crm-input w-full px-2.5 py-1.5"
                  value={fieldChangedTo}
                  onChange={(e) => setFieldChangedTo(e.target.value)}
                />
              </div>
            </div>
          ) : null}

          {triggerType === 'date_offset' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-sub mb-1">Date field</label>
                {selectedObjectFields.length ? (
                  <Select
                    value={dateFieldKey}
                    options={selectedObjectFields}
                    placeholder="Select date field..."
                    onChange={setDateFieldKey}
                  />
                ) : (
                  <input
                    className="crm-input w-full px-2.5 py-1.5"
                    value={dateFieldKey}
                    onChange={(e) => setDateFieldKey(e.target.value)}
                    placeholder="due_date"
                  />
                )}
              </div>
              <div>
                <label className="block text-[11px] text-sub mb-1">
                  Offset days (e.g. -7 = 7 days before, 1 = 1 day after)
                </label>
                <input
                  type="number"
                  className="crm-input w-full px-2.5 py-1.5"
                  value={dateOffsetDays}
                  onChange={(e) => setDateOffsetDays(e.target.value)}
                />
              </div>
            </div>
          ) : null}
        </div>

        <div className="crm-subtle p-3.5 rounded-xl space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h4 className="font-semibold text-main">Conditions</h4>
              <div className="w-40">
                <Select
                  value={conditionMatch}
                  options={[
                    { value: 'all', label: 'Match ALL (AND)' },
                    { value: 'any', label: 'Match ANY (OR)' },
                  ]}
                  onChange={setConditionMatch}
                />
              </div>
            </div>
            <Button
              type="button"
              variant="secondary"
              className="px-2.5 py-1 text-[11px]"
              onClick={() =>
                setConditions((prev) => [...prev, { field: '', operator: 'equals', value: '' }])
              }
            >
              Add condition
            </Button>
          </div>

          {conditions.length === 0 ? (
            <p className="text-[11px] text-sub">
              No conditions set. The If branch will run on every trigger.
            </p>
          ) : null}

          {conditions.map((cond, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
              <div className="sm:col-span-4">
                {selectedObjectFields.length ? (
                  <Select
                    value={cond.field}
                    options={selectedObjectFields}
                    placeholder="Field..."
                    onChange={(val) =>
                      setConditions((prev) =>
                        prev.map((c, i) => (i === idx ? { ...c, field: val } : c))
                      )
                    }
                  />
                ) : (
                  <input
                    className="crm-input w-full px-2.5 py-1.5"
                    value={cond.field}
                    onChange={(e) =>
                      setConditions((prev) =>
                        prev.map((c, i) => (i === idx ? { ...c, field: e.target.value } : c))
                      )
                    }
                    placeholder="field_key"
                  />
                )}
              </div>
              <div className="sm:col-span-3">
                <Select
                  value={cond.operator}
                  options={CONDITION_OPERATOR_OPTIONS}
                  onChange={(val) =>
                    setConditions((prev) =>
                      prev.map((c, i) => (i === idx ? { ...c, operator: val } : c))
                    )
                  }
                />
              </div>
              <div className="sm:col-span-4">
                <input
                  className="crm-input w-full px-2.5 py-1.5"
                  disabled={cond.operator === 'is_empty' || cond.operator === 'is_not_empty'}
                  value={cond.value ?? ''}
                  onChange={(e) =>
                    setConditions((prev) =>
                      prev.map((c, i) => (i === idx ? { ...c, value: e.target.value } : c))
                    )
                  }
                  placeholder="Value"
                />
              </div>
              <div className="sm:col-span-1 text-right">
                <button
                  type="button"
                  onClick={() => setConditions((prev) => prev.filter((_, i) => i !== idx))}
                  className="text-[11px] text-rose-600 hover:underline"
                >
                  Del
                </button>
              </div>
            </div>
          ))}
        </div>

        {renderBranchEditor('If', ifActions, setIfActions)}
        {renderBranchEditor('Else', elseActions, setElseActions)}

        <div className="crm-subtle p-3.5 rounded-xl grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block text-[11px] text-sub mb-1">Sharing</label>
            <Select value={visibility} options={VISIBILITY_OPTIONS} onChange={setVisibility} />
          </div>
          {visibility === 'role' ? (
            <div>
              <label className="block text-[11px] text-sub mb-1">Shared role</label>
              <Select
                value={sharedRoleId}
                options={roles.map((r) => ({ value: String(r.id), label: r.name }))}
                onChange={setSharedRoleId}
              />
            </div>
          ) : null}
          {isOwner ? (
            <div>
              <label className="block text-[11px] text-sub mb-1">Execute under role</label>
              <Select
                value={runAsValue}
                options={[
                  { value: 'owner', label: 'Owner (all workspace rights)' },
                  ...roles
                    .filter((r) => !r.is_owner && r.automations)
                    .map((r) => ({ value: String(r.id), label: r.name })),
                ]}
                onChange={setRunAsValue}
              />
            </div>
          ) : null}
        </div>
      </form>
    </Modal>
  )
}
