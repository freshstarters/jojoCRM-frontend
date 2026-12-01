import { useMemo, useState } from 'react'
import { isFieldHidden } from '../../service/crmService.js'
import { Button } from '../Button.jsx'
import { Checkbox } from '../Checkbox.jsx'
import { ArrowDownIcon, ArrowUpIcon } from '../Icons.jsx'
import { Modal } from '../Modal.jsx'

export function ColumnPickerModal({
  open,
  onClose,
  availableColumns = [],
  visibleColumnKeys = [],
  defaultColumnKeys = [],
  fieldRights = {},
  onApply,
}) {
  const permittedColumns = useMemo(
    () =>
      availableColumns.filter(
        (col) => !col.fieldRightKey || !isFieldHidden(fieldRights, col.fieldRightKey),
      ),
    [availableColumns, fieldRights],
  )

  const permittedByKey = useMemo(() => {
    const map = new Map()
    for (const col of permittedColumns) {
      map.set(col.key, col)
    }
    return map
  }, [permittedColumns])

  const [draftKeys, setDraftKeys] = useState(() =>
    visibleColumnKeys.filter((k) => permittedByKey.has(k)),
  )

  const orderedColumns = useMemo(() => {
    const selectedSet = new Set(draftKeys)
    const selectedCols = draftKeys
      .map((k) => permittedByKey.get(k))
      .filter(Boolean)
    const remainingCols = permittedColumns.filter((c) => !selectedSet.has(c.key))
    return [...selectedCols, ...remainingCols]
  }, [draftKeys, permittedByKey, permittedColumns])

  function handleToggle(key) {
    setDraftKeys((prev) => {
      if (prev.includes(key)) {
        if (prev.length <= 1) return prev
        return prev.filter((k) => k !== key)
      }
      return [...prev, key]
    })
  }

  function handleMove(key, direction) {
    setDraftKeys((prev) => {
      const idx = prev.indexOf(key)
      if (idx === -1) return prev
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1
      if (targetIdx < 0 || targetIdx >= prev.length) return prev
      const next = [...prev]
      const [item] = next.splice(idx, 1)
      next.splice(targetIdx, 0, item)
      return next
    })
  }

  function handleResetDefault() {
    const base =
      defaultColumnKeys.length > 0
        ? defaultColumnKeys.filter((k) => permittedByKey.has(k))
        : permittedColumns.map((c) => c.key)
    setDraftKeys(base.length > 0 ? base : permittedColumns.map((c) => c.key))
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Customize Columns"
      subtitle="Choose which columns appear in this list and reorder them."
      maxWidthClass="max-w-md"
      footer={
        <>
          <Button
            type="button"
            variant="secondary"
            onClick={handleResetDefault}
            className="px-3 py-1.5 text-xs mr-auto"
          >
            Reset defaults
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            className="px-3 py-1.5 text-xs"
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={() => {
              onApply?.(draftKeys)
              onClose?.()
            }}
            className="px-3 py-1.5 text-xs"
          >
            Apply columns
          </Button>
        </>
      }
    >
      <div className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
        {orderedColumns.map((col) => {
          const idx = draftKeys.indexOf(col.key)
          const isChecked = idx !== -1
          return (
            <div
              key={col.key}
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg crm-subtle border crm-border"
            >
              <label className="flex items-center gap-2.5 text-xs text-main cursor-pointer min-w-0 flex-1">
                <Checkbox
                  checked={isChecked}
                  disabled={isChecked && draftKeys.length <= 1}
                  onChange={() => handleToggle(col.key)}
                />
                <span className="truncate font-medium">{col.label}</span>
              </label>
              {isChecked ? (
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={idx === 0}
                    onClick={() => handleMove(col.key, 'up')}
                    aria-label={`Move ${col.label} up`}
                    className="px-1.5 py-0.5 text-[11px] inline-flex items-center justify-center"
                  >
                    <ArrowUpIcon />
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={idx === draftKeys.length - 1}
                    onClick={() => handleMove(col.key, 'down')}
                    aria-label={`Move ${col.label} down`}
                    className="px-1.5 py-0.5 text-[11px] inline-flex items-center justify-center"
                  >
                    <ArrowDownIcon />
                  </Button>
                </div>
              ) : null}
            </div>
          )
        })}
      </div>
    </Modal>
  )
}
