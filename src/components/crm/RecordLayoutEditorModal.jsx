import { useState } from 'react'
import { Button } from '../Button.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { ArrowDownIcon, ArrowUpIcon } from '../Icons.jsx'
import { Modal } from '../Modal.jsx'
import { Select } from '../Select.jsx'

export function RecordLayoutEditorModal({
  open,
  onClose,
  objectLabel = 'Record',
  initialSections = [],
  isCustomized = false,
  saving = false,
  onSave,
  onReset,
}) {
  const [sections, setSections] = useState(() =>
    initialSections.map((sec) => ({
      id: sec.id,
      title: sec.title,
      fields: (sec.fields || []).map((f) => ({ ...f })),
    })),
  )
  const [error, setError] = useState('')

  function handleAddSection() {
    const idx = sections.length + 1
    setSections((prev) => [
      ...prev,
      {
        id: `section_${Date.now()}_${idx}`,
        title: `Section ${idx}`,
        fields: [],
      },
    ])
  }

  function handleRenameSection(secIdx, title) {
    setSections((prev) =>
      prev.map((sec, i) => (i === secIdx ? { ...sec, title } : sec)),
    )
  }

  function handleMoveSection(fromIdx, toIdx) {
    if (toIdx < 0 || toIdx >= sections.length) return
    const next = [...sections]
    const [moved] = next.splice(fromIdx, 1)
    next.splice(toIdx, 0, moved)
    setSections(next)
  }

  function handleRemoveSection(secIdx) {
    if (sections.length <= 1) {
      setError('Keep at least one section.')
      return
    }
    const target = sections[secIdx]
    const remaining = sections.filter((_, i) => i !== secIdx)
    if (target.fields.length > 0) {
      remaining[0] = {
        ...remaining[0],
        fields: [...remaining[0].fields, ...target.fields],
      }
    }
    setError('')
    setSections(remaining)
  }

  function handleMoveField(secIdx, fieldIdx, delta) {
    const sec = sections[secIdx]
    const nextIdx = fieldIdx + delta
    if (!sec || nextIdx < 0 || nextIdx >= sec.fields.length) return
    const nextFields = [...sec.fields]
    const [moved] = nextFields.splice(fieldIdx, 1)
    nextFields.splice(nextIdx, 0, moved)
    setSections((prev) =>
      prev.map((s, i) => (i === secIdx ? { ...s, fields: nextFields } : s)),
    )
  }

  function handleMoveFieldToSection(fromSecIdx, fieldIdx, targetSecId) {
    const targetSecIdx = sections.findIndex((s) => s.id === targetSecId)
    if (targetSecIdx === -1 || targetSecIdx === fromSecIdx) return
    const fieldObj = sections[fromSecIdx].fields[fieldIdx]
    if (!fieldObj) return
    setSections((prev) =>
      prev.map((sec, idx) => {
        if (idx === fromSecIdx) {
          return { ...sec, fields: sec.fields.filter((_, fi) => fi !== fieldIdx) }
        }
        if (idx === targetSecIdx) {
          return { ...sec, fields: [...sec.fields, fieldObj] }
        }
        return sec
      }),
    )
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!sections.length) {
      setError('Add at least one section.')
      return
    }
    for (const sec of sections) {
      if (!sec.title.trim()) {
        setError('Every section must have a title.')
        return
      }
    }
    setError('')
    const payload = sections.map((sec) => ({
      id: sec.id,
      title: sec.title.trim(),
      fields: sec.fields.map((f) => f.key),
    }))
    const res = await onSave?.(payload)
    if (res?.ok) {
      onClose?.()
    } else if (res?.error) {
      setError(res.error)
    }
  }

  async function handleResetClick() {
    setError('')
    const res = await onReset?.()
    if (res?.ok) {
      onClose?.()
    } else if (res?.error) {
      setError(res.error)
    }
  }

  const sectionOptions = sections.map((s) => ({
    value: s.id,
    label: s.title || s.id,
  }))

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Edit ${objectLabel} Page Layout`}
      subtitle="Add, rename, and reorder sections, or move and reorder fields across sections."
      maxWidthClass="max-w-2xl"
      footer={
        <div className="flex items-center justify-between w-full gap-2">
          <div>
            {isCustomized ? (
              <Button
                type="button"
                variant="secondary"
                disabled={saving}
                onClick={handleResetClick}
                className="px-3 py-1.5 text-xs"
              >
                Reset to Default
              </Button>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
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
              form="record-layout-editor-form"
              variant="primary"
              disabled={saving}
              className="px-3 py-1.5 text-xs"
            >
              {saving ? 'Saving...' : 'Save Layout'}
            </Button>
          </div>
        </div>
      }
    >
      <form id="record-layout-editor-form" onSubmit={handleSubmit} className="space-y-4">
        <FeedbackNotice tone="danger" message={error} />

        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-sub">{sections.length} section(s)</span>
          <Button
            type="button"
            variant="secondary"
            onClick={handleAddSection}
            className="px-2.5 py-1 text-xs"
          >
            Add Section
          </Button>
        </div>

        <div className="space-y-3 max-h-[26rem] overflow-y-auto pr-1">
          {sections.map((sec, secIdx) => (
            <div key={sec.id} className="rounded-xl crm-subtle border crm-border p-3 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={sec.title}
                  maxLength={80}
                  onChange={(e) => handleRenameSection(secIdx, e.target.value)}
                  className="crm-input flex-1 min-w-[10rem] px-2.5 py-1 text-xs font-semibold"
                  aria-label={`Section ${secIdx + 1} title`}
                />
                <button
                  type="button"
                  disabled={secIdx === 0}
                  onClick={() => handleMoveSection(secIdx, secIdx - 1)}
                  aria-label="Move section up"
                  className="btn-secondary px-2 py-1 text-[11px] disabled:opacity-40 inline-flex items-center justify-center"
                >
                  <ArrowUpIcon />
                </button>
                <button
                  type="button"
                  disabled={secIdx >= sections.length - 1}
                  onClick={() => handleMoveSection(secIdx, secIdx + 1)}
                  aria-label="Move section down"
                  className="btn-secondary px-2 py-1 text-[11px] disabled:opacity-40 inline-flex items-center justify-center"
                >
                  <ArrowDownIcon />
                </button>
                <button
                  type="button"
                  onClick={() => handleRemoveSection(secIdx)}
                  className="btn-secondary px-2 py-1 text-[11px] text-rose-600"
                >
                  Remove
                </button>
              </div>

              {sec.fields.length === 0 ? (
                <p className="text-[11px] text-sub italic px-1">
                  No fields in this section. Move a field here from another section.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {sec.fields.map((field, fIdx) => (
                    <div
                      key={field.key}
                      className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg crm-card border crm-border text-xs"
                    >
                      <span className="font-medium text-main">{field.label}</span>
                      <div className="flex items-center gap-1.5">
                        {sections.length > 1 ? (
                          <div className="w-36">
                            <Select
                              id={`move-field-${field.key}`}
                              ariaLabel={`Move ${field.label} to section`}
                              value={sec.id}
                              onChange={(targetId) =>
                                handleMoveFieldToSection(secIdx, fIdx, targetId)
                              }
                              options={sectionOptions}
                            />
                          </div>
                        ) : null}
                        <button
                          type="button"
                          disabled={fIdx === 0}
                          onClick={() => handleMoveField(secIdx, fIdx, -1)}
                          aria-label={`Move ${field.label} up`}
                          className="btn-secondary px-2 py-0.5 text-[11px] disabled:opacity-40 inline-flex items-center justify-center"
                        >
                          <ArrowUpIcon />
                        </button>
                        <button
                          type="button"
                          disabled={fIdx >= sec.fields.length - 1}
                          onClick={() => handleMoveField(secIdx, fIdx, 1)}
                          aria-label={`Move ${field.label} down`}
                          className="btn-secondary px-2 py-0.5 text-[11px] disabled:opacity-40 inline-flex items-center justify-center"
                        >
                          <ArrowDownIcon />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </form>
    </Modal>
  )
}
