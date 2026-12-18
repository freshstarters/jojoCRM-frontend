import { useState } from 'react'
import { Button } from '../Button.jsx'
import { Checkbox } from '../Checkbox.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { CustomTableIcon } from '../Icons.jsx'
import { Modal } from '../Modal.jsx'
import { Select } from '../Select.jsx'
import { CUSTOM_TABLE_ICON_OPTIONS } from '../../utils/catalog.js'

const DEFAULT_ACCESS_OPTIONS = [
  { value: 'crud', label: 'Create, read & update (default)' },
  { value: 'read_only', label: 'Read-only for non-Owners' },
  { value: 'none', label: 'No access until granted in Roles' },
]

export function CustomTableModal({
  open,
  mode = 'create',
  table = null,
  canDelete = false,
  saving = false,
  deleting = false,
  error = '',
  onClose,
  onSubmit,
  onDelete,
}) {
  const isEdit = mode === 'edit' && Boolean(table)
  const [name, setName] = useState('')
  const [pluralName, setPluralName] = useState('')
  const [primaryFieldLabel, setPrimaryFieldLabel] = useState('Name')
  const [description, setDescription] = useState('')
  const [iconKey, setIconKey] = useState('table')
  const [showInSidebar, setShowInSidebar] = useState(false)
  const [defaultStaffAccess, setDefaultStaffAccess] = useState('crud')
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)
  const openSyncKey = open ? `${mode}:${table?.object_key || 'new'}` : ''
  const [prevOpenSyncKey, setPrevOpenSyncKey] = useState('')

  if (openSyncKey && prevOpenSyncKey !== openSyncKey) {
    setPrevOpenSyncKey(openSyncKey)
    setConfirmDeleteOpen(false)
    if (isEdit) {
      setName(table.name || '')
      setPluralName(table.plural_name || '')
      setDescription(table.description || '')
      setIconKey(table.icon_key || 'table')
      setShowInSidebar(Boolean(table.show_in_sidebar))
      setDefaultStaffAccess(table.default_staff_access || 'crud')
    } else {
      setName('')
      setPluralName('')
      setPrimaryFieldLabel('Name')
      setDescription('')
      setIconKey('table')
      setShowInSidebar(false)
      setDefaultStaffAccess('crud')
    }
  } else if (!openSyncKey && prevOpenSyncKey) {
    setPrevOpenSyncKey('')
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (isEdit) {
      onSubmit?.({
        name,
        plural_name: pluralName,
        description,
        icon_key: iconKey,
        show_in_sidebar: showInSidebar,
      })
    } else {
      onSubmit?.({
        name,
        plural_name: pluralName,
        primary_field_label: primaryFieldLabel || 'Name',
        description,
        icon_key: iconKey,
        show_in_sidebar: showInSidebar,
        default_staff_access: defaultStaffAccess,
      })
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? `Edit ${table?.name || 'Custom Table'}` : 'New Custom Table'}
      subtitle={
        isEdit
          ? 'Update table labels, description, or sidebar pinning.'
          : 'Create a workspace table with a built-in primary field and starter permissions.'
      }
      maxWidthClass="max-w-lg"
    >
      {confirmDeleteOpen ? (
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl border crm-border crm-subtle text-xs space-y-1.5">
            <div className="font-semibold text-main">Delete "{table?.name}"?</div>
            <p className="text-sub">
              This will permanently remove the table schema and{' '}
              <span className="font-semibold text-main num-tabular">
                {table?.record_count ?? 0}
              </span>{' '}
              row(s). Deletion is refused if another custom table points to this table.
            </p>
          </div>
          {error ? <FeedbackNotice tone="danger" message={error} /> : null}
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setConfirmDeleteOpen(false)}
              disabled={deleting}
            >
              Back
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={() => onDelete?.(table)}
              disabled={deleting}
            >
              {deleting ? 'Deleting...' : 'Confirm Delete Table'}
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-medium text-body mb-1" htmlFor="ctName">
                Singular name *
              </label>
              <input
                id="ctName"
                type="text"
                required
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Site Inspection"
                className="crm-input w-full px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-medium text-body mb-1" htmlFor="ctPluralName">
                Plural name
              </label>
              <input
                id="ctPluralName"
                type="text"
                maxLength={100}
                value={pluralName}
                onChange={(e) => setPluralName(e.target.value)}
                placeholder="e.g. Site Inspections"
                className="crm-input w-full px-3 py-2"
              />
            </div>
          </div>

          {!isEdit && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium text-body mb-1" htmlFor="ctPrimaryField">
                  Primary field label
                </label>
                <input
                  id="ctPrimaryField"
                  type="text"
                  maxLength={100}
                  value={primaryFieldLabel}
                  onChange={(e) => setPrimaryFieldLabel(e.target.value)}
                  placeholder="Name"
                  className="crm-input w-full px-3 py-2"
                />
                <p className="text-[11px] text-sub mt-1">
                  Built-in text label used in search, tags, and relation pickers.
                </p>
              </div>
              <div>
                <label className="block font-medium text-body mb-1">
                  Default non-Owner access
                </label>
                <Select
                  value={defaultStaffAccess}
                  onChange={setDefaultStaffAccess}
                  options={DEFAULT_ACCESS_OPTIONS}
                />
              </div>
            </div>
          )}

          <div className="text-xs">
            <label className="block font-medium text-body mb-1" htmlFor="ctDescription">
              Description
            </label>
            <input
              id="ctDescription"
              type="text"
              maxLength={255}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional description of what this table tracks"
              className="crm-input w-full px-3 py-2"
            />
          </div>

          <div className="text-xs space-y-1.5">
            <label className="block font-medium text-body">Sidebar icon</label>
            <div className="grid grid-cols-10 gap-1.5">
              {CUSTOM_TABLE_ICON_OPTIONS.map((opt) => {
                const selected = iconKey === opt.key
                return (
                  <button
                    key={opt.key}
                    type="button"
                    data-tooltip={opt.label}
                    aria-label={opt.label}
                    aria-pressed={selected}
                    onClick={() => setIconKey(opt.key)}
                    className={`h-8 rounded-lg border flex items-center justify-center transition ${
                      selected
                        ? 'brand-soft border-[var(--brand-primary)] text-brand'
                        : 'crm-border text-sub hover:text-main hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <CustomTableIcon iconKey={opt.key} className="w-4 h-4" />
                  </button>
                )
              })}
            </div>
          </div>

          <div className="pt-1">
            <Checkbox
              checked={showInSidebar}
              onChange={(e) => setShowInSidebar(e.target.checked)}
              label="Pin to sidebar navigation"
            />
          </div>

          {error ? <FeedbackNotice tone="danger" message={error} /> : null}

          <div className="flex items-center justify-between gap-2 pt-2 border-t crm-border">
            <div>
              {isEdit && canDelete ? (
                <Button
                  type="button"
                  variant="danger"
                  onClick={() => setConfirmDeleteOpen(true)}
                  disabled={saving || deleting}
                >
                  Delete Table
                </Button>
              ) : null}
            </div>
            <div className="flex items-center gap-2">
              <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={saving || !name.trim()}>
                {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Table'}
              </Button>
            </div>
          </div>
        </form>
      )}
    </Modal>
  )
}
