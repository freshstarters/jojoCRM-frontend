import { useMemo, useState } from 'react'
import { Button } from '../components/Button.jsx'
import { Select } from '../components/Select.jsx'
import { ActivityFormModal } from '../components/activities/ActivityFormModal.jsx'
import { ActivityInspectorDrawer } from '../components/activities/ActivityInspectorDrawer.jsx'
import { BulkActionBar } from '../components/crm/BulkActionBar.jsx'
import { CrmListPage, SelectRowCell } from '../components/crm/CrmListPage.jsx'
import { SavedViewBar } from '../components/crm/SavedViewBar.jsx'
import { useCrmRecordsPane } from '../hooks/useCrmRecordsPane.js'
import { usePaneViewProps } from '../hooks/usePaneViewProps.js'
import { useToast } from '../hooks/useToast.js'
import { isFieldHidden, updateCrmRecord } from '../service/crmService.js'
import { OBJECT_LABELS } from '../utils/catalog.js'
import { buildAssigneeSelectOptions } from '../utils/crmFormOptions.js'
import { formatDateTime } from '../utils/formatters.js'

const TYPE_FILTER_OPTIONS = [
  { value: '', label: 'All types' },
  { value: 'task', label: 'Tasks' },
  { value: 'note', label: 'Notes' },
  { value: 'call', label: 'Calls' },
  { value: 'meeting', label: 'Meetings' },
  { value: 'email', label: 'Emails' },
  { value: 'sms', label: 'SMS' },
  { value: 'whatsapp', label: 'WhatsApp' },
]

const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'false', label: 'Open' },
  { value: 'true', label: 'Completed' },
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

export function ActivitiesPane({
  workspace,
  user,
  permissions,
  permissionsRevision = 0,
  initialViewId = null,
  initialPage = 1,
  onViewUrlChange,
  onPageUrlChange,
  urlInspectRecordId = null,
  onInspectRecord,
  onCloseInspect,
  onOpenLinkedRecord,
  onAuditRecorded,
  onSessionExpired,
}) {
  const { showToast } = useToast()
  const userTimezone = user?.timezone || workspace?.timezone || 'Africa/Accra'
  const [createOpen, setCreateOpen] = useState(false)
  const [togglingId, setTogglingId] = useState(null)

  const pane = useCrmRecordsPane({
    workspaceSlug: workspace?.slug,
    objectKey: 'activity',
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
  const hideType = isFieldHidden(fr, 'activity_type')
  const hideSummary = isFieldHidden(fr, 'summary')
  const hideAssignee = isFieldHidden(fr, 'assignee')
  const hideDueAt = isFieldHidden(fr, 'due_at')
  const hideCompleted = isFieldHidden(fr, 'is_completed')

  const assigneeOptions = useMemo(
    () => buildAssigneeSelectOptions(pane.optionsData?.assignees || [], 'All assignees'),
    [pane.optionsData?.assignees],
  )

  const columns = useMemo(() => {
    const cols = []
    if (!hideType) cols.push({ key: 'activity_type', label: 'Type', fieldRightKey: 'activity_type' })
    if (!hideSummary) cols.push({ key: 'summary', label: 'Summary', fieldRightKey: 'summary' })
    cols.push({ key: 'parent', label: 'Parent Record' })
    if (!hideAssignee) cols.push({ key: 'assignee', label: 'Assignee', fieldRightKey: 'assignee' })
    if (!hideDueAt) cols.push({ key: 'due_at', label: 'Due', sortKey: 'due_at', fieldRightKey: 'due_at' })
    cols.push({ key: 'created_at', label: 'Created', sortKey: 'created_at' })
    cols.push({ key: 'action', label: 'Actions', align: 'right' })
    return cols
  }, [hideType, hideSummary, hideAssignee, hideDueAt])

  const defaultColumnKeys = useMemo(() => columns.map((c) => c.key), [columns])

  const { listViewProps, savedViewBarProps, bulkActionBarProps } = usePaneViewProps({
    pane,
    workspaceSlug: workspace?.slug,
    objectKey: 'activity',
    columns,
    defaultColumnKeys,
    initialViewId,
    onViewUrlChange,
    onSessionExpired,
  })

  async function handleToggleComplete(event, item) {
    event.stopPropagation()
    if (!workspace?.slug || !pane.rights.canUpdate || togglingId) return
    setTogglingId(item.id)
    try {
      const { response, data } = await updateCrmRecord(workspace.slug, 'activity', item.id, {
        is_completed: !item.is_completed,
      })
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        showToast(data?.error || 'Could not update task status.', { tone: 'danger' })
        return
      }
      pane.reload()
      onAuditRecorded?.()
    } catch {
      showToast('Unable to reach server while updating task.', { tone: 'danger' })
    } finally {
      setTogglingId(null)
    }
  }

  function handleOpenParent(event, item) {
    event.stopPropagation()
    if (item.target_pane_id && item.target_object_id && onOpenLinkedRecord) {
      onOpenLinkedRecord(item.target_pane_id, item.target_object_id)
    }
  }

  const summary = pane.summary || {}

  return (
    <>
      <CrmListPage
        id="pane-activities"
        title="Activities"
        subtitle="Track open tasks, calls, meetings, and notes across your workspace."
        roleName={permissions?.role_name || (permissions?.is_owner ? 'Owner' : 'Staff')}
        canRead={pane.rights.canRead}
        canCreate={pane.rights.canCreate}
        createLabel="New Activity"
        onCreateClick={() => setCreateOpen(true)}
        stats={[
          {
            label: 'Total activities',
            value: summary.total_count ?? pane.totalCount ?? 0,
            caption: 'Matching current filter',
          },
          {
            label: 'Open tasks',
            value: summary.open_task_count ?? 0,
            caption: 'Awaiting completion',
          },
          {
            label: 'Completed tasks',
            value: summary.completed_task_count ?? 0,
            caption: 'Marked done',
          },
          {
            label: 'Overdue tasks',
            value: summary.overdue_task_count ?? 0,
            caption: 'Past due date',
          },
        ]}
        searchValue={pane.search}
        onSearchChange={pane.setSearch}
        searchPlaceholder="Search activities..."
        filters={
          <>
            {!hideType ? (
              <div className="w-36">
                <Select
                  id="activity-type-filter"
                  ariaLabel="Filter by activity type"
                  value={pane.filters.activity_type || ''}
                  onChange={(val) => pane.updateFilter('activity_type', val)}
                  options={TYPE_FILTER_OPTIONS}
                />
              </div>
            ) : null}
            {!hideCompleted ? (
              <div className="w-36">
                <Select
                  id="activity-status-filter"
                  ariaLabel="Filter by completion status"
                  value={pane.filters.is_completed || ''}
                  onChange={(val) => pane.updateFilter('is_completed', val)}
                  options={STATUS_FILTER_OPTIONS}
                />
              </div>
            ) : null}
            {!hideAssignee ? (
              <div className="w-44">
                <Select
                  id="activity-assignee-filter"
                  ariaLabel="Filter by assignee"
                  value={pane.filters.assignee_id || ''}
                  onChange={(val) => pane.updateFilter('assignee_id', val)}
                  options={assigneeOptions}
                />
              </div>
            ) : null}
          </>
        }
        loading={pane.loading}
        error={pane.loadError}
        records={pane.records}
        totalCount={pane.totalCount}
        page={pane.page}
        totalPages={pane.totalPages}
        hasPrevious={pane.hasPrevious}
        hasNext={pane.hasNext}
        onPageChange={pane.setPage}
        itemLabel="activity"
        pluralLabel="activities"
        emptyMessage="No activities yet."
        savedViewBar={<SavedViewBar {...savedViewBarProps} />}
        bulkActionBar={<BulkActionBar {...bulkActionBarProps} />}
        {...listViewProps}
        renderRow={(item, effectiveCols) => {
          const badge = ACTIVITY_BADGE_MAP[item.activity_type] || ACTIVITY_BADGE_MAP.note
          const targetMeta = OBJECT_LABELS[item.target_object_type] || {
            label: item.target_object_type || 'Record',
          }
          const targetTypeLabel =
            item.target_object_type === 'contact'
              ? workspace?.contact_label || 'Contact'
              : targetMeta.label
          const canJump = Boolean(item.target_pane_id && item.target_object_id && onOpenLinkedRecord)

          return (
            <tr
              key={item.id}
              className="crm-hover cursor-pointer"
              onClick={() => pane.openInspector(item.id)}
            >
              {listViewProps.selectable ? (
                <SelectRowCell
                  checked={pane.selectedIds.includes(item.id)}
                  onChange={() => pane.toggleSelected(item.id)}
                  ariaLabel={`Select activity ${item.id}`}
                />
              ) : null}
              {effectiveCols.map((col) => {
                if (col.key === 'activity_type') {
                  return (
                    <td key={col.key} className="py-3 px-4 whitespace-nowrap">
                      <span className={badge.className}>{badge.label}</span>
                    </td>
                  )
                }
                if (col.key === 'summary') {
                  return (
                    <td key={col.key} className="py-3 px-4 max-w-md">
                      <div
                        className={`text-xs font-medium ${
                          item.activity_type === 'task' && item.is_completed
                            ? 'line-through text-sub'
                            : 'text-main'
                        }`}
                      >
                        {item.summary || item.display_label || 'No summary'}
                      </div>
                    </td>
                  )
                }
                if (col.key === 'parent') {
                  return (
                    <td key={col.key} className="py-3 px-4 whitespace-nowrap">
                      {canJump ? (
                        <button
                          type="button"
                          onClick={(e) => handleOpenParent(e, item)}
                          className="badge badge-info hover:opacity-80 transition cursor-pointer"
                          title={`Open ${targetTypeLabel}`}
                        >
                          {targetTypeLabel}: {item.target_record_label || item.target_label || `#${item.target_object_id}`}
                        </button>
                      ) : (
                        <span className="badge badge-neutral">
                          {targetTypeLabel}: {item.target_record_label || item.target_label || `#${item.target_object_id}`}
                        </span>
                      )}
                    </td>
                  )
                }
                if (col.key === 'assignee') {
                  return (
                    <td key={col.key} className="py-3 px-4 text-xs text-sub whitespace-nowrap">
                      {item.assignee?.display_name || item.assignee?.email || 'Unassigned'}
                    </td>
                  )
                }
                if (col.key === 'due_at') {
                  return (
                    <td key={col.key} className="py-3 px-4 text-xs text-sub whitespace-nowrap num-tabular">
                      {item.due_at ? formatDateTime(item.due_at, userTimezone) : '—'}
                    </td>
                  )
                }
                if (col.key === 'created_at') {
                  return (
                    <td key={col.key} className="py-3 px-4 text-xs text-sub whitespace-nowrap num-tabular">
                      {item.created_at ? formatDateTime(item.created_at, userTimezone) : '—'}
                    </td>
                  )
                }
                if (col.key === 'action') {
                  return (
                    <td key={col.key} className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {item.activity_type === 'task' && pane.rights.canUpdate && !hideCompleted ? (
                          <Button
                            type="button"
                            variant="secondary"
                            className="px-2 py-1 text-[11px]"
                            disabled={togglingId === item.id}
                            onClick={(e) => handleToggleComplete(e, item)}
                          >
                            {item.is_completed ? 'Reopen' : 'Complete'}
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          variant="secondary"
                          className="px-2 py-1 text-[11px]"
                          onClick={(e) => {
                            e.stopPropagation()
                            pane.openInspector(item.id)
                          }}
                        >
                          Inspect
                        </Button>
                      </div>
                    </td>
                  )
                }
                return null
              })}
            </tr>
          )
        }}
      />

      <ActivityFormModal
        open={createOpen}
        workspace={workspace}
        permissions={permissions}
        fieldRights={fr}
        assignees={pane.optionsData?.assignees || []}
        userTimezone={userTimezone}
        onClose={() => setCreateOpen(false)}
        onCreated={() => {
          pane.reload()
          onAuditRecorded?.()
        }}
        onSessionExpired={onSessionExpired}
      />

      <ActivityInspectorDrawer
        open={pane.inspectorOpen}
        onClose={pane.closeInspector}
        workspaceSlug={workspace?.slug}
        workspace={workspace}
        userTimezone={userTimezone}
        assignees={pane.optionsData?.assignees || []}
        roles={pane.optionsData?.roles || []}
        permissions={permissions}
        fieldRights={fr}
        record={pane.activeRecord}
        loading={pane.inspectorLoading}
        saving={pane.savingInspector}
        deleting={pane.deletingInspector}
        error={pane.inspectorError}
        notice={pane.actionNotice}
        canUpdate={pane.activeRecordPermissions?.can_update ?? pane.rights.canUpdate}
        canDelete={pane.activeRecordPermissions?.can_delete ?? pane.rights.canDelete}
        onSave={pane.saveInspectorRecord}
        onDelete={pane.deleteInspectorRecord}
        onOpenLinkedRecord={onOpenLinkedRecord}
        onSessionExpired={onSessionExpired}
      />
    </>
  )
}
