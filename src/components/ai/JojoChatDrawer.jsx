import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  confirmAiAssist,
  declineAiAssist,
  deleteAiConversation,
  fetchAiAssists,
  fetchAiConversationDetail,
  fetchAiConversations,
  formatAssistTypeLabel,
  getAssistStatusBadgeClass,
  sendAiChatMessage,
  startAiChat,
  updateAiConversationContext,
} from '../../service/aiService.js'
import {
  confirmDuplicateSuggestion,
  dismissDuplicateSuggestion,
} from '../../service/duplicateService.js'
import { formatDateTime } from '../../utils/formatters.js'
import { Button } from '../Button.jsx'
import { Drawer } from '../Drawer.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { Select } from '../Select.jsx'
import { Subtabs } from '../Subtabs.jsx'
import { RecordRelationPicker } from '../crm/RecordRelationPicker.jsx'
import { AiConfirmationPanel } from './AiConfirmationPanel.jsx'
import { AiResultDisplay } from './AiResultDisplay.jsx'
import { JojoIcon } from './JojoIcon.jsx'
import { JojoMessageBubble } from './JojoMessageBubble.jsx'
import { WorkspaceSetupAdvisorModal } from './WorkspaceSetupAdvisorModal.jsx'

export function JojoChatDrawer({
  open,
  onClose,
  workspaceSlug,
  activePane = 'dashboard',
  initialRecordContext = null,
  workspaceReadOnly = false,
  onClearInitialRecordContext,
  userTimezone = 'Africa/Accra',
  onOpenRecord,
  onOpenMailboxSettings,
  onMutated,
  onSessionExpired,
}) {
  const [overview, setOverview] = useState(null)
  const [conversations, setConversations] = useState([])
  const [activeConversation, setActiveConversation] = useState(null)
  const [messages, setMessages] = useState([])
  const [pinnedContext, setPinnedContext] = useState(null)

  const [activeSubtab, setActiveSubtab] = useState('chat')
  const [composerMode, setComposerMode] = useState('chat')
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [dupBusyId, setDupBusyId] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [historySelectedRun, setHistorySelectedRun] = useState(null)
  const [advisorOpen, setAdvisorOpen] = useState(false)

  // Composer inputs
  const [inputText, setInputText] = useState('')
  const [pasteMode, setPasteMode] = useState('create')
  const [pasteObject, setPasteObject] = useState('auto')
  const [pasteRecordId, setPasteRecordId] = useState('')
  const [pastedText, setPastedText] = useState('')
  const [draftObject, setDraftObject] = useState('account')
  const [draftRecordId, setDraftRecordId] = useState('')
  const [draftInstruction, setDraftInstruction] = useState('')
  const [dupObject, setDupObject] = useState('account')

  // Attach record picker popover state
  const [attachOpen, setAttachOpen] = useState(false)
  const [attachObjectKey, setAttachObjectKey] = useState('account')
  const [attachRecordId, setAttachRecordId] = useState('')

  const threadEndRef = useRef(null)

  const loadOverviewAndThreads = useCallback(async () => {
    if (!workspaceSlug) return
    setLoading(true)
    setError('')
    try {
      const [ovRes, convRes] = await Promise.all([
        fetchAiAssists(workspaceSlug),
        fetchAiConversations(workspaceSlug),
      ])
      if (!ovRes.response.ok) {
        if (ovRes.response.status === 401) {
          onSessionExpired?.(ovRes.data?.error || ovRes.data?.detail)
          return
        }
        setError(ovRes.data?.error || 'Could not load Jojo assists.')
        return
      }
      setOverview(ovRes.data)
      if (
        ovRes.data?.duplicate_objects?.length &&
        !ovRes.data.duplicate_objects.some((d) => d.object_key === dupObject)
      ) {
        setDupObject(ovRes.data.duplicate_objects[0].object_key)
      }
      if (
        ovRes.data?.follow_up_objects?.length &&
        !ovRes.data.follow_up_objects.some((f) => f.object_key === draftObject)
      ) {
        setDraftObject(ovRes.data.follow_up_objects[0].object_key)
      }
      if (
        ovRes.data?.pinnable_objects?.length &&
        !ovRes.data.pinnable_objects.some((p) => p.object_key === attachObjectKey)
      ) {
        setAttachObjectKey(ovRes.data.pinnable_objects[0].object_key)
      }
      if (convRes.response.ok) {
        setConversations(convRes.data?.conversations || [])
      }
    } catch {
      setError('Network error while loading Jojo.')
    } finally {
      setLoading(false)
    }
  }, [workspaceSlug, onSessionExpired, dupObject, draftObject, attachObjectKey])

  // Reset thread state when switching workspaces
  const [lastSlug, setLastSlug] = useState(workspaceSlug)
  if (workspaceSlug !== lastSlug) {
    setLastSlug(workspaceSlug)
    setActiveConversation(null)
    setMessages([])
    setPinnedContext(null)
    setHistorySelectedRun(null)
    setConversations([])
    setOverview(null)
  }

  useEffect(() => {
    if (!open) return undefined
    let cancelled = false
    Promise.resolve().then(() => {
      if (!cancelled) loadOverviewAndThreads()
    })
    return () => {
      cancelled = true
    }
  }, [open, loadOverviewAndThreads])

  // Apply initialRecordContext when opened from RecordInspectorDrawer / RecordAiAssistModal
  const [appliedInitialKey, setAppliedInitialKey] = useState('')
  const incomingInitialKey =
    open && initialRecordContext?.object_key && initialRecordContext?.record_id
      ? `${initialRecordContext.object_key}:${initialRecordContext.record_id}`
      : ''
  if (incomingInitialKey && incomingInitialKey !== appliedInitialKey) {
    setAppliedInitialKey(incomingInitialKey)
    setActiveSubtab('chat')
    setActiveConversation(null)
    setMessages([])
    setPinnedContext({
      object_key: initialRecordContext.object_key,
      object_label: initialRecordContext.object_label || initialRecordContext.object_key,
      record_id: Number(initialRecordContext.record_id),
      record_code: initialRecordContext.record_code || '',
      label:
        initialRecordContext.label ||
        `${initialRecordContext.object_label} #${initialRecordContext.record_id}`,
    })
    setComposerMode('chat')
    setAttachOpen(false)
  } else if (!incomingInitialKey && appliedInitialKey) {
    setAppliedInitialKey('')
  }

  useEffect(() => {
    if (!incomingInitialKey) return
    onClearInitialRecordContext?.()
  }, [incomingInitialKey, onClearInitialRecordContext])

  // Auto-scroll thread when messages update
  useEffect(() => {
    if (!open || activeSubtab !== 'chat') return
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [open, activeSubtab, messages.length, busy])

  const providerConfigured = Boolean(overview?.provider?.configured)
  const permittedAssists = useMemo(() => overview?.assists || [], [overview])
  const canPaste = permittedAssists.some((a) => a.key === 'paste_to_record')
  const canFollowUp = permittedAssists.some((a) => a.key === 'follow_up_draft')
  const canDuplicates = permittedAssists.some((a) => a.key === 'duplicate_suggestions')
  const canManagePacks = Boolean(overview?.can_manage_packs)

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

  const followUpObjects = overview?.follow_up_objects || []
  const pinnableObjects = overview?.pinnable_objects || []

  // Pane-prioritized workspace quick prompts
  const workspaceQuickPrompts = useMemo(() => {
    const raw = overview?.quick_prompts || []
    const paneKey = String(activePane || '').toLowerCase()
    const prioritized = []
    const rest = []
    for (const p of raw) {
      if (p.pane_hint && p.pane_hint.toLowerCase() === paneKey) {
        prioritized.push(p)
      } else {
        rest.push(p)
      }
    }
    return [...prioritized, ...rest].slice(0, 6)
  }, [overview, activePane])

  // Context-adaptive quick chips for a pinned record
  const recordQuickChips = useMemo(() => {
    if (!pinnedContext?.object_key) return []
    return permittedAssists
      .filter((a) => {
        if (a.scope === 'workspace' || a.key === 'paste_to_record' || a.key === 'duplicate_suggestions') {
          return false
        }
        return Array.isArray(a.object_keys) && a.object_keys.includes(pinnedContext.object_key)
      })
      .slice(0, 6)
  }, [pinnedContext, permittedAssists])

  function handleNewChat() {
    setActiveConversation(null)
    setMessages([])
    setPinnedContext(null)
    setComposerMode('chat')
    setError('')
    setNotice('')
    setAttachOpen(false)
    setActiveSubtab('chat')
  }

  async function handleResumeConversation(convId) {
    setLoading(true)
    setError('')
    setNotice('')
    try {
      const { response, data } = await fetchAiConversationDetail(workspaceSlug, convId)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not open conversation.')
        return
      }
      setActiveConversation(data?.conversation || null)
      setMessages(data?.messages || [])
      setPinnedContext(data?.conversation?.pinned_context || null)
      setActiveSubtab('chat')
    } catch {
      setError('Network error while loading conversation.')
    } finally {
      setLoading(false)
    }
  }

  async function handleDeleteConversation(convId) {
    setError('')
    setNotice('')
    try {
      const { response, data } = await deleteAiConversation(workspaceSlug, convId)
      if (!response.ok) {
        setError(data?.error || 'Could not delete conversation.')
        return
      }
      setConversations((prev) => prev.filter((c) => c.id !== convId))
      if (activeConversation?.id === convId) {
        setActiveConversation(null)
        setMessages([])
        setPinnedContext(null)
      }
      setNotice('Conversation deleted. Assist history remains preserved.')
    } catch {
      setError('Network error while deleting conversation.')
    }
  }

  async function handlePinRecord(objectKey, recordId, label = '') {
    if (!objectKey || !recordId) return
    const objMeta = pinnableObjects.find((p) => p.object_key === objectKey)
    const nextCtx = {
      object_key: objectKey,
      object_label: objMeta?.label || objectKey,
      record_id: Number(recordId),
      label: label || `${objMeta?.label || objectKey} #${recordId}`,
    }
    if (activeConversation?.id) {
      try {
        const { response, data } = await updateAiConversationContext(
          workspaceSlug,
          activeConversation.id,
          { pinned_object_key: objectKey, pinned_record_id: Number(recordId) },
        )
        if (!response.ok) {
          setError(data?.error || 'Could not attach record.')
          return
        }
        setActiveConversation(data?.conversation || activeConversation)
        setPinnedContext(data?.conversation?.pinned_context || nextCtx)
      } catch {
        setError('Network error while attaching record.')
        return
      }
    } else {
      setPinnedContext(nextCtx)
    }
    setAttachOpen(false)
    setAttachRecordId('')
  }

  async function handleUnpinRecord() {
    if (activeConversation?.id) {
      try {
        const { response, data } = await updateAiConversationContext(
          workspaceSlug,
          activeConversation.id,
          { pinned_object_key: '', pinned_record_id: null },
        )
        if (response.ok) {
          setActiveConversation(data?.conversation || activeConversation)
        }
      } catch {
        // Ignore transient network errors and still clear locally
      }
    }
    setPinnedContext(null)
  }

  async function sendPayload(payload) {
    if (!workspaceSlug || busy) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const requestBody = {
        ...payload,
        ...(!activeConversation?.id && pinnedContext
          ? {
              pinned_object_key: pinnedContext.object_key,
              pinned_record_id: pinnedContext.record_id,
            }
          : {}),
      }
      const { response, data } = activeConversation?.id
        ? await sendAiChatMessage(workspaceSlug, activeConversation.id, requestBody)
        : await startAiChat(workspaceSlug, requestBody)

      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Jojo could not complete this request.')
        return
      }
      setActiveConversation(data?.conversation || null)
      setPinnedContext(data?.conversation?.pinned_context ?? pinnedContext)
      setMessages((prev) => [
        ...prev,
        ...(data?.user_message ? [data.user_message] : []),
        ...(data?.assistant_message ? [data.assistant_message] : []),
      ])
      if (data?.conversation?.id) {
        setConversations((prev) => {
          const others = prev.filter((c) => c.id !== data.conversation.id)
          return [data.conversation, ...others]
        })
      }
      loadOverviewAndThreads()
    } catch {
      setError('Network error while contacting Jojo.')
    } finally {
      setBusy(false)
    }
  }

  async function handleConfirmRun(runId, overrides) {
    if (!runId) return
    setBusy(true)
    setError('')
    try {
      const { response, data } = await confirmAiAssist(workspaceSlug, runId, overrides)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not apply the confirmed action.')
        return
      }
      const updatedRun = data?.run || null
      if (updatedRun) {
        setMessages((prev) =>
          prev.map((m) => (m.assist_run?.id === runId ? { ...m, assist_run: updatedRun } : m)),
        )
        if (historySelectedRun?.id === runId) {
          setHistorySelectedRun(updatedRun)
        }
      }
      setNotice(updatedRun?.execution_result?.message || 'Action confirmed and applied.')
      onMutated?.(updatedRun?.execution_result)
      loadOverviewAndThreads()
    } catch {
      setError('Network error while confirming.')
    } finally {
      setBusy(false)
    }
  }

  async function handleDeclineRun(runId) {
    if (!runId) return
    setBusy(true)
    setError('')
    try {
      const { response, data } = await declineAiAssist(workspaceSlug, runId)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not decline proposal.')
        return
      }
      const updatedRun = data?.run || null
      if (updatedRun) {
        setMessages((prev) =>
          prev.map((m) => (m.assist_run?.id === runId ? { ...m, assist_run: updatedRun } : m)),
        )
        if (historySelectedRun?.id === runId) {
          setHistorySelectedRun(updatedRun)
        }
      }
      setNotice(data?.message || 'Declined. No records were changed and nothing was sent.')
      loadOverviewAndThreads()
    } catch {
      setError('Network error while declining.')
    } finally {
      setBusy(false)
    }
  }

  async function handleDuplicateAction(action, item) {
    if (!item?.suggestion_id) return
    setDupBusyId(item.suggestion_id)
    setError('')
    setNotice('')
    try {
      const { response, data } =
        action === 'confirm'
          ? await confirmDuplicateSuggestion(workspaceSlug, item.suggestion_id, item.record_a?.id)
          : await dismissDuplicateSuggestion(workspaceSlug, item.suggestion_id)
      if (!response.ok) {
        setError(data?.error || `Could not ${action} duplicate suggestion.`)
        return
      }
      const nextStatus = action === 'confirm' ? 'merged' : 'dismissed'
      setNotice(data?.message || (action === 'confirm' ? 'Records merged.' : 'Suggestion dismissed.'))
      setMessages((prev) =>
        prev.map((m) =>
          m.assist_run?.result?.suggestions
            ? {
                ...m,
                assist_run: {
                  ...m.assist_run,
                  result: {
                    ...m.assist_run.result,
                    suggestions: m.assist_run.result.suggestions.map((s) =>
                      s.suggestion_id === item.suggestion_id ? { ...s, status: nextStatus } : s,
                    ),
                  },
                },
              }
            : m,
        ),
      )
      onMutated?.()
    } catch {
      setError(`Network error while trying to ${action} duplicate suggestion.`)
    } finally {
      setDupBusyId(null)
    }
  }

  function handleSubmitComposer() {
    if (!providerConfigured || busy) return
    if (composerMode === 'chat') {
      const text = inputText.trim()
      if (!text) return
      setInputText('')
      sendPayload({ mode: 'chat', message: text })
    } else if (composerMode === 'paste_to_record') {
      if (!pastedText.trim()) return
      if (pasteMode === 'update' && (!pasteObject || !pasteRecordId)) return
      const text = pastedText
      setPastedText('')
      sendPayload({
        mode: 'paste_to_record',
        paste_mode: pasteMode,
        object_key: pasteObject,
        record_id: pasteMode === 'update' ? Number(pasteRecordId) : undefined,
        pasted_text: text,
        message: pasteMode === 'create' ? 'Extract new record from pasted text' : 'Extract updates from pasted text',
      })
    } else if (composerMode === 'follow_up_draft') {
      const targetObj = draftObject || pinnedContext?.object_key
      const targetId = draftRecordId || pinnedContext?.record_id
      if (!targetObj || !targetId) return
      const note = draftInstruction.trim()
      setDraftInstruction('')
      sendPayload({
        mode: 'follow_up_draft',
        object_key: targetObj,
        record_id: Number(targetId),
        instruction: note,
        message: note ? `Draft follow-up: ${note}` : 'Draft a follow-up',
      })
    } else if (composerMode === 'duplicate_suggestions') {
      sendPayload({
        mode: 'duplicate_suggestions',
        object_key: dupObject,
      })
    }
  }

  const modePills = [
    { id: 'chat', label: 'Ask' },
    ...(canPaste ? [{ id: 'paste_to_record', label: 'Paste' }] : []),
    ...(canFollowUp ? [{ id: 'follow_up_draft', label: 'Draft' }] : []),
    ...(canDuplicates ? [{ id: 'duplicate_suggestions', label: 'Duplicates' }] : []),
    { id: 'advisor', label: 'Setup' },
  ]

  const subtabs = [
    { id: 'chat', label: 'Chat' },
    { id: 'threads', label: 'Threads' },
    { id: 'history', label: 'History' },
  ]

  const footerContent =
    activeSubtab === 'chat' ? (
      <div className="space-y-2.5">
        <div className="flex flex-wrap gap-1">
          {modePills.map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => {
                if (pill.id === 'advisor') {
                  setAdvisorOpen(true)
                  return
                }
                setComposerMode(pill.id)
              }}
              className={`px-2 py-0.5 rounded-full text-[11px] font-medium border transition-colors ${
                composerMode === pill.id
                  ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-text)]'
                  : 'crm-border text-sub hover:text-main'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        {composerMode === 'chat' ? (
          <div className="flex items-end gap-2">
            <textarea
              rows={2}
              value={inputText}
              disabled={workspaceReadOnly || !providerConfigured || busy}
              title={
                workspaceReadOnly
                  ? 'Workspace is unpaid (read-only). Complete payment in Settings > Billing to chat with Jojo.'
                  : undefined
              }
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  handleSubmitComposer()
                }
              }}
              placeholder={
                workspaceReadOnly
                  ? 'Jojo is paused while the workspace is unpaid (read-only).'
                  : pinnedContext
                    ? `Ask about ${pinnedContext.label} or your workspace...`
                    : 'Ask Jojo, paste text, or request a draft...'
              }
              className="crm-input flex-1 px-3 py-2 text-xs resize-none"
            />
            <Button
              type="button"
              variant="primary"
              loading={busy && composerMode === 'chat'}
              disabled={workspaceReadOnly || busy || !providerConfigured || !inputText.trim()}
              onClick={handleSubmitComposer}
              className="px-3 py-2 text-xs shrink-0"
            >
              Send
            </Button>
          </div>
        ) : null}

        {composerMode === 'paste_to_record' ? (
          <div className="space-y-2 text-xs">
            <div className="grid grid-cols-2 gap-2">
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
                  { value: 'create', label: 'Create record' },
                  { value: 'update', label: 'Update record' },
                ]}
                className="w-full"
              />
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
            {pasteMode === 'update' && pasteObject && pasteObject !== 'auto' ? (
              <RecordRelationPicker
                workspaceSlug={workspaceSlug}
                objectKey={pasteObject}
                value={pasteRecordId}
                onChange={(val) => setPasteRecordId(val)}
                onSessionExpired={onSessionExpired}
                placeholder="Select record to update..."
              />
            ) : null}
            <div className="flex items-end gap-2">
              <textarea
                rows={2}
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder="Paste email signature, inquiry note, or call transcript..."
                className="crm-input flex-1 px-3 py-1.5 text-xs resize-none"
              />
              <Button
                type="button"
                variant="primary"
                disabled={
                  workspaceReadOnly ||
                  busy ||
                  !providerConfigured ||
                  !pastedText.trim() ||
                  (pasteMode === 'update' && (!pasteObject || !pasteRecordId))
                }
                loading={busy && composerMode === 'paste_to_record'}
                onClick={handleSubmitComposer}
                className="px-3 py-2 text-xs shrink-0"
              >
                Extract
              </Button>
            </div>
          </div>
        ) : null}

        {composerMode === 'follow_up_draft' ? (
          <div className="space-y-2 text-xs">
            {pinnedContext && followUpObjects.some((f) => f.object_key === pinnedContext.object_key) ? (
              <div className="text-[11px] text-sub">
                Drafting for pinned record: <strong className="text-main">{pinnedContext.label}</strong>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Select
                  value={draftObject}
                  onChange={(val) => {
                    setDraftObject(val)
                    setDraftRecordId('')
                  }}
                  options={followUpObjects.map((f) => ({ value: f.object_key, label: f.label }))}
                  className="w-full"
                />
                <RecordRelationPicker
                  workspaceSlug={workspaceSlug}
                  objectKey={draftObject}
                  value={draftRecordId}
                  onChange={(val) => setDraftRecordId(val)}
                  onSessionExpired={onSessionExpired}
                  placeholder="Pick record..."
                />
              </div>
            )}
            <div className="flex items-end gap-2">
              <input
                type="text"
                value={draftInstruction}
                onChange={(e) => setDraftInstruction(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleSubmitComposer()
                  }
                }}
                placeholder="Optional tone or goal (e.g. renewal check-in)..."
                className="crm-input flex-1 px-3 py-1.5 text-xs"
              />
              <Button
                type="button"
                variant="primary"
                disabled={
                  workspaceReadOnly ||
                  busy ||
                  !providerConfigured ||
                  !(
                    (pinnedContext && followUpObjects.some((f) => f.object_key === pinnedContext.object_key)) ||
                    (draftObject && draftRecordId)
                  )
                }
                loading={busy && composerMode === 'follow_up_draft'}
                onClick={handleSubmitComposer}
                className="px-3 py-1.5 text-xs shrink-0"
              >
                Draft
              </Button>
            </div>
          </div>
        ) : null}

        {composerMode === 'duplicate_suggestions' ? (
          <div className="flex items-center gap-2 text-xs">
            <Select
              value={dupObject}
              onChange={(val) => setDupObject(val)}
              options={(overview?.duplicate_objects || []).map((d) => ({
                value: d.object_key,
                label: d.label,
              }))}
              className="flex-1"
            />
            <Button
              type="button"
              variant="primary"
              disabled={workspaceReadOnly || busy || !providerConfigured}
              loading={busy && composerMode === 'duplicate_suggestions'}
              onClick={handleSubmitComposer}
              className="px-3 py-1.5 text-xs shrink-0"
            >
              Scan
            </Button>
          </div>
        ) : null}
      </div>
    ) : null

  return (
    <>
      <Drawer
        open={open}
        onClose={onClose}
        title="Jojo"
        subtitle={
          overview?.provider?.configured
            ? `Permission-scoped assistant · ${overview.provider.provider_display_name}`
            : 'Permission-scoped workspace assistant'
        }
        headerLeading={<JojoIcon className="w-4 h-4 text-[var(--brand-text)] shrink-0" />}
        headerActions={
          <Button
            type="button"
            variant="secondary"
            disabled={workspaceReadOnly}
            onClick={handleNewChat}
            className="px-2.5 py-1 text-[11px]"
          >
            New chat
          </Button>
        }
        footer={footerContent}
        ariaLabel="Jojo assistant drawer"
      >
        <div className="space-y-3 text-xs">
          {!loading && overview && !providerConfigured ? (
            <FeedbackNotice
              tone="danger"
              message="Jojo AI is not configured. Contact the platform administrator to configure AI_PROVIDER, AI_MODEL, and AI_API_KEY."
            />
          ) : null}

          <FeedbackNotice tone="danger" message={error} />
          <FeedbackNotice tone="success" message={notice} />

          <Subtabs
            tabs={subtabs}
            activeId={activeSubtab}
            onChange={(id) => {
              setActiveSubtab(id)
              setError('')
              setNotice('')
            }}
          />

          {activeSubtab === 'chat' ? (
            <div className="space-y-3">
              {/* Record context chip bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b crm-border">
                {pinnedContext ? (
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <span className="badge badge-info max-w-full truncate">
                      {pinnedContext.object_label}: {pinnedContext.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onClose?.()
                        onOpenRecord?.(pinnedContext.object_key, pinnedContext.record_id)
                      }}
                      className="text-[11px] text-sub hover:text-main underline"
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      onClick={handleUnpinRecord}
                      className="text-[11px] text-sub hover:text-main"
                      aria-label="Unpin record"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <span className="text-[11px] text-sub">
                    Workspace scope · Your role permissions apply
                  </span>
                )}
                {pinnableObjects.length > 0 ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setAttachOpen((v) => !v)}
                    className="px-2 py-0.5 text-[10px] shrink-0"
                  >
                    {attachOpen ? 'Close picker' : pinnedContext ? 'Change record' : 'Attach record'}
                  </Button>
                ) : null}
              </div>

              {attachOpen ? (
                <div className="p-2.5 rounded-xl border crm-border bg-[var(--bg-subtle)] space-y-2">
                  <div className="grid grid-cols-1 gap-2">
                    <Select
                      value={attachObjectKey}
                      onChange={(val) => {
                        setAttachObjectKey(val)
                        setAttachRecordId('')
                      }}
                      options={pinnableObjects.map((p) => ({ value: p.object_key, label: p.label }))}
                      className="w-full"
                    />
                    <RecordRelationPicker
                      workspaceSlug={workspaceSlug}
                      objectKey={attachObjectKey}
                      value={attachRecordId}
                      onChange={(val, item) => {
                        setAttachRecordId(val)
                        if (val) {
                          handlePinRecord(attachObjectKey, Number(val), item?.display_label || item?.label || '')
                        }
                      }}
                      onSessionExpired={onSessionExpired}
                      placeholder="Search visible record to attach..."
                    />
                  </div>
                </div>
              ) : null}

              {/* Empty / welcome state with adaptive quick-prompt chips */}
              {messages.length === 0 && !busy ? (
                <div className="space-y-3 py-2">
                  <div className="p-3.5 rounded-xl crm-subtle border crm-border space-y-1.5">
                    <div className="font-semibold text-main">
                      {pinnedContext
                        ? `Focused on ${pinnedContext.label}`
                        : 'Ask Jojo anything in your workspace'}
                    </div>
                    <p className="text-sub leading-relaxed">
                      Jojo sees only the tables, records, and fields your role can access. Every
                      record edit or message draft asks for your confirmation before executing.
                    </p>
                  </div>

                  {pinnedContext && recordQuickChips.length > 0 ? (
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-medium text-sub">
                        Suggested actions for this {pinnedContext.object_label.toLowerCase()}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {recordQuickChips.map((chip) => (
                          <button
                            key={chip.key}
                            type="button"
                            disabled={workspaceReadOnly || !providerConfigured || busy}
                            onClick={() =>
                              sendPayload({
                                mode: chip.key,
                                object_key: pinnedContext.object_key,
                                record_id: pinnedContext.record_id,
                                message: `${chip.label} for ${pinnedContext.label}`,
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg border crm-border crm-subtle hover:bg-[var(--brand-soft)] text-[11px] text-main transition-colors disabled:opacity-50"
                          >
                            {chip.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : workspaceQuickPrompts.length > 0 ? (
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-medium text-sub">Quick prompts</div>
                      <div className="flex flex-wrap gap-1.5">
                        {workspaceQuickPrompts.map((qp) => (
                          <button
                            key={qp.id}
                            type="button"
                            disabled={workspaceReadOnly || !providerConfigured || busy}
                            onClick={() => sendPayload({ mode: 'chat', message: qp.prompt })}
                            className="px-2.5 py-1.5 rounded-lg border crm-border crm-subtle hover:bg-[var(--brand-soft)] text-[11px] text-main transition-colors disabled:opacity-50"
                          >
                            {qp.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {/* Message thread */}
              {messages.length > 0 ? (
                <div className="space-y-3">
                  {messages.map((msg) => (
                    <JojoMessageBubble
                      key={msg.id}
                      message={msg}
                      userTimezone={userTimezone}
                      busy={busy}
                      duplicateBusyId={dupBusyId}
                      onOpenRecord={(objKey, recId) => {
                        onClose?.()
                        onOpenRecord?.(objKey, recId)
                      }}
                      onPinRecord={(objKey, recId, label) => handlePinRecord(objKey, recId, label)}
                      onSelectCandidate={(cand, disambig) =>
                        sendPayload({
                          mode: disambig.assist_type,
                          object_key: cand.object_key,
                          record_id: cand.record_id,
                          instruction: disambig.instruction || '',
                          message: `${formatAssistTypeLabel(disambig.assist_type)} for ${cand.label}`,
                          set_pinned_context: true,
                          pinned_object_key: cand.object_key,
                          pinned_record_id: cand.record_id,
                        })
                      }
                      onConfirmRun={handleConfirmRun}
                      onDeclineRun={handleDeclineRun}
                      onConfirmDuplicate={(item) => handleDuplicateAction('confirm', item)}
                      onDismissDuplicate={(item) => handleDuplicateAction('dismiss', item)}
                      onOpenMailboxSettings={() => {
                        onClose?.()
                        onOpenMailboxSettings?.()
                      }}
                    />
                  ))}
                </div>
              ) : null}

              {busy ? (
                <div className="flex items-center gap-2 text-xs text-sub pl-1">
                  <JojoIcon className="w-3.5 h-3.5 text-[var(--brand-text)] animate-pulse" />
                  <span>Jojo is thinking...</span>
                </div>
              ) : null}
              <div ref={threadEndRef} />
            </div>
          ) : null}

          {activeSubtab === 'threads' ? (
            <div className="space-y-2">
              {conversations.length === 0 ? (
                <p className="text-sub">No saved chat threads yet.</p>
              ) : (
                conversations.map((conv) => (
                  <div
                    key={conv.id}
                    className={`p-3 rounded-xl border crm-border crm-subtle space-y-1.5 ${
                      activeConversation?.id === conv.id ? 'ring-1 ring-[var(--brand-primary)]' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleResumeConversation(conv.id)}
                        className="text-left min-w-0 flex-1"
                      >
                        <div className="font-semibold text-main truncate">{conv.title}</div>
                        {conv.last_message_preview ? (
                          <div className="text-[11px] text-sub truncate mt-0.5">
                            {conv.last_message_preview}
                          </div>
                        ) : null}
                      </button>
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={workspaceReadOnly}
                        onClick={() => handleDeleteConversation(conv.id)}
                        className="px-2 py-0.5 text-[10px] shrink-0"
                      >
                        Delete
                      </Button>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-sub num-tabular">
                      <span>{conv.message_count} messages</span>
                      <span>·</span>
                      <span>{formatDateTime(conv.updated_at, userTimezone)}</span>
                      {conv.pending_confirmations_count > 0 ? (
                        <span className="badge badge-warn">
                          {conv.pending_confirmations_count} pending
                        </span>
                      ) : null}
                      {conv.pinned_context?.label ? (
                        <span className="badge badge-info truncate max-w-[12rem]">
                          {conv.pinned_context.label}
                        </span>
                      ) : null}
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : null}

          {activeSubtab === 'history' ? (
            <div className="space-y-3">
              {historySelectedRun ? (
                <div className="p-3 rounded-xl border crm-border bg-[var(--bg-subtle)] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-main truncate">
                        {formatAssistTypeLabel(historySelectedRun.assist_type)}
                        {historySelectedRun.record_label ? ` · ${historySelectedRun.record_label}` : ''}
                      </div>
                      <div className="text-[11px] text-sub">
                        {formatDateTime(historySelectedRun.created_at, userTimezone)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className={getAssistStatusBadgeClass(historySelectedRun.status)}>
                        {String(historySelectedRun.status || '').replace(/_/g, ' ')}
                      </span>
                      {historySelectedRun.object_key &&
                      historySelectedRun.record_id &&
                      historySelectedRun.object_key !== 'workspace' &&
                      onOpenRecord ? (
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => {
                            onClose?.()
                            onOpenRecord(historySelectedRun.object_key, historySelectedRun.record_id)
                          }}
                          className="px-2 py-0.5 text-[10px]"
                        >
                          Open record
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => setHistorySelectedRun(null)}
                        className="px-2 py-0.5 text-[10px]"
                      >
                        Close preview
                      </Button>
                    </div>
                  </div>
                  <AiResultDisplay
                    run={historySelectedRun}
                    duplicateBusyId={dupBusyId}
                    onOpenRecord={(objKey, recId) => {
                      onClose?.()
                      onOpenRecord?.(objKey, recId)
                    }}
                  />
                  <AiConfirmationPanel
                    key={`${historySelectedRun.id}:${historySelectedRun.status}`}
                    run={historySelectedRun}
                    busy={busy}
                    onConfirm={(overrides) => handleConfirmRun(historySelectedRun.id, overrides)}
                    onDecline={() => handleDeclineRun(historySelectedRun.id)}
                    onOpenMailboxSettings={() => {
                      onClose?.()
                      onOpenMailboxSettings?.()
                    }}
                  />
                </div>
              ) : null}

              <div className="space-y-2">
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
                          {String(item.status || '').replace(/_/g, ' ')}
                        </span>
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => {
                            setHistorySelectedRun(item)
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
      </Drawer>

      <WorkspaceSetupAdvisorModal
        open={advisorOpen}
        onClose={() => setAdvisorOpen(false)}
        mode="workspace"
        workspaceSlug={workspaceSlug}
        canManagePacks={canManagePacks}
        onWorkspaceApplied={(execResult) => {
          setNotice(execResult?.message || 'Workspace setup recommendations applied.')
          onMutated?.(execResult)
          loadOverviewAndThreads()
        }}
        onSessionExpired={onSessionExpired}
      />
    </>
  )
}
