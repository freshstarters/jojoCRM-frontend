import { useCallback, useEffect, useState } from 'react'
import {
  confirmDuplicateSuggestion,
  dismissDuplicateSuggestion,
  fetchDuplicateSuggestions,
  reopenDuplicateSuggestion,
  scanDuplicateSuggestions,
} from '../../service/duplicateService.js'
import { Button } from '../Button.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { LoadingState } from '../LoadingSpinner.jsx'
import { Modal } from '../Modal.jsx'
import { Subtabs } from '../Subtabs.jsx'

function likelihoodBadgeClass(likelihood) {
  switch (String(likelihood || '').toLowerCase()) {
    case 'high':
      return 'badge badge-danger'
    case 'medium':
      return 'badge badge-warn'
    default:
      return 'badge badge-neutral'
  }
}

export function DuplicateSuggestionsModal({
  open,
  onClose,
  workspaceSlug,
  objectKey,
  objectLabel,
  onOpenRecord,
  onChanged,
  onSessionExpired,
}) {
  const [tab, setTab] = useState('pending')
  const [loading, setLoading] = useState(false)
  const [scanning, setScanning] = useState(false)
  const [busyId, setBusyId] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [results, setResults] = useState([])
  const [counts, setCounts] = useState({ pending: 0, dismissed: 0, merged: 0 })
  const [primarySelections, setPrimarySelections] = useState({})

  const loadSuggestions = useCallback(
    async (statusToLoad = tab) => {
      if (!workspaceSlug) return
      setLoading(true)
      setError('')
      try {
        const { response, data } = await fetchDuplicateSuggestions(workspaceSlug, {
          objectKey: objectKey || '',
          status: statusToLoad,
        })
        if (!response.ok) {
          if (response.status === 401) {
            onSessionExpired?.(data?.error || data?.detail)
            return
          }
          setError(data?.error || 'Could not load duplicate suggestions.')
          return
        }
        const items = Array.isArray(data?.results) ? data.results : []
        setResults(items)
        setCounts(data?.counts || { pending: 0, dismissed: 0, merged: 0 })
        setPrimarySelections((prev) => {
          const next = { ...prev }
          for (const item of items) {
            if (!next[item.id] && item.record_a?.id) {
              next[item.id] = item.record_a.id
            }
          }
          return next
        })
      } catch {
        setError('Unable to reach the server while loading duplicates.')
      } finally {
        setLoading(false)
      }
    },
    [workspaceSlug, objectKey, tab, onSessionExpired],
  )

  const [wasOpenKey, setWasOpenKey] = useState('')
  const openKey = open ? `${workspaceSlug}:${objectKey || 'all'}:${tab}` : ''
  if (openKey && openKey !== wasOpenKey) {
    setWasOpenKey(openKey)
    setNotice('')
    setError('')
  } else if (!open && wasOpenKey) {
    setWasOpenKey('')
  }

  useEffect(() => {
    if (!open) return undefined
    let cancelled = false
    Promise.resolve().then(() => {
      if (!cancelled) loadSuggestions(tab)
    })
    return () => {
      cancelled = true
    }
  }, [open, tab, loadSuggestions])

  if (!open) return null

  async function handleScan() {
    setScanning(true)
    setError('')
    setNotice('')
    try {
      const { response, data } = await scanDuplicateSuggestions(workspaceSlug, objectKey || null)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not scan for duplicates.')
        return
      }
      const found = Number(data?.pending_matches_found || 0)
      setNotice(
        found > 0
          ? `Scan complete. ${found} pending suggestion(s) found.`
          : 'Scan complete. No new fuzzy duplicates found.',
      )
      setTab('pending')
      await loadSuggestions('pending')
      onChanged?.(data?.suggestions?.counts)
    } catch {
      setError('Unable to reach the server while scanning for duplicates.')
    } finally {
      setScanning(false)
    }
  }

  async function handleConfirm(suggestion) {
    setBusyId(suggestion.id)
    setError('')
    setNotice('')
    try {
      const primaryId = primarySelections[suggestion.id] || suggestion.record_a?.id
      const { response, data } = await confirmDuplicateSuggestion(
        workspaceSlug,
        suggestion.id,
        primaryId,
      )
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not merge these records.')
        return
      }
      setNotice(data?.message || 'Records merged.')
      await loadSuggestions(tab)
      onChanged?.()
    } catch {
      setError('Unable to reach the server while merging.')
    } finally {
      setBusyId(null)
    }
  }

  async function handleDismiss(suggestion) {
    setBusyId(suggestion.id)
    setError('')
    setNotice('')
    try {
      const { response, data } = await dismissDuplicateSuggestion(workspaceSlug, suggestion.id)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not dismiss suggestion.')
        return
      }
      setNotice(data?.message || 'Suggestion dismissed.')
      await loadSuggestions(tab)
      onChanged?.()
    } catch {
      setError('Unable to reach the server while dismissing.')
    } finally {
      setBusyId(null)
    }
  }

  async function handleReopen(suggestion) {
    setBusyId(suggestion.id)
    setError('')
    setNotice('')
    try {
      const { response, data } = await reopenDuplicateSuggestion(workspaceSlug, suggestion.id)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not reopen suggestion.')
        return
      }
      setNotice(data?.message || 'Suggestion reopened.')
      await loadSuggestions(tab)
      onChanged?.()
    } catch {
      setError('Unable to reach the server while reopening.')
    } finally {
      setBusyId(null)
    }
  }

  const tabs = [
    { id: 'pending', label: `Pending (${counts.pending || 0})` },
    { id: 'dismissed', label: `Dismissed (${counts.dismissed || 0})` },
  ]

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`${objectLabel || 'Records'} duplicates`}
      subtitle="Exact email or phone matches merge automatically. Fuzzy matches wait here for review."
      maxWidthClass="max-w-2xl"
      footer={
        <>
          <Button variant="secondary" onClick={handleScan} disabled={scanning || loading}>
            {scanning ? 'Scanning...' : 'Scan now'}
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Subtabs tabs={tabs} activeId={tab} onChange={setTab} />

        <FeedbackNotice message={error} tone="danger" />
        <FeedbackNotice message={notice} tone="success" />

        {loading ? (
          <div className="py-6 text-center">
            <LoadingState label="Loading suggestions" />
          </div>
        ) : results.length === 0 ? (
          <div className="p-6 rounded-xl crm-subtle border crm-border text-center text-xs text-sub">
            {tab === 'pending'
              ? 'No pending duplicate suggestions.'
              : 'No dismissed duplicate suggestions.'}
          </div>
        ) : (
          <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
            {results.map((item) => {
              const selectedPrimary = primarySelections[item.id] || item.record_a?.id
              const isBusy = busyId === item.id
              return (
                <div
                  key={item.id}
                  className="p-3.5 rounded-xl crm-subtle border crm-border space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={likelihoodBadgeClass(item.likelihood)}>
                        {item.likelihood} likelihood
                      </span>
                      {(item.match_reasons || []).map((reason) => (
                        <span key={reason} className="badge badge-info text-[10px]">
                          {reason}
                        </span>
                      ))}
                      {item.source === 'ai_assist' ? (
                        <span className="badge badge-neutral text-[10px]">Jojo AI</span>
                      ) : null}
                    </div>
                    <span className="text-[11px] text-sub num-tabular">
                      Score: {Math.round(Number(item.similarity_score || 0) * 100)}%
                    </span>
                  </div>

                  {item.summary ? <p className="text-xs text-body">{item.summary}</p> : null}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {[item.record_a, item.record_b].map((rec) => {
                      if (!rec) return null
                      const isPrimary = Number(selectedPrimary) === Number(rec.id)
                      return (
                        <div
                          key={rec.id}
                          className={`p-2.5 rounded-lg border transition-colors space-y-1 ${
                            tab === 'pending' && isPrimary
                              ? 'border-[var(--brand-primary)] bg-[var(--bg-surface)]'
                              : 'crm-border bg-[var(--bg-surface)]/60'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onOpenRecord?.(rec.id)
                                onClose?.()
                              }}
                              className="text-left min-w-0 hover:underline"
                            >
                              <div className="text-xs font-semibold text-main truncate">
                                {rec.display_label || rec.name}
                              </div>
                              <div className="text-[11px] text-sub num-tabular">
                                {rec.record_code}
                              </div>
                            </button>
                            {tab === 'pending' ? (
                              <label className="inline-flex items-center gap-1 text-[10px] text-sub whitespace-nowrap cursor-pointer">
                                <input
                                  type="radio"
                                  name={`dup-primary-${item.id}`}
                                  checked={isPrimary}
                                  onChange={() =>
                                    setPrimarySelections((prev) => ({
                                      ...prev,
                                      [item.id]: rec.id,
                                    }))
                                  }
                                />
                                Keep primary
                              </label>
                            ) : null}
                          </div>
                          {'email' in rec && rec.email ? (
                            <div className="text-[11px] text-body truncate">{rec.email}</div>
                          ) : null}
                          {'phone' in rec && rec.phone ? (
                            <div className="text-[11px] text-body num-tabular">{rec.phone}</div>
                          ) : null}
                          {'city' in rec && rec.city ? (
                            <div className="text-[11px] text-sub truncate">{rec.city}</div>
                          ) : null}
                          {'title' in rec && rec.title ? (
                            <div className="text-[11px] text-sub truncate">{rec.title}</div>
                          ) : null}
                        </div>
                      )
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    {tab === 'pending' ? (
                      <>
                        {item.can_dismiss ? (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => handleDismiss(item)}
                            disabled={isBusy}
                          >
                            Dismiss
                          </Button>
                        ) : null}
                        {item.can_merge ? (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => handleConfirm(item)}
                            disabled={isBusy}
                          >
                            {isBusy ? 'Merging...' : 'Confirm & Merge'}
                          </Button>
                        ) : null}
                      </>
                    ) : item.can_reopen ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleReopen(item)}
                        disabled={isBusy}
                      >
                        {isBusy ? 'Reopening...' : 'Reopen'}
                      </Button>
                    ) : null}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </Modal>
  )
}
