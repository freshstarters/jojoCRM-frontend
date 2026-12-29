import { useMemo, useState } from 'react'
import {
  confirmAiAssist,
  declineAiAssist,
  runAiAssist,
  runPublicSetupAdvisor,
} from '../../service/aiService.js'
import { Button } from '../Button.jsx'
import { Card } from '../Card.jsx'
import { Checkbox } from '../Checkbox.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { Modal } from '../Modal.jsx'
import { JojoIcon } from './JojoIcon.jsx'

const EXAMPLE_PROMPTS = [
  {
    label: 'Auto repair shop',
    text: 'We run an auto repair and spare parts garage in Accra. We book vehicle drop-offs, track repair jobs, sell spare parts, and send invoices.',
  },
  {
    label: 'Private clinic',
    text: 'We operate a private outpatient clinic in Kumasi. We book patient appointments, keep visit notes, dispense pharmacy stock, and bill patients.',
  },
  {
    label: 'Logistics & haulage',
    text: 'We run a freight and delivery company with trucks across Ghana. We track shipments, fleet vehicles, dispatch jobs, and client contracts.',
  },
  {
    label: 'Private school',
    text: 'We operate a private school. We manage admissions inquiries, student enrollments across programs, parent follow-ups, and tuition invoices.',
  },
]

export function WorkspaceSetupAdvisorModal({
  open,
  onClose,
  mode = 'workspace',
  workspaceSlug = '',
  canManagePacks = true,
  initialBusinessType = '',
  initialContactLabel = 'Contact',
  onApplyOnboarding,
  onWorkspaceApplied,
  onSessionExpired,
}) {
  const isOnboarding = mode === 'onboarding'
  const canApply = isOnboarding ? true : Boolean(canManagePacks)

  const [description, setDescription] = useState('')
  const [followUpInput, setFollowUpInput] = useState('')
  const [messages, setMessages] = useState([])
  const [busy, setBusy] = useState(false)
  const [applying, setApplying] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [latestRunId, setLatestRunId] = useState(null)
  const [recommendation, setRecommendation] = useState(null)
  const [providerName, setProviderName] = useState('')

  // Review selection state
  const [switchPrimary, setSwitchPrimary] = useState(false)
  const [applyContactLabel, setApplyContactLabel] = useState(false)
  const [editedContactLabel, setEditedContactLabel] = useState('')
  const [selectedEnableKeys, setSelectedEnableKeys] = useState({})
  const [selectedDisableKeys, setSelectedDisableKeys] = useState({})

  const [wasOpen, setWasOpen] = useState(false)
  if (open && !wasOpen) {
    setWasOpen(true)
    setError('')
    setNotice('')
    if (!latestRunId && recommendation) {
      setRecommendation(null)
      setMessages([])
    }
  } else if (!open && wasOpen) {
    setWasOpen(false)
  }

  function seedReviewSelections(rec) {
    if (!rec) return
    const bt = rec.recommended_business_type || {}
    const cl = rec.recommended_contact_label || {}

    if (isOnboarding) {
      setSwitchPrimary(Boolean(bt.key))
      setApplyContactLabel(Boolean(cl.label))
    } else {
      setSwitchPrimary(Boolean(bt.key && !bt.is_current_primary))
      setApplyContactLabel(Boolean(cl.label && !cl.is_current))
    }
    setEditedContactLabel(cl.label || initialContactLabel || 'Contact')

    const nextEnable = {}
    for (const tbl of rec.recommended_tables || []) {
      if (isOnboarding) {
        nextEnable[tbl.key] = true
      } else {
        nextEnable[tbl.key] = !tbl.currently_enabled
      }
    }
    setSelectedEnableKeys(nextEnable)

    const nextDisable = {}
    for (const tbl of rec.optional_tables_off || []) {
      if (isOnboarding) {
        nextDisable[tbl.key] = Boolean(tbl.in_recommended_pack)
      } else {
        // Pre-check empty currently-enabled tables that the advisor recommends turning off
        nextDisable[tbl.key] = Boolean(tbl.currently_enabled && tbl.can_disable)
      }
    }
    setSelectedDisableKeys(nextDisable)
  }

  async function submitPrompt(promptText) {
    const cleaned = String(promptText || '').trim()
    if (!cleaned) return

    setBusy(true)
    setError('')
    setNotice('')

    const historyForApi = messages.map((m) => ({ role: m.role, content: m.content }))

    try {
      if (isOnboarding) {
        const { response, data } = await runPublicSetupAdvisor({
          description: cleaned,
          conversation_history: historyForApi,
        })
        if (!response.ok) {
          setError(data?.error || 'Could not get setup recommendations right now.')
          return
        }
        const rec = data?.recommendation || null
        setRecommendation(rec)
        setLatestRunId(null)
        setProviderName(data?.provider === 'gemini' ? 'Google Gemini' : data?.provider || '')
        seedReviewSelections(rec)
        setMessages((prev) => [
          ...prev,
          { role: 'user', content: cleaned },
          { role: 'assistant', content: rec?.summary || 'Updated recommendation ready to review.' },
        ])
        setFollowUpInput('')
      } else {
        const { response, data } = await runAiAssist(workspaceSlug, {
          assist_type: 'workspace_setup_advisor',
          description: cleaned,
          conversation_history: historyForApi,
        })
        if (!response.ok) {
          if (response.status === 401) {
            onSessionExpired?.(data?.error || data?.detail)
            return
          }
          setError(data?.error || 'Could not get setup recommendations right now.')
          return
        }
        const run = data?.run || null
        const rec = run?.result || null
        setLatestRunId(run?.id || null)
        setRecommendation(rec)
        setProviderName(run?.provider === 'gemini' ? 'Google Gemini' : run?.provider || '')
        seedReviewSelections(rec)
        setMessages((prev) => [
          ...prev,
          { role: 'user', content: cleaned },
          { role: 'assistant', content: rec?.summary || 'Updated recommendation ready to review.' },
        ])
        setFollowUpInput('')
      }
    } catch {
      setError('Network error while contacting the AI setup advisor.')
    } finally {
      setBusy(false)
    }
  }

  async function handleDeclineAndClose() {
    if (!isOnboarding && latestRunId && canApply) {
      try {
        await declineAiAssist(workspaceSlug, latestRunId)
      } catch {
        // Still allow closing without mutating workspace packs or tables
      }
    }
    setLatestRunId(null)
    onClose?.()
  }

  async function handleConfirmApply() {
    if (!recommendation || !canApply) return
    const bt = recommendation.recommended_business_type || {}

    const enableTableKeys = Object.entries(selectedEnableKeys)
      .filter(([, checked]) => checked)
      .map(([key]) => key)
    const disableTableKeys = Object.entries(selectedDisableKeys)
      .filter(([, checked]) => checked)
      .map(([key]) => key)

    if (isOnboarding) {
      const packSet = new Set(bt.pack_object_keys || [])
      const extraEnable = enableTableKeys.filter((k) => !packSet.has(k))
      const packDisable = disableTableKeys.filter((k) => packSet.has(k))
      // Also disable any recommended-table the user explicitly unchecked if it belongs to the chosen pack
      for (const tbl of recommendation.recommended_tables || []) {
        if (tbl.in_recommended_pack && !selectedEnableKeys[tbl.key] && !packDisable.includes(tbl.key)) {
          packDisable.push(tbl.key)
        }
      }
      onApplyOnboarding?.({
        business_type: switchPrimary ? bt.key : initialBusinessType || bt.key,
        business_type_label: bt.label,
        contact_label: applyContactLabel ? editedContactLabel.trim() : '',
        enable_table_keys: extraEnable,
        disable_table_keys: packDisable,
        summary: recommendation.summary,
      })
      onClose?.()
      return
    }

    if (!latestRunId) return
    setApplying(true)
    setError('')
    setNotice('')
    try {
      const payload = {
        switch_primary_business_type: switchPrimary,
        business_type_key: bt.key,
        enable_full_recommended_pack: false,
        enable_table_keys: enableTableKeys,
        disable_table_keys: disableTableKeys,
        apply_contact_label: applyContactLabel,
        contact_label: applyContactLabel ? editedContactLabel.trim() : undefined,
      }
      const { response, data } = await confirmAiAssist(workspaceSlug, latestRunId, payload)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not apply setup recommendations.')
        return
      }
      const execResult = data?.run?.execution_result || {}
      setLatestRunId(null)
      onWorkspaceApplied?.(execResult)
      onClose?.()
    } catch {
      setError('Network error while applying setup recommendations.')
    } finally {
      setApplying(false)
    }
  }

  const hasSelectionChanges = useMemo(() => {
    if (!recommendation) return false
    if (switchPrimary && !recommendation.recommended_business_type?.is_current_primary) return true
    if (isOnboarding && switchPrimary) return true
    if (applyContactLabel && editedContactLabel.trim()) return true
    if (Object.values(selectedEnableKeys).some(Boolean)) return true
    if (Object.values(selectedDisableKeys).some(Boolean)) return true
    return false
  }, [
    recommendation,
    switchPrimary,
    isOnboarding,
    applyContactLabel,
    editedContactLabel,
    selectedEnableKeys,
    selectedDisableKeys,
  ])

  if (!open) return null

  const recBt = recommendation?.recommended_business_type || null
  const recLabel = recommendation?.recommended_contact_label || null
  const recTables = recommendation?.recommended_tables || []
  const offTables = recommendation?.optional_tables_off || []
  const followUps = recommendation?.follow_up_questions || []

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!busy && !applying) handleDeclineAndClose()
      }}
      title="AI Workspace Setup Advisor"
      subtitle={
        providerName
          ? `Tailored starter type, tables, and Contact label · ${providerName}`
          : 'Describe your operations to get tailored starter type, table, and Contact label recommendations'
      }
      maxWidthClass="max-w-3xl"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 w-full">
          <div className="text-[11px] text-sub">
            {!canApply
              ? 'Read-only preview — pack management permission is required to apply changes.'
              : recommendation
                ? 'No changes are saved until you confirm.'
                : 'Describe your business to generate recommendations.'}
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={busy || applying}
              onClick={handleDeclineAndClose}
              className="px-3.5 py-1.5 text-xs"
            >
              {recommendation && canApply ? 'Decline & close' : 'Close'}
            </Button>
            {recommendation && canApply ? (
              <Button
                type="button"
                variant="primary"
                disabled={busy || applying || !hasSelectionChanges || (applyContactLabel && !editedContactLabel.trim())}
                onClick={handleConfirmApply}
                className="px-3.5 py-1.5 text-xs font-semibold"
              >
                {applying
                  ? 'Applying...'
                  : isOnboarding
                    ? 'Use selected setup'
                    : 'Confirm & apply selected'}
              </Button>
            ) : null}
          </div>
        </div>
      }
    >
      <div className="space-y-4 text-xs">
        {!canApply ? (
          <FeedbackNotice
            tone="info"
            message="You can preview recommendations below, but only the workspace Owner or a role permitted to manage packs and tables can apply changes."
          />
        ) : null}

        <FeedbackNotice tone="danger" message={error} />
        <FeedbackNotice tone="success" message={notice} />

        {messages.length === 0 ? (
          <div className="space-y-3">
            <div className="flex items-start gap-2 text-sub">
              <JojoIcon className="w-4 h-4 text-[var(--brand-text)] shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Tell Jojo what your business sells, how you serve customers, and what your team tracks day-to-day. You can refine the recommendation in follow-up messages before confirming anything.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {EXAMPLE_PROMPTS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setDescription(preset.text)}
                  className="badge badge-info hover:opacity-80 cursor-pointer px-2.5 py-1"
                >
                  Try: {preset.label}
                </button>
              ))}
            </div>

            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Example: We run an auto repair shop with mechanics, spare parts inventory, customer bookings, and invoicing..."
              className="crm-input w-full px-3 py-2 text-xs"
            />
            <div className="flex justify-end">
              <Button
                type="button"
                variant="primary"
                disabled={busy || !description.trim()}
                onClick={() => submitPrompt(description)}
                className="px-4 py-1.5 text-xs font-semibold"
              >
                {busy ? 'Analyzing your business...' : 'Get recommendations'}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Compact conversation trail */}
            <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
              {messages.map((msg, idx) => (
                <div
                  key={`advisor-msg-${idx}`}
                  className={`p-2.5 rounded-xl border crm-border ${
                    msg.role === 'user' ? 'bg-[var(--bg-subtle)] ml-6' : 'crm-card mr-6'
                  }`}
                >
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-sub mb-0.5">
                    {msg.role === 'user' ? 'You' : 'Jojo Advisor'}
                  </div>
                  <p className="text-xs text-body leading-relaxed">{msg.content}</p>
                </div>
              ))}
            </div>

            {recommendation ? (
              <div className="space-y-3">
                {/* Recommended Business Type & Contact Label */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {recBt ? (
                    <Card variant="subtle" className="p-3.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-sub">
                          Starter business type
                        </span>
                        {recBt.is_current_primary && !isOnboarding ? (
                          <span className="badge badge-success">Current primary</span>
                        ) : (
                          <span className="badge badge-info">Recommended</span>
                        )}
                      </div>
                      <div className="text-sm font-semibold text-main">{recBt.label}</div>
                      <p className="text-sub leading-relaxed">{recBt.reason}</p>
                      {canApply && (isOnboarding || !recBt.is_current_primary) ? (
                        <div className="pt-1 border-t crm-border">
                          <Checkbox
                            checked={switchPrimary}
                            onChange={(e) => setSwitchPrimary(Boolean(e?.target?.checked))}
                            label={
                              isOnboarding
                                ? `Select ${recBt.label} on signup`
                                : `Switch primary business type to ${recBt.label}`
                            }
                          />
                          {!isOnboarding ? (
                            <p className="text-[10px] text-sub mt-1">
                              Existing staff roles stay untouched.
                            </p>
                          ) : null}
                        </div>
                      ) : null}
                    </Card>
                  ) : null}

                  {recLabel ? (
                    <Card variant="subtle" className="p-3.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-sub">
                          Contact label
                        </span>
                        {recLabel.is_current && !isOnboarding ? (
                          <span className="badge badge-success">Current label</span>
                        ) : (
                          <span className="badge badge-info">Recommended</span>
                        )}
                      </div>
                      <div className="text-sm font-semibold text-main">{recLabel.label}</div>
                      <p className="text-sub leading-relaxed">{recLabel.reason}</p>
                      {canApply ? (
                        <div className="pt-1 border-t crm-border space-y-2">
                          <Checkbox
                            checked={applyContactLabel}
                            onChange={(e) => setApplyContactLabel(Boolean(e?.target?.checked))}
                            label="Apply Contact label"
                          />
                          {applyContactLabel ? (
                            <input
                              type="text"
                              maxLength={80}
                              value={editedContactLabel}
                              onChange={(e) => setEditedContactLabel(e.target.value)}
                              aria-label="Edit recommended Contact label"
                              placeholder="Contact, Patient, Student, Member..."
                              className="crm-input w-full px-2.5 py-1.5 text-xs"
                            />
                          ) : null}
                        </div>
                      ) : null}
                    </Card>
                  ) : null}
                </div>

                {/* Recommended Tables */}
                <Card variant="subtle" className="p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b crm-border pb-2">
                    <div className="font-semibold text-main">
                      Recommended catalog tables ({recTables.length})
                    </div>
                    <span className="text-[11px] text-sub">
                      Core tables (Account, Contact, Activity, File, Tag) stay always on.
                    </span>
                  </div>
                  <div className="divide-y crm-border">
                    {recTables.map((tbl) => {
                      const alreadyOn = !isOnboarding && tbl.currently_enabled
                      return (
                        <div key={tbl.key} className="py-2 flex items-start justify-between gap-3">
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-main">{tbl.label}</span>
                              {alreadyOn ? (
                                <span className="badge badge-success">Already on</span>
                              ) : (
                                <span className="badge badge-info">Recommended</span>
                              )}
                            </div>
                            <p className="text-sub leading-relaxed">{tbl.reason}</p>
                          </div>
                          {canApply && !alreadyOn ? (
                            <div className="shrink-0 pt-0.5">
                              <Checkbox
                                checked={Boolean(selectedEnableKeys[tbl.key])}
                                onChange={(e) => {
                                  const checked = Boolean(e?.target?.checked)
                                  setSelectedEnableKeys((prev) => ({ ...prev, [tbl.key]: checked }))
                                }}
                                label={isOnboarding ? 'Include' : 'Turn on'}
                              />
                            </div>
                          ) : null}
                        </div>
                      )
                    })}
                  </div>
                </Card>

                {/* Optional Tables That Can Stay Off */}
                {offTables.length > 0 ? (
                  <Card variant="subtle" className="p-3.5 space-y-2.5">
                    <div className="border-b crm-border pb-2">
                      <div className="font-semibold text-main">
                        Optional tables you can keep turned off ({offTables.length})
                      </div>
                      <p className="text-[11px] text-sub mt-0.5">
                        Empty tables recommended off are pre-checked for review. Tables with records stay locked on.
                      </p>
                    </div>
                    <div className="divide-y crm-border">
                      {offTables.map((tbl) => {
                        const hasRecords = !isOnboarding && tbl.record_count > 0
                        const isCurrentlyOn = !isOnboarding && tbl.currently_enabled
                        const canDisableNow = isOnboarding ? tbl.in_recommended_pack : (isCurrentlyOn && tbl.can_disable)
                        return (
                          <div key={tbl.key} className="py-2 flex items-start justify-between gap-3">
                            <div className="space-y-0.5 min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-semibold text-main">{tbl.label}</span>
                                {hasRecords ? (
                                  <span className="badge badge-warn num-tabular">
                                    Locked ({tbl.record_count} {tbl.record_count === 1 ? 'record' : 'records'})
                                  </span>
                                ) : isCurrentlyOn ? (
                                  <span className="badge badge-neutral">Currently on (empty)</span>
                                ) : (
                                  <span className="badge badge-neutral">Leave off</span>
                                )}
                              </div>
                              <p className="text-sub leading-relaxed">{tbl.reason}</p>
                            </div>
                            {canApply && canDisableNow ? (
                              <div className="shrink-0 pt-0.5">
                                <Checkbox
                                  checked={Boolean(selectedDisableKeys[tbl.key])}
                                  onChange={(e) => {
                                    const checked = Boolean(e?.target?.checked)
                                    setSelectedDisableKeys((prev) => ({ ...prev, [tbl.key]: checked }))
                                  }}
                                  label="Turn off"
                                />
                              </div>
                            ) : canApply && hasRecords ? (
                              <div className="shrink-0 pt-0.5 opacity-60">
                                <Checkbox checked={false} disabled label="Locked" />
                              </div>
                            ) : null}
                          </div>
                        )
                      })}
                    </div>
                  </Card>
                ) : null}

                {/* Suggested follow-up chips */}
                {followUps.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {followUps.map((q, idx) => (
                      <button
                        key={`followup-${idx}`}
                        type="button"
                        disabled={busy}
                        onClick={() => setFollowUpInput(q)}
                        className="badge badge-neutral hover:opacity-80 cursor-pointer px-2.5 py-1 text-left"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* Follow-up refinement bar */}
            <div className="pt-2 border-t crm-border flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={followUpInput}
                onChange={(e) => setFollowUpInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && followUpInput.trim() && !busy) {
                    e.preventDefault()
                    submitPrompt(followUpInput)
                  }
                }}
                placeholder="Refine your setup (e.g., 'We also sell recurring maintenance contracts')"
                className="crm-input flex-1 px-3 py-1.5 text-xs"
              />
              <Button
                type="button"
                variant="secondary"
                disabled={busy || !followUpInput.trim()}
                onClick={() => submitPrompt(followUpInput)}
                className="px-3.5 py-1.5 text-xs shrink-0"
              >
                {busy ? 'Refining...' : 'Refine'}
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}
