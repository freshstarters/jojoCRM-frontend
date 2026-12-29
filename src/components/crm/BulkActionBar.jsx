import { useEffect, useMemo, useState } from 'react'
import { getCampaignChannelLabel } from '../../service/campaignService.js'
import {
  WORKSPACE_UNPAID_TOOLTIP,
  isFieldEditable,
  listCrmRecords,
} from '../../service/crmService.js'
import { fetchWorkspaceTags } from '../../service/fileAndTagService.js'
import { Button } from '../Button.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { Modal } from '../Modal.jsx'
import { Select } from '../Select.jsx'

const STATUS_OBJECTS = new Set([
  'lead',
  'job',
  'appointment',
  'ticket',
  'campaign',
  'contract',
  'policy',
  'customer_subscription',
  'supplier',
  'purchase',
  'shipment',
  'program',
  'enrollment',
  'membership',
  'booking',
  'vehicle',
  'property',
  'asset',
])

const ASSIGNEE_OBJECTS = new Set([
  'job',
  'appointment',
  'visit',
  'ticket',
  'activity',
  'vehicle',
  'property',
  'asset',
])

export function BulkActionBar({
  workspaceSlug,
  objectKey,
  selectedIds = [],
  rights = {},
  fieldRights = {},
  optionsData = {},
  stageOptions = [],
  statusOptions = [],
  busy = false,
  error = '',
  notice = '',
  canAddToCampaign = false,
  workspaceReadOnly = false,
  onClearSelection,
  onRunBulkAction,
}) {
  const [activeAction, setActiveAction] = useState('')
  const [targetValue, setTargetValue] = useState('')
  const [tags, setTags] = useState([])
  const [campaigns, setCampaigns] = useState([])
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)

  const count = selectedIds.length
  const canUpdate = !workspaceReadOnly && Boolean(rights?.canUpdate)
  const canDelete = !workspaceReadOnly && Boolean(rights?.canDelete)
  const disabledTooltip = workspaceReadOnly ? WORKSPACE_UNPAID_TOOLTIP : undefined

  const canStage =
    objectKey === 'deal' &&
    canUpdate &&
    isFieldEditable(fieldRights, 'stage') &&
    stageOptions.length > 0
  const canStatus =
    STATUS_OBJECTS.has(objectKey) &&
    canUpdate &&
    isFieldEditable(fieldRights, 'status') &&
    statusOptions.length > 0
  const canAssignee =
    ASSIGNEE_OBJECTS.has(objectKey) &&
    canUpdate &&
    isFieldEditable(fieldRights, 'assignee')
  const canOwner = canUpdate
  const canTag = canUpdate && objectKey !== 'activity'
  const showAddToCampaign =
    Boolean(canAddToCampaign) && (objectKey === 'contact' || objectKey === 'lead')

  useEffect(() => {
    if (
      !workspaceSlug ||
      !canTag ||
      (activeAction !== 'add_tags' && activeAction !== 'remove_tags')
    ) {
      return undefined
    }
    let cancelled = false
    fetchWorkspaceTags(workspaceSlug)
      .then(({ response, data }) => {
        if (!cancelled && response.ok) {
          setTags(data?.tags || [])
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [workspaceSlug, canTag, activeAction])

  useEffect(() => {
    if (!workspaceSlug || !showAddToCampaign || activeAction !== 'add_to_campaign') {
      return undefined
    }
    let cancelled = false
    listCrmRecords(workspaceSlug, 'campaign', { pageSize: 100 })
      .then(({ response, data }) => {
        if (!cancelled && response.ok) {
          const rows = (data?.records || []).filter(
            (c) => c.status !== 'Sent' && c.status !== 'Cancelled',
          )
          setCampaigns(rows)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [workspaceSlug, showAddToCampaign, activeAction])

  const assigneeOptions = useMemo(
    () =>
      (optionsData?.assignees || []).map((u) => ({
        value: String(u.id),
        label: u.full_name || u.email,
      })),
    [optionsData?.assignees],
  )

  const tagOptions = useMemo(
    () =>
      (tags || []).map((t) => ({
        value: String(t.id),
        label: t.name,
      })),
    [tags],
  )

  const campaignOptions = useMemo(
    () =>
      (campaigns || []).map((c) => ({
        value: String(c.id),
        label: `${c.name} (${getCampaignChannelLabel(c.channel)} · ${c.status})`,
      })),
    [campaigns],
  )

  if (count === 0) return null

  async function handleApplyAction() {
    if (!activeAction || !targetValue || busy) return
    let payload = {}
    if (activeAction === 'set_stage') {
      payload = { stage: targetValue }
    } else if (activeAction === 'set_status') {
      payload = { status: targetValue }
    } else if (activeAction === 'set_owner') {
      payload = { owner_id: Number(targetValue) }
    } else if (activeAction === 'set_assignee') {
      payload = { assignee_id: Number(targetValue) }
    } else if (activeAction === 'add_tags' || activeAction === 'remove_tags') {
      payload = { tag_ids: [Number(targetValue)] }
    } else if (activeAction === 'add_to_campaign') {
      payload = { campaign_id: Number(targetValue) }
    }
    const res = await onRunBulkAction?.(activeAction, payload)
    if (res?.ok) {
      setActiveAction('')
      setTargetValue('')
    }
  }

  return (
    <div className="space-y-2">
      <div className="px-3 py-2 rounded-xl brand-soft border crm-border flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-main num-tabular">
            {count} selected
          </span>
          {workspaceReadOnly ? (
            <span className="badge badge-danger text-[10px] py-0 px-1.5" data-tooltip={disabledTooltip}>
              Bulk actions disabled (unpaid)
            </span>
          ) : null}
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={onClearSelection}
            className="px-2 py-0.5 text-[11px]"
          >
            Clear
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {canStage ? (
            <Button
              type="button"
              variant={activeAction === 'set_stage' ? 'primary' : 'secondary'}
              disabled={busy}
              onClick={() => {
                setActiveAction(activeAction === 'set_stage' ? '' : 'set_stage')
                setTargetValue('')
              }}
              className="px-2.5 py-1 text-xs"
            >
              Change Stage
            </Button>
          ) : null}

          {canStatus ? (
            <Button
              type="button"
              variant={activeAction === 'set_status' ? 'primary' : 'secondary'}
              disabled={busy}
              onClick={() => {
                setActiveAction(activeAction === 'set_status' ? '' : 'set_status')
                setTargetValue('')
              }}
              className="px-2.5 py-1 text-xs"
            >
              Change Status
            </Button>
          ) : null}

          {canOwner && assigneeOptions.length > 0 ? (
            <Button
              type="button"
              variant={activeAction === 'set_owner' ? 'primary' : 'secondary'}
              disabled={busy}
              onClick={() => {
                setActiveAction(activeAction === 'set_owner' ? '' : 'set_owner')
                setTargetValue('')
              }}
              className="px-2.5 py-1 text-xs"
            >
              Set Owner
            </Button>
          ) : null}

          {canAssignee && assigneeOptions.length > 0 ? (
            <Button
              type="button"
              variant={activeAction === 'set_assignee' ? 'primary' : 'secondary'}
              disabled={busy}
              onClick={() => {
                setActiveAction(activeAction === 'set_assignee' ? '' : 'set_assignee')
                setTargetValue('')
              }}
              className="px-2.5 py-1 text-xs"
            >
              Set Assignee
            </Button>
          ) : null}

          {canTag ? (
            <>
              <Button
                type="button"
                variant={activeAction === 'add_tags' ? 'primary' : 'secondary'}
                disabled={busy}
                onClick={() => {
                  setActiveAction(activeAction === 'add_tags' ? '' : 'add_tags')
                  setTargetValue('')
                }}
                className="px-2.5 py-1 text-xs"
              >
                Add Tag
              </Button>
              <Button
                type="button"
                variant={activeAction === 'remove_tags' ? 'primary' : 'secondary'}
                disabled={busy}
                onClick={() => {
                  setActiveAction(activeAction === 'remove_tags' ? '' : 'remove_tags')
                  setTargetValue('')
                }}
                className="px-2.5 py-1 text-xs"
              >
                Remove Tag
              </Button>
            </>
          ) : null}

          {showAddToCampaign ? (
            <Button
              type="button"
              variant={activeAction === 'add_to_campaign' ? 'primary' : 'secondary'}
              disabled={busy}
              onClick={() => {
                setActiveAction(
                  activeAction === 'add_to_campaign' ? '' : 'add_to_campaign',
                )
                setTargetValue('')
              }}
              className="px-2.5 py-1 text-xs"
            >
              Add to Campaign
            </Button>
          ) : null}

          {canDelete ? (
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => setDeleteConfirmOpen(true)}
              className="px-2.5 py-1 text-xs text-rose-600"
            >
              Delete Selected
            </Button>
          ) : null}
        </div>
      </div>

      {activeAction ? (
        <div className="px-3 py-2 rounded-xl crm-card border crm-border flex flex-wrap items-center gap-2">
          <div className="w-56">
            <Select
              ariaLabel="Bulk action target value"
              value={targetValue}
              onChange={(val) => setTargetValue(val)}
              placeholder={
                activeAction === 'set_stage'
                  ? 'Select stage...'
                  : activeAction === 'set_status'
                    ? 'Select status...'
                    : activeAction === 'add_tags' || activeAction === 'remove_tags'
                      ? 'Select tag...'
                      : activeAction === 'add_to_campaign'
                        ? 'Select campaign...'
                        : 'Select team member...'
              }
              options={
                activeAction === 'set_stage'
                  ? stageOptions
                  : activeAction === 'set_status'
                    ? statusOptions
                    : activeAction === 'add_tags' || activeAction === 'remove_tags'
                      ? tagOptions
                      : activeAction === 'add_to_campaign'
                        ? campaignOptions
                        : assigneeOptions
              }
            />
          </div>
          <Button
            type="button"
            variant="primary"
            disabled={busy || !targetValue}
            onClick={handleApplyAction}
            className="px-3 py-1.5 text-xs"
          >
            {busy ? 'Applying...' : `Apply to ${count}`}
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={() => {
              setActiveAction('')
              setTargetValue('')
            }}
            className="px-2.5 py-1.5 text-xs"
          >
            Cancel
          </Button>
        </div>
      ) : null}

      <FeedbackNotice tone="danger" message={error} />
      <FeedbackNotice tone="success" message={notice} />

      <Modal
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        title={`Delete ${count} selected record${count === 1 ? '' : 's'}?`}
        subtitle="Records you do not have permission to delete or that are protected by business rules will be skipped."
        maxWidthClass="max-w-md"
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setDeleteConfirmOpen(false)}
              className="px-3 py-1.5 text-xs"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={busy}
              onClick={async () => {
                await onRunBulkAction?.('delete', {})
                setDeleteConfirmOpen(false)
              }}
              className="px-3 py-1.5 text-xs"
            >
              {busy ? 'Deleting...' : `Delete ${count}`}
            </Button>
          </>
        }
      >
        <p className="text-xs text-sub">
          This action will be recorded in the workspace audit log.
        </p>
      </Modal>
    </div>
  )
}
