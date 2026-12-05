import { useState } from 'react'
import {
  CAMPAIGN_CHANNELS,
  CAMPAIGN_STATUSES,
} from '../../service/campaignService.js'
import {
  filterWritablePayload,
  isFieldHidden,
  isFieldReadOnly,
} from '../../service/crmService.js'
import { Button } from '../Button.jsx'
import { DatePicker } from '../DateTimePicker.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { Modal } from '../Modal.jsx'
import { Select } from '../Select.jsx'
import { FieldLabel } from '../crm/FieldLabel.jsx'
import { RecordSharingControl } from '../crm/RecordSharingControl.jsx'
import { CampaignMemberPicker } from './CampaignMemberPicker.jsx'

function addDaysIso(isoDate, days) {
  const base = new Date(`${isoDate}T00:00:00Z`)
  if (Number.isNaN(base.getTime())) return isoDate
  base.setUTCDate(base.getUTCDate() + days)
  return base.toISOString().slice(0, 10)
}

function buildInitialForm(defaultOwnerId = '') {
  const today = new Date().toISOString().slice(0, 10)
  return {
    name: '',
    channel: 'email',
    status: 'Draft',
    owner_id: defaultOwnerId ? String(defaultOwnerId) : '',
    start_date: today,
    end_date: addDaysIso(today, 30),
    subject: '',
    message_body: '',
    notes: '',
    members: [],
    visibility: 'workspace',
    shared_role_id: '',
  }
}

export function CampaignFormModal({
  open,
  onClose,
  workspace,
  workspaceSlug,
  user,
  permissions,
  fieldRights = {},
  optionsData = {},
  onSubmitCreate,
  onSessionExpired,
}) {
  const [form, setForm] = useState(() => buildInitialForm(user?.id))
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [wasOpen, setWasOpen] = useState(false)

  if (open && !wasOpen) {
    setWasOpen(true)
    setForm(buildInitialForm(user?.id))
    setError('')
  } else if (!open && wasOpen) {
    setWasOpen(false)
  }

  const hideName = isFieldHidden(fieldRights, 'name')
  const hideChannel = isFieldHidden(fieldRights, 'channel')
  const hideStatus = isFieldHidden(fieldRights, 'status')
  const hideStartDate = isFieldHidden(fieldRights, 'start_date')
  const hideEndDate = isFieldHidden(fieldRights, 'end_date')
  const hideSubject = isFieldHidden(fieldRights, 'subject')
  const hideMessageBody = isFieldHidden(fieldRights, 'message_body')
  const hideMembers = isFieldHidden(fieldRights, 'members')
  const hideNotes = isFieldHidden(fieldRights, 'notes')

  const channelOptions = optionsData.constants?.campaign_channels || CAMPAIGN_CHANNELS
  const statusOptions = (optionsData.constants?.campaign_statuses || CAMPAIGN_STATUSES).map(
    (s) => ({ value: s, label: s }),
  )
  const ownerOptions = (optionsData?.assignees || []).map((u) => ({
    value: String(u.id),
    label: u.full_name || u.email,
  }))

  function handleAddStagedMember(memberObj) {
    setForm((prev) => {
      const exists = prev.members.some(
        (m) =>
          m.member_type === memberObj.member_type &&
          Number(m.target_id) === Number(memberObj.target_id),
      )
      if (exists) return prev
      return {
        ...prev,
        members: [...prev.members, memberObj],
      }
    })
    return { ok: true }
  }

  function handleRemoveStagedMember(memberObj) {
    setForm((prev) => ({
      ...prev,
      members: prev.members.filter(
        (m) =>
          !(
            m.member_type === memberObj.member_type &&
            Number(m.target_id) === Number(memberObj.target_id)
          ),
      ),
    }))
    return { ok: true }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (!hideName && !form.name.trim()) {
      setError('Campaign name is required.')
      return
    }
    if (!hideStartDate && !form.start_date) {
      setError('Start date is required.')
      return
    }
    if (!hideEndDate && !form.end_date) {
      setError('End date is required.')
      return
    }
    if (!hideStartDate && !hideEndDate && form.end_date < form.start_date) {
      setError('End date cannot be earlier than start date.')
      return
    }
    if (form.visibility === 'role' && !form.shared_role_id) {
      setError('Select a role to share this campaign with.')
      return
    }

    const raw = {
      name: form.name.trim(),
      channel: form.channel,
      status: form.status,
      start_date: form.start_date,
      end_date: form.end_date,
      subject: form.subject,
      message_body: form.message_body,
      notes: form.notes,
      members: form.members.map((m) => ({
        member_type: m.member_type,
        target_id: Number(m.target_id),
      })),
    }

    const payload = filterWritablePayload(raw, fieldRights)
    if (form.owner_id) {
      payload.owner_id = Number(form.owner_id)
    }
    payload.visibility = form.visibility
    if (form.visibility === 'role' && form.shared_role_id) {
      payload.shared_role_id = Number(form.shared_role_id)
    }

    setSubmitting(true)
    try {
      const res = await onSubmitCreate(payload)
      if (!res?.ok) {
        setError(res?.error || 'Could not create campaign.')
        return
      }
      setForm(buildInitialForm())
      onClose()
    } catch {
      setError('Network error while creating campaign.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      title="New Campaign"
      subtitle="Save an Email, SMS, or Phone-call campaign and its recipient list."
      maxWidthClass="max-w-2xl"
      onClose={() => {
        if (!submitting) onClose()
      }}
      footer={
        <>
          <Button
            type="button"
            variant="secondary"
            disabled={submitting}
            onClick={onClose}
            className="px-3 py-1.5 text-xs"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="campaign-create-form"
            variant="primary"
            disabled={submitting}
            className="px-3 py-1.5 text-xs font-semibold"
          >
            {submitting ? 'Saving...' : 'Save Campaign'}
          </Button>
        </>
      }
    >
      <form id="campaign-create-form" onSubmit={handleSubmit} className="space-y-3 text-xs">
        <FeedbackNotice tone="danger" message={error} />

        <div className="crm-subtle px-3 py-2 text-[11px] text-sub">
          Saving stores this campaign and its member list without sending mail/SMS or creating call activities.
        </div>

        {!hideName ? (
          <div className="space-y-1">
            <FieldLabel
              htmlFor="new-campaign-name"
              label="Campaign name"
              readOnly={isFieldReadOnly(fieldRights, 'name')}
            />
            <input
              id="new-campaign-name"
              type="text"
              required={!isFieldReadOnly(fieldRights, 'name')}
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Accra Weekend Showroom Showcase"
              disabled={submitting || isFieldReadOnly(fieldRights, 'name')}
              className="crm-input w-full px-3 py-2"
            />
          </div>
        ) : null}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {!hideChannel ? (
            <div className="space-y-1">
              <FieldLabel
                htmlFor="new-campaign-channel"
                label="Channel"
                readOnly={isFieldReadOnly(fieldRights, 'channel')}
              />
              <Select
                id="new-campaign-channel"
                ariaLabel="Campaign channel"
                value={form.channel}
                onChange={(val) => setForm((f) => ({ ...f, channel: val }))}
                options={channelOptions}
                disabled={submitting || isFieldReadOnly(fieldRights, 'channel')}
              />
            </div>
          ) : null}

          {!hideStatus ? (
            <div className="space-y-1">
              <FieldLabel
                htmlFor="new-campaign-status"
                label="Status"
                readOnly={isFieldReadOnly(fieldRights, 'status')}
              />
              <Select
                id="new-campaign-status"
                ariaLabel="Campaign status"
                value={form.status}
                onChange={(val) => setForm((f) => ({ ...f, status: val }))}
                options={statusOptions}
                disabled={submitting || isFieldReadOnly(fieldRights, 'status')}
              />
            </div>
          ) : null}
        </div>

        {ownerOptions.length > 0 ? (
          <div className="space-y-1">
            <FieldLabel htmlFor="new-campaign-owner" label="Campaign owner" />
            <Select
              id="new-campaign-owner"
              ariaLabel="Campaign owner"
              value={form.owner_id}
              onChange={(val) => setForm((f) => ({ ...f, owner_id: val }))}
              options={ownerOptions}
              disabled={submitting}
            />
          </div>
        ) : null}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {!hideStartDate ? (
            <div className="space-y-1">
              <FieldLabel
                htmlFor="new-campaign-start"
                label="Start date"
                readOnly={isFieldReadOnly(fieldRights, 'start_date')}
              />
              <DatePicker
                id="new-campaign-start"
                ariaLabel="Start date"
                value={form.start_date}
                onChange={(val) => setForm((f) => ({ ...f, start_date: val }))}
                disabled={submitting || isFieldReadOnly(fieldRights, 'start_date')}
              />
            </div>
          ) : null}

          {!hideEndDate ? (
            <div className="space-y-1">
              <FieldLabel
                htmlFor="new-campaign-end"
                label="End date"
                readOnly={isFieldReadOnly(fieldRights, 'end_date')}
              />
              <DatePicker
                id="new-campaign-end"
                ariaLabel="End date"
                value={form.end_date}
                onChange={(val) => setForm((f) => ({ ...f, end_date: val }))}
                disabled={submitting || isFieldReadOnly(fieldRights, 'end_date')}
              />
            </div>
          ) : null}
        </div>

        {!hideSubject && form.channel === 'email' ? (
          <div className="space-y-1">
            <FieldLabel
              htmlFor="new-campaign-subject"
              label="Email subject (optional draft)"
              readOnly={isFieldReadOnly(fieldRights, 'subject')}
            />
            <input
              id="new-campaign-subject"
              type="text"
              value={form.subject}
              onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
              placeholder="Draft subject line for Sprint 6 send"
              disabled={submitting || isFieldReadOnly(fieldRights, 'subject')}
              className="crm-input w-full px-3 py-2"
            />
          </div>
        ) : null}

        {!hideMessageBody || !hideNotes ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {!hideMessageBody ? (
              <div className="space-y-1">
                <FieldLabel
                  htmlFor="new-campaign-message-body"
                  label={
                    form.channel === 'call'
                      ? 'Call script / task brief (optional)'
                      : 'Message draft (optional)'
                  }
                  readOnly={isFieldReadOnly(fieldRights, 'message_body')}
                />
                <textarea
                  id="new-campaign-message-body"
                  rows={2}
                  value={form.message_body}
                  onChange={(e) => setForm((f) => ({ ...f, message_body: e.target.value }))}
                  placeholder={
                    form.channel === 'sms'
                      ? 'Draft SMS copy (saved only, not sent)...'
                      : form.channel === 'call'
                        ? 'Draft talking points for phone-call tasks...'
                        : 'Draft email message body (saved only, not sent)...'
                  }
                  disabled={submitting || isFieldReadOnly(fieldRights, 'message_body')}
                  className="crm-input w-full px-3 py-2"
                />
              </div>
            ) : null}

            {!hideNotes ? (
              <div className="space-y-1">
                <FieldLabel
                  htmlFor="new-campaign-notes"
                  label="Internal notes"
                  readOnly={isFieldReadOnly(fieldRights, 'notes')}
                />
                <textarea
                  id="new-campaign-notes"
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                  placeholder="Audience criteria or campaign notes..."
                  disabled={submitting || isFieldReadOnly(fieldRights, 'notes')}
                  className="crm-input w-full px-3 py-2"
                />
              </div>
            ) : null}
          </div>
        ) : null}

        {!hideMembers ? (
          <CampaignMemberPicker
            idPrefix="new-campaign-members"
            workspace={workspace}
            workspaceSlug={workspaceSlug}
            permissions={permissions}
            channel={form.channel}
            members={form.members}
            disabled={submitting || isFieldReadOnly(fieldRights, 'members')}
            canAdd={!isFieldReadOnly(fieldRights, 'members')}
            canRemove={!isFieldReadOnly(fieldRights, 'members')}
            contactOptions={optionsData.contacts || []}
            onAddMember={handleAddStagedMember}
            onRemoveMember={handleRemoveStagedMember}
            onSessionExpired={onSessionExpired}
          />
        ) : null}

        <RecordSharingControl
          idPrefix="new-campaign-sharing"
          visibility={form.visibility}
          sharedRoleId={form.shared_role_id}
          roles={optionsData.roles || []}
          disabled={submitting}
          onChange={(next) => setForm((f) => ({ ...f, ...next }))}
        />
      </form>
    </Modal>
  )
}
