import { useEffect, useState } from 'react'
import {
  fetchRecordLayout,
  resetRecordLayout,
  saveRecordLayout,
} from '../../service/layoutService.js'
import {
  WORKSPACE_UNPAID_TOOLTIP,
  getObjectRights,
  isWorkspaceReadOnly,
} from '../../service/crmService.js'
import { Button } from '../Button.jsx'
import { Drawer } from '../Drawer.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { DrawerSkeleton } from '../LoadingSkeleton.jsx'
import { Modal } from '../Modal.jsx'
import { JojoIcon } from '../ai/JojoIcon.jsx'
import { RecordAgentRunsSection } from '../ai/RecordAgentRunsSection.jsx'
import { RecordAiAssistModal } from '../ai/RecordAiAssistModal.jsx'
import { UserAvatar } from '../UserAvatar.jsx'
import { WorkspaceLogoMark } from '../WorkspaceLogoMark.jsx'
import { ActivityTimeline } from './ActivityTimeline.jsx'
import { OrderedRecordSections } from './OrderedRecordSections.jsx'
import { RecordAuditHistory } from './RecordAuditHistory.jsx'
import { RecordFilesSection } from './RecordFilesSection.jsx'
import { RecordLayoutEditorModal } from './RecordLayoutEditorModal.jsx'
import { RecordLinksSection } from './RecordLinksSection.jsx'
import { RecordSharingControl, SharingBadge } from './RecordSharingControl.jsx'
import { RecordTagsControl } from './RecordTagsControl.jsx'
import { SendEmailModal } from './SendEmailModal.jsx'
import { SendSmsModal } from './SendSmsModal.jsx'
import { SendWhatsAppModal } from './SendWhatsAppModal.jsx'

export function RecordInspectorDrawer({
  open,
  onClose,
  objectKey,
  objectLabel,
  contactLabel = 'Contact',
  contactPluralLabel = '',
  workspaceSlug,
  workspaceName = '',
  userTimezone = 'Africa/Accra',
  assignees = [],
  roles = [],
  permissions,
  record,
  loading = false,
  saving = false,
  deleting = false,
  error = '',
  notice = '',
  canUpdate = false,
  canDelete = false,
  sharingValue = null,
  onSharingChange,
  onSave,
  onDelete,
  onActivityChanged,
  auditRefreshKey = 0,
  onOpenLinkedRecord,
  onSessionExpired,
  badgeText = '',
  badgeClassName = 'badge badge-neutral',
  headerActions = null,
  subtitle = '',
  renderField = null,
  children,
}) {
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [layoutData, setLayoutData] = useState(null)
  const [layoutModalOpen, setLayoutModalOpen] = useState(false)
  const [savingLayout, setSavingLayout] = useState(false)
  const [sendEmailOpen, setSendEmailOpen] = useState(false)
  const [sendSmsOpen, setSendSmsOpen] = useState(false)
  const [sendWhatsAppOpen, setSendWhatsAppOpen] = useState(false)
  const [jojoOpen, setJojoOpen] = useState(false)
  const isJojoSupportedObject =
    Boolean(record?.id) &&
    (String(objectKey || '').startsWith('custom_') ||
      [
        'account',
        'contact',
        'lead',
        'deal',
        'ticket',
        'campaign',
        'contract',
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
      ].includes(objectKey))
  const canSendRecordEmail =
    Boolean(record?.id) &&
    objectKey !== 'activity' &&
    !String(objectKey || '').startsWith('custom_') &&
    getObjectRights(permissions, 'activity').canCreate
  const canSendRecordSms =
    !isWorkspaceReadOnly(permissions) &&
    Boolean(record?.id) &&
    (objectKey === 'contact' || objectKey === 'lead') &&
    (Boolean(permissions?.is_owner) || getObjectRights(permissions, 'activity').canCreate)

  useEffect(() => {
    if (!open || !workspaceSlug || !objectKey || String(objectKey).startsWith('custom_')) {
      return undefined
    }
    let cancelled = false
    fetchRecordLayout(workspaceSlug, objectKey)
      .then(({ response, data }) => {
        if (cancelled) return
        if (response.ok && data) {
          setLayoutData(data)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [open, workspaceSlug, objectKey])

  async function handleSaveLayout(sections) {
    if (!workspaceSlug || !objectKey) return { ok: false, error: 'Workspace unavailable.' }
    setSavingLayout(true)
    try {
      const { response, data } = await saveRecordLayout(workspaceSlug, objectKey, sections)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return { ok: false, error: '' }
        }
        return { ok: false, error: data?.error || 'Could not save record layout.' }
      }
      setLayoutData(data)
      onActivityChanged?.()
      return { ok: true }
    } catch {
      return { ok: false, error: 'Network error while saving record layout.' }
    } finally {
      setSavingLayout(false)
    }
  }

  async function handleResetLayout() {
    if (!workspaceSlug || !objectKey) return { ok: false, error: 'Workspace unavailable.' }
    setSavingLayout(true)
    try {
      const { response, data } = await resetRecordLayout(workspaceSlug, objectKey)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return { ok: false, error: '' }
        }
        return { ok: false, error: data?.error || 'Could not reset record layout.' }
      }
      setLayoutData(data)
      onActivityChanged?.()
      return { ok: true }
    } catch {
      return { ok: false, error: 'Network error while resetting record layout.' }
    } finally {
      setSavingLayout(false)
    }
  }

  async function handleConfirmDelete() {
    const res = await onDelete?.()
    if (res?.ok) {
      setDeleteModalOpen(false)
    } else {
      setDeleteModalOpen(false)
    }
  }

  return (
    <>
      <Drawer
        open={open}
        onClose={onClose}
        variant="default"
        headerLeading={
          <WorkspaceLogoMark workspaceName={workspaceName || workspaceSlug || 'W'} size="sm" />
        }
        title={record?.display_label || `${objectLabel} Inspector`}
        subtitle={subtitle || (record?.record_code ? `${record.record_code} · ${objectLabel}` : '')}
        footer={
          <div className="flex items-center justify-between gap-2">
            <div>
              {record && (canDelete || isWorkspaceReadOnly(permissions)) ? (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={isWorkspaceReadOnly(permissions) || saving || deleting}
                  data-tooltip={isWorkspaceReadOnly(permissions) ? WORKSPACE_UNPAID_TOOLTIP : undefined}
                  onClick={() => setDeleteModalOpen(true)}
                  className="px-3 py-1.5 text-xs text-rose-600"
                >
                  Delete
                </Button>
              ) : null}
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={saving || deleting}
                onClick={onClose}
                className="px-3 py-1.5 text-xs"
              >
                Close
              </Button>
              {record && (canUpdate || isWorkspaceReadOnly(permissions)) ? (
                <Button
                  type="button"
                  variant="primary"
                  loading={saving}
                  disabled={isWorkspaceReadOnly(permissions) || saving || deleting || loading}
                  data-tooltip={isWorkspaceReadOnly(permissions) ? WORKSPACE_UNPAID_TOOLTIP : undefined}
                  onClick={onSave}
                  className="px-3 py-1.5 text-xs font-medium"
                >
                  Save {objectLabel.toLowerCase()}
                </Button>
              ) : null}
            </div>
          </div>
        }
      >
        <div className="space-y-4">
          {record ? (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="badge badge-neutral num-tabular">
                    {record.record_code}
                  </span>
                  <SharingBadge record={record} />
                  {badgeText ? <span className={badgeClassName}>{badgeText}</span> : null}
                  {(record.owner?.email || record.owner_name) ? (
                    <span
                      className="inline-flex items-center gap-1.5 text-[11px] text-sub"
                      title={`Owner: ${record.owner?.email || record.owner_name}`}
                    >
                      <UserAvatar
                        size="xs"
                        email={record.owner?.email || record.owner_name}
                        avatarUrl={record.owner?.avatar_url ?? record.owner_avatar_url}
                      />
                      <span className="truncate max-w-[10rem]">
                        {record.owner?.email || record.owner_name}
                      </span>
                    </span>
                  ) : null}
                </div>
                {(headerActions || layoutData?.can_edit || canSendRecordEmail || canSendRecordSms || isJojoSupportedObject) ? (
                  <div className="flex flex-wrap items-center gap-2">
                    {isJojoSupportedObject ? (
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => setJojoOpen(true)}
                        data-tooltip="Ask Jojo"
                        aria-label="Ask Jojo"
                        className="p-1.5"
                      >
                        <JojoIcon className="w-3.5 h-3.5" />
                      </Button>
                    ) : null}
                    {canSendRecordSms ? (
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => setSendSmsOpen(true)}
                        className="px-2.5 py-1 text-[11px]"
                      >
                        Send SMS
                      </Button>
                    ) : null}
                    {canSendRecordSms ? (
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => setSendWhatsAppOpen(true)}
                        className="px-2.5 py-1 text-[11px]"
                      >
                        Send WhatsApp
                      </Button>
                    ) : null}
                    {canSendRecordEmail ? (
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => setSendEmailOpen(true)}
                        className="px-2.5 py-1 text-[11px]"
                      >
                        Send Email
                      </Button>
                    ) : null}
                    {headerActions}
                    {layoutData?.can_edit ? (
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => setLayoutModalOpen(true)}
                        className="px-2.5 py-1 text-[11px]"
                      >
                        Edit Layout
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <RecordTagsControl
                workspaceSlug={workspaceSlug}
                objectKey={objectKey}
                recordId={record.id}
                tags={record.tags || []}
                canUpdate={canUpdate}
                onTagsChanged={() => onActivityChanged?.()}
                onSessionExpired={onSessionExpired}
              />
            </div>
          ) : null}

          {!canUpdate && record ? (
            <FeedbackNotice
              tone="info"
              message={`Read-only view: your role does not have update permission for ${objectLabel}.`}
            />
          ) : null}

          <FeedbackNotice tone="danger" message={error} />
          <FeedbackNotice tone="success" message={notice} />

          {loading && !record ? (
            <DrawerSkeleton rows={6} label="Loading record details" />
          ) : record ? (
            <>
              <div className="space-y-3 text-xs">
                {renderField && layoutData?.sections?.length ? (
                  <OrderedRecordSections
                    sections={layoutData.sections}
                    renderField={renderField}
                  />
                ) : (
                  children
                )}
              </div>

              {onSharingChange ? (
                <RecordSharingControl
                  idPrefix={`${objectKey}-inspector-sharing`}
                  visibility={sharingValue?.visibility ?? record.visibility ?? 'workspace'}
                  sharedRoleId={
                    sharingValue?.shared_role_id !== undefined
                      ? sharingValue.shared_role_id
                      : record.shared_role_id
                        ? String(record.shared_role_id)
                        : ''
                  }
                  roles={roles}
                  canManageSharing={Boolean(record.can_manage_sharing)}
                  disabled={!canUpdate || saving}
                  onChange={onSharingChange}
                />
              ) : null}

              <RecordLinksSection
                linkedRecords={record.linked_records}
                contactLabel={contactLabel}
                contactPluralLabel={contactPluralLabel}
                userTimezone={userTimezone}
                onOpenRecord={onOpenLinkedRecord}
              />

              <RecordFilesSection
                workspaceSlug={workspaceSlug}
                objectKey={objectKey}
                recordId={record.id}
                files={record.files || []}
                filesReadable={record.files_readable !== false}
                canUpload={canUpdate}
                userTimezone={userTimezone}
                onFilesChanged={() => onActivityChanged?.()}
                onSessionExpired={onSessionExpired}
              />

              <ActivityTimeline
                workspaceSlug={workspaceSlug}
                objectKey={objectKey}
                recordId={record.id}
                activities={record.activities || []}
                activitiesTotalCount={record.activities_total_count}
                hasMoreActivities={Boolean(record.has_more_activities)}
                activitiesReadable={record.activities_readable !== false}
                assignees={assignees}
                permissions={permissions}
                userTimezone={userTimezone}
                onChanged={onActivityChanged}
                onSessionExpired={onSessionExpired}
              />

              <RecordAgentRunsSection
                workspaceSlug={workspaceSlug}
                objectKey={objectKey}
                recordId={record.id}
                userTimezone={userTimezone}
                refreshKey={auditRefreshKey}
                onSessionExpired={onSessionExpired}
              />

              <RecordAuditHistory
                workspaceSlug={workspaceSlug}
                objectKey={objectKey}
                recordId={record.id}
                userTimezone={userTimezone}
                refreshKey={auditRefreshKey}
                onSessionExpired={onSessionExpired}
              />
            </>
          ) : null}
        </div>
      </Drawer>

      <Modal
        open={deleteModalOpen}
        title={`Delete ${objectLabel}?`}
        subtitle={record?.display_label || ''}
        onClose={() => {
          if (!deleting) setDeleteModalOpen(false)
        }}
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              disabled={deleting}
              onClick={() => setDeleteModalOpen(false)}
              className="px-3 py-1.5 text-xs"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              loading={deleting}
              disabled={deleting}
              onClick={handleConfirmDelete}
              className="px-3 py-1.5 text-xs font-semibold"
            >
              Delete {objectLabel}
            </Button>
          </>
        }
      >
        <p className="text-xs text-sub leading-relaxed">
          Delete <span className="font-semibold text-main">{record?.display_label}</span>? Attached activities will be removed, and this action is recorded in the audit log.
        </p>
      </Modal>

      {layoutModalOpen && layoutData ? (
        <RecordLayoutEditorModal
          open={layoutModalOpen}
          onClose={() => setLayoutModalOpen(false)}
          objectLabel={objectLabel}
          initialSections={layoutData.sections || []}
          isCustomized={Boolean(layoutData.is_customized)}
          saving={savingLayout}
          onSave={handleSaveLayout}
          onReset={handleResetLayout}
        />
      ) : null}

      {canSendRecordEmail ? (
        <SendEmailModal
          open={sendEmailOpen}
          onClose={() => setSendEmailOpen(false)}
          workspaceSlug={workspaceSlug}
          objectKey={objectKey}
          objectLabel={objectLabel}
          record={record}
          onSent={() => onActivityChanged?.()}
          onSessionExpired={onSessionExpired}
        />
      ) : null}

      {canSendRecordSms ? (
        <SendSmsModal
          open={sendSmsOpen}
          onClose={() => setSendSmsOpen(false)}
          workspaceSlug={workspaceSlug}
          objectKey={objectKey}
          objectLabel={objectLabel}
          record={record}
          onSent={() => onActivityChanged?.()}
          onSessionExpired={onSessionExpired}
        />
      ) : null}

      {canSendRecordSms ? (
        <SendWhatsAppModal
          open={sendWhatsAppOpen}
          onClose={() => setSendWhatsAppOpen(false)}
          workspaceSlug={workspaceSlug}
          objectKey={objectKey}
          objectLabel={objectLabel}
          record={record}
          onSent={() => onActivityChanged?.()}
          onSessionExpired={onSessionExpired}
        />
      ) : null}

      {isJojoSupportedObject ? (
        <RecordAiAssistModal
          open={jojoOpen}
          onClose={() => setJojoOpen(false)}
          workspaceSlug={workspaceSlug}
          objectKey={objectKey}
          objectLabel={objectLabel}
          record={record}
          onOpenLinkedRecord={onOpenLinkedRecord}
          onMutated={() => onActivityChanged?.()}
          onSessionExpired={onSessionExpired}
        />
      ) : null}
    </>
  )
}
