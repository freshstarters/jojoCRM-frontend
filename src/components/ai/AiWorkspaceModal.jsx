import { useCallback, useEffect, useState } from 'react'
import {
  confirmAiAssist,
  declineAiAssist,
  fetchAiAssists,
  formatAssistTypeLabel,
  getAssistStatusBadgeClass,
  runAiAssist,
} from '../../service/aiService.js'
import {
  confirmDuplicateSuggestion,
  dismissDuplicateSuggestion,
} from '../../service/duplicateService.js'
import { formatDateTime } from '../../utils/formatters.js'
import { Button } from '../Button.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { Modal } from '../Modal.jsx'
import { Select } from '../Select.jsx'
import { Subtabs } from '../Subtabs.jsx'
import { RecordRelationPicker } from '../crm/RecordRelationPicker.jsx'
import { AiConfirmationPanel } from './AiConfirmationPanel.jsx'
import { AiResultDisplay } from './AiResultDisplay.jsx'
import { JojoIcon } from './JojoIcon.jsx'
import { WorkspaceSetupAdvisorModal } from './WorkspaceSetupAdvisorModal.jsx'

export function AiWorkspaceModal({
  open,
  onClose,
  workspaceSlug,
  userTimezone = 'Africa/Accra',
  onOpenRecord,
  onOpenMailboxSettings,
  onMutated,
  onSessionExpired,
}) {
  const [overview, setOverview] = useState(null)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [activeTab, setActiveTab] = useState('ask')
  const [activeRun, setActiveRun] = useState(null)
  const [dupBusyId, setDupBusyId] = useState(null)
  const [advisorOpen, setAdvisorOpen] = useState(false)

  const [question, setQuestion] = useState('')
  const [pastedText, setPastedText] = useState('')
  const [pasteMode, setPasteMode] = useState('create')
  const [pasteObject, setPasteObject] = useState('auto')
  const [pasteRecordId, setPasteRecordId] = useState('')
  const [dupObject, setDupObject] = useState('account')

  const loadOverview = useCallback(async () => {
    if (!workspaceSlug) return
    setLoading(true)
    setError('')
    try {
      const { response, data } = await fetchAiAssists(workspaceSlug)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not load Jojo assists.')
        return
      }
      setOverview(data)
      if (data?.duplicate_objects?.length && !data.duplicate_objects.some((d) => d.object_key === dupObject)) {
        setDupObject(data.duplicate_objects[0].object_key)
      }
    } catch {
      setError('Network error while loading Jojo.')
    } finally {
      setLoading(false)
    }
  }, [workspaceSlug, onSessionExpired, dupObject])

  const [wasOpen, setWasOpen] = useState(false)
  if (open && !wasOpen) {
    setWasOpen(true)
    setNotice('')
    setError('')
  } else if (!open && wasOpen) {
    setWasOpen(false)
  }

  useEffect(() => {
    if (!open) return undefined
    let cancelled = false
    Promise.resolve().then(() => {
      if (!cancelled) loadOverview()
    })
    return () => {
      cancelled = true
    }
  }, [open, loadOverview])

  if (!open) return null

  const providerConfigured = Boolean(overview?.provider?.configured)
  const canAsk = (overview?.assists || []).some((a) => a.key === 'workspace_question')
  const canPaste = (overview?.assists || []).some((a) => a.key === 'paste_to_record')
  const canDuplicates = (overview?.assists || []).some((a) => a.key === 'duplicate_suggestions')
  const canManagePacks = Boolean(overview?.can_manage_packs)

  const tabs = [
    ...(canAsk ? [{ id: 'ask', label: 'Ask Jojo' }] : []),
    ...(canPaste ? [{ id: 'paste', label: 'Paste to Record' }] : []),
    ...(canDuplicates ? [{ id: 'duplicates', label: 'Duplicates' }] : []),
    { id: 'advisor', label: 'Setup Advisor' },
    { id: 'history', label: 'History' },
  ]
  const currentTab = tabs.some((t) => t.id === activeTab) ? activeTab : tabs[0]?.id || 'history'

  const pasteTargets = overview?.paste_targets || []
  const pasteObjectOptions =
    pasteMode === 'create'
      ? [
          { value: 'auto', label: 'Auto-detect object' },
          ...pasteTargets
            .filter((t) => t.can_create)
            .map((t) => ({ value: t.object_key, label: t.label })),
        ]
      : pasteTargets
          .filter((t) => t.can_update)
          .map((t) => ({ value: t.object_key, label: t.label }))

  async function handleRun(payload) {
    setBusy(true)
    setError('')
    setNotice('')
    setActiveRun(null)
    try {
      const { response, data } = await runAiAssist(workspaceSlug, payload)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Jojo could not complete this request.')
        return
      }
      setActiveRun(data?.run || null)
      loadOverview()
    } catch {
      setError('Network error while contacting Jojo.')
    } finally {
      setBusy(false)
    }
  }

  async function handleConfirm(overrides) {
    if (!activeRun?.id) return
    setBusy(true)
    setError('')
    try {
      const { response, data } = await confirmAiAssist(workspaceSlug, activeRun.id, overrides)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not apply the confirmed action.')
        return
      }
      setActiveRun(data?.run || null)
      setNotice(data?.run?.execution_result?.message || 'Action confirmed and applied.')
      onMutated?.(data?.run?.execution_result)
      loadOverview()
    } catch {
      setError('Network error while confirming.')
    } finally {
      setBusy(false)
    }
  }

  async function handleDecline() {
    if (!activeRun?.id) return
    setBusy(true)
    setError('')
    try {
      const { response, data } = await declineAiAssist(workspaceSlug, activeRun.id)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not decline proposal.')
        return
      }
      setActiveRun(data?.run || null)
      setNotice(data?.message || 'Declined. No records were changed and nothing was sent.')
      loadOverview()
    } catch {
      setError('Network error while declining.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Jojo"
      subtitle={
        overview?.provider?.configured
          ? `Permission-scoped workspace assistant · ${overview.provider.provider_display_name}`
          : 'Permission-scoped workspace assistant'
      }
      maxWidthClass="max-w-2xl"
      footer={
        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose} className="px-4 py-1.5 text-xs">
            Close
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-xs text-sub">
          <JojoIcon className="w-4 h-4 text-[var(--brand-text)] shrink-0" />
          <span>
            Jojo sees only the tables, records, and fields your role is allowed to access.
          </span>
        </div>

        {!loading && overview && !providerConfigured ? (
          <FeedbackNotice
            tone="danger"
            message="Jojo AI is not configured. Contact the platform administrator to configure AI_PROVIDER, AI_MODEL, and AI_API_KEY."
          />
        ) : null}

        <FeedbackNotice tone="danger" message={error} />
        <FeedbackNotice tone="success" message={notice} />

        <Subtabs tabs={tabs} activeId={currentTab} onChange={(id) => { setActiveTab(id); setActiveRun(null); setNotice(''); setError('') }} />

        {currentTab === 'ask' ? (
          <div className="space-y-3 text-xs">
            <textarea
              rows={3}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask a plain-language question across your readable tables (including custom tables)..."
              className="crm-input w-full px-3 py-2 text-xs"
            />
            <div className="flex justify-end">
              <Button
                type="button"
                variant="primary"
                disabled={busy || !providerConfigured || !question.trim()}
                onClick={() => handleRun({ assist_type: 'workspace_question', question })}
                className="px-3.5 py-1.5 text-xs"
              >
                {busy ? 'Thinking...' : 'Ask Jojo'}
              </Button>
            </div>
            <AiResultDisplay
              run={activeRun}
              duplicateBusyId={dupBusyId}
              onOpenRecord={(objKey, recId) => {
                onClose?.()
                onOpenRecord?.(objKey, recId)
              }}
              onConfirmDuplicate={async (item) => {
                if (!item?.suggestion_id) return
                setDupBusyId(item.suggestion_id)
                setError('')
                setNotice('')
                try {
                  const { response, data } = await confirmDuplicateSuggestion(
                    workspaceSlug,
                    item.suggestion_id,
                    item.record_a?.id,
                  )
                  if (!response.ok) {
                    setError(data?.error || 'Could not merge duplicate suggestion.')
                    return
                  }
                  setNotice(data?.message || 'Records merged.')
                  setActiveRun((prev) =>
                    prev
                      ? {
                          ...prev,
                          result: {
                            ...prev.result,
                            suggestions: (prev.result?.suggestions || []).map((s) =>
                              s.suggestion_id === item.suggestion_id
                                ? { ...s, status: 'merged' }
                                : s,
                            ),
                          },
                        }
                      : prev,
                  )
                  onMutated?.()
                } catch {
                  setError('Network error while merging duplicate suggestion.')
                } finally {
                  setDupBusyId(null)
                }
              }}
              onDismissDuplicate={async (item) => {
                if (!item?.suggestion_id) return
                setDupBusyId(item.suggestion_id)
                setError('')
                setNotice('')
                try {
                  const { response, data } = await dismissDuplicateSuggestion(
                    workspaceSlug,
                    item.suggestion_id,
                  )
                  if (!response.ok) {
                    setError(data?.error || 'Could not dismiss duplicate suggestion.')
                    return
                  }
                  setNotice(data?.message || 'Duplicate suggestion dismissed.')
                  setActiveRun((prev) =>
                    prev
                      ? {
                          ...prev,
                          result: {
                            ...prev.result,
                            suggestions: (prev.result?.suggestions || []).map((s) =>
                              s.suggestion_id === item.suggestion_id
                                ? { ...s, status: 'dismissed' }
                                : s,
                            ),
                          },
                        }
                      : prev,
                  )
                  onMutated?.()
                } catch {
                  setError('Network error while dismissing duplicate suggestion.')
                } finally {
                  setDupBusyId(null)
                }
              }}
            />
          </div>
        ) : null}

        {currentTab === 'paste' ? (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-sub mb-1">Action</label>
                <Select
                  value={pasteMode}
                  onChange={(val) => {
                    setPasteMode(val)
                    setPasteRecordId('')
                    if (val === 'update' && pasteObject === 'auto') {
                      const firstUpdatable = pasteTargets.find((t) => t.can_update)
                      setPasteObject(firstUpdatable?.object_key || '')
                    }
                  }}
                  options={[
                    { value: 'create', label: 'Create new record' },
                    { value: 'update', label: 'Update existing record' },
                  ]}
                  className="w-full"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-sub mb-1">Target table</label>
                <Select
                  value={pasteObject}
                  onChange={(val) => {
                    setPasteObject(val)
                    setPasteRecordId('')
                  }}
                  options={pasteObjectOptions}
                  className="w-full"
                />
              </div>
            </div>

            {pasteMode === 'update' && pasteObject && pasteObject !== 'auto' ? (
              <div>
                <label className="block text-[11px] font-medium text-sub mb-1">Record to update</label>
                <RecordRelationPicker
                  workspaceSlug={workspaceSlug}
                  objectKey={pasteObject}
                  value={pasteRecordId}
                  onChange={(val) => setPasteRecordId(val)}
                  onSessionExpired={onSessionExpired}
                  placeholder="Search record..."
                />
              </div>
            ) : null}

            <div>
              <label className="block text-[11px] font-medium text-sub mb-1">Pasted text</label>
              <textarea
                rows={4}
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder="Paste an email signature, inquiry note, or call transcript..."
                className="crm-input w-full px-3 py-2 text-xs"
              />
            </div>

            <div className="flex justify-end">
              <Button
                type="button"
                variant="primary"
                disabled={
                  busy ||
                  !providerConfigured ||
                  !pastedText.trim() ||
                  (pasteMode === 'update' && (!pasteObject || !pasteRecordId))
                }
                onClick={() =>
                  handleRun({
                    assist_type: 'paste_to_record',
                    mode: pasteMode,
                    object_key: pasteObject,
                    record_id: pasteMode === 'update' ? Number(pasteRecordId) : undefined,
                    pasted_text: pastedText,
                  })
                }
                className="px-3.5 py-1.5 text-xs"
              >
                {busy ? 'Extracting...' : 'Extract fields'}
              </Button>
            </div>

            <AiResultDisplay run={activeRun} />
            <AiConfirmationPanel
              key={activeRun?.id}
              run={activeRun}
              busy={busy}
              onConfirm={handleConfirm}
              onDecline={handleDecline}
              onOpenMailboxSettings={() => {
                onClose?.()
                onOpenMailboxSettings?.()
              }}
            />
          </div>
        ) : null}

        {currentTab === 'duplicates' ? (
          <div className="space-y-3 text-xs">
            <div className="flex flex-wrap items-end gap-3">
              <div className="flex-1 min-w-[12rem]">
                <label className="block text-[11px] font-medium text-sub mb-1">Table</label>
                <Select
                  value={dupObject}
                  onChange={(val) => setDupObject(val)}
                  options={(overview?.duplicate_objects || []).map((d) => ({
                    value: d.object_key,
                    label: d.label,
                  }))}
                  className="w-full"
                />
              </div>
              <Button
                type="button"
                variant="primary"
                disabled={busy || !providerConfigured}
                onClick={() => handleRun({ assist_type: 'duplicate_suggestions', object_key: dupObject })}
                className="px-3.5 py-1.5 text-xs"
              >
                {busy ? 'Scanning...' : 'Scan for duplicates'}
              </Button>
            </div>
            <AiResultDisplay
              run={activeRun}
              duplicateBusyId={dupBusyId}
              onOpenRecord={(objKey, recId) => {
                onClose?.()
                onOpenRecord?.(objKey, recId)
              }}
              onConfirmDuplicate={async (item) => {
                if (!item?.suggestion_id) return
                setDupBusyId(item.suggestion_id)
                setError('')
                setNotice('')
                try {
                  const { response, data } = await confirmDuplicateSuggestion(
                    workspaceSlug,
                    item.suggestion_id,
                    item.record_a?.id,
                  )
                  if (!response.ok) {
                    setError(data?.error || 'Could not merge duplicate suggestion.')
                    return
                  }
                  setNotice(data?.message || 'Records merged.')
                  setActiveRun((prev) =>
                    prev
                      ? {
                          ...prev,
                          result: {
                            ...prev.result,
                            suggestions: (prev.result?.suggestions || []).map((s) =>
                              s.suggestion_id === item.suggestion_id
                                ? { ...s, status: 'merged' }
                                : s,
                            ),
                          },
                        }
                      : prev,
                  )
                  onMutated?.()
                } catch {
                  setError('Network error while merging duplicate suggestion.')
                } finally {
                  setDupBusyId(null)
                }
              }}
              onDismissDuplicate={async (item) => {
                if (!item?.suggestion_id) return
                setDupBusyId(item.suggestion_id)
                setError('')
                setNotice('')
                try {
                  const { response, data } = await dismissDuplicateSuggestion(
                    workspaceSlug,
                    item.suggestion_id,
                  )
                  if (!response.ok) {
                    setError(data?.error || 'Could not dismiss duplicate suggestion.')
                    return
                  }
                  setNotice(data?.message || 'Duplicate suggestion dismissed.')
                  setActiveRun((prev) =>
                    prev
                      ? {
                          ...prev,
                          result: {
                            ...prev.result,
                            suggestions: (prev.result?.suggestions || []).map((s) =>
                              s.suggestion_id === item.suggestion_id
                                ? { ...s, status: 'dismissed' }
                                : s,
                            ),
                          },
                        }
                      : prev,
                  )
                  onMutated?.()
                } catch {
                  setError('Network error while dismissing duplicate suggestion.')
                } finally {
                  setDupBusyId(null)
                }
              }}
            />
          </div>
        ) : null}

        {currentTab === 'advisor' ? (
          <div className="space-y-3 text-xs">
            <p className="text-sub leading-relaxed">
              Describe your business operations in plain language to receive tailored starter business-type, catalog table, and Contact label recommendations. Nothing changes until you review and confirm.
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="badge badge-info">
                {canManagePacks ? 'Can review & apply' : 'Read-only preview'}
              </span>
              <Button
                type="button"
                variant="primary"
                disabled={!providerConfigured}
                onClick={() => setAdvisorOpen(true)}
                className="px-3.5 py-1.5 text-xs font-semibold"
              >
                Launch Setup Advisor
              </Button>
            </div>
            {activeRun?.assist_type === 'workspace_setup_advisor' ? (
              <div className="space-y-3">
                <AiResultDisplay run={activeRun} />
                <AiConfirmationPanel
                  key={`${activeRun.id}:${activeRun.status}`}
                  run={activeRun}
                  busy={busy}
                  onConfirm={handleConfirm}
                  onDecline={handleDecline}
                  onOpenMailboxSettings={onOpenMailboxSettings}
                />
              </div>
            ) : null}
          </div>
        ) : null}

        {currentTab === 'history' ? (
          <div className="space-y-3 text-xs">
            {activeRun ? (
              <div className="p-3 rounded-xl border crm-border bg-[var(--bg-subtle)] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-main truncate">
                      {formatAssistTypeLabel(activeRun.assist_type)}
                      {activeRun.record_label ? ` · ${activeRun.record_label}` : ''}
                    </div>
                    <div className="text-[11px] text-sub">
                      {formatDateTime(activeRun.created_at, userTimezone)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className={getAssistStatusBadgeClass(activeRun.status)}>
                      {activeRun.status.replace(/_/g, ' ')}
                    </span>
                    {activeRun.object_key &&
                    activeRun.record_id &&
                    activeRun.object_key !== 'workspace' &&
                    onOpenRecord ? (
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => {
                          onClose?.()
                          onOpenRecord(activeRun.object_key, activeRun.record_id)
                        }}
                        className="px-2 py-0.5 text-[10px]"
                      >
                        Open record
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setActiveRun(null)}
                      className="px-2 py-0.5 text-[10px]"
                    >
                      Close preview
                    </Button>
                  </div>
                </div>
                <AiResultDisplay
                  run={activeRun}
                  duplicateBusyId={dupBusyId}
                  onOpenRecord={(objKey, recId) => {
                    onClose?.()
                    onOpenRecord?.(objKey, recId)
                  }}
                />
                <AiConfirmationPanel
                  key={`${activeRun.id}:${activeRun.status}`}
                  run={activeRun}
                  busy={busy}
                  onConfirm={handleConfirm}
                  onDecline={handleDecline}
                  onOpenMailboxSettings={onOpenMailboxSettings}
                />
              </div>
            ) : null}

            <div className="space-y-2 max-h-80 overflow-y-auto">
              {(overview?.history || []).length === 0 ? (
                <p className="text-sub">No Jojo assist history yet.</p>
              ) : (
                (overview?.history || []).map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-xl crm-subtle border crm-border flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-main truncate">
                        {formatAssistTypeLabel(item.assist_type)}
                        {item.record_label ? ` · ${item.record_label}` : ''}
                      </div>
                      <div className="text-[11px] text-sub">
                        {formatDateTime(item.created_at, userTimezone)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className={getAssistStatusBadgeClass(item.status)}>
                        {item.status.replace(/_/g, ' ')}
                      </span>
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => {
                          setActiveRun(item)
                          setError('')
                          setNotice('')
                        }}
                        className="px-2 py-0.5 text-[10px]"
                      >
                        View
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : null}
      </div>

      <WorkspaceSetupAdvisorModal
        open={advisorOpen}
        onClose={() => setAdvisorOpen(false)}
        mode="workspace"
        workspaceSlug={workspaceSlug}
        canManagePacks={canManagePacks}
        onWorkspaceApplied={(execResult) => {
          setNotice(execResult?.message || 'Workspace setup recommendations applied.')
          onMutated?.(execResult)
          loadOverview()
        }}
        onSessionExpired={onSessionExpired}
      />
    </Modal>
  )
}
