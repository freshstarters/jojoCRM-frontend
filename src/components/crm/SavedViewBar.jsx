import { useMemo, useState } from 'react'
import { Button } from '../Button.jsx'
import { Checkbox } from '../Checkbox.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { Modal } from '../Modal.jsx'
import { ColumnPickerModal } from './ColumnPickerModal.jsx'

function normalizeFilterMap(filters = {}, search = '') {
  const out = {}
  for (const [k, v] of Object.entries(filters || {})) {
    if (k === 'q') continue
    if (v !== '' && v !== null && v !== undefined) {
      out[k] = String(v)
    }
  }
  const trimmed = String(search || '').trim()
  if (trimmed) {
    out.q = trimmed
  }
  return out
}

function areMapsEqual(a, b) {
  const keysA = Object.keys(a).sort()
  const keysB = Object.keys(b).sort()
  if (keysA.length !== keysB.length) return false
  return keysA.every((k, idx) => k === keysB[idx] && a[k] === b[k])
}

export function SavedViewBar({
  views = [],
  activeView = null,
  activeViewId = null,
  savingView = false,
  viewsError = '',
  availableColumns = [],
  visibleColumnKeys = [],
  defaultColumnKeys = [],
  fieldRights = {},
  currentFilters = {},
  currentSearch = '',
  currentSortBy = '',
  currentSortDir = 'desc',
  onSelectView,
  onColumnsChange,
  onSaveNewView,
  onUpdateCurrentView,
  onDeleteView,
  onSetDefaultView,
}) {
  const [columnModalOpen, setColumnModalOpen] = useState(false)
  const [saveModalOpen, setSaveModalOpen] = useState(false)
  const [saveModalTitle, setSaveModalTitle] = useState('Save List View')
  const [viewName, setViewName] = useState('')
  const [isShared, setIsShared] = useState(false)
  const [isDefault, setIsDefault] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [renaming, setRenaming] = useState(false)
  const [renameDraft, setRenameDraft] = useState('')

  const personalViews = views.filter((v) => v.is_owner)
  const sharedViews = views.filter((v) => !v.is_owner && v.is_shared)

  const isDirty = useMemo(() => {
    if (!activeView) return false
    const viewFilters = activeView.filters || {}
    const viewQ = typeof viewFilters.q === 'string' ? viewFilters.q : ''
    const savedNorm = normalizeFilterMap(viewFilters, viewQ)
    const currentNorm = normalizeFilterMap(currentFilters, currentSearch)
    if (!areMapsEqual(savedNorm, currentNorm)) return true
    if ((activeView.sort_by || '') !== (currentSortBy || '')) return true
    if ((activeView.sort_dir || 'desc') !== (currentSortDir || 'desc')) return true
    const savedCols = Array.isArray(activeView.columns) && activeView.columns.length
      ? activeView.columns
      : defaultColumnKeys
    if (savedCols.length !== visibleColumnKeys.length) return true
    return savedCols.some((col, idx) => col !== visibleColumnKeys[idx])
  }, [
    activeView,
    currentFilters,
    currentSearch,
    currentSortBy,
    currentSortDir,
    visibleColumnKeys,
    defaultColumnKeys,
  ])

  async function handleInlineRenameSubmit(e) {
    e.preventDefault()
    const trimmed = renameDraft.trim()
    if (!trimmed || !activeView) return
    const res = await onUpdateCurrentView?.({ name: trimmed })
    if (res?.ok) {
      setRenaming(false)
      setRenameDraft('')
    }
  }

  async function handleSaveSubmit(e) {
    e.preventDefault()
    const trimmed = viewName.trim()
    if (!trimmed) {
      setSaveError('Enter a name for this view.')
      return
    }
    setSaveError('')
    const res = await onSaveNewView?.({
      name: trimmed,
      filters: currentFilters,
      search: currentSearch,
      sortBy: currentSortBy,
      sortDir: currentSortDir,
      isShared,
      isDefault,
    })
    if (res?.ok) {
      setSaveModalOpen(false)
      setViewName('')
      setIsShared(false)
      setIsDefault(false)
    } else if (res?.error) {
      setSaveError(res.error)
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl crm-card border crm-border">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-sub mr-1">
            Views
          </span>
          <button
            type="button"
            onClick={() => onSelectView?.(null)}
            className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
              !activeViewId ? 'btn-primary' : 'btn-secondary'
            }`}
          >
            All Records
          </button>
          {personalViews.map((v) => {
            const isActive = Number(activeViewId) === Number(v.id)
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => onSelectView?.(v)}
                className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors flex items-center gap-1 ${
                  isActive ? 'btn-primary' : 'btn-secondary'
                }`}
              >
                <span>{v.name}</span>
                {v.is_default ? (
                  <span className="text-[10px] opacity-80">(Default)</span>
                ) : null}
              </button>
            )
          })}
          {sharedViews.map((v) => {
            const isActive = Number(activeViewId) === Number(v.id)
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => onSelectView?.(v)}
                data-tooltip={`Shared by ${v.created_by_name || 'teammate'}`}
                className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors flex items-center gap-1 ${
                  isActive ? 'btn-primary' : 'btn-secondary'
                }`}
              >
                <span>{v.name}</span>
                <span className="text-[10px] opacity-75">Shared</span>
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {activeView && isDirty ? (
            <span className="badge badge-warn text-[10px]" data-testid="saved-view-modified-badge">
              Modified
            </span>
          ) : null}

          {availableColumns.length > 0 ? (
            <Button
              type="button"
              variant="secondary"
              onClick={() => setColumnModalOpen(true)}
              className="px-2.5 py-1 text-xs"
            >
              Columns
            </Button>
          ) : null}

          {activeView && activeView.can_edit ? (
            <>
              {renaming ? (
                <form onSubmit={handleInlineRenameSubmit} className="flex items-center gap-1">
                  <input
                    type="text"
                    value={renameDraft}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    maxLength={120}
                    aria-label="Rename saved view"
                    className="crm-input px-2 py-1 text-xs w-36"
                    autoFocus
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={savingView || !renameDraft.trim()}
                    className="px-2 py-1 text-xs"
                  >
                    Save
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setRenaming(false)
                      setRenameDraft('')
                    }}
                    className="px-2 py-1 text-xs"
                  >
                    Cancel
                  </Button>
                </form>
              ) : (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={savingView}
                  onClick={() => {
                    setRenameDraft(activeView.name || '')
                    setRenaming(true)
                  }}
                  className="px-2.5 py-1 text-xs"
                >
                  Rename
                </Button>
              )}
              <Button
                type="button"
                variant="secondary"
                disabled={savingView}
                onClick={() =>
                  onUpdateCurrentView?.({
                    filters: currentFilters,
                    search: currentSearch,
                    sortBy: currentSortBy,
                    sortDir: currentSortDir,
                  })
                }
                className="px-2.5 py-1 text-xs"
              >
                {savingView ? 'Saving...' : 'Update View'}
              </Button>
              {activeView.is_owner && !activeView.is_default ? (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={savingView}
                  onClick={() => onSetDefaultView?.(activeView.id)}
                  className="px-2.5 py-1 text-xs"
                >
                  Set Default
                </Button>
              ) : null}
              <Button
                type="button"
                variant="secondary"
                disabled={savingView}
                onClick={() => onDeleteView?.(activeView.id)}
                className="px-2.5 py-1 text-xs text-rose-600"
              >
                Delete View
              </Button>
            </>
          ) : null}

          {activeView ? (
            <Button
              type="button"
              variant={!activeView.can_edit && isDirty ? 'primary' : 'secondary'}
              onClick={() => {
                setSaveError('')
                setSaveModalTitle('Save View as Copy')
                setViewName(`${activeView.name} (Copy)`)
                setIsShared(false)
                setIsDefault(false)
                setSaveModalOpen(true)
              }}
              className="px-2.5 py-1 text-xs"
            >
              Save as Copy
            </Button>
          ) : null}

          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setSaveError('')
              setSaveModalTitle('Save List View')
              setViewName('')
              setIsShared(false)
              setIsDefault(false)
              setSaveModalOpen(true)
            }}
            className="px-2.5 py-1 text-xs"
          >
            Save View
          </Button>
        </div>
      </div>

      <FeedbackNotice tone="danger" message={viewsError} />

      {columnModalOpen ? (
        <ColumnPickerModal
          open={columnModalOpen}
          onClose={() => setColumnModalOpen(false)}
          availableColumns={availableColumns}
          visibleColumnKeys={visibleColumnKeys}
          defaultColumnKeys={defaultColumnKeys}
          fieldRights={fieldRights}
          onApply={(nextKeys) => onColumnsChange?.(nextKeys)}
        />
      ) : null}

      <Modal
        open={saveModalOpen}
        onClose={() => setSaveModalOpen(false)}
        title={saveModalTitle}
        subtitle="Save the current columns, filters, and sort order so you can reopen it later."
        maxWidthClass="max-w-md"
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setSaveModalOpen(false)}
              className="px-3 py-1.5 text-xs"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="save-list-view-form"
              variant="primary"
              disabled={savingView}
              className="px-3 py-1.5 text-xs"
            >
              {savingView ? 'Saving...' : 'Save View'}
            </Button>
          </>
        }
      >
        <form id="save-list-view-form" onSubmit={handleSaveSubmit} className="space-y-3">
          <FeedbackNotice tone="danger" message={saveError} />
          <div>
            <label
              htmlFor="savedViewNameInput"
              className="block text-xs font-medium text-main mb-1"
            >
              View name
            </label>
            <input
              id="savedViewNameInput"
              type="text"
              value={viewName}
              onChange={(e) => setViewName(e.target.value)}
              placeholder="e.g. Open Proposals"
              maxLength={120}
              className="crm-input w-full px-3 py-1.5 text-xs"
              autoFocus
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-main cursor-pointer">
            <Checkbox
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
            />
            <span>Make this my default view for this list</span>
          </label>
          <label className="flex items-center gap-2 text-xs text-main cursor-pointer">
            <Checkbox
              checked={isShared}
              onChange={(e) => setIsShared(e.target.checked)}
            />
            <span>Share read-only with workspace teammates</span>
          </label>
        </form>
      </Modal>
    </div>
  )
}
