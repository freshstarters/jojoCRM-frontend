import { useEffect, useMemo, useState } from 'react'
import { TICKET_SENTIMENT_OPTIONS, getSentimentBadgeClass } from '../service/aiService.js'
import { Button } from '../components/Button.jsx'
import { FeedbackNotice } from '../components/FeedbackNotice.jsx'
import { Modal } from '../components/Modal.jsx'
import { Select } from '../components/Select.jsx'
import { BulkActionBar } from '../components/crm/BulkActionBar.jsx'
import { CrmListPage, SelectRowCell } from '../components/crm/CrmListPage.jsx'
import { FieldLabel } from '../components/crm/FieldLabel.jsx'
import { RecordInspectorDrawer } from '../components/crm/RecordInspectorDrawer.jsx'
import { RecordRelationPicker } from '../components/crm/RecordRelationPicker.jsx'
import {
  RecordSharingControl,
  SharingBadge,
} from '../components/crm/RecordSharingControl.jsx'
import { RecordTagChips } from '../components/crm/RecordTagsControl.jsx'
import { SavedViewBar } from '../components/crm/SavedViewBar.jsx'
import {
  HorizontalBarChart,
  SummaryChartCard,
} from '../components/crm/SummaryMiniCharts.jsx'
import { useCrmRecordsPane } from '../hooks/useCrmRecordsPane.js'
import { usePaneViewProps } from '../hooks/usePaneViewProps.js'
import {
  canUserManageSalesSettings,
  filterWritablePayload,
  isFieldEditable,
  isFieldHidden,
  isFieldReadOnly,
} from '../service/crmService.js'
import {
  getTicketStatusBadgeClass,
  getTicketStatusColor,
  normalizeTicketStatuses,
} from '../service/ticketService.js'
import {
  VISIBILITY_FILTER_OPTIONS,
  buildAssigneeSelectOptions,
} from '../utils/crmFormOptions.js'

const TICKET_PRIORITIES = ['High', 'Normal', 'Low']

const PRIORITY_BADGES = {
  High: 'badge badge-danger',
  Normal: 'badge badge-info',
  Low: 'badge badge-neutral',
}

const PRIORITY_FILTER_OPTIONS = [
  { value: '', label: 'All priorities' },
  ...TICKET_PRIORITIES.map((priority) => ({ value: priority, label: priority })),
]

const PRIORITY_FIELD_OPTIONS = TICKET_PRIORITIES.map((priority) => ({
  value: priority,
  label: priority,
}))

const EMPTY_FORM = {
  title: '',
  status: '',
  priority: 'Normal',
  account_id: '',
  contact_id: '',
  assignee_id: '',
  description: '',
  visibility: 'workspace',
  shared_role_id: '',
}

const TICKET_FIELD_MAP = {
  account_id: 'account',
  contact_id: 'contact',
  assignee_id: 'assignee',
  ticket_status_id: 'status',
}

function buildInitialCreateForm(prefillCreate, defaultStatus = 'New') {
  return {
    ...EMPTY_FORM,
    status: defaultStatus,
    account_id: prefillCreate?.account_id ? String(prefillCreate.account_id) : '',
    contact_id: prefillCreate?.contact_id ? String(prefillCreate.contact_id) : '',
  }
}

export function TicketsPane({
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
  onOpenTicketStatusSettings,
  onAuditRecorded,
  onSessionExpired,
}) {
  const contactLabel = workspace?.contact_label || 'Contact'
  const contactPlural = workspace?.contact_plural_label || 'Contacts'
  const roleName = permissions?.role_name || (permissions?.is_owner ? 'Owner' : 'Staff')
  const canManageStatuses = canUserManageSalesSettings(permissions)

  const pane = useCrmRecordsPane({
    workspaceSlug: workspace?.slug,
    objectKey: 'ticket',
    permissions,
    permissionsRevision,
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
  const hideTitle = isFieldHidden(fr, 'title')
  const hideStatus = isFieldHidden(fr, 'status')
  const hidePriority = isFieldHidden(fr, 'priority')
  const hideSentiment = isFieldHidden(fr, 'sentiment')
  const hideAccount = isFieldHidden(fr, 'account')
  const hideContact = isFieldHidden(fr, 'contact')
  const hideAssignee = isFieldHidden(fr, 'assignee')
  const hideDescription = isFieldHidden(fr, 'description')
  const canEditStatus = pane.rights.canUpdate && isFieldEditable(fr, 'status')

  const configuredStatuses = useMemo(
    () => normalizeTicketStatuses(pane.optionsData?.constants?.ticket_statuses),
    [pane.optionsData?.constants?.ticket_statuses],
  )
  const defaultStatusName = configuredStatuses[0]?.name || 'New'

  const statusByLowerName = useMemo(() => {
    const map = new Map()
    for (const st of configuredStatuses) {
      map.set(String(st.name || '').trim().toLowerCase(), st)
    }
    return map
  }, [configuredStatuses])

  const statusFilterOptions = useMemo(
    () => [
      { value: '', label: 'All statuses' },
      ...configuredStatuses.map((status) => ({ value: status.name, label: status.name })),
    ],
    [configuredStatuses],
  )

  const statusFieldOptions = useMemo(
    () =>
      configuredStatuses.map((status) => ({
        value: status.name,
        label: status.name,
      })),
    [configuredStatuses],
  )

  const priorityChartItems = useMemo(() => {
    const counts = pane.summary?.priority_counts
    if (!counts) return []
    const order = [
      { label: 'Urgent', color: '#f43f5e' },
      { label: 'High', color: '#f59e0b' },
      { label: 'Normal', color: '#3b82f6' },
      { label: 'Low', color: '#64748b' },
    ]
    const total = order.reduce((sum, entry) => sum + Number(counts[entry.label] || 0), 0)
    if (total === 0) return []
    return order.map((entry) => ({
      label: entry.label,
      count: Number(counts[entry.label] || 0),
      color: entry.color,
    }))
  }, [pane.summary?.priority_counts])

  const [createOpen, setCreateOpen] = useState(() => Boolean(prefillCreate))
  const [createForm, setCreateForm] = useState(() =>
    buildInitialCreateForm(prefillCreate, 'New'),
  )
  const [createError, setCreateError] = useState('')
  const [creating, setCreating] = useState(false)
  const [draft, setDraft] = useState(null)
  const [validationError, setValidationError] = useState('')

  const [pickedAccountsById, setPickedAccountsById] = useState(() =>
    prefillCreate?.account?.id
      ? { [String(prefillCreate.account.id)]: prefillCreate.account }
      : {},
  )
  const [pickedContactsById, setPickedContactsById] = useState(() =>
    prefillCreate?.contact?.id
      ? { [String(prefillCreate.contact.id)]: prefillCreate.contact }
      : {},
  )

  const allContacts = useMemo(
    () => pane.optionsData.contacts || [],
    [pane.optionsData.contacts],
  )

  const assigneeFieldOptions = useMemo(
    () => buildAssigneeSelectOptions(pane.optionsData.assignees || [], 'Unassigned'),
    [pane.optionsData.assignees],
  )

  const active = pane.activeRecord
  const activeStatusMeta = active?.status
    ? statusByLowerName.get(String(active.status).trim().toLowerCase())
    : null
  const formValues = draft ?? {
    title: active?.title || '',
    status: active?.status || defaultStatusName,
    priority: active?.priority || 'Normal',
    sentiment: active?.sentiment || '',
    account_id: active?.account_id ? String(active.account_id) : '',
    contact_id: active?.contact_id ? String(active.contact_id) : '',
    assignee_id: active?.assignee_id ? String(active.assignee_id) : '',
    description: active?.description || '',
    visibility: active?.visibility || 'workspace',
    shared_role_id: active?.shared_role_id ? String(active.shared_role_id) : '',
  }

  const effectiveCreateStatus =
    createForm.status && statusByLowerName.has(createForm.status.trim().toLowerCase())
      ? createForm.status
      : defaultStatusName

  function applyAccountChange(currentForm, nextAccountId, pickedAccount = null) {
    if (pickedAccount?.id) {
      setPickedAccountsById((prev) => ({ ...prev, [String(pickedAccount.id)]: pickedAccount }))
    }
    const chosenContact =
      pickedContactsById[currentForm.contact_id] ||
      (active?.contact && String(active.contact.id) === currentForm.contact_id ? active.contact : null) ||
      allContacts.find((c) => String(c.id) === currentForm.contact_id)
    if (
      chosenContact?.account_id &&
      nextAccountId &&
      String(chosenContact.account_id) !== nextAccountId
    ) {
      return { ...currentForm, account_id: nextAccountId, contact_id: '' }
    }
    return { ...currentForm, account_id: nextAccountId }
  }

  function applyContactChange(currentForm, nextContactId, pickedContact = null) {
    if (pickedContact?.id) {
      setPickedContactsById((prev) => ({ ...prev, [String(pickedContact.id)]: pickedContact }))
    }
    const chosen =
      pickedContact ||
      pickedContactsById[nextContactId] ||
      allContacts.find((c) => String(c.id) === nextContactId)
    if (chosen?.account_id) {
      const linkedAccount =
        chosen.account ||
        (chosen.account_name ? { id: chosen.account_id, name: chosen.account_name } : null)
      if (linkedAccount?.id) {
        setPickedAccountsById((prev) => ({ ...prev, [String(linkedAccount.id)]: linkedAccount }))
      }
      return {
        ...currentForm,
        contact_id: nextContactId,
        account_id: String(chosen.account_id),
      }
    }
    return { ...currentForm, contact_id: nextContactId }
  }

  const columns = useMemo(() => {
    const cols = [{ key: 'title', label: 'Title', sortKey: 'title', fieldRightKey: 'title' }]
    if (!hideStatus) cols.push({ key: 'status', label: 'Status', sortKey: 'status', fieldRightKey: 'status' })
    if (!hidePriority) cols.push({ key: 'priority', label: 'Priority', sortKey: 'priority', fieldRightKey: 'priority' })
    if (!hideSentiment) cols.push({ key: 'sentiment', label: 'Sentiment', sortKey: 'sentiment', fieldRightKey: 'sentiment' })
    if (!hideAccount || !hideContact) {
      cols.push({ key: 'linked', label: `Account / ${contactLabel}` })
    }
    if (!hideAssignee) cols.push({ key: 'assignee', label: 'Assignee', sortKey: 'assignee', fieldRightKey: 'assignee' })
    cols.push({ key: 'sharing', label: 'Sharing' })
    cols.push({ key: 'action', label: 'Action', align: 'right' })
    return cols
  }, [hideStatus, hidePriority, hideSentiment, hideAccount, hideContact, hideAssignee, contactLabel])

  const defaultColumnKeys = useMemo(() => columns.map((c) => c.key), [columns])

  const { listViewProps, savedViewBarProps, bulkActionBarProps } = usePaneViewProps({
    pane,
    workspaceSlug: workspace?.slug,
    objectKey: 'ticket',
    columns,
    defaultColumnKeys,
    initialViewId,
    onViewUrlChange,
    onSessionExpired,
  })

  const [handledQuickCreate, setHandledQuickCreate] = useState(null)
  if (
    quickCreateRequest &&
    quickCreateRequest !== handledQuickCreate &&
    quickCreateRequest.objectKey === 'ticket' &&
    pane.rights.canCreate
  ) {
    setHandledQuickCreate(quickCreateRequest)
    setCreateForm({
      ...buildInitialCreateForm(null, defaultStatusName),
      title: quickCreateRequest.prefill?.title || quickCreateRequest.prefill?.name || '',
    })
    setCreateError('')
    setCreateOpen(true)
  }

  useEffect(() => {
    if (handledQuickCreate && quickCreateRequest === handledQuickCreate) {
      onClearQuickCreate?.()
    }
  }, [handledQuickCreate, quickCreateRequest, onClearQuickCreate])

  function openCreateModal() {
    setCreateForm(buildInitialCreateForm(null, defaultStatusName))
    setCreateError('')
    setCreateOpen(true)
  }

  function closeCreateModal() {
    if (creating) return
    setCreateOpen(false)
    onClearPrefillCreate?.()
  }

  async function handleCreateSubmit(event) {
    event.preventDefault()
    if (!hideTitle && !isFieldReadOnly(fr, 'title') && !createForm.title.trim()) {
      setCreateError('Ticket title is required.')
      return
    }
    if (createForm.visibility === 'role' && !createForm.shared_role_id) {
      setCreateError('Select a role to share this ticket with.')
      return
    }
    setCreateError('')
    setCreating(true)
    const chosenStatus = statusByLowerName.get(
      String(effectiveCreateStatus || '').trim().toLowerCase(),
    )
    const rawFieldPayload = {
      title: createForm.title.trim(),
      status: effectiveCreateStatus,
      ...(typeof chosenStatus?.id === 'number' ? { ticket_status_id: chosenStatus.id } : {}),
      priority: createForm.priority,
      account_id: createForm.account_id ? Number(createForm.account_id) : null,
      contact_id: createForm.contact_id ? Number(createForm.contact_id) : null,
      assignee_id: createForm.assignee_id ? Number(createForm.assignee_id) : null,
      description: createForm.description,
    }
    const fieldPayload = filterWritablePayload(rawFieldPayload, fr, TICKET_FIELD_MAP)
    const res = await pane.createRecord({
      ...fieldPayload,
      visibility: createForm.visibility,
      ...(createForm.visibility === 'role'
        ? { shared_role_id: Number(createForm.shared_role_id) }
        : {}),
    })
    setCreating(false)
    if (!res.ok) {
      if (res.error) setCreateError(res.error)
      return
    }
    setCreateOpen(false)
    onClearPrefillCreate?.()
  }

  async function handleSaveInspector() {
    if (!hideTitle && !isFieldReadOnly(fr, 'title') && !formValues.title.trim()) {
      setValidationError('Ticket title is required.')
      return
    }
    setValidationError('')
    const chosenStatus = statusByLowerName.get(
      String(formValues.status || '').trim().toLowerCase(),
    )
    const fieldPayload = filterWritablePayload(
      {
        title: formValues.title.trim(),
        status: formValues.status,
        ...(typeof chosenStatus?.id === 'number' ? { ticket_status_id: chosenStatus.id } : {}),
        priority: formValues.priority,
        sentiment: formValues.sentiment || '',
        account_id: formValues.account_id ? Number(formValues.account_id) : null,
        contact_id: formValues.contact_id ? Number(formValues.contact_id) : null,
        assignee_id: formValues.assignee_id ? Number(formValues.assignee_id) : null,
        description: formValues.description,
      },
      fr,
      TICKET_FIELD_MAP,
    )
    const sharingPayload = active?.can_manage_sharing
      ? {
          visibility: formValues.visibility,
          shared_role_id:
            formValues.visibility === 'role' && formValues.shared_role_id
              ? Number(formValues.shared_role_id)
              : null,
        }
      : {}
    const ok = await pane.saveInspectorRecord({
      ...fieldPayload,
      ...sharingPayload,
    })
    if (ok) {
      setDraft(null)
    }
  }

  async function handleQuickStatusChange(statusItem) {
    if (!canEditStatus || pane.savingInspector || !active?.id) return
    if (
      String(active.status || '').trim().toLowerCase() ===
      String(statusItem.name || '').trim().toLowerCase()
    ) {
      return
    }
    setValidationError('')
    const payload = {
      status: statusItem.name,
      ...(typeof statusItem.id === 'number' ? { ticket_status_id: statusItem.id } : {}),
    }
    const ok = await pane.saveInspectorRecord(payload)
    if (ok) {
      setDraft((prev) => (prev ? { ...prev, status: statusItem.name } : null))
    }
  }

  function handleInspect(recordId) {
    setDraft(null)
    setValidationError('')
    pane.openInspector(recordId)
  }

  return (
    <>
      <CrmListPage
        id="pane-tickets"
        title="Support Tickets"
        subtitle={`Support cases on Accounts and ${contactPlural} in ${workspace?.name || 'this workspace'}.`}
        roleName={roleName}
        canRead={pane.rights.canRead}
        canCreate={pane.rights.canCreate}
        createLabel="New Ticket"
        onCreateClick={openCreateModal}
        csvConfig={{
          workspaceSlug: workspace?.slug,
          objectKey: 'ticket',
          objectLabel: 'Tickets',
          permissions,
          onImported: pane.reload,
          onSessionExpired,
        }}
        headerActions={
          canManageStatuses && onOpenTicketStatusSettings ? (
            <Button
              type="button"
              variant="secondary"
              onClick={onOpenTicketStatusSettings}
              className="px-3 py-1.5 text-xs"
            >
              Manage Statuses
            </Button>
          ) : null
        }
        stats={[
          {
            label: 'Visible tickets',
            value: pane.totalCount,
            caption: 'Matching current filter',
          },
          ...(!hideStatus
            ? [
                {
                  label: 'Open tickets',
                  value: pane.summary?.open_count ?? 0,
                  caption: 'Active queue',
                },
                {
                  label: 'Resolved / closed',
                  value: pane.summary?.resolved_count ?? 0,
                  caption: 'Completed cases',
                },
              ]
            : []),
        ]}
        statsAddon={
          !hidePriority ? (
            <SummaryChartCard title="Priority" subtitle="Tickets by urgency">
              <HorizontalBarChart items={priorityChartItems} emptyLabel="No tickets yet" />
            </SummaryChartCard>
          ) : null
        }
        toolbarCaption="Open a ticket to move its status, set priority or assignee, link an Account or Patient, or log activities."
        searchValue={pane.search}
        onSearchChange={pane.setSearch}
        searchPlaceholder={`Search tickets by title, account, ${contactLabel.toLowerCase()}, or description...`}
        tagFilterWorkspaceSlug={workspace?.slug}
        selectedTagIds={pane.filters.tag_ids ? String(pane.filters.tag_ids).split(',').filter(Boolean) : []}
        onTagFilterChange={(ids) => pane.updateFilter('tag_ids', ids.join(','))}
        filters={
          <>
            {!hideStatus ? (
              <div className="w-40">
                <Select
                  id="ticket-status-filter"
                  ariaLabel="Filter tickets by status"
                  value={pane.filters.status || ''}
                  onChange={(val) => pane.updateFilter('status', val)}
                  options={statusFilterOptions}
                />
              </div>
            ) : null}
            {!hidePriority ? (
              <div className="w-40">
                <Select
                  id="ticket-priority-filter"
                  ariaLabel="Filter tickets by priority"
                  value={pane.filters.priority || ''}
                  onChange={(val) => pane.updateFilter('priority', val)}
                  options={PRIORITY_FILTER_OPTIONS}
                />
              </div>
            ) : null}
            <div className="w-40">
              <Select
                id="ticket-visibility-filter"
                ariaLabel="Filter tickets by sharing"
                value={pane.filters.visibility || ''}
                onChange={(val) => pane.updateFilter('visibility', val)}
                options={VISIBILITY_FILTER_OPTIONS}
              />
            </div>
          </>
        }
        loading={pane.loading}
        error={pane.loadError}
        records={pane.records}
        emptyMessage="No tickets yet."
        columns={columns}
        savedViewBar={<SavedViewBar {...savedViewBarProps} />}
        bulkActionBar={
          <BulkActionBar
            {...bulkActionBarProps}
            statusOptions={configuredStatuses.map((s) => s.name)}
            assignees={pane.optionsData?.assignees || []}
          />
        }
        {...listViewProps}
        renderRow={(ticket, effectiveCols) => {
          const linkParts = [ticket.account?.name, ticket.contact?.name].filter(Boolean)
          const rowStatusMeta = ticket.status
            ? statusByLowerName.get(String(ticket.status).trim().toLowerCase())
            : null
          const rowBadgeClass = getTicketStatusBadgeClass(
            ticket.status_tone || rowStatusMeta?.tone,
            ticket.status,
          )
          return (
            <tr
              key={ticket.id}
              className="crm-hover cursor-pointer"
              onClick={() => handleInspect(ticket.id)}
            >
              {listViewProps.selectable ? (
                <SelectRowCell
                  checked={pane.selectedIds.includes(ticket.id)}
                  onChange={() => pane.toggleSelected(ticket.id)}
                  ariaLabel={`Select ${ticket.title ?? ticket.display_label}`}
                />
              ) : null}
              {effectiveCols.map((col) => {
                if (col.key === 'title') {
                  return (
                    <td key={col.key} className="py-3 px-4 font-medium text-main">
                      <div>{ticket.title ?? ticket.display_label}</div>
                      <RecordTagChips tags={ticket.tags} />
                    </td>
                  )
                }
                if (col.key === 'status') {
                  return (
                    <td key={col.key} className="py-3 px-4">
                      <span className={rowBadgeClass}>{ticket.status}</span>
                    </td>
                  )
                }
                if (col.key === 'priority') {
                  return (
                    <td key={col.key} className="py-3 px-4">
                      <span className={PRIORITY_BADGES[ticket.priority] || 'badge badge-neutral'}>
                        {ticket.priority}
                      </span>
                    </td>
                  )
                }
                if (col.key === 'sentiment') {
                  return (
                    <td key={col.key} className="py-3 px-4">
                      {ticket.sentiment ? (
                        <span className={getSentimentBadgeClass(ticket.sentiment)}>
                          {ticket.sentiment}
                        </span>
                      ) : (
                        <span className="text-sub">—</span>
                      )}
                    </td>
                  )
                }
                if (col.key === 'linked') {
                  return (
                    <td key={col.key} className="py-3 px-4 text-sub">
                      {linkParts.length > 0 ? linkParts.join(' · ') : 'Unlinked'}
                    </td>
                  )
                }
                if (col.key === 'assignee') {
                  return (
                    <td key={col.key} className="py-3 px-4 text-sub break-all">
                      {ticket.assignee?.email || 'Unassigned'}
                    </td>
                  )
                }
                if (col.key === 'sharing') {
                  return (
                    <td key={col.key} className="py-3 px-4">
                      <SharingBadge record={ticket} />
                    </td>
                  )
                }
                if (col.key === 'action') {
                  return (
                    <td
                      key={col.key}
                      className="py-3 px-4 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => handleInspect(ticket.id)}
                        className="px-2.5 py-1 text-xs"
                      >
                        Inspect
                      </Button>
                    </td>
                  )
                }
                return null
              })}
            </tr>
          )
        }}
        page={pane.page}
        totalPages={pane.totalPages}
        totalCount={pane.totalCount}
        hasPrevious={pane.hasPrevious}
        hasNext={pane.hasNext}
        onPageChange={pane.setPage}
        itemLabel="ticket"
        pluralLabel="tickets"
      />

      <Modal
        open={createOpen}
        title="Create Support Ticket"
        subtitle={`Log a support case on an Account or ${contactLabel}. Starts at ${defaultStatusName}.`}
        onClose={closeCreateModal}
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              disabled={creating}
              onClick={closeCreateModal}
              className="px-3 py-1.5 text-xs"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="create-ticket-form"
              variant="primary"
              disabled={creating}
              className="px-3 py-1.5 text-xs font-semibold"
            >
              {creating ? 'Saving...' : 'Save Ticket'}
            </Button>
          </>
        }
      >
        <form id="create-ticket-form" onSubmit={handleCreateSubmit} className="space-y-3 text-xs">
          <FeedbackNotice tone="danger" message={createError} />
          {!hideTitle ? (
            <div className="space-y-1">
              <FieldLabel htmlFor="new-ticket-title" label="Title" readOnly={isFieldReadOnly(fr, 'title')} />
              <input
                id="new-ticket-title"
                type="text"
                required={!isFieldReadOnly(fr, 'title')}
                value={createForm.title}
                onChange={(e) => setCreateForm((f) => ({ ...f, title: e.target.value }))}
                placeholder={`e.g. Follow-up lab request for ${contactLabel.toLowerCase()}`}
                disabled={creating || isFieldReadOnly(fr, 'title')}
                className="crm-input w-full px-3 py-2"
              />
            </div>
          ) : null}

          {!hideStatus || !hidePriority ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {!hideStatus ? (
                <div className="space-y-1">
                  <FieldLabel htmlFor="new-ticket-status" label="Status" readOnly={isFieldReadOnly(fr, 'status')} />
                  <Select
                    id="new-ticket-status"
                    ariaLabel="Ticket status"
                    value={effectiveCreateStatus}
                    onChange={(val) => setCreateForm((f) => ({ ...f, status: val }))}
                    options={statusFieldOptions}
                    disabled={creating || isFieldReadOnly(fr, 'status')}
                  />
                </div>
              ) : null}
              {!hidePriority ? (
                <div className="space-y-1">
                  <FieldLabel htmlFor="new-ticket-priority" label="Priority" readOnly={isFieldReadOnly(fr, 'priority')} />
                  <Select
                    id="new-ticket-priority"
                    ariaLabel="Ticket priority"
                    value={createForm.priority}
                    onChange={(val) => setCreateForm((f) => ({ ...f, priority: val }))}
                    options={PRIORITY_FIELD_OPTIONS}
                    disabled={creating || isFieldReadOnly(fr, 'priority')}
                  />
                </div>
              ) : null}
            </div>
          ) : null}

          {!hideSentiment ? (
          <div className="space-y-1">
            <FieldLabel htmlFor="ticket-insp-sentiment" label="Sentiment" readOnly={isFieldReadOnly(fr, 'sentiment')} />
            <Select
              id="ticket-insp-sentiment"
              ariaLabel="Sentiment"
              value={formValues.sentiment || ''}
              onChange={(val) => {
                setValidationError('')
                setDraft({ ...formValues, sentiment: val })
              }}
              options={[
                { value: '', label: 'Not assessed' },
                ...TICKET_SENTIMENT_OPTIONS.map((s) => ({ value: s, label: s })),
              ]}
              disabled={!pane.rights.canUpdate || pane.savingInspector || isFieldReadOnly(fr, 'sentiment')}
            />
          </div>
        ) : null}

        {!hideAssignee ? (
            <div className="space-y-1">
              <FieldLabel htmlFor="new-ticket-assignee" label="Assignee" readOnly={isFieldReadOnly(fr, 'assignee')} />
              <Select
                id="new-ticket-assignee"
                ariaLabel="Assignee"
                value={createForm.assignee_id}
                onChange={(val) => setCreateForm((f) => ({ ...f, assignee_id: val }))}
                options={assigneeFieldOptions}
                disabled={creating || isFieldReadOnly(fr, 'assignee')}
              />
            </div>
          ) : null}

          {!hideAccount || !hideContact ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {!hideAccount ? (
                <div className="space-y-1">
                  <FieldLabel htmlFor="new-ticket-account" label="Account" readOnly={isFieldReadOnly(fr, 'account')} />
                  <RecordRelationPicker
                    id="new-ticket-account"
                    ariaLabel="Account"
                    workspaceSlug={workspace?.slug}
                    objectKey="account"
                    objectPluralLabel="Accounts"
                    value={createForm.account_id}
                    selectedRecord={pickedAccountsById[createForm.account_id] || null}
                    fallbackOptions={pane.optionsData.accounts || []}
                    emptyLabel="No Account"
                    searchPlaceholder="Search Accounts..."
                    getOptionMeta={(acc) => acc.city || acc.email || ''}
                    onChange={(val, rec) =>
                      setCreateForm((f) => applyAccountChange(f, val, rec))
                    }
                    disabled={creating || isFieldReadOnly(fr, 'account')}
                    onSessionExpired={onSessionExpired}
                  />
                </div>
              ) : null}
              {!hideContact ? (
                <div className="space-y-1">
                  <FieldLabel htmlFor="new-ticket-contact" label={contactLabel} readOnly={isFieldReadOnly(fr, 'contact')} />
                  <RecordRelationPicker
                    id="new-ticket-contact"
                    ariaLabel={contactLabel}
                    workspaceSlug={workspace?.slug}
                    objectKey="contact"
                    objectPluralLabel={contactPlural}
                    value={createForm.contact_id}
                    selectedRecord={pickedContactsById[createForm.contact_id] || null}
                    fallbackOptions={allContacts}
                    queryParams={
                      createForm.account_id
                        ? { compatible_account_id: createForm.account_id }
                        : {}
                    }
                    emptyLabel={`No ${contactLabel}`}
                    searchPlaceholder={`Search ${contactPlural}...`}
                    getOptionLabel={(con) => {
                      const accName = con.account?.name || con.account_name
                      return accName ? `${con.name || con.display_label} (${accName})` : con.name || con.display_label
                    }}
                    getOptionMeta={(con) => con.email || con.phone || ''}
                    onChange={(val, rec) =>
                      setCreateForm((f) => applyContactChange(f, val, rec))
                    }
                    disabled={creating || isFieldReadOnly(fr, 'contact')}
                    onSessionExpired={onSessionExpired}
                  />
                </div>
              ) : null}
            </div>
          ) : null}

          {!hideDescription ? (
            <div className="space-y-1">
              <FieldLabel htmlFor="new-ticket-desc" label="Description" readOnly={isFieldReadOnly(fr, 'description')} />
              <textarea
                id="new-ticket-desc"
                rows={3}
                value={createForm.description}
                onChange={(e) =>
                  setCreateForm((f) => ({ ...f, description: e.target.value }))
                }
                disabled={creating || isFieldReadOnly(fr, 'description')}
                className="crm-input w-full px-3 py-2"
              />
            </div>
          ) : null}

          <RecordSharingControl
            idPrefix="new-ticket-sharing"
            visibility={createForm.visibility}
            sharedRoleId={createForm.shared_role_id}
            roles={pane.optionsData?.roles || []}
            disabled={creating}
            onChange={(next) => setCreateForm((f) => ({ ...f, ...next }))}
          />
        </form>
      </Modal>

      <RecordInspectorDrawer
        open={pane.inspectorOpen}
        onClose={() => {
          setDraft(null)
          setValidationError('')
          pane.closeInspector()
        }}
        objectKey="ticket"
        objectLabel="Ticket"
        contactLabel={contactLabel}
        contactPluralLabel={contactPlural}
        assignees={pane.optionsData?.assignees || []}
        roles={pane.optionsData?.roles || []}
        workspaceSlug={workspace?.slug}
        userTimezone={user?.timezone || 'Africa/Accra'}
        permissions={permissions}
        record={active}
        loading={pane.inspectorLoading}
        saving={pane.savingInspector}
        deleting={pane.deletingInspector}
        error={validationError || pane.inspectorError}
        notice={pane.actionNotice}
        canUpdate={pane.rights.canUpdate}
        canDelete={pane.rights.canDelete}
        sharingValue={{
          visibility: formValues.visibility,
          shared_role_id: formValues.shared_role_id,
        }}
        onSharingChange={(next) => setDraft({ ...formValues, ...next })}
        onSave={handleSaveInspector}
        onDelete={pane.deleteActiveRecord}
        onActivityChanged={pane.refreshActiveRecord}
        auditRefreshKey={pane.recordAuditRevision}
        onOpenLinkedRecord={onOpenLinkedRecord}
        onSessionExpired={onSessionExpired}
        badgeText={
          !hideStatus || !hidePriority
            ? [!hideStatus ? active?.status : '', !hidePriority ? active?.priority : '']
                .filter(Boolean)
                .join(' · ')
            : ''
        }
        badgeClassName={getTicketStatusBadgeClass(
          active?.status_tone || activeStatusMeta?.tone,
          active?.status,
        )}
      >
        {!hideStatus && active ? (
          <div className="p-2.5 rounded-lg border crm-border crm-subtle space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-sub">
                Status Stepper
              </span>
              {!canEditStatus ? (
                <span className="text-[11px] text-sub">
                  {!pane.rights.canUpdate ? 'Update permission required' : 'Read-only field'}
                </span>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {configuredStatuses.map((st) => {
                const isCurrent =
                  String(active.status || '').trim().toLowerCase() ===
                  String(st.name || '').trim().toLowerCase()
                const dotColor = getTicketStatusColor(st.tone, st.name)
                return (
                  <Button
                    key={st.id}
                    type="button"
                    variant={isCurrent ? 'primary' : 'secondary'}
                    disabled={!canEditStatus || pane.savingInspector}
                    onClick={() => handleQuickStatusChange(st)}
                    data-tooltip={
                      !canEditStatus
                        ? !pane.rights.canUpdate
                          ? `Your ${roleName} role cannot update tickets`
                          : 'Status is read-only for your role'
                        : undefined
                    }
                    className="px-2.5 py-1 text-[11px] font-medium flex items-center gap-1.5"
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: isCurrent ? '#ffffff' : dotColor }}
                      aria-hidden="true"
                    />
                    <span>{st.name}</span>
                  </Button>
                )
              })}
            </div>
          </div>
        ) : null}

        {!hideTitle ? (
          <div className="space-y-1">
            <FieldLabel htmlFor="ticket-insp-title" label="Title" readOnly={isFieldReadOnly(fr, 'title')} />
            <input
              id="ticket-insp-title"
              type="text"
              value={formValues.title}
              disabled={!pane.rights.canUpdate || pane.savingInspector || isFieldReadOnly(fr, 'title')}
              onChange={(e) => {
                setValidationError('')
                setDraft({ ...formValues, title: e.target.value })
              }}
              className="crm-input w-full px-3 py-2"
            />
          </div>
        ) : null}

        {!hideStatus || !hidePriority ? (
          <div className="grid grid-cols-2 gap-3">
            {!hideStatus ? (
              <div className="space-y-1">
                <FieldLabel htmlFor="ticket-insp-status" label="Status" readOnly={isFieldReadOnly(fr, 'status')} />
                <Select
                  id="ticket-insp-status"
                  ariaLabel="Status"
                  value={formValues.status}
                  onChange={(val) => {
                    setValidationError('')
                    setDraft({ ...formValues, status: val })
                  }}
                  options={statusFieldOptions}
                  disabled={!pane.rights.canUpdate || pane.savingInspector || isFieldReadOnly(fr, 'status')}
                />
              </div>
            ) : null}
            {!hidePriority ? (
              <div className="space-y-1">
                <FieldLabel htmlFor="ticket-insp-priority" label="Priority" readOnly={isFieldReadOnly(fr, 'priority')} />
                <Select
                  id="ticket-insp-priority"
                  ariaLabel="Priority"
                  value={formValues.priority}
                  onChange={(val) => {
                    setValidationError('')
                    setDraft({ ...formValues, priority: val })
                  }}
                  options={PRIORITY_FIELD_OPTIONS}
                  disabled={!pane.rights.canUpdate || pane.savingInspector || isFieldReadOnly(fr, 'priority')}
                />
              </div>
            ) : null}
          </div>
        ) : null}

        {!hideSentiment ? (
          <div className="space-y-1">
            <FieldLabel htmlFor="ticket-insp-sentiment" label="Sentiment" readOnly={isFieldReadOnly(fr, 'sentiment')} />
            <Select
              id="ticket-insp-sentiment"
              ariaLabel="Sentiment"
              value={formValues.sentiment || ''}
              onChange={(val) => {
                setValidationError('')
                setDraft({ ...formValues, sentiment: val })
              }}
              options={[
                { value: '', label: 'Not assessed' },
                ...TICKET_SENTIMENT_OPTIONS.map((s) => ({ value: s, label: s })),
              ]}
              disabled={!pane.rights.canUpdate || pane.savingInspector || isFieldReadOnly(fr, 'sentiment')}
            />
          </div>
        ) : null}

        {!hideAssignee ? (
          <div className="space-y-1">
            <FieldLabel htmlFor="ticket-insp-assignee" label="Assignee" readOnly={isFieldReadOnly(fr, 'assignee')} />
            <Select
              id="ticket-insp-assignee"
              ariaLabel="Assignee"
              value={formValues.assignee_id}
              onChange={(val) => {
                setValidationError('')
                setDraft({ ...formValues, assignee_id: val })
              }}
              options={assigneeFieldOptions}
              disabled={!pane.rights.canUpdate || pane.savingInspector || isFieldReadOnly(fr, 'assignee')}
            />
          </div>
        ) : null}

        {!hideAccount || !hideContact ? (
          <div className="grid grid-cols-2 gap-3">
            {!hideAccount ? (
              <div className="space-y-1">
                <FieldLabel htmlFor="ticket-insp-account" label="Account" readOnly={isFieldReadOnly(fr, 'account')} />
                <RecordRelationPicker
                  id="ticket-insp-account"
                  ariaLabel="Account"
                  workspaceSlug={workspace?.slug}
                  objectKey="account"
                  objectPluralLabel="Accounts"
                  value={formValues.account_id}
                  selectedRecord={
                    pickedAccountsById[formValues.account_id] || active?.account || null
                  }
                  fallbackOptions={pane.optionsData.accounts || []}
                  emptyLabel="No Account"
                  searchPlaceholder="Search Accounts..."
                  getOptionMeta={(acc) => acc.city || acc.email || ''}
                  onChange={(val, rec) => {
                    setValidationError('')
                    setDraft(applyAccountChange(formValues, val, rec))
                  }}
                  disabled={!pane.rights.canUpdate || pane.savingInspector || isFieldReadOnly(fr, 'account')}
                  onSessionExpired={onSessionExpired}
                />
              </div>
            ) : null}
            {!hideContact ? (
              <div className="space-y-1">
                <FieldLabel htmlFor="ticket-insp-contact" label={contactLabel} readOnly={isFieldReadOnly(fr, 'contact')} />
                <RecordRelationPicker
                  id="ticket-insp-contact"
                  ariaLabel={contactLabel}
                  workspaceSlug={workspace?.slug}
                  objectKey="contact"
                  objectPluralLabel={contactPlural}
                  value={formValues.contact_id}
                  selectedRecord={
                    pickedContactsById[formValues.contact_id] || active?.contact || null
                  }
                  fallbackOptions={allContacts}
                  queryParams={
                    formValues.account_id
                      ? { compatible_account_id: formValues.account_id }
                      : {}
                  }
                  emptyLabel={`No ${contactLabel}`}
                  searchPlaceholder={`Search ${contactPlural}...`}
                  getOptionLabel={(con) => {
                    const accName = con.account?.name || con.account_name
                    return accName ? `${con.name || con.display_label} (${accName})` : con.name || con.display_label
                  }}
                  getOptionMeta={(con) => con.email || con.phone || ''}
                  onChange={(val, rec) => {
                    setValidationError('')
                    setDraft(applyContactChange(formValues, val, rec))
                  }}
                  disabled={!pane.rights.canUpdate || pane.savingInspector || isFieldReadOnly(fr, 'contact')}
                  onSessionExpired={onSessionExpired}
                />
              </div>
            ) : null}
          </div>
        ) : null}

        {!hideDescription ? (
          <div className="space-y-1">
            <FieldLabel htmlFor="ticket-insp-desc" label="Description" readOnly={isFieldReadOnly(fr, 'description')} />
            <textarea
              id="ticket-insp-desc"
              rows={4}
              value={formValues.description}
              disabled={!pane.rights.canUpdate || pane.savingInspector || isFieldReadOnly(fr, 'description')}
              onChange={(e) => {
                setValidationError('')
                setDraft({ ...formValues, description: e.target.value })
              }}
              className="crm-input w-full px-3 py-2"
            />
          </div>
        ) : null}
      </RecordInspectorDrawer>
    </>
  )
}
