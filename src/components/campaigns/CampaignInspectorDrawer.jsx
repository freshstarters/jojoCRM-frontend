import { useState } from 'react'
import {
  CAMPAIGN_CHANNELS,
  CAMPAIGN_STATUSES,
  addCampaignMembers,
  getCampaignChannelBadgeClass,
  getCampaignChannelLabel,
  getCampaignStatusBadgeClass,
  removeCampaignMember,
} from '../../service/campaignService.js'
import {
  filterWritablePayload,
  getObjectRights,
  isFieldHidden,
  isFieldReadOnly,
} from '../../service/crmService.js'
import { formatGhs } from '../../service/smsWalletService.js'
import { formatDateTime } from '../../utils/formatters.js'
import { Button } from '../Button.jsx'
import { DatePicker } from '../DateTimePicker.jsx'
import { Select } from '../Select.jsx'
import { FieldLabel } from '../crm/FieldLabel.jsx'
import { RecordInspectorDrawer } from '../crm/RecordInspectorDrawer.jsx'
import { CampaignMemberPicker } from './CampaignMemberPicker.jsx'
import { CampaignSendModal } from './CampaignSendModal.jsx'

export function CampaignInspectorDrawer({
  open,
  onClose,
  workspace,
  workspaceSlug,
  user,
  permissions,
  pane,
  contactLabel = 'Contact',
  contactPlural = 'Contacts',
  onOpenLinkedRecord,
  onCampaignMutated,
  onAuditRecorded,
  onSessionExpired,
}) {
  const active = pane.activeRecord
  const fr = pane.fieldRights

  const [draft, setDraft] = useState(null)
  const [prevActiveId, setPrevActiveId] = useState(null)
  const [memberBusy, setMemberBusy] = useState(false)
  const [sendModalOpen, setSendModalOpen] = useState(false)

  if (active?.id && active.id !== prevActiveId) {
    setPrevActiveId(active.id)
    setDraft(null)
  }

  const hideName = isFieldHidden(fr, 'name')
  const hideChannel = isFieldHidden(fr, 'channel')
  const hideStatus = isFieldHidden(fr, 'status')
  const hideStartDate = isFieldHidden(fr, 'start_date')
  const hideEndDate = isFieldHidden(fr, 'end_date')
  const hideSubject = isFieldHidden(fr, 'subject')
  const hideMessageBody = isFieldHidden(fr, 'message_body')
  const hideMembers = isFieldHidden(fr, 'members')
  const hideNotes = isFieldHidden(fr, 'notes')

  const formValues = draft ?? {
    name: active?.name || '',
    channel: active?.channel || 'email',
    status: active?.status || 'Draft',
    owner_id: active?.owner?.id ? String(active.owner.id) : '',
    start_date: active?.start_date || '',
    end_date: active?.end_date || '',
    subject: active?.subject || '',
    message_body: active?.message_body || '',
    notes: active?.notes || '',
    visibility: active?.visibility || 'workspace',
    shared_role_id: active?.shared_role_id ? String(active.shared_role_id) : '',
  }

  const channelOptions =
    pane.optionsData?.constants?.campaign_channels || CAMPAIGN_CHANNELS
  const statusOptions = (
    pane.optionsData?.constants?.campaign_statuses || CAMPAIGN_STATUSES
  ).map((s) => ({ value: s, label: s }))
  const ownerOptions = (pane.optionsData?.assignees || []).map((u) => ({
    value: String(u.id),
    label: u.full_name || u.email,
  }))

  const isSent = active?.status === 'Sent'
  const canCreateActivity = Boolean(getObjectRights(permissions, 'activity').canCreate)
  const showSendAction = Boolean(
    active?.id &&
      !isSent &&
      active?.status !== 'Cancelled' &&
      pane.rights.canUpdate &&
      canCreateActivity,
  )
  const hasUnsavedChanges = draft !== null
  const canModifyMembers =
    Boolean(pane.rights.canUpdate) &&
    !isSent &&
    !isFieldReadOnly(fr, 'members')

  async function handleSave() {
    if (!hideName && !isFieldReadOnly(fr, 'name') && !formValues.name.trim()) {
      pane.setInspectorError('Campaign name is required.')
      return
    }
    if (!hideStartDate && !hideEndDate && formValues.end_date < formValues.start_date) {
      pane.setInspectorError('End date cannot be earlier than start date.')
      return
    }

    const raw = {
      name: formValues.name.trim(),
      channel: formValues.channel,
      status: formValues.status,
      start_date: formValues.start_date,
      end_date: formValues.end_date,
      subject: formValues.subject,
      message_body: formValues.message_body,
      notes: formValues.notes,
    }
    const payload = filterWritablePayload(raw, fr)
    if (formValues.owner_id) {
      payload.owner_id = Number(formValues.owner_id)
    }
    if (active?.can_manage_sharing) {
      payload.visibility = formValues.visibility
      payload.shared_role_id =
        formValues.visibility === 'role' && formValues.shared_role_id
          ? Number(formValues.shared_role_id)
          : null
    }
    const ok = await pane.saveInspectorRecord(payload)
    if (ok) {
      setDraft(null)
      onCampaignMutated?.()
    }
  }

  async function handleAddMember(memberPayload) {
    if (!workspaceSlug || !active?.id) {
      return { ok: false, error: 'Campaign unavailable.' }
    }
    setMemberBusy(true)
    try {
      const { response, data } = await addCampaignMembers(
        workspaceSlug,
        active.id,
        {
          member_type: memberPayload.member_type,
          target_id: memberPayload.target_id,
        },
      )
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return { ok: false, error: '' }
        }
        return { ok: false, error: data?.error || 'Could not add member.' }
      }
      onAuditRecorded?.()
      await pane.refreshActiveRecord()
      onCampaignMutated?.()
      return { ok: true }
    } catch {
      return { ok: false, error: 'Network error while adding member.' }
    } finally {
      setMemberBusy(false)
    }
  }

  async function handleRemoveMember(member) {
    if (!workspaceSlug || !active?.id || !member?.id) {
      return { ok: false, error: 'Member unavailable.' }
    }
    setMemberBusy(true)
    try {
      const { response, data } = await removeCampaignMember(
        workspaceSlug,
        active.id,
        member.id,
      )
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return { ok: false, error: '' }
        }
        return { ok: false, error: data?.error || 'Could not remove member.' }
      }
      onAuditRecorded?.()
      await pane.refreshActiveRecord()
      onCampaignMutated?.()
      return { ok: true }
    } catch {
      return { ok: false, error: 'Network error while removing member.' }
    } finally {
      setMemberBusy(false)
    }
  }

  return (
    <>
    <RecordInspectorDrawer
      open={open}
      onClose={() => {
        setDraft(null)
        onClose()
      }}
      objectKey="campaign"
      objectLabel="Campaign"
      contactLabel={contactLabel}
      contactPluralLabel={contactPlural}
      assignees={pane.optionsData?.assignees || []}
      roles={pane.optionsData?.roles || []}
      workspaceSlug={workspaceSlug}
      userTimezone={user?.timezone || 'Africa/Accra'}
      permissions={permissions}
      record={active}
      loading={pane.inspectorLoading}
      saving={pane.savingInspector}
      deleting={pane.deletingInspector}
      error={pane.inspectorError}
      notice={pane.actionNotice}
      canUpdate={pane.rights.canUpdate && !isSent}
      canDelete={pane.rights.canDelete && !isSent}
      sharingValue={{
        visibility: formValues.visibility,
        shared_role_id: formValues.shared_role_id,
      }}
      onSharingChange={(next) => setDraft({ ...formValues, ...next })}
      onSave={handleSave}
      onDelete={async () => {
        const res = await pane.deleteActiveRecord()
        if (res.ok) {
          setDraft(null)
          onCampaignMutated?.()
        }
        return res
      }}
      onActivityChanged={pane.refreshActiveRecord}
      auditRefreshKey={pane.recordAuditRevision}
      onOpenLinkedRecord={onOpenLinkedRecord}
      onSessionExpired={onSessionExpired}
      badgeText={!hideStatus ? active?.status || '' : ''}
      badgeClassName={getCampaignStatusBadgeClass(active?.status)}
      headerActions={
        <div className="flex flex-wrap items-center gap-2">
          {!hideChannel && active?.channel ? (
            <span className={getCampaignChannelBadgeClass(active.channel)}>
              {getCampaignChannelLabel(active.channel)}
            </span>
          ) : null}
          {showSendAction ? (
            <Button
              type="button"
              variant="primary"
              disabled={hasUnsavedChanges || pane.savingInspector || memberBusy}
              onClick={() => setSendModalOpen(true)}
              className="px-2.5 py-1 text-[11px]"
              title={hasUnsavedChanges ? 'Save changes before sending' : undefined}
            >
              {active?.channel === 'call' ? 'Create Call Activities' : 'Send Campaign'}
            </Button>
          ) : null}
        </div>
      }
    >
      {showSendAction && hasUnsavedChanges ? (
        <div className="crm-subtle px-3 py-2 text-[11px] text-sub">
          Save changes before sending this campaign.
        </div>
      ) : null}

      {isSent ? (
        <div className="crm-subtle p-3 space-y-1.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-main">Campaign sent</span>
            {active?.sent_at ? (
              <span className="text-[11px] text-sub num-tabular">
                {formatDateTime(active.sent_at, user?.timezone || 'Africa/Accra')}
              </span>
            ) : null}
          </div>
          {active?.sent_by ? (
            <div className="text-[11px] text-sub">
              Sent by {active.sent_by.full_name || active.sent_by.email}
            </div>
          ) : null}
          {active?.send_summary && Object.keys(active.send_summary).length > 0 ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-sub pt-1 border-t crm-border num-tabular">
              <span>
                {active.channel === 'call' ? 'Activities created' : 'Sent'}:{' '}
                <strong className="text-main">
                  {active.send_summary.sent_count ?? active.send_summary.activity_count ?? 0}
                </strong>
              </span>
              {active.send_summary.skipped_count > 0 ? (
                <span>
                  Skipped:{' '}
                  <strong className="text-main">{active.send_summary.skipped_count}</strong>
                </span>
              ) : null}
              {active.send_summary.failed_count > 0 ? (
                <span>
                  Failed:{' '}
                  <strong className="text-main">{active.send_summary.failed_count}</strong>
                </span>
              ) : null}
              {active.send_summary.net_charged_ghs ? (
                <span>
                  Net charge:{' '}
                  <strong className="text-main">
                    {formatGhs(active.send_summary.net_charged_ghs)}
                  </strong>
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {!hideName ? (
        <div className="space-y-1">
          <FieldLabel
            htmlFor="cmp-insp-name"
            label="Campaign name"
            readOnly={isFieldReadOnly(fr, 'name')}
          />
          <input
            id="cmp-insp-name"
            type="text"
            value={formValues.name}
            disabled={
              !pane.rights.canUpdate ||
              isSent ||
              pane.savingInspector ||
              isFieldReadOnly(fr, 'name')
            }
            onChange={(e) => setDraft({ ...formValues, name: e.target.value })}
            className="crm-input w-full px-3 py-2"
          />
        </div>
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {!hideChannel ? (
          <div className="space-y-1">
            <FieldLabel
              htmlFor="cmp-insp-channel"
              label="Channel"
              readOnly={isFieldReadOnly(fr, 'channel')}
            />
            <Select
              id="cmp-insp-channel"
              ariaLabel="Campaign channel"
              value={formValues.channel}
              onChange={(val) => setDraft({ ...formValues, channel: val })}
              options={channelOptions}
              disabled={
                !pane.rights.canUpdate ||
                isSent ||
                pane.savingInspector ||
                isFieldReadOnly(fr, 'channel')
              }
            />
          </div>
        ) : null}

        {!hideStatus ? (
          <div className="space-y-1">
            <FieldLabel
              htmlFor="cmp-insp-status"
              label="Status"
              readOnly={isFieldReadOnly(fr, 'status')}
            />
            <Select
              id="cmp-insp-status"
              ariaLabel="Campaign status"
              value={formValues.status}
              onChange={(val) => setDraft({ ...formValues, status: val })}
              options={statusOptions}
              disabled={
                !pane.rights.canUpdate ||
                isSent ||
                pane.savingInspector ||
                isFieldReadOnly(fr, 'status')
              }
            />
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {!hideStartDate ? (
          <div className="space-y-1">
            <FieldLabel
              htmlFor="cmp-insp-start"
              label="Start date"
              readOnly={isFieldReadOnly(fr, 'start_date')}
            />
            <DatePicker
              id="cmp-insp-start"
              ariaLabel="Start date"
              value={formValues.start_date}
              onChange={(val) => setDraft({ ...formValues, start_date: val })}
              disabled={
                !pane.rights.canUpdate ||
                isSent ||
                pane.savingInspector ||
                isFieldReadOnly(fr, 'start_date')
              }
            />
          </div>
        ) : null}

        {!hideEndDate ? (
          <div className="space-y-1">
            <FieldLabel
              htmlFor="cmp-insp-end"
              label="End date"
              readOnly={isFieldReadOnly(fr, 'end_date')}
            />
            <DatePicker
              id="cmp-insp-end"
              ariaLabel="End date"
              value={formValues.end_date}
              onChange={(val) => setDraft({ ...formValues, end_date: val })}
              disabled={
                !pane.rights.canUpdate ||
                isSent ||
                pane.savingInspector ||
                isFieldReadOnly(fr, 'end_date')
              }
            />
          </div>
        ) : null}
      </div>

      {ownerOptions.length > 0 ? (
        <div className="space-y-1">
          <FieldLabel htmlFor="cmp-insp-owner" label="Campaign owner" />
          <Select
            id="cmp-insp-owner"
            ariaLabel="Campaign owner"
            value={formValues.owner_id}
            onChange={(val) => setDraft({ ...formValues, owner_id: val })}
            options={ownerOptions}
            disabled={!pane.rights.canUpdate || isSent || pane.savingInspector}
          />
        </div>
      ) : null}

      {!hideSubject && formValues.channel === 'email' ? (
        <div className="space-y-1">
          <FieldLabel
            htmlFor="cmp-insp-subject"
            label="Email subject"
            readOnly={isFieldReadOnly(fr, 'subject')}
          />
          <input
            id="cmp-insp-subject"
            type="text"
            value={formValues.subject}
            disabled={
              !pane.rights.canUpdate ||
              isSent ||
              pane.savingInspector ||
              isFieldReadOnly(fr, 'subject')
            }
            onChange={(e) => setDraft({ ...formValues, subject: e.target.value })}
            placeholder="Draft subject line..."
            className="crm-input w-full px-3 py-2"
          />
        </div>
      ) : null}

      {!hideMessageBody ? (
        <div className="space-y-1">
          <FieldLabel
            htmlFor="cmp-insp-message-body"
            label={
              formValues.channel === 'call'
                ? 'Call script / task brief'
                : 'Message draft'
            }
            readOnly={isFieldReadOnly(fr, 'message_body')}
          />
          <textarea
            id="cmp-insp-message-body"
            rows={3}
            value={formValues.message_body}
            disabled={
              !pane.rights.canUpdate ||
              isSent ||
              pane.savingInspector ||
              isFieldReadOnly(fr, 'message_body')
            }
            onChange={(e) =>
              setDraft({ ...formValues, message_body: e.target.value })
            }
            className="crm-input w-full px-3 py-2"
          />
        </div>
      ) : null}

      {!hideNotes ? (
        <div className="space-y-1">
          <FieldLabel
            htmlFor="cmp-insp-notes"
            label="Internal notes"
            readOnly={isFieldReadOnly(fr, 'notes')}
          />
          <textarea
            id="cmp-insp-notes"
            rows={2}
            value={formValues.notes}
            disabled={
              !pane.rights.canUpdate ||
              isSent ||
              pane.savingInspector ||
              isFieldReadOnly(fr, 'notes')
            }
            onChange={(e) => setDraft({ ...formValues, notes: e.target.value })}
            className="crm-input w-full px-3 py-2"
          />
        </div>
      ) : null}

      {!hideMembers ? (
        <CampaignMemberPicker
          idPrefix="cmp-insp-members"
          workspace={workspace}
          workspaceSlug={workspaceSlug}
          permissions={permissions}
          channel={formValues.channel}
          members={active?.members || []}
          hiddenMemberCount={active?.hidden_member_count ?? 0}
          disabled={!canModifyMembers || pane.savingInspector}
          busy={memberBusy}
          canAdd={canModifyMembers}
          canRemove={canModifyMembers}
          contactOptions={pane.optionsData?.contacts || []}
          onAddMember={handleAddMember}
          onRemoveMember={handleRemoveMember}
          onOpenRecord={onOpenLinkedRecord}
          onSessionExpired={onSessionExpired}
        />
      ) : null}
    </RecordInspectorDrawer>

    <CampaignSendModal
      open={sendModalOpen}
      onClose={() => setSendModalOpen(false)}
      workspaceSlug={workspaceSlug}
      campaign={active}
      userTimezone={user?.timezone || 'Africa/Accra'}
      onSent={async () => {
        onAuditRecorded?.()
        await pane.refreshActiveRecord()
        onCampaignMutated?.()
      }}
      onSessionExpired={onSessionExpired}
    />
    </>
  )
}
