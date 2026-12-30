import { useCallback, useEffect, useState } from 'react'
import {
  addScriptAllowlistUrl,
  deleteScriptAllowlistUrl,
  listScriptAllowlist,
} from '../service/scriptService.js'
import { CardListSkeleton } from './LoadingSkeleton.jsx'
import { Button } from './Button.jsx'
import { Card } from './Card.jsx'
import { FeedbackNotice } from './FeedbackNotice.jsx'

export function SettingsScriptsSection({
  workspace,
  permissions,
  onAuditRecorded,
  onSessionExpired,
}) {
  const slug = workspace?.slug || ''
  const isOwner = Boolean(permissions?.is_owner)
  const canViewScripts = isOwner || Boolean(permissions?.switches?.scripts)

  const [entries, setEntries] = useState([])
  const [canEdit, setCanEdit] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const [urlInput, setUrlInput] = useState('')
  const [descInput, setDescInput] = useState('')
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [actionError, setActionError] = useState('')
  const [actionNotice, setActionNotice] = useState('')
  const [actionWarning, setActionWarning] = useState('')

  const [refreshTick, setRefreshTick] = useState(0)

  const fetchAllowlist = useCallback(() => {
    setRefreshTick((prev) => prev + 1)
  }, [])

  useEffect(() => {
    if (!slug || !canViewScripts) {
      return undefined
    }
    let cancelled = false
    listScriptAllowlist(slug)
      .then(({ response, data }) => {
        if (cancelled) return
        if (!response.ok) {
          if (response.status === 401) {
            onSessionExpired?.(data?.error || data?.detail)
            return
          }
          setLoadError(data?.error || 'Could not load script allowlist.')
          return
        }
        setLoadError('')
        setEntries(data?.allowed_urls || [])
        setCanEdit(Boolean(data?.can_edit))
      })
      .catch(() => {
        if (!cancelled) setLoadError('Unable to reach the server.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [slug, canViewScripts, refreshTick, onSessionExpired])

  async function handleAdd(event) {
    event.preventDefault()
    if (!canEdit || saving) return
    setActionError('')
    setActionNotice('')
    setActionWarning('')
    setSaving(true)
    try {
      const { response, data } = await addScriptAllowlistUrl(slug, {
        url_prefix: urlInput.trim(),
        description: descInput.trim(),
      })
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setActionError(data?.error || 'Could not add URL to allowlist.')
        return
      }
      setUrlInput('')
      setDescInput('')
      setActionNotice(data?.message || 'Added HTTPS URL to allowlist.')
      if (data?.warning) {
        setActionWarning(data.warning)
      }
      onAuditRecorded?.()
      await fetchAllowlist()
    } catch {
      setActionError('Unable to reach the server.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(entryId) {
    if (!canEdit || deletingId) return
    setActionError('')
    setActionNotice('')
    setActionWarning('')
    setDeletingId(entryId)
    try {
      const { response, data } = await deleteScriptAllowlistUrl(slug, entryId)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setActionError(data?.error || 'Could not remove URL.')
        return
      }
      setActionNotice(data?.message || 'Removed URL from allowlist.')
      onAuditRecorded?.()
      await fetchAllowlist()
    } catch {
      setActionError('Unable to reach the server.')
    } finally {
      setDeletingId(null)
    }
  }

  if (!canViewScripts) {
    return (
      <Card className="p-6">
        <h2 className="text-base font-semibold text-main">Script Sandbox</h2>
        <p className="text-xs text-sub mt-1">
          Your role does not have the Scripts switch enabled. Ask your workspace Owner for access.
        </p>
      </Card>
    )
  }

  return (
    <div className="space-y-5">
      <Card className="p-6 space-y-4">
        <div className="border-b crm-border pb-3">
          <h2 className="text-base font-semibold text-main">Script Sandbox Rules</h2>
          <p className="text-xs text-sub mt-0.5">
            Every custom table script field runs inside a strict 1-second workspace sandbox.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-xl crm-subtle border crm-border space-y-1">
            <div className="font-semibold text-main">Isolation &amp; Limits</div>
            <p className="text-sub">
              1-second max runtime, same-workspace records only, no filesystem access, and no script-to-script chaining.
            </p>
          </div>
          <div className="p-3 rounded-xl crm-subtle border crm-border space-y-1">
            <div className="font-semibold text-main">Protected Boundaries</div>
            <p className="text-sub">
              Scripts cannot modify billing, roles, users, or other script definitions. Private, loopback, and link-local URLs are always refused at runtime.
            </p>
          </div>
        </div>
      </Card>

      <Card className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b crm-border pb-3">
          <div>
            <h2 className="text-base font-semibold text-main">HTTPS URL Allowlist</h2>
            <p className="text-xs text-sub mt-0.5">
              Only the workspace Owner can edit this allowlist. HTTP calls in scripts are capped in time and response size (64 KB).
            </p>
          </div>
          <span className={`badge ${canEdit ? 'badge-info' : 'badge-neutral'}`}>
            {canEdit ? 'Owner Editable' : 'Read Only'}
          </span>
        </div>

        <FeedbackNotice message={actionError} tone="danger" />
        <FeedbackNotice message={actionWarning} tone="warn" />
        <FeedbackNotice message={actionNotice} tone="success" />

        {canEdit ? (
          <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-xs items-end">
            <div className="sm:col-span-6">
              <label htmlFor="scriptAllowUrl" className="block font-medium text-body mb-1">
                HTTPS URL prefix *
              </label>
              <input
                id="scriptAllowUrl"
                type="url"
                required
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://api.example.com/v1"
                className="crm-input w-full px-3 py-2 font-mono text-[11px]"
              />
            </div>
            <div className="sm:col-span-4">
              <label htmlFor="scriptAllowDesc" className="block font-medium text-body mb-1">
                Description
              </label>
              <input
                id="scriptAllowDesc"
                type="text"
                maxLength={200}
                value={descInput}
                onChange={(e) => setDescInput(e.target.value)}
                placeholder="e.g. FX rates endpoint"
                className="crm-input w-full px-3 py-2"
              />
            </div>
            <div className="sm:col-span-2">
              <Button
                type="submit"
                variant="primary"
                disabled={saving || !urlInput.trim()}
                className="w-full py-2 text-xs font-medium"
              >
                {saving ? 'Adding...' : 'Add URL'}
              </Button>
            </div>
          </form>
        ) : null}

        {loading ? (
          <CardListSkeleton count={3} label="Loading allowlist" />
        ) : loadError ? (
          <FeedbackNotice message={loadError} tone="danger" />
        ) : entries.length === 0 ? (
          <p className="text-xs text-sub">No HTTPS URLs allowlisted yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b crm-border text-[11px] uppercase text-sub">
                  <th className="py-2 pr-3 font-medium">HTTPS URL Prefix</th>
                  <th className="py-2 pr-3 font-medium">Description</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  {canEdit ? <th className="py-2 text-right font-medium">Action</th> : null}
                </tr>
              </thead>
              <tbody className="divide-y crm-border">
                {entries.map((entry) => (
                  <tr key={entry.id}>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-main break-all">
                      {entry.url_prefix}
                    </td>
                    <td className="py-2.5 pr-3 text-sub">
                      {entry.description || '—'}
                    </td>
                    <td className="py-2.5 pr-3">
                      {entry.is_private_or_local ? (
                        <span className="badge badge-warn">Refused at runtime (private/local)</span>
                      ) : (
                        <span className="badge badge-success">Allowed</span>
                      )}
                    </td>
                    {canEdit ? (
                      <td className="py-2.5 text-right">
                        <Button
                          type="button"
                          variant="danger"
                          size="sm"
                          disabled={deletingId === entry.id}
                          onClick={() => handleDelete(entry.id)}
                        >
                          {deletingId === entry.id ? 'Removing...' : 'Remove'}
                        </Button>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
