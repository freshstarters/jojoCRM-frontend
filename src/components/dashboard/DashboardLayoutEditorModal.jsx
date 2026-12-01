import { useRef, useState } from 'react'
import { Button } from '../Button.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { ArrowDownIcon, ArrowUpIcon } from '../Icons.jsx'
import { Modal } from '../Modal.jsx'
import { Select } from '../Select.jsx'

const SPAN_OPTIONS = [
  { value: 'sm', label: 'Quarter (1/4)' },
  { value: 'md', label: 'Half (1/2)' },
  { value: 'lg', label: 'Full (12 cols)' },
]

export function DashboardLayoutEditorModal({
  open,
  onClose,
  initialWidgets = [],
  widgetCatalog = [],
  saving = false,
  onSaveWorkspaceDefault,
}) {
  const [widgets, setWidgets] = useState(() => initialWidgets.map((w) => ({ ...w })))
  const [error, setError] = useState('')
  const nextWidgetSeqRef = useRef(1)

  function handleMove(fromIdx, toIdx) {
    if (toIdx < 0 || toIdx >= widgets.length) return
    const next = [...widgets]
    const [moved] = next.splice(fromIdx, 1)
    next.splice(toIdx, 0, moved)
    setWidgets(next)
  }

  function handleRemove(idx) {
    if (widgets.length <= 1) {
      setError('Keep at least one widget on the workspace default dashboard.')
      return
    }
    setError('')
    setWidgets((prev) => prev.filter((_, i) => i !== idx))
  }

  function handleAddPreset(entry) {
    setError('')
    const seq = nextWidgetSeqRef.current
    nextWidgetSeqRef.current += 1
    const uniqueId = `w_${entry.preset}_${seq}`
    setWidgets((prev) => [
      ...prev,
      {
        id: uniqueId,
        type: entry.type,
        preset: entry.preset,
        title: entry.title,
        span: entry.default_span || 'md',
      },
    ])
  }

  function handleUpdateField(idx, field, val) {
    setWidgets((prev) =>
      prev.map((w, i) => (i === idx ? { ...w, [field]: val } : w)),
    )
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!widgets.length) {
      setError('Add at least one widget.')
      return
    }
    setError('')
    const res = await onSaveWorkspaceDefault?.(widgets)
    if (res?.ok) {
      onClose?.()
    } else if (res?.error) {
      setError(res.error)
    }
  }

  const activePresets = new Set(widgets.map((w) => w.preset))

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit Workspace Default Dashboard"
      subtitle="Add, remove, resize, and reorder widgets for your workspace default layout."
      maxWidthClass="max-w-3xl"
      footer={
        <>
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            className="px-3 py-1.5 text-xs"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="dashboard-default-layout-form"
            variant="primary"
            disabled={saving}
            className="px-3 py-1.5 text-xs"
          >
            {saving ? 'Saving...' : 'Save Workspace Default'}
          </Button>
        </>
      }
    >
      <form id="dashboard-default-layout-form" onSubmit={handleSubmit} className="space-y-4">
        <FeedbackNotice tone="danger" message={error} />

        <div className="space-y-2">
          <div className="text-xs font-semibold text-main">Active Widgets ({widgets.length})</div>
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {widgets.map((w, idx) => (
              <div
                key={w.id}
                className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl crm-subtle border crm-border"
              >
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMove(idx, idx - 1)}
                    aria-label={`Move ${w.title} up`}
                    data-tooltip="Move up"
                    className="btn-secondary p-1 disabled:opacity-40 inline-flex items-center justify-center"
                  >
                    <ArrowUpIcon className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx >= widgets.length - 1}
                    onClick={() => handleMove(idx, idx + 1)}
                    aria-label={`Move ${w.title} down`}
                    data-tooltip="Move down"
                    className="btn-secondary p-1 disabled:opacity-40 inline-flex items-center justify-center"
                  >
                    <ArrowDownIcon className="w-3.5 h-3.5" />
                  </button>
                </div>

                <input
                  type="text"
                  value={w.title}
                  maxLength={80}
                  onChange={(e) => handleUpdateField(idx, 'title', e.target.value)}
                  className="crm-input flex-1 min-w-[10rem] px-2.5 py-1 text-xs"
                  aria-label={`Widget ${idx + 1} title`}
                />

                <div className="w-36 shrink-0">
                  <Select
                    id={`widget-span-${w.id}`}
                    ariaLabel={`Widget ${w.title} width`}
                    value={w.span}
                    onChange={(val) => handleUpdateField(idx, 'span', val)}
                    options={SPAN_OPTIONS}
                  />
                </div>

                <span className="badge badge-neutral text-[10px] shrink-0">{w.type}</span>

                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => handleRemove(idx)}
                  className="px-2 py-1 text-[11px] text-rose-600 shrink-0"
                >
                  Remove
                </Button>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2 border-t crm-border pt-3">
          <div className="text-xs font-semibold text-main">Add Widget Preset</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
            {widgetCatalog.map((entry) => (
              <div
                key={entry.preset}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl crm-subtle border crm-border"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-main truncate">
                    {entry.title}
                    {activePresets.has(entry.preset) ? (
                      <span className="ml-1.5 text-[10px] text-sub">(Added)</span>
                    ) : null}
                  </div>
                  <div className="text-[11px] text-sub truncate">{entry.description}</div>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => handleAddPreset(entry)}
                  className="px-2.5 py-1 text-xs shrink-0"
                >
                  Add
                </Button>
              </div>
            ))}
          </div>
        </div>
      </form>
    </Modal>
  )
}
