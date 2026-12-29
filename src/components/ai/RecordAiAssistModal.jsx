import { useCallback, useEffect, useState } from 'react'
import {
  confirmAiAssist,
  declineAiAssist,
  fetchAiAssists,
  runAiAssist,
} from '../../service/aiService.js'
import { Button } from '../Button.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { Modal } from '../Modal.jsx'
import { AiConfirmationPanel } from './AiConfirmationPanel.jsx'
import { AiResultDisplay } from './AiResultDisplay.jsx'
import { JojoIcon } from './JojoIcon.jsx'

export function RecordAiAssistModal({
  open,
  onClose,
  workspaceSlug,
  objectKey,
  objectLabel,
  record,
  onOpenLinkedRecord,
  onOpenMailboxSettings,
  onMutated,
  onSessionExpired,
}) {
  const [overview, setOverview] = useState(null)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [selectedAssist, setSelectedAssist] = useState('')
  const [instruction, setInstruction] = useState('')
  const [pastedText, setPastedText] = useState('')
  const [activeRun, setActiveRun] = useState(null)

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
    } catch {
      setError('Network error while loading Jojo.')
    } finally {
      setLoading(false)
    }
  }, [workspaceSlug, onSessionExpired])

  const [wasOpenKey, setWasOpenKey] = useState('')
  const openKey = open && record?.id ? `${workspaceSlug}:${objectKey}:${record.id}` : ''
  if (openKey && openKey !== wasOpenKey) {
    setWasOpenKey(openKey)
    setActiveRun(null)
    setNotice('')
    setError('')
    setInstruction('')
    setPastedText('')
  } else if (!open && wasOpenKey) {
    setWasOpenKey('')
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

  if (!open || !record?.id) return null

  const applicableAssists = (overview?.assists || []).filter((a) => {
    if (a.scope === 'workspace') return false
    return Array.isArray(a.object_keys) && a.object_keys.includes(objectKey)
  })
  const providerConfigured = Boolean(overview?.provider?.configured)
  const currentKey = applicableAssists.some((a) => a.key === selectedAssist)
    ? selectedAssist
    : applicableAssists[0]?.key || ''
  const isPaste = currentKey === 'paste_to_record'
  const needsOptionalInstruction =
    currentKey === 'record_summary' ||
    currentKey === 'follow_up_draft' ||
    currentKey === 'ticket_reply_draft' ||
    currentKey === 'campaign_message_draft'

  async function handleRun() {
    if (!currentKey) return
    setBusy(true)
    setError('')
    setNotice('')
    setActiveRun(null)
    const payload = {
      assist_type: currentKey,
      object_key: objectKey,
      record_id: record.id,
      ...(isPaste ? { mode: 'update', pasted_text: pastedText } : {}),
      ...(needsOptionalInstruction && instruction.trim() ? { instruction: instruction.trim() } : {}),
    }
    try {
      const { response, data } = await runAiAssist(workspaceSlug, payload)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Jojo could not run this assist.')
        return
      }
      setActiveRun(data?.run || null)
    } catch {
      setError('Network error while running Jojo.')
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
      title={`Jojo · ${record.display_label || objectLabel}`}
      subtitle={record.record_code ? `${record.record_code} · Scoped to your permissions` : 'Scoped to your permissions'}
      maxWidthClass="max-w-xl"
      footer={
        <div className="flex items-center justify-between gap-2 w-full">
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              window.dispatchEvent(
                new CustomEvent('jojocrm:open-jojo-chat', {
                  detail: {
                    object_key: objectKey,
                    object_label: objectLabel,
                    record_id: record.id,
                    record_code: record.record_code || '',
                    label: record.display_label || objectLabel,
                  },
                }),
              )
              onClose?.()
            }}
            className="px-3 py-1.5 text-xs flex items-center gap-1.5"
          >
            <JojoIcon className="w-3.5 h-3.5" />
            <span>Continue in Jojo Chat</span>
          </Button>
          <Button type="button" variant="secondary" onClick={onClose} className="px-4 py-1.5 text-xs">
            Close
          </Button>
        </div>
      }
    >
      <div className="space-y-3.5 text-xs">
        {!loading && overview && !providerConfigured ? (
          <FeedbackNotice
            tone="danger"
            message="Jojo AI is not configured. Contact the platform administrator."
          />
        ) : null}

        <FeedbackNotice tone="danger" message={error} />
        <FeedbackNotice tone="success" message={notice} />

        {applicableAssists.length === 0 && !loading ? (
          <p className="text-sub">No Jojo assists are available for your role on this record.</p>
        ) : (
          <>
            <div className="flex flex-wrap gap-1.5">
              {applicableAssists.map((a) => (
                <Button
                  key={a.key}
                  type="button"
                  variant={currentKey === a.key ? 'primary' : 'secondary'}
                  onClick={() => {
                    setSelectedAssist(a.key)
                    setActiveRun(null)
                    setNotice('')
                    setError('')
                  }}
                  className="px-2.5 py-1 text-[11px] flex items-center gap-1"
                >
                  <JojoIcon className="w-3 h-3" />
                  <span>{a.label}</span>
                </Button>
              ))}
            </div>

            {isPaste ? (
              <div>
                <label className="block text-[11px] font-medium text-sub mb-1">
                  Paste text to update this record
                </label>
                <textarea
                  rows={4}
                  value={pastedText}
                  onChange={(e) => setPastedText(e.target.value)}
                  placeholder="Paste an email, note, or message containing updated details..."
                  className="crm-input w-full px-3 py-2 text-xs"
                />
              </div>
            ) : needsOptionalInstruction ? (
              <div>
                <label className="block text-[11px] font-medium text-sub mb-1">
                  Optional focus or instruction
                </label>
                <input
                  type="text"
                  value={instruction}
                  onChange={(e) => setInstruction(e.target.value)}
                  placeholder="e.g. keep it brief, focus on renewal timeline..."
                  className="crm-input w-full px-3 py-1.5 text-xs"
                />
              </div>
            ) : null}

            <div className="flex justify-end">
              <Button
                type="button"
                variant="primary"
                disabled={busy || !providerConfigured || !currentKey || (isPaste && !pastedText.trim())}
                onClick={handleRun}
                className="px-3.5 py-1.5 text-xs flex items-center gap-1.5"
              >
                <JojoIcon className="w-3.5 h-3.5" />
                <span>{busy ? 'Running...' : 'Run Jojo'}</span>
              </Button>
            </div>

            <AiResultDisplay
              run={activeRun}
              onOpenRecord={(objKey, recId) => {
                onClose?.()
                onOpenLinkedRecord?.(objKey, recId)
              }}
            />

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
          </>
        )}
      </div>
    </Modal>
  )
}
