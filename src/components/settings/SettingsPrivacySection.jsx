import { useCallback, useEffect, useState } from 'react'
import {
  deleteWorkspace,
  downloadWorkspaceExport,
  fetchWorkspacePrivacy,
} from '../../service/privacyService.js'
import { formatDateTime } from '../../utils/formatters.js'
import { Button } from '../Button.jsx'
import { Card } from '../Card.jsx'
import { Checkbox } from '../Checkbox.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { LoadingSpinner } from '../LoadingSpinner.jsx'
import { Modal } from '../Modal.jsx'
import { PrivacyNoticeContent } from '../PrivacyNoticeContent.jsx'

export function SettingsPrivacySection({
  workspace,
  permissions,
  userTimezone = 'Africa/Accra',
  onAuditRecorded,
  onSessionExpired,
  onWorkspaceDeleted,
}) {
  const workspaceSlug = workspace?.slug || ''
  const isOwner = Boolean(permissions?.is_owner)

  const [privacyData, setPrivacyData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const [exporting, setExporting] = useState(false)
  const [exportNotice, setExportNotice] = useState('')
  const [exportError, setExportError] = useState('')

  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [confirmSlug, setConfirmSlug] = useState('')
  const [confirmPermanent, setConfirmPermanent] = useState(false)
  const [password, setPassword] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const loadPrivacy = useCallback(async () => {
    if (!workspaceSlug) return
    setLoading(true)
    try {
      const { response, data } = await fetchWorkspacePrivacy(workspaceSlug)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setLoadError(data?.error || 'Could not load privacy notice.')
        return
      }
      setLoadError('')
      setPrivacyData(data)
    } catch {
      setLoadError('Unable to reach the server to load privacy settings.')
    } finally {
      setLoading(false)
    }
  }, [workspaceSlug, onSessionExpired])

  useEffect(() => {
    loadPrivacy()
  }, [loadPrivacy])

  const wsPrivacy = privacyData?.workspace_privacy || null
  const inventory = wsPrivacy?.export_summary || null
  const canExport = Boolean(wsPrivacy?.can_export_workspace ?? isOwner)
  const canDelete = Boolean(wsPrivacy?.can_delete_workspace ?? isOwner)
  const deleteRequiresPassword = Boolean(wsPrivacy?.delete_requires_password ?? true)

  async function handleExportWorkspace() {
    if (!workspaceSlug || !canExport) return
    setExportError('')
    setExportNotice('')
    setExporting(true)
    try {
      const result = await downloadWorkspaceExport(workspaceSlug)
      if (!result.ok) {
        if (result.status === 401) {
          onSessionExpired?.(result.error)
          return
        }
        setExportError(result.error || 'Could not export workspace data.')
        return
      }
      setExportNotice(`Workspace export downloaded (${result.filename}).`)
      onAuditRecorded?.()
    } catch {
      setExportError('Unable to reach the server while exporting workspace data.')
    } finally {
      setExporting(false)
    }
  }

  function openDeleteModal() {
    setConfirmSlug('')
    setConfirmPermanent(false)
    setPassword('')
    setDeleteError('')
    setDeleteModalOpen(true)
  }

  async function handleConfirmDelete(event) {
    event?.preventDefault?.()
    if (!workspaceSlug || !canDelete) return
    setDeleteError('')

    if (confirmSlug.trim().toLowerCase() !== workspaceSlug.toLowerCase()) {
      setDeleteError(`Type "${workspaceSlug}" to confirm deletion.`)
      return
    }
    if (!confirmPermanent) {
      setDeleteError('Confirm that you understand workspace deletion is permanent.')
      return
    }
    if (deleteRequiresPassword && !password) {
      setDeleteError('Enter your current password to confirm permanent deletion.')
      return
    }

    setDeleting(true)
    try {
      const { response, data } = await deleteWorkspace(workspaceSlug, {
        confirmSlug: confirmSlug.trim(),
        confirmPermanent,
        password,
      })
      if (!response.ok) {
        if (response.status === 401) {
          setDeleteModalOpen(false)
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setDeleteError(data?.error || 'Could not delete workspace.')
        return
      }
      setDeleteModalOpen(false)
      onWorkspaceDeleted?.(
        data?.message ||
          `Workspace "${workspace?.name || workspaceSlug}" has been permanently deleted.`,
      )
    } catch {
      setDeleteError('Unable to reach the server while deleting workspace.')
    } finally {
      setDeleting(false)
    }
  }

  const canSubmitDelete =
    !deleting &&
    confirmSlug.trim().toLowerCase() === workspaceSlug.toLowerCase() &&
    confirmPermanent &&
    (!deleteRequiresPassword || Boolean(password))

  return (
    <div className="space-y-5">
      {/* Privacy Notice & Processing Terms */}
      <Card className="p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b crm-border pb-3">
          <div>
            <h2 className="text-base font-semibold text-main">
              Privacy Notice &amp; Processing Terms
            </h2>
            <p className="text-xs text-sub mt-0.5">
              Hosting locations, active sub-processors, and Ghana Data Protection Act, 2012 (Act 843) disclosures for {workspace?.name}.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {wsPrivacy?.privacy_terms_accepted_at ? (
              <span className="badge badge-success">
                Accepted v{wsPrivacy.privacy_terms_version || privacyData?.version || '2026-01'}
              </span>
            ) : null}
            <a
              href="/privacy"
              target="_blank"
              rel="noreferrer"
              className="btn-secondary px-3 py-1.5 text-xs"
            >
              Open public page
            </a>
          </div>
        </div>

        {wsPrivacy?.privacy_terms_accepted_at ? (
          <div className="text-xs text-sub">
            Terms accepted at signup on{' '}
            <span className="font-medium text-main num-tabular">
              {formatDateTime(wsPrivacy.privacy_terms_accepted_at, userTimezone)}
            </span>
            .
          </div>
        ) : null}

        {loading ? (
          <div className="crm-subtle p-6 rounded-xl flex items-center justify-center gap-2 text-xs text-sub">
            <LoadingSpinner />
            <span>Loading privacy notice...</span>
          </div>
        ) : loadError ? (
          <FeedbackNotice tone="danger" message={loadError} />
        ) : (
          <PrivacyNoticeContent notice={privacyData} compact />
        )}
      </Card>

      {/* Full Workspace Export */}
      <Card className="p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b crm-border pb-3">
          <div>
            <h2 className="text-base font-semibold text-main">Export Workspace</h2>
            <p className="text-xs text-sub mt-0.5">
              Download a full ZIP archive of your workspace data, including starter records, custom table schemas and rows, dashboard and record layouts, theme logo, file metadata, configuration, audit history, and AI history.
            </p>
          </div>
          <span className="badge badge-info">Owner only</span>
        </div>

        <FeedbackNotice tone="danger" message={exportError} />
        <FeedbackNotice tone="success" message={exportNotice} />

        {!canExport ? (
          <FeedbackNotice
            tone="info"
            message="Only the workspace Owner can export the entire workspace archive."
          />
        ) : (
          <>
            {inventory ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
                <div className="crm-subtle p-3 space-y-0.5">
                  <span className="text-[11px] uppercase tracking-wider text-sub block">
                    Starter Records
                  </span>
                  <span className="text-base font-semibold text-main num-tabular block">
                    {inventory.starter_record_count ?? 0}
                  </span>
                </div>
                <div className="crm-subtle p-3 space-y-0.5">
                  <span className="text-[11px] uppercase tracking-wider text-sub block">
                    Custom Tables
                  </span>
                  <span className="text-base font-semibold text-main num-tabular block">
                    {inventory.custom_table_count ?? 0}
                  </span>
                </div>
                <div className="crm-subtle p-3 space-y-0.5">
                  <span className="text-[11px] uppercase tracking-wider text-sub block">
                    Custom Rows
                  </span>
                  <span className="text-base font-semibold text-main num-tabular block">
                    {inventory.custom_record_count ?? 0}
                  </span>
                </div>
                <div className="crm-subtle p-3 space-y-0.5">
                  <span className="text-[11px] uppercase tracking-wider text-sub block">
                    Files (Metadata)
                  </span>
                  <span className="text-base font-semibold text-main num-tabular block">
                    {inventory.file_metadata_count ?? 0}
                  </span>
                </div>
                <div className="crm-subtle p-3 space-y-0.5">
                  <span className="text-[11px] uppercase tracking-wider text-sub block">
                    Layouts &amp; Logo
                  </span>
                  <span className="text-base font-semibold text-main num-tabular block">
                    {inventory.layout_count ?? 0}
                    {inventory.has_theme_logo ? ' + Logo' : ''}
                  </span>
                </div>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-[11px] text-sub">
                Password hashes, OAuth tokens, webhook secrets, and payment authorization codes are excluded from exports. Available even when unpaid.
              </p>
              <Button
                type="button"
                variant="primary"
                disabled={exporting}
                onClick={handleExportWorkspace}
                className="px-4 py-2 text-xs font-medium shrink-0"
              >
                {exporting ? 'Preparing archive...' : 'Export workspace (.zip)'}
              </Button>
            </div>
          </>
        )}
      </Card>

      {/* Permanent Workspace Deletion */}
      <Card className="p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b crm-border pb-3">
          <div>
            <h2 className="text-base font-semibold text-main">Delete Workspace</h2>
            <p className="text-xs text-sub mt-0.5">
              Permanently remove this workspace, all database records across every table, all member access, and all Cloudflare R2 file attachments.
            </p>
          </div>
          <span className="badge badge-danger">Permanent action</span>
        </div>

        {!canDelete ? (
          <FeedbackNotice
            tone="info"
            message="Only the workspace Owner can permanently delete this workspace."
          />
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <p className="text-sub leading-relaxed max-w-xl">
              Export your workspace before deleting if you need a copy of your data. Deletion cannot be undone and immediately ends all active sessions.
            </p>
            <Button
              type="button"
              variant="secondary"
              onClick={openDeleteModal}
              className="px-4 py-2 text-xs font-semibold shrink-0 border-red-500/40 text-red-600 dark:text-red-400 hover:bg-red-500/10"
            >
              Delete workspace
            </Button>
          </div>
        )}
      </Card>

      <Modal
        open={deleteModalOpen}
        title="Permanently delete workspace"
        subtitle={`This will delete /${workspaceSlug} and all associated records and files.`}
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
              disabled={!canSubmitDelete}
              onClick={handleConfirmDelete}
              className="px-4 py-1.5 text-xs font-semibold bg-red-600 hover:bg-red-700 border-red-600 text-white"
            >
              {deleting ? 'Deleting workspace...' : 'Permanently delete'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleConfirmDelete} className="space-y-4 text-xs">
          <FeedbackNotice tone="danger" message={deleteError} />

          <div className="crm-subtle p-3 rounded-lg space-y-1 text-sub leading-relaxed">
            <p>
              Deleting <span className="font-semibold text-main">{workspace?.name}</span>{' '}
              permanently removes:
            </p>
            <ul className="list-disc pl-4 space-y-0.5">
              <li>All CRM records, custom tables and rows, layouts, theme, and audit history</li>
              <li>All {inventory?.file_metadata_count ?? 0} Cloudflare R2 file attachment(s)</li>
              <li>All workspace users, roles, invites, and active sessions</li>
            </ul>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="deleteWorkspaceSlugInput"
              className="block font-medium text-main"
            >
              Type <span className="font-semibold num-tabular">{workspaceSlug}</span> to confirm
            </label>
            <input
              id="deleteWorkspaceSlugInput"
              type="text"
              autoComplete="off"
              spellCheck="false"
              disabled={deleting}
              value={confirmSlug}
              onChange={(event) => setConfirmSlug(event.target.value)}
              placeholder={workspaceSlug}
              className="crm-input w-full px-3 py-2 text-xs num-tabular"
            />
          </div>

          {deleteRequiresPassword ? (
            <div className="space-y-1.5">
              <label
                htmlFor="deleteWorkspacePasswordInput"
                className="block font-medium text-main"
              >
                Current password
              </label>
              <input
                id="deleteWorkspacePasswordInput"
                type="password"
                autoComplete="current-password"
                disabled={deleting}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                className="crm-input w-full px-3 py-2 text-xs"
              />
            </div>
          ) : null}

          <Checkbox
            id="confirmPermanentDeleteCheckbox"
            checked={confirmPermanent}
            disabled={deleting}
            onChange={(event) => setConfirmPermanent(event.target.checked)}
          >
            <span className="text-xs text-body">
              I understand this action is permanent and cannot be undone.
            </span>
          </Checkbox>
        </form>
      </Modal>
    </div>
  )
}
