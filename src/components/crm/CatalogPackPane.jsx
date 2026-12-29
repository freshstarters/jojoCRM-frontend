import { useEffect, useMemo, useState } from 'react'
import { useCrmRecordsPane } from '../../hooks/useCrmRecordsPane.js'
import { usePaneViewProps } from '../../hooks/usePaneViewProps.js'
import {
  isFieldHidden,
  isFieldReadOnly,
  receivePurchaseToInventory,
  renewMembership,
} from '../../service/crmService.js'
import { getAgendaRange } from '../../utils/agendaRange.js'
import { AGENDA_SUBTABS } from '../../utils/catalog.js'
import {
  CATALOG_PACK_CONFIGS,
  getPackStatusBadgeClass,
} from '../../utils/catalogPackConfigs.js'
import { VISIBILITY_FILTER_OPTIONS } from '../../utils/crmFormOptions.js'
import { formatDateOnly, formatGhs } from '../../utils/formatters.js'
import { Button } from '../Button.jsx'
import { DatePicker } from '../DateTimePicker.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { Modal } from '../Modal.jsx'
import { NumberInput } from '../NumberInput.jsx'
import { Select } from '../Select.jsx'
import { Subtabs } from '../Subtabs.jsx'
import { InvoiceLineItemsEditor } from '../invoicing/InvoiceLineItemsEditor.jsx'
import { BulkActionBar } from './BulkActionBar.jsx'
import { CrmListPage, SelectRowCell } from './CrmListPage.jsx'
import { RecordInspectorDrawer } from './RecordInspectorDrawer.jsx'
import { SharingBadge } from './RecordSharingControl.jsx'
import { RecordTagChips } from './RecordTagsControl.jsx'
import { SavedViewBar } from './SavedViewBar.jsx'
import { ScheduleAgendaView } from './ScheduleAgendaView.jsx'

function buildInitialDraft(config, prefill = null) {
  const draft = {}
  for (const field of config.fields) {
    if (prefill && prefill[field.key] !== undefined && prefill[field.key] !== null) {
      draft[field.key] = String(prefill[field.key])
    } else if (field.defaultValue !== undefined) {
      draft[field.key] = String(field.defaultValue)
    } else {
      draft[field.key] = ''
    }
  }
  return draft
}

function buildDraftFromRecord(config, record) {
  const draft = {}
  for (const field of config.fields) {
    const val = record?.[field.key]
    if (val === undefined || val === null) {
      draft[field.key] = ''
    } else if (typeof val === 'object' && val.id !== undefined) {
      draft[field.key] = String(val.id)
    } else {
      draft[field.key] = String(val)
    }
  }
  return draft
}

function renderRelationSelect({
  field,
  value,
  onChange,
  optionsData,
  disabled,
  contactLabel = 'Contact',
}) {
  const listKey =
    field.relationKey === 'supplier'
      ? 'suppliers'
      : field.relationKey === 'purchase'
        ? 'purchases'
        : field.relationKey === 'invoice'
          ? 'invoices'
          : field.relationKey === 'program'
            ? 'programs'
            : field.relationKey === 'assignee'
              ? 'assignees'
              : field.relationKey === 'account'
                ? 'accounts'
                : field.relationKey === 'contact'
                  ? 'contacts'
                  : ''
  const rawList = Array.isArray(optionsData?.[listKey]) ? optionsData[listKey] : []
  const selectOptions = [
    ...(field.required ? [] : [{ value: '', label: 'None' }]),
    ...rawList.map((item) => ({
      value: String(item.id),
      label: item.display_name || item.name || item.title || item.invoice_number || item.email || `${item.code || item.id}`,
    })),
  ]
  const resolvedLabel = field.usesContactLabel ? contactLabel : field.label
  return (
    <Select
      value={value}
      onChange={onChange}
      options={selectOptions}
      placeholder={`Select ${resolvedLabel}`}
      disabled={disabled}
    />
  )
}

export function CatalogPackPane({
  objectKey,
  workspace,
  user,
  permissions,
  permissionsRevision = 0,
  initialViewId = null,
  initialPage = 1,
  onViewUrlChange,
  onPageUrlChange,
  quickCreateRequest = null,
  onClearQuickCreate,
  urlInspectRecordId = null,
  onInspectRecord,
  onCloseInspect,
  onOpenLinkedRecord,
  prefillCreate = null,
  onClearPrefillCreate,
  onStartCreatePurchase,
  onStartCreateShipment,
  onStartCreateEnrollment,
  activeSubtab = 'list',
  onSubtabChange,
  onAuditRecorded,
  onSessionExpired,
}) {
  const config = CATALOG_PACK_CONFIGS[objectKey]
  const workspaceSlug = workspace?.slug
  const contactLabel = workspace?.contact_label || 'Contact'
  const userTimezone = user?.timezone || 'Africa/Accra'
  const roleName = permissions?.role_name || (permissions?.is_owner ? 'Owner' : 'Staff')
  const rawEnabledKeys = workspace?.enabled_object_keys
  const enabledKeys = useMemo(
    () => new Set(Array.isArray(rawEnabledKeys) ? rawEnabledKeys : []),
    [rawEnabledKeys],
  )
  const agendaMode =
    config.supportsAgenda && (activeSubtab === 'day' || activeSubtab === 'week')
      ? activeSubtab
      : 'list'
  const [agendaDate, setAgendaDate] = useState(() => new Date())

  const pane = useCrmRecordsPane({
    workspaceSlug,
    objectKey,
    permissions,
    permissionsRevision,
    enabled: true,
    initialPage,
    onPageUrlChange,
    urlInspectRecordId,
    onInspectRecord,
    onCloseInspect,
    needOptions: true,
    onAuditRecorded,
    onSessionExpired,
  })

  const fr = pane.fieldRights
  const statuses = useMemo(
    () => pane.optionsData?.constants?.[config.statusOptionsKey] || config.defaultStatuses,
    [pane.optionsData?.constants, config.defaultStatuses, config.statusOptionsKey],
  )
  const statusFilterOptions = useMemo(
    () => [{ value: '', label: 'All statuses' }, ...statuses.map((s) => ({ value: s, label: s }))],
    [statuses],
  )

  const [createOpen, setCreateOpen] = useState(() => Boolean(prefillCreate))
  const [createDraft, setCreateDraft] = useState(() => buildInitialDraft(config, prefillCreate))
  const [createLineItems, setCreateLineItems] = useState([])
  const [createError, setCreateError] = useState('')
  const [creating, setCreating] = useState(false)

  const [inspectDraft, setInspectDraft] = useState(null)
  const [sharingDraft, setSharingDraft] = useState(null)
  const [actionBusy, setActionBusy] = useState(false)
  const [actionNotice, setActionNotice] = useState('')
  const [actionError, setActionError] = useState('')
  const [renewOpen, setRenewOpen] = useState(false)
  const [renewDraft, setRenewDraft] = useState({ plan_name: '', start_date: '', end_date: '', fee: '', notes: '' })
  const [renewError, setRenewError] = useState('')
  const [renewing, setRenewing] = useState(false)

  useEffect(() => {
    if (prefillCreate) {
      onClearPrefillCreate?.()
    }
  }, [prefillCreate, onClearPrefillCreate])

  const [handledQuickCreate, setHandledQuickCreate] = useState(null)
  if (
    quickCreateRequest &&
    quickCreateRequest !== handledQuickCreate &&
    quickCreateRequest.objectKey === objectKey &&
    pane.rights.canCreate
  ) {
    setHandledQuickCreate(quickCreateRequest)
    setCreateDraft(buildInitialDraft(config))
    setCreateLineItems([])
    setCreateError('')
    setCreateOpen(true)
  }

  useEffect(() => {
    if (handledQuickCreate && quickCreateRequest === handledQuickCreate) {
      onClearQuickCreate?.()
    }
  }, [handledQuickCreate, quickCreateRequest, onClearQuickCreate])

  const activeRecordId = pane.activeRecord?.id || null
  const [syncedRecordId, setSyncedRecordId] = useState(null)
  if (pane.activeRecord && syncedRecordId !== activeRecordId) {
    setSyncedRecordId(activeRecordId)
    setInspectDraft(buildDraftFromRecord(config, pane.activeRecord))
    setSharingDraft({
      visibility: pane.activeRecord.visibility || 'workspace',
      shared_role_id: pane.activeRecord.shared_role_id ?? null,
    })
    setActionNotice('')
    setActionError('')
  } else if (!pane.activeRecord && syncedRecordId !== null) {
    setSyncedRecordId(null)
    setInspectDraft(null)
    setSharingDraft(null)
    setActionNotice('')
    setActionError('')
  }

  const columns = useMemo(
    () =>
      config.columns
        .filter((col) => {
          if (col.fieldRightKey && isFieldHidden(fr, col.fieldRightKey)) return false
          return true
        })
        .map((col) => (col.usesContactLabel ? { ...col, label: contactLabel } : col)),
    [config.columns, fr, contactLabel],
  )
  const defaultColumnKeys = useMemo(() => columns.map((c) => c.key), [columns])

  const { listViewProps, savedViewBarProps, bulkActionBarProps } = usePaneViewProps({
    pane,
    workspaceSlug,
    objectKey,
    columns,
    defaultColumnKeys,
    initialViewId,
    onViewUrlChange,
    onSessionExpired,
  })

  const canPurchaseLines =
    config.supportsPurchaseLineItems &&
    (enabledKeys.has('line_item') || (enabledKeys.has('product') && enabledKeys.has('inventory')))

  async function handleCreateSubmit(event) {
    event.preventDefault()
    setCreateError('')
    const payload = {}
    for (const field of config.fields) {
      const rKey = field.rightKey || field.key
      if (isFieldHidden(fr, rKey) || isFieldReadOnly(fr, rKey)) continue
      const val = createDraft[field.key]
      if (field.required && (val === undefined || val === null || String(val).trim() === '')) {
        setCreateError(`${field.label} is required.`)
        return
      }
      if (val !== undefined && val !== '') {
        payload[field.key] = val
      }
    }
    if (canPurchaseLines && createLineItems.length > 0) {
      payload.line_items = createLineItems
    }
    setCreating(true)
    const res = await pane.createRecord(payload)
    setCreating(false)
    if (res?.ok) {
      setCreateOpen(false)
      setCreateDraft(buildInitialDraft(config))
      setCreateLineItems([])
    } else if (res?.error) {
      setCreateError(res.error)
    }
  }

  async function handleInspectSave() {
    if (!pane.activeRecord || !inspectDraft) return
    setActionNotice('')
    setActionError('')
    const payload = {}
    for (const field of config.fields) {
      const rKey = field.rightKey || field.key
      if (isFieldHidden(fr, rKey) || isFieldReadOnly(fr, rKey)) continue
      payload[field.key] = inspectDraft[field.key] ?? ''
    }
    if (sharingDraft && pane.activeRecordPermissions?.can_manage_sharing) {
      payload.visibility = sharingDraft.visibility
      payload.shared_role_id =
        sharingDraft.visibility === 'role' ? sharingDraft.shared_role_id : null
    }
    if (
      objectKey === 'purchase' &&
      Array.isArray(pane.activeRecord.line_items) &&
      pane.activeRecord.line_items.length > 0
    ) {
      delete payload.total_amount
    }
    const ok = await pane.saveInspectorRecord(payload)
    if (ok) {
      setActionNotice(`${config.singularLabel} saved.`)
    }
  }

  async function handleReceivePurchase() {
    if (!pane.activeRecord) return
    setActionBusy(true)
    setActionNotice('')
    setActionError('')
    try {
      const res = await receivePurchaseToInventory(workspaceSlug, pane.activeRecord.id)
      setInspectDraft(buildDraftFromRecord(config, res.record))
      setActionNotice(
        res.inventory_updated
          ? 'Purchase received and warehouse inventory updated.'
          : 'Purchase marked as Received.',
      )
      onAuditRecorded?.()
      await pane.refreshActiveRecord()
      await pane.reload()
    } catch (err) {
      setActionError(err?.message || 'Could not receive purchase.')
    } finally {
      setActionBusy(false)
    }
  }

  function openRenewMembershipModal() {
    if (!pane.activeRecord) return
    const rec = pane.activeRecord
    const todayStr = new Date().toISOString().slice(0, 10)
    const startStr = rec.end_date || todayStr
    let endStr
    if (rec.start_date && rec.end_date && rec.end_date > rec.start_date) {
      const spanMs = new Date(rec.end_date).getTime() - new Date(rec.start_date).getTime()
      endStr = new Date(new Date(startStr).getTime() + spanMs).toISOString().slice(0, 10)
    } else {
      endStr = new Date(new Date(startStr).getTime() + 365 * 86400000).toISOString().slice(0, 10)
    }
    setRenewDraft({
      plan_name: rec.plan_name || '',
      start_date: startStr,
      end_date: endStr,
      fee: rec.fee ?? '',
      notes: rec.notes || '',
    })
    setRenewError('')
    setRenewOpen(true)
  }

  async function handleRenewSubmit(event) {
    event.preventDefault()
    if (!pane.selectedRecord) return
    if (!renewDraft.plan_name.trim()) {
      setRenewError('Plan name is required.')
      return
    }
    setRenewing(true)
    setRenewError('')
    try {
      const res = await renewMembership(workspaceSlug, pane.selectedRecord.id, renewDraft)
      setRenewOpen(false)
      onAuditRecorded?.()
      await pane.reload()
      if (res?.record?.id) {
        pane.openRecord(res.record.id)
      }
      setActionNotice('Membership renewed into a linked successor.')
    } catch (err) {
      setRenewError(err?.message || 'Could not renew membership.')
    } finally {
      setRenewing(false)
    }
  }

  function applyAgendaRange(nextDate, nextMode) {
    if (nextMode === 'list') {
      pane.updateFilter('date_from', '')
      pane.updateFilter('date_to', '')
      return
    }
    const range = getAgendaRange(nextDate, nextMode, userTimezone)
    pane.updateFilter('date_from', range.from)
    pane.updateFilter('date_to', range.to)
  }

  function handleAgendaModeChange(nextMode) {
    onSubtabChange?.(nextMode)
    applyAgendaRange(agendaDate, nextMode)
  }

  function handleAgendaNavigate(direction) {
    const base = new Date(agendaDate)
    const stepDays = agendaMode === 'week' ? 7 : 1
    let nextDate = new Date()
    if (direction === 'prev') {
      base.setDate(base.getDate() - stepDays)
      nextDate = base
    } else if (direction === 'next') {
      base.setDate(base.getDate() + stepDays)
      nextDate = base
    }
    setAgendaDate(nextDate)
    applyAgendaRange(nextDate, agendaMode)
  }

  function renderFieldInput(field, draft, setDraft, { readOnly = false } = {}) {
    const rKey = field.rightKey || field.key
    if (isFieldHidden(fr, rKey)) return null
    const fieldLabel = field.usesContactLabel ? contactLabel : field.label
    const isPurchaseTotalAuto =
      objectKey === 'purchase' &&
      field.key === 'total_amount' &&
      ((Boolean(pane.activeRecord) && (pane.activeRecord?.line_items?.length || 0) > 0) ||
        (!pane.activeRecord && createLineItems.length > 0))
    const disabled = readOnly || isFieldReadOnly(fr, rKey) || isPurchaseTotalAuto
    const val = draft[field.key] ?? ''

    let inputNode
    if (field.type === 'select') {
      inputNode = (
        <Select
          value={val}
          onChange={(next) => setDraft((prev) => ({ ...prev, [field.key]: next }))}
          options={statuses.map((s) => ({ value: s, label: s }))}
          disabled={disabled}
        />
      )
    } else if (field.type === 'relation') {
      inputNode = renderRelationSelect({
        field,
        value: val,
        onChange: (next) => setDraft((prev) => ({ ...prev, [field.key]: next })),
        optionsData: pane.optionsData,
        disabled,
        contactLabel,
      })
    } else if (field.type === 'date') {
      inputNode = (
        <DatePicker
          value={val}
          onChange={(next) => setDraft((prev) => ({ ...prev, [field.key]: next }))}
          disabled={disabled}
          placeholder={`Select ${fieldLabel.toLowerCase()}`}
        />
      )
    } else if (field.type === 'integer') {
      inputNode = (
        <NumberInput
          value={val}
          onChange={(next) => setDraft((prev) => ({ ...prev, [field.key]: next }))}
          min={1}
          step="1"
          disabled={disabled}
          placeholder={field.placeholder || ''}
        />
      )
    } else if (field.type === 'money') {
      inputNode = (
        <NumberInput
          value={
            isPurchaseTotalAuto && !readOnly
              ? createLineItems
                  .reduce((sum, li) => sum + Number(li.quantity || 0) * Number(li.unit_price || 0), 0)
                  .toFixed(2)
              : val
          }
          onChange={(next) => setDraft((prev) => ({ ...prev, [field.key]: next }))}
          min={0}
          step="0.01"
          disabled={disabled}
          placeholder={field.placeholder || '0.00'}
        />
      )
    } else if (field.type === 'textarea') {
      inputNode = (
        <textarea
          rows={3}
          value={val}
          onChange={(e) => setDraft((prev) => ({ ...prev, [field.key]: e.target.value }))}
          disabled={disabled}
          placeholder={field.placeholder || ''}
          className="crm-input w-full px-3 py-2 text-xs resize-y"
        />
      )
    } else {
      inputNode = (
        <input
          type={field.type === 'email' ? 'email' : 'text'}
          value={val}
          onChange={(e) => setDraft((prev) => ({ ...prev, [field.key]: e.target.value }))}
          disabled={disabled}
          placeholder={field.placeholder || ''}
          className="crm-input w-full px-3 py-2 text-xs"
        />
      )
    }

    return (
      <label key={field.key} className="block space-y-1">
        <span className="text-[11px] font-medium text-sub">
          {fieldLabel}
          {field.required ? <span className="text-rose-500"> *</span> : null}
          {isPurchaseTotalAuto ? (
            <span className="ml-1 text-[10px] text-sub">(auto-summed from lines)</span>
          ) : null}
        </span>
        {inputNode}
      </label>
    )
  }

  const statCards = config.statCards(pane.summary, pane.totalCount, formatGhs)
  const fieldsByRightKey = useMemo(() => {
    const map = {}
    for (const f of config.fields) {
      map[f.rightKey || f.key] = f
    }
    return map
  }, [config.fields])

  const selectedRecord = pane.activeRecord
  const purchaseLocked = objectKey === 'purchase' && Boolean(selectedRecord?.inventory_received)
  const canUpdate = Boolean(pane.activeRecordPermissions?.can_update ?? pane.rights.canUpdate)
  const canDelete = Boolean(pane.activeRecordPermissions?.can_delete ?? pane.rights.canDelete)

  const visibleColumns = useMemo(() => {
    const keys = listViewProps.visibleColumnKeys
    if (!Array.isArray(keys) || keys.length === 0) return columns
    const byKey = new Map(columns.map((c) => [c.key, c]))
    const ordered = keys.map((k) => byKey.get(k)).filter(Boolean)
    return ordered.length > 0 ? ordered : columns
  }, [columns, listViewProps.visibleColumnKeys])

  const selectedIdSet = useMemo(
    () => new Set(listViewProps.selectedIds || []),
    [listViewProps.selectedIds],
  )

  return (
    <>
      <CrmListPage
        id={config.paneId}
        title={config.title}
        subtitle={config.subtitle}
        roleName={roleName}
        canRead={pane.rights.canRead}
        canCreate={pane.rights.canCreate}
        createLabel={config.createLabel}
        onCreateClick={() => {
          setCreateDraft(buildInitialDraft(config))
          setCreateLineItems([])
          setCreateError('')
          setCreateOpen(true)
        }}
        csvConfig={{
          workspaceSlug,
          objectKey,
          objectLabel: config.pluralLabel,
          permissions,
          onImported: pane.reload,
          onSessionExpired,
        }}
        stats={statCards}
        headerActions={
          config.supportsAgenda ? (
            <Subtabs
              tabs={AGENDA_SUBTABS}
              activeId={agendaMode}
              onChange={handleAgendaModeChange}
            />
          ) : null
        }
        hideTable={config.supportsAgenda && agendaMode !== 'list'}
        extraContent={
          config.supportsAgenda && agendaMode !== 'list' ? (
            <ScheduleAgendaView
              records={pane.records}
              loading={pane.loading}
              userTimezone={userTimezone}
              mode={agendaMode}
              referenceDate={agendaDate}
              onNavigate={handleAgendaNavigate}
              objectKey="booking"
              fieldRights={fr}
              contactLabel={contactLabel}
              onInspect={(id) => pane.openInspector(id)}
            />
          ) : null
        }
        searchValue={pane.search}
        onSearchChange={pane.setSearch}
        searchPlaceholder={config.searchPlaceholder}
        filters={
          <div className="flex flex-wrap items-center gap-2">
            {!isFieldHidden(fr, 'status') ? (
              <div className="w-40">
                <Select
                  value={pane.filters.status || ''}
                  onChange={(val) => pane.updateFilter('status', val)}
                  options={statusFilterOptions}
                  placeholder="All statuses"
                />
              </div>
            ) : null}
            <div className="w-44">
              <Select
                value={pane.filters.visibility || ''}
                onChange={(val) => pane.updateFilter('visibility', val)}
                options={VISIBILITY_FILTER_OPTIONS}
                placeholder="All visibility"
              />
            </div>
          </div>
        }
        tagFilterWorkspaceSlug={workspaceSlug}
        selectedTagIds={pane.filters.tag_ids || []}
        onTagFilterChange={(nextIds) => pane.updateFilter('tag_ids', nextIds)}
        savedViewBar={<SavedViewBar {...savedViewBarProps} />}
        bulkActionBar={
          <BulkActionBar
            {...bulkActionBarProps}
            statusOptions={statuses.map((s) => ({ value: s, label: s }))}
          />
        }
        {...listViewProps}
        loading={pane.loading}
        error={pane.loadError}
        records={pane.records}
        emptyMessage={config.emptyText}
        page={pane.page}
        totalPages={pane.totalPages}
        totalCount={pane.totalCount}
        hasPrevious={pane.hasPrevious}
        hasNext={pane.hasNext}
        itemLabel={config.singularLabel.toLowerCase()}
        pluralLabel={config.pluralLabel.toLowerCase()}
        onPageChange={pane.setPage}
        renderRow={(row) => (
          <tr
            key={row.id}
            className="border-t crm-border hover:bg-black/[0.02] dark:hover:bg-white/[0.02] cursor-pointer"
            onClick={() => pane.openInspector(row.id)}
          >
            {listViewProps.selectable ? (
              <SelectRowCell
                checked={selectedIdSet.has(row.id)}
                onChange={() => pane.toggleSelected(row.id)}
              />
            ) : null}
            {visibleColumns.map((col) => {
              if (col.type === 'primary') {
                return (
                  <td key={col.key} className="px-4 py-3 text-xs">
                    <div className="font-medium text-main">{row[col.key] || row.record_code}</div>
                    <div className="flex flex-wrap items-center gap-1 mt-0.5">
                      <span className="text-[11px] text-sub num-tabular">{row.record_code}</span>
                      <RecordTagChips tags={row.tags} />
                    </div>
                  </td>
                )
              }
              if (col.type === 'capacity') {
                const activeCount = row.active_enrolled_count ?? 0
                const cap = row.capacity
                return (
                  <td key={col.key} className="px-4 py-3 text-xs num-tabular">
                    {cap !== null && cap !== undefined ? (
                      <span className={row.is_at_capacity ? 'badge badge-warn' : 'badge badge-neutral'}>
                        {activeCount} / {cap}
                      </span>
                    ) : (
                      <span className="text-sub">{activeCount}</span>
                    )}
                  </td>
                )
              }
              if (col.type === 'assignee') {
                const asg = row[col.key]
                return (
                  <td key={col.key} className="px-4 py-3 text-xs text-sub">
                    {asg ? asg.display_name || asg.email : 'Unassigned'}
                  </td>
                )
              }
              if (col.type === 'relation') {
                const rel = row[col.key]
                return (
                  <td key={col.key} className="px-4 py-3 text-xs text-sub">
                    {rel ? rel.name || rel.title || rel.invoice_number || rel.code : '—'}
                  </td>
                )
              }
              if (col.type === 'date') {
                return (
                  <td key={col.key} className="px-4 py-3 text-xs text-sub num-tabular">
                    {row[col.key] ? formatDateOnly(row[col.key]) : '—'}
                  </td>
                )
              }
              if (col.type === 'money') {
                return (
                  <td key={col.key} className="px-4 py-3 text-xs font-medium text-main num-tabular">
                    {formatGhs(row[col.key] ?? 0)}
                  </td>
                )
              }
              if (col.type === 'status') {
                return (
                  <td key={col.key} className="px-4 py-3 text-xs">
                    <span className={getPackStatusBadgeClass(row.status, config.statusTones)}>
                      {row.status}
                    </span>
                  </td>
                )
              }
              if (col.type === 'sharing') {
                return (
                  <td key={col.key} className="px-4 py-3 text-xs">
                    <SharingBadge visibility={row.visibility} sharedRole={row.shared_role} />
                  </td>
                )
              }
              if (col.type === 'action') {
                return (
                  <td
                    key={col.key}
                    className="px-4 py-3 text-xs text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Button
                      type="button"
                      variant="secondary"
                      className="px-2.5 py-1 text-[11px]"
                      onClick={() => pane.openInspector(row.id)}
                    >
                      Open
                    </Button>
                  </td>
                )
              }
              return (
                <td key={col.key} className="px-4 py-3 text-xs text-sub">
                  {row[col.key] || '—'}
                </td>
              )
            })}
          </tr>
        )}
      />

      <Modal
        open={createOpen}
        onClose={() => {
          if (!creating) setCreateOpen(false)
        }}
        title={config.createLabel}
        subtitle={`Add a new ${config.singularLabel.toLowerCase()} record to this workspace.`}
        maxWidth={canPurchaseLines ? 'max-w-2xl' : 'max-w-lg'}
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCreateOpen(false)}
              disabled={creating}
              className="px-3 py-1.5 text-xs"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form={`create-${objectKey}-form`}
              variant="primary"
              disabled={creating}
              className="px-3 py-1.5 text-xs"
            >
              {creating ? 'Creating...' : config.createLabel}
            </Button>
          </>
        }
      >
        <form id={`create-${objectKey}-form`} onSubmit={handleCreateSubmit} className="space-y-3">
          <FeedbackNotice tone="danger" message={createError} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {config.fields.map((field) => {
              const node = renderFieldInput(field, createDraft, setCreateDraft)
              if (!node) return null
              return (
                <div
                  key={field.key}
                  className={field.type === 'textarea' ? 'sm:col-span-2' : ''}
                >
                  {node}
                </div>
              )
            })}
          </div>
          {canPurchaseLines ? (
            <div className="pt-2 border-t crm-border">
              <InvoiceLineItemsEditor
                workspaceSlug={workspaceSlug}
                parentObjectKey="purchase"
                parentId={null}
                title="Purchase Line Items"
                items={createLineItems}
                onDraftItemsChange={setCreateLineItems}
                products={pane.optionsData?.products || []}
                warehouses={pane.optionsData?.warehouses || []}
                inventoryEnabled={Boolean(pane.optionsData?.inventory_enabled)}
                productEnabled={enabledKeys.has('product')}
                lineItemEnabled={enabledKeys.has('line_item')}
                canEdit
                onSessionExpired={onSessionExpired}
              />
            </div>
          ) : null}
        </form>
      </Modal>

      <RecordInspectorDrawer
        open={Boolean(pane.inspectorOpen)}
        onClose={pane.closeInspector}
        objectKey={objectKey}
        objectLabel={config.singularLabel}
        contactLabel={workspace?.contact_label || 'Contact'}
        contactPluralLabel={workspace?.contact_plural_label || 'Contacts'}
        workspaceSlug={workspaceSlug}
        workspaceName={workspace?.name || ''}
        userTimezone={user?.timezone || 'Africa/Accra'}
        assignees={pane.optionsData?.assignees || []}
        roles={pane.optionsData?.roles || []}
        permissions={pane.activeRecordPermissions || permissions}
        record={selectedRecord}
        loading={pane.inspectorLoading}
        saving={pane.savingInspector}
        deleting={pane.deletingInspector}
        error={actionError || pane.inspectorError}
        notice={actionNotice}
        canUpdate={canUpdate}
        canDelete={canDelete}
        sharingValue={sharingDraft}
        onSharingChange={setSharingDraft}
        onSave={handleInspectSave}
        onDelete={pane.deleteActiveRecord}
        onActivityChanged={pane.refreshActiveRecord}
        onOpenLinkedRecord={onOpenLinkedRecord}
        onSessionExpired={onSessionExpired}
        badgeText={selectedRecord?.status || ''}
        badgeClassName={getPackStatusBadgeClass(selectedRecord?.status, config.statusTones)}
        headerActions={
          selectedRecord && (config.quickActions || []).length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {objectKey === 'supplier' &&
              enabledKeys.has('purchase') &&
              onStartCreatePurchase ? (
                <Button
                  type="button"
                  variant="secondary"
                  className="px-2.5 py-1 text-[11px]"
                  onClick={() => onStartCreatePurchase({ supplier_id: selectedRecord.id })}
                >
                  New Purchase
                </Button>
              ) : null}
              {objectKey === 'purchase' &&
              selectedRecord.status !== 'Received' &&
              selectedRecord.status !== 'Cancelled' &&
              canUpdate ? (
                <Button
                  type="button"
                  variant="primary"
                  className="px-2.5 py-1 text-[11px]"
                  disabled={actionBusy}
                  onClick={handleReceivePurchase}
                >
                  {actionBusy ? 'Receiving...' : 'Receive into Inventory'}
                </Button>
              ) : null}
              {objectKey === 'purchase' &&
              enabledKeys.has('shipment') &&
              onStartCreateShipment ? (
                <Button
                  type="button"
                  variant="secondary"
                  className="px-2.5 py-1 text-[11px]"
                  onClick={() =>
                    onStartCreateShipment({
                      purchase_id: selectedRecord.id,
                      reference: `SHP-${selectedRecord.record_code}`,
                    })
                  }
                >
                  Create Shipment
                </Button>
              ) : null}
              {objectKey === 'program' &&
              enabledKeys.has('enrollment') &&
              onStartCreateEnrollment ? (
                <Button
                  type="button"
                  variant="primary"
                  className="px-2.5 py-1 text-[11px]"
                  onClick={() => onStartCreateEnrollment({ program_id: selectedRecord.id })}
                >
                  Enroll {contactLabel}
                </Button>
              ) : null}
              {objectKey === 'membership' &&
              ['Active', 'Expired', 'Pending'].includes(selectedRecord.status) &&
              canUpdate &&
              pane.rights.canCreate ? (
                <Button
                  type="button"
                  variant="primary"
                  className="px-2.5 py-1 text-[11px]"
                  onClick={openRenewMembershipModal}
                >
                  Renew Membership
                </Button>
              ) : null}
            </div>
          ) : null
        }
        renderField={(fieldKey) => {
          if (!inspectDraft) return null
          const fieldDef = fieldsByRightKey[fieldKey]
          if (!fieldDef) return null
          return renderFieldInput(fieldDef, inspectDraft, setInspectDraft, {
            readOnly: !canUpdate,
          })
        }}
      >
        {selectedRecord && canPurchaseLines ? (
          <div className="pt-3 border-t crm-border">
            <InvoiceLineItemsEditor
              workspaceSlug={workspaceSlug}
              parentObjectKey="purchase"
              parentId={selectedRecord.id}
              title="Purchase Line Items"
              items={selectedRecord.line_items || []}
              products={pane.optionsData?.products || []}
              warehouses={pane.optionsData?.warehouses || []}
              inventoryEnabled={Boolean(pane.optionsData?.inventory_enabled)}
              productEnabled={enabledKeys.has('product')}
              lineItemEnabled={enabledKeys.has('line_item')}
              canEdit={canUpdate && !purchaseLocked}
              locked={purchaseLocked}
              lockMessage="Line items are locked after stock is received into Inventory. Cancel the purchase to reverse stock."
              onChanged={async () => {
                await pane.refreshActiveRecord()
                await pane.reload()
              }}
              onSessionExpired={onSessionExpired}
            />
          </div>
        ) : null}
      </RecordInspectorDrawer>

      {objectKey === 'membership' ? (
        <Modal
          open={renewOpen}
          onClose={() => {
            if (!renewing) setRenewOpen(false)
          }}
          title="Renew Membership"
          subtitle="Create a linked successor membership and mark the prior term as Renewed."
          maxWidth="max-w-lg"
          footer={
            <>
              <Button
                type="button"
                variant="secondary"
                disabled={renewing}
                onClick={() => setRenewOpen(false)}
                className="px-3 py-1.5 text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                form="renew-membership-form"
                variant="primary"
                disabled={renewing}
                className="px-3 py-1.5 text-xs"
              >
                {renewing ? 'Renewing...' : 'Confirm Renewal'}
              </Button>
            </>
          }
        >
          <form id="renew-membership-form" onSubmit={handleRenewSubmit} className="space-y-3">
            <FeedbackNotice tone="danger" message={renewError} />
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-sub">Plan Name *</span>
              <input
                type="text"
                value={renewDraft.plan_name}
                onChange={(e) => setRenewDraft((prev) => ({ ...prev, plan_name: e.target.value }))}
                className="crm-input w-full px-3 py-2 text-xs"
              />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-sub">Start Date</span>
                <DatePicker
                  value={renewDraft.start_date}
                  onChange={(next) => setRenewDraft((prev) => ({ ...prev, start_date: next }))}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-sub">End Date</span>
                <DatePicker
                  value={renewDraft.end_date}
                  onChange={(next) => setRenewDraft((prev) => ({ ...prev, end_date: next }))}
                />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-sub">Fee (GHS)</span>
              <NumberInput
                value={renewDraft.fee}
                onChange={(next) => setRenewDraft((prev) => ({ ...prev, fee: next }))}
                min={0}
                step="0.01"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-sub">Notes</span>
              <textarea
                rows={3}
                value={renewDraft.notes}
                onChange={(e) => setRenewDraft((prev) => ({ ...prev, notes: e.target.value }))}
                className="crm-input w-full px-3 py-2 text-xs resize-y"
              />
            </label>
          </form>
        </Modal>
      ) : null}
    </>
  )
}
