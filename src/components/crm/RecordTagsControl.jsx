import { useEffect, useRef, useState } from 'react'
import {
  TAG_TONES,
  addRecordTag,
  fetchWorkspaceTags,
  getTagBadgeClass,
  removeRecordTag,
} from '../../service/fileAndTagService.js'
import { Button } from '../Button.jsx'
import { CardListSkeleton } from '../LoadingSkeleton.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { ClearFilterIcon } from '../Icons.jsx'
import { useToast } from '../../hooks/useToast.js'

export function RecordTagChips({ tags = [], max = 3 }) {
  if (!Array.isArray(tags) || tags.length === 0) return null
  const visible = tags.slice(0, max)
  const extra = tags.length - visible.length
  return (
    <div className="flex flex-wrap items-center gap-1 mt-0.5">
      {visible.map((tag) => (
        <span key={tag.id} className={`${getTagBadgeClass(tag.color)} text-[10px]`}>
          {tag.name}
        </span>
      ))}
      {extra > 0 ? (
        <span className="badge badge-neutral text-[10px]">+{extra}</span>
      ) : null}
    </div>
  )
}

export function RecordTagsControl({
  workspaceSlug,
  objectKey,
  recordId,
  tags = [],
  canUpdate = false,
  onTagsChanged,
  onSessionExpired,
}) {
  const { showToast } = useToast()
  const [tagsOverride, setTagsOverride] = useState(null)
  const [popoverOpen, setPopoverOpen] = useState(false)
  const [workspaceTags, setWorkspaceTags] = useState([])
  const [loadedSlug, setLoadedSlug] = useState('')
  const [query, setQuery] = useState('')
  const [newColor, setNewColor] = useState('indigo')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const containerRef = useRef(null)

  const localTags =
    tagsOverride &&
    tagsOverride.recordId === recordId &&
    tagsOverride.tagsProp === tags
      ? tagsOverride.tags
      : Array.isArray(tags)
        ? tags
        : []

  const loadingTags =
    popoverOpen && Boolean(workspaceSlug) && loadedSlug !== workspaceSlug

  function setLocalTags(next) {
    setTagsOverride({ recordId, tagsProp: tags, tags: next })
  }

  useEffect(() => {
    if (!popoverOpen || !workspaceSlug) return
    let cancelled = false
    fetchWorkspaceTags(workspaceSlug)
      .then(({ response, data }) => {
        if (cancelled) return
        if (response.status === 401) {
          onSessionExpired?.()
          return
        }
        if (response.ok) {
          setWorkspaceTags(Array.isArray(data.tags) ? data.tags : [])
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedSlug(workspaceSlug)
      })
    return () => {
      cancelled = true
    }
  }, [popoverOpen, workspaceSlug, onSessionExpired])

  useEffect(() => {
    if (!popoverOpen) return undefined
    function handleOutsideClick(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setPopoverOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [popoverOpen])

  const appliedIds = new Set(localTags.map((t) => t.id))
  const trimmedQuery = query.trim()
  const filteredOptions = workspaceTags.filter(
    (t) =>
      !appliedIds.has(t.id) &&
      (!trimmedQuery || t.name.toLowerCase().includes(trimmedQuery.toLowerCase())),
  )
  const exactExisting = workspaceTags.find(
    (t) => t.name.toLowerCase() === trimmedQuery.toLowerCase(),
  )

  async function handleApplyExisting(tag) {
    if (busy) return
    setBusy(true)
    setError('')
    const { response, data } = await addRecordTag(workspaceSlug, objectKey, recordId, {
      tag_id: tag.id,
    })
    setBusy(false)
    if (response.status === 401) {
      onSessionExpired?.()
      return
    }
    if (!response.ok) {
      setError(data?.error || 'Could not apply tag.')
      return
    }
    const next = Array.isArray(data.tags) ? data.tags : [...localTags, tag]
    setLocalTags(next)
    setQuery('')
    setPopoverOpen(false)
    onTagsChanged?.(next)
    showToast(`Tag "${tag.name}" added.`, { tone: 'success' })
  }

  async function handleCreateAndApply(event) {
    event?.preventDefault?.()
    if (busy || !trimmedQuery) return
    setBusy(true)
    setError('')
    const { response, data } = await addRecordTag(workspaceSlug, objectKey, recordId, {
      name: trimmedQuery,
      color: newColor,
    })
    setBusy(false)
    if (response.status === 401) {
      onSessionExpired?.()
      return
    }
    if (!response.ok) {
      setError(data?.error || 'Could not create and apply tag.')
      return
    }
    const next = Array.isArray(data.tags) ? data.tags : localTags
    setLocalTags(next)
    setQuery('')
    setPopoverOpen(false)
    onTagsChanged?.(next)
    showToast(`Tag "${trimmedQuery}" created and added.`, { tone: 'success' })
  }

  async function handleRemove(tagId) {
    if (busy) return
    setBusy(true)
    setError('')
    const { response, data } = await removeRecordTag(workspaceSlug, objectKey, recordId, tagId)
    setBusy(false)
    if (response.status === 401) {
      onSessionExpired?.()
      return
    }
    if (!response.ok) {
      setError(data?.error || 'Could not remove tag.')
      return
    }
    const next = Array.isArray(data.tags)
      ? data.tags
      : localTags.filter((t) => t.id !== tagId)
    setLocalTags(next)
    onTagsChanged?.(next)
    showToast('Tag removed.', { tone: 'success' })
  }

  return (
    <div ref={containerRef} className="space-y-1.5 relative">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-medium text-sub mr-1">Tags:</span>
        {localTags.length === 0 ? (
          <span className="text-[11px] text-sub">No tags</span>
        ) : (
          localTags.map((tag) => (
            <span
              key={tag.id}
              className={`${getTagBadgeClass(tag.color)} inline-flex items-center gap-1`}
            >
              <span>{tag.name}</span>
              {canUpdate ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleRemove(tag.id)}
                  aria-label={`Remove tag ${tag.name}`}
                  className="ml-0.5 opacity-70 hover:opacity-100 inline-flex items-center"
                >
                  <ClearFilterIcon className="w-3 h-3" />
                </button>
              ) : null}
            </span>
          ))
        )}

        {canUpdate ? (
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={() => setPopoverOpen((prev) => !prev)}
            className="px-2 py-0.5 text-[11px]"
          >
            + Add tag
          </Button>
        ) : null}
      </div>

      <FeedbackNotice tone="danger" message={error} />

      {popoverOpen ? (
        <div
          className="absolute left-0 top-full mt-1 z-30 w-72 rounded-xl border crm-border p-3 shadow-lg space-y-2.5"
          style={{ background: 'var(--bg-modal)' }}
        >
          <form onSubmit={handleCreateAndApply} className="space-y-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search or create tag..."
              maxLength={64}
              autoFocus
              className="crm-input w-full px-2.5 py-1.5 text-xs"
            />
            {trimmedQuery && !exactExisting ? (
              <div className="space-y-2 border-t crm-border pt-2">
                <div className="flex flex-wrap items-center gap-1">
                  {TAG_TONES.map((tone) => (
                    <button
                      key={tone.value}
                      type="button"
                      onClick={() => setNewColor(tone.value)}
                      className={`${getTagBadgeClass(tone.value)} px-1.5 py-0.5 text-[10px] ${
                        newColor === tone.value ? 'ring-2 ring-offset-1 ring-slate-400' : 'opacity-75'
                      }`}
                    >
                      {tone.label}
                    </button>
                  ))}
                </div>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={busy}
                  className="w-full py-1 text-xs font-medium"
                >
                  {busy ? 'Adding...' : `Create "${trimmedQuery}"`}
                </Button>
              </div>
            ) : null}
          </form>

          <div className="max-h-40 overflow-y-auto space-y-1 border-t crm-border pt-2">
            {loadingTags ? (
              <CardListSkeleton count={2} label="Loading workspace tags" />
            ) : filteredOptions.length === 0 ? (
              <p className="text-[11px] text-sub py-1">
                {trimmedQuery ? 'No matching unused tags.' : 'No other workspace tags.'}
              </p>
            ) : (
              filteredOptions.map((tag) => (
                <button
                  key={tag.id}
                  type="button"
                  disabled={busy}
                  onClick={() => handleApplyExisting(tag)}
                  className="w-full flex items-center justify-between px-2 py-1 rounded-lg hover:bg-slate-500/10 text-left text-xs"
                >
                  <span className={getTagBadgeClass(tag.color)}>{tag.name}</span>
                  <span className="text-[11px] text-sub">Apply</span>
                </button>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  )
}
