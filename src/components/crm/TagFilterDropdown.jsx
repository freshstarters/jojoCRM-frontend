import { useEffect, useRef, useState } from 'react'
import { fetchWorkspaceTags, getTagBadgeClass } from '../../service/fileAndTagService.js'
import { Button } from '../Button.jsx'

export function TagFilterDropdown({
  workspaceSlug,
  selectedTagIds = [],
  onChange,
}) {
  const [open, setOpen] = useState(false)
  const [tags, setTags] = useState([])
  const [loading, setLoading] = useState(false)
  const containerRef = useRef(null)

  useEffect(() => {
    if (!open || !workspaceSlug) return
    let cancelled = false
    setLoading(true)
    fetchWorkspaceTags(workspaceSlug)
      .then(({ response, data }) => {
        if (!cancelled && response.ok) {
          setTags(Array.isArray(data.tags) ? data.tags : [])
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [open, workspaceSlug])

  useEffect(() => {
    if (!open) return undefined
    function handleOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [open])

  const selectedSet = new Set(selectedTagIds.map((id) => String(id)))

  function toggleTag(tagId) {
    const key = String(tagId)
    const next = new Set(selectedSet)
    if (next.has(key)) {
      next.delete(key)
    } else {
      next.add(key)
    }
    onChange?.(Array.from(next))
  }

  return (
    <div ref={containerRef} className="relative">
      <Button
        type="button"
        variant="secondary"
        onClick={() => setOpen((prev) => !prev)}
        className="px-2.5 py-1.5 text-xs flex items-center gap-1.5"
      >
        <span>
          {selectedTagIds.length > 0 ? `Tags (${selectedTagIds.length})` : 'Filter tags'}
        </span>
      </Button>

      {open ? (
        <div
          className="absolute right-0 top-full mt-1 z-30 w-60 rounded-xl border crm-border p-2.5 shadow-lg space-y-2"
          style={{ background: 'var(--bg-modal)' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-main">Filter by tags</span>
            {selectedTagIds.length > 0 ? (
              <button
                type="button"
                onClick={() => onChange?.([])}
                className="text-[11px] text-sub hover:text-main"
              >
                Clear
              </button>
            ) : null}
          </div>

          <div className="max-h-48 overflow-y-auto space-y-1">
            {loading ? (
              <p className="text-[11px] text-sub py-1">Loading tags...</p>
            ) : tags.length === 0 ? (
              <p className="text-[11px] text-sub py-1">No workspace tags yet.</p>
            ) : (
              tags.map((tag) => {
                const checked = selectedSet.has(String(tag.id))
                return (
                  <label
                    key={tag.id}
                    className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg hover:bg-slate-500/10 cursor-pointer text-xs"
                  >
                    <span className={getTagBadgeClass(tag.color)}>{tag.name}</span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleTag(tag.id)}
                      className="rounded"
                    />
                  </label>
                )
              })
            )}
          </div>
        </div>
      ) : null}
    </div>
  )
}
