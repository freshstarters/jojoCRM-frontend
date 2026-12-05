import { useMemo, useState } from 'react'
import { getCampaignDeliveryBadge } from '../../service/campaignService.js'
import { getObjectRights } from '../../service/crmService.js'
import { Button } from '../Button.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { Select } from '../Select.jsx'
import { RecordRelationPicker } from '../crm/RecordRelationPicker.jsx'

export function CampaignMemberPicker({
  idPrefix = 'campaign-member',
  workspace,
  workspaceSlug,
  permissions,
  channel = 'email',
  members = [],
  hiddenMemberCount = 0,
  disabled = false,
  busy = false,
  canAdd = true,
  canRemove = true,
  contactOptions = [],
  onAddMember,
  onRemoveMember,
  onOpenRecord,
  onSessionExpired,
}) {
  const enabledKeys = useMemo(
    () => new Set(workspace?.enabled_object_keys || []),
    [workspace?.enabled_object_keys],
  )
  const contactLabel = workspace?.contact_label || 'Contact'
  const contactPlural = workspace?.contact_plural_label || `${contactLabel}s`

  const contactReadable =
    enabledKeys.has('contact') && getObjectRights(permissions, 'contact').canRead
  const leadReadable =
    enabledKeys.has('lead') && getObjectRights(permissions, 'lead').canRead

  const memberTypeOptions = useMemo(() => {
    const opts = []
    if (contactReadable) opts.push({ value: 'contact', label: contactLabel })
    if (leadReadable) opts.push({ value: 'lead', label: 'Lead' })
    return opts
  }, [contactReadable, leadReadable, contactLabel])

  const [selectedType, setSelectedType] = useState(() =>
    contactReadable ? 'contact' : leadReadable ? 'lead' : 'contact',
  )
  const effectiveType =
    selectedType === 'lead' && !leadReadable
      ? 'contact'
      : selectedType === 'contact' && !contactReadable && leadReadable
        ? 'lead'
        : selectedType

  const [pickedId, setPickedId] = useState('')
  const [pickedRecord, setPickedRecord] = useState(null)
  const [localError, setLocalError] = useState('')
  const [removingKey, setRemovingKey] = useState('')

  const existingMemberKeys = useMemo(
    () => new Set((members || []).map((m) => `${m.member_type}:${m.target_id}`)),
    [members],
  )

  const isSms = String(channel || '').toLowerCase() === 'sms'

  async function handleAddClick() {
    setLocalError('')
    if (!pickedId || !pickedRecord) {
      setLocalError(
        `Choose a ${effectiveType === 'lead' ? 'Lead' : contactLabel} to add.`,
      )
      return
    }
    const key = `${effectiveType}:${pickedRecord.id}`
    if (existingMemberKeys.has(key)) {
      setLocalError(
        `${pickedRecord.name || 'That person'} is already on this campaign.`,
      )
      return
    }

    const memberPayload = {
      member_type: effectiveType,
      target_id: Number(pickedRecord.id),
      contact_id: effectiveType === 'contact' ? Number(pickedRecord.id) : null,
      lead_id: effectiveType === 'lead' ? Number(pickedRecord.id) : null,
      record_code:
        pickedRecord.record_code ||
        `${effectiveType === 'lead' ? 'LD' : 'CON'}-${pickedRecord.id}`,
      name: pickedRecord.name || pickedRecord.display_label || `#${pickedRecord.id}`,
      email: pickedRecord.email || '',
      phone: pickedRecord.phone || '',
      sms_consent:
        pickedRecord.sms_consent !== undefined ? pickedRecord.sms_consent : null,
      company:
        effectiveType === 'lead'
          ? pickedRecord.company || ''
          : pickedRecord.account?.name || pickedRecord.account_name || '',
    }

    const res = await onAddMember?.(memberPayload)
    if (res && res.ok === false) {
      setLocalError(res.error || 'Could not add member.')
      return
    }
    setPickedId('')
    setPickedRecord(null)
  }

  async function handleRemoveClick(member) {
    setLocalError('')
    const key = member.id
      ? `row:${member.id}`
      : `${member.member_type}:${member.target_id}`
    setRemovingKey(key)
    try {
      const res = await onRemoveMember?.(member)
      if (res && res.ok === false) {
        setLocalError(res.error || 'Could not remove member.')
      }
    } finally {
      setRemovingKey('')
    }
  }

  return (
    <div className="space-y-2.5 pt-2 border-t crm-border">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-sub">
            Campaign Members
          </h4>
          <p className="text-[11px] text-sub mt-0.5">
            {leadReadable
              ? `Add ${contactPlural} or Leads to this campaign list.`
              : `Add ${contactPlural} to this campaign list.`}
          </p>
        </div>
        <span className="badge badge-neutral num-tabular">
          {members.length} {members.length === 1 ? 'member' : 'members'}
        </span>
      </div>

      <FeedbackNotice tone="danger" message={localError} />

      {canAdd && !disabled && memberTypeOptions.length > 0 ? (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          {memberTypeOptions.length > 1 ? (
            <div className="w-full sm:w-36 shrink-0">
              <Select
                id={`${idPrefix}-type`}
                ariaLabel="Member type"
                value={effectiveType}
                onChange={(val) => {
                  setSelectedType(val)
                  setPickedId('')
                  setPickedRecord(null)
                  setLocalError('')
                }}
                options={memberTypeOptions}
                disabled={disabled || busy}
              />
            </div>
          ) : null}

          <div className="flex-1 min-w-0">
            <RecordRelationPicker
              id={`${idPrefix}-picker`}
              ariaLabel={
                effectiveType === 'lead'
                  ? 'Select Lead to add'
                  : `Select ${contactLabel} to add`
              }
              workspaceSlug={workspaceSlug}
              objectKey={effectiveType}
              objectPluralLabel={
                effectiveType === 'lead' ? 'Leads' : contactPlural
              }
              value={pickedId}
              selectedRecord={pickedRecord}
              fallbackOptions={effectiveType === 'contact' ? contactOptions : []}
              allowEmpty
              emptyLabel={
                effectiveType === 'lead'
                  ? 'Select a Lead...'
                  : `Select a ${contactLabel}...`
              }
              searchPlaceholder={
                effectiveType === 'lead'
                  ? 'Search Leads...'
                  : `Search ${contactPlural}...`
              }
              getOptionMeta={(item) =>
                [
                  effectiveType === 'lead'
                    ? item.company
                    : item.account?.name || item.account_name,
                  item.email || item.phone,
                ]
                  .filter(Boolean)
                  .join(' · ')
              }
              getOptionBadge={(item) => {
                if (!isSms || item.sms_consent === undefined || item.sms_consent === null) {
                  return null
                }
                return item.sms_consent
                  ? { label: 'SMS consent', className: 'badge badge-success text-[10px] py-0' }
                  : { label: 'No SMS consent', className: 'badge badge-warn text-[10px] py-0' }
              }}
              onChange={(val, rec) => {
                setPickedId(val)
                setPickedRecord(rec || null)
                setLocalError('')
              }}
              disabled={disabled || busy}
              onSessionExpired={onSessionExpired}
            />
          </div>

          <Button
            type="button"
            variant="secondary"
            disabled={disabled || busy || !pickedId}
            onClick={handleAddClick}
            className="px-3 py-2 text-xs shrink-0"
          >
            {busy ? 'Adding...' : 'Add'}
          </Button>
        </div>
      ) : null}

      {hiddenMemberCount > 0 ? (
        <p className="text-[11px] text-sub">
          {hiddenMemberCount} additional{' '}
          {hiddenMemberCount === 1 ? 'member is' : 'members are'} hidden by your
          role&apos;s visibility rules.
        </p>
      ) : null}

      {members.length === 0 ? (
        <div className="crm-subtle px-3 py-2.5 text-xs text-sub">
          No members yet.
        </div>
      ) : (
        <div className="space-y-1.5">
          {members.map((member) => {
            const rowKey = member.id
              ? `row:${member.id}`
              : `${member.member_type}:${member.target_id}`
            const isRemoving = removingKey === rowKey
            const targetPane =
              member.member_type === 'lead' ? 'leads' : 'contacts'
            const typeText =
              member.member_type === 'lead' ? 'Lead' : contactLabel
            const contactDetail =
              member.email || member.phone || member.company || ''
            const deliveryBadge = getCampaignDeliveryBadge(member.delivery_status)

            return (
              <div
                key={rowKey}
                className="crm-subtle px-3 py-2 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <span className="font-medium text-main truncate">
                      {member.name}
                    </span>
                    <span className="badge badge-neutral text-[10px] py-0 shrink-0">
                      {typeText}
                    </span>
                    {isSms && member.sms_consent === true ? (
                      <span className="badge badge-success text-[10px] py-0 shrink-0">
                        SMS consent
                      </span>
                    ) : null}
                    {isSms && member.sms_consent === false ? (
                      <span className="badge badge-warn text-[10px] py-0 shrink-0">
                        No SMS consent
                      </span>
                    ) : null}
                    {deliveryBadge ? (
                      <span
                        className={`${deliveryBadge.className} text-[10px] py-0 shrink-0`}
                        title={member.delivery_detail || undefined}
                      >
                        {deliveryBadge.label}
                      </span>
                    ) : null}
                  </div>
                  <div className="text-[11px] text-sub truncate num-tabular">
                    {[member.record_code, member.company, contactDetail, member.delivery_detail]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {onOpenRecord && member.target_id ? (
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={busy || isRemoving}
                      onClick={() => onOpenRecord(targetPane, member.target_id)}
                      className="px-2 py-1 text-[11px]"
                    >
                      Open
                    </Button>
                  ) : null}
                  {canRemove && !disabled ? (
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={busy || isRemoving}
                      onClick={() => handleRemoveClick(member)}
                      className="px-2 py-1 text-[11px] text-rose-600"
                    >
                      {isRemoving ? 'Removing...' : 'Remove'}
                    </Button>
                  ) : null}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
