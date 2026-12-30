import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { fetchWorkspaceTags, getTagBadgeClass } from '../../service/fileAndTagService.js'
import { Button } from '../Button.jsx'
import { Checkbox } from '../Checkbox.jsx'
import { CardListSkeleton } from '../LoadingSkeleton.jsx'

export function TagFilterDropdown({
  workspaceSlug,
  selectedTagIds = [],
  onChange,
}) {
  const [open, setOpen] = useState(false)
  const [tags, setTags] = useState([])
  const [loadedSlug, setLoadedSlug] = useState('')
  const [menuStyle, setMenuStyle] = useState({ top: 0, left: 0, width: 240 })
  const triggerRef = useRef(null)
  const portalRef = useRef(null)
  const loading = open && Boolean(workspaceSlug) && loadedSlug !== workspaceSlug

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current
    if (!trigger) return
    const rect = trigger.getBoundingClientRect()
    const width = 240
    const estimatedHeight = Math.min(260, Math.max(84, tags.length * 32 + 56))
    const viewportWidth = window.innerWidth
    const viewportHeight = window.innerHeight
    const openAbove =
      rect.bottom + estimatedHeight + 8 > viewportHeight &&
      rect.top > estimatedHeight + 8
    const left = Math.min(
      Math.max(8, rect.right - width),
      Math.max(8, viewportWidth - width - 8),
    )

    setMenuStyle({
      left,
      width,
      top: openAbove ? Math.max(8, rect.top - estimatedHeight - 4) : rect.bottom + 4,
    })
  }, [tags.length])

  useLayoutEffect(() => {
    if (!open) return undefined
    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [open, updatePosition])

  useEffect(() => {
    if (!open || !workspaceSlug) return
    let cancelled = false
    fetchWorkspaceTags(workspaceSlug)
      .then(({ response, data }) => {
        if (!cancelled && response.ok) {
          setTags(Array.isArray(data.tags) ? data.tags : [])
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedSlug(workspaceSlug)
      })
    return () => {
      cancelled = true
    }
  }, [open, workspaceSlug])

  useEffect(() => {
    if (!open) return undefined
    function handleOutside(event) {
      if (
        triggerRef.current?.contains(event.target) ||
        portalRef.current?.contains(event.target)
      ) {
        return
      }
      setOpen(false)
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleKeyDown, true)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleKeyDown, true)
    }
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
    <div ref={triggerRef} className="relative inline-flex">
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

      {open
        ? createPortal(
            <div
              ref={portalRef}
              className="custom-select-portal p-2.5 space-y-2"
              style={{
                position: 'fixed',
                top: `${menuStyle.top}px`,
                left: `${menuStyle.left}px`,
                width: `${menuStyle.width}px`,
                zIndex: 10010,
                backgroundColor: 'var(--bg-modal)',
              }}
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
                  <CardListSkeleton count={2} label="Loading tags" />
                ) : tags.length === 0 ? (
                  <p className="text-[11px] text-sub py-1">No workspace tags yet.</p>
                ) : (
                  tags.map((tag) => {
                    const checked = selectedSet.has(String(tag.id))
                    return (
                      <div
                        key={tag.id}
                        className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg hover:bg-slate-500/10"
                      >
                        <button
                          type="button"
                          onClick={() => toggleTag(tag.id)}
                          className="flex-1 text-left cursor-pointer"
                        >
                          <span className={getTagBadgeClass(tag.color)}>{tag.name}</span>
                        </button>
                        <Checkbox
                          checked={checked}
                          onChange={() => toggleTag(tag.id)}
                          ariaLabel={`Filter by ${tag.name}`}
                        />
                      </div>
                    )
                  })
                )}
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  )
}
