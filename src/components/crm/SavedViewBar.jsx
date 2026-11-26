import { useState } from 'react'
import { Button } from '../Button.jsx'
import { Checkbox } from '../Checkbox.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { Modal } from '../Modal.jsx'
import { ColumnPickerModal } from './ColumnPickerModal.jsx'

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
  const [viewName, setViewName] = useState('')
  const [isShared, setIsShared] = useState(false)
  const [isDefault, setIsDefault] = useState(false)
  const [saveError, setSaveError] = useState('')

  const personalViews = views.filter((v) => v.is_owner)
  const sharedViews = views.filter((v) => !v.is_owner && v.is_shared)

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

          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setSaveError('')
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
        title="Save List View"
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
