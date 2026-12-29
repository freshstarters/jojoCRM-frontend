import { useMemo, useState } from 'react'
import {
  WORKSPACE_UNPAID_TOOLTIP,
  isFieldHidden,
  isWorkspaceReadOnly,
} from '../../service/crmService.js'
import { Button } from '../Button.jsx'
import { Card } from '../Card.jsx'
import { Checkbox } from '../Checkbox.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { ClearFilterIcon } from '../Icons.jsx'
import { TableSkeleton } from '../LoadingSkeleton.jsx'
import {
  canUserExport,
  canUserImport,
  exportCsvRecords,
  getExportDisabledTooltip,
  getImportDisabledTooltip,
} from '../../service/csvService.js'
import { CsvImportModal } from './CsvImportModal.jsx'
import { PaginationBar } from './PaginationBar.jsx'
import { TagFilterDropdown } from './TagFilterDropdown.jsx'

export function SelectRowCell({ checked, onChange, ariaLabel = 'Select row' }) {
  return (
    <td
      className="py-3 pl-4 pr-2 w-8 align-middle"
      onClick={(e) => e.stopPropagation()}
    >
      <Checkbox
        checked={Boolean(checked)}
        onChange={onChange}
        aria-label={ariaLabel}
      />
    </td>
  )
}

export function CrmListPage({
  id,
  title,
  titleIcon = null,
  subtitle,
  roleName = 'Staff',
  canRead = true,
  canCreate = false,
  createLabel = 'New Record',
  onCreateClick,
  headerActions = null,
  stats = [],
  statsAddon = null,
  extraContent = null,
  savedViewBar = null,
  bulkActionBar = null,
  toolbarCaption = '',
  searchValue = '',
  onSearchChange,
  searchPlaceholder = 'Search records...',
  filters = null,
  hasActiveFilters = false,
  onClearFilters = null,
  tagFilterWorkspaceSlug = '',
  selectedTagIds = [],
  onTagFilterChange = null,
  loading = false,
  error = '',
  records = [],
  emptyMessage = 'No records yet.',
  columns = [],
  visibleColumnKeys = null,
  fieldRights = {},
  sortBy = '',
  sortDir = 'desc',
  onSortChange = null,
  selectable = false,
  selectedIds = [],
  onSelectAllOnPage = null,
  renderRow,
  page = 1,
  totalPages = 1,
  totalCount = 0,
  hasPrevious = false,
  hasNext = false,
  onPageChange,
  itemLabel = 'record',
  pluralLabel = 'records',
  hideTable = false,
  keepToolbarWhenTableHidden = false,
  hidePaginationWhenTableHidden = false,
  customTableContent = null,
  csvConfig = null,
}) {
  const [importModalOpen, setImportModalOpen] = useState(false)
  const [exportingCsv, setExportingCsv] = useState(false)
  const [csvError, setCsvError] = useState('')

  const csvWorkspaceSlug = csvConfig?.workspaceSlug || ''
  const csvObjectKey = csvConfig?.objectKey || ''
  const csvEnabled = Boolean(csvWorkspaceSlug && csvObjectKey)
  const workspaceReadOnly = isWorkspaceReadOnly(csvConfig?.permissions)
  const canImportCsv =
    csvEnabled &&
    csvConfig?.allowImport !== false &&
    canUserImport(csvConfig?.permissions, csvObjectKey)
  const canExportCsv =
    csvEnabled &&
    csvConfig?.allowExport !== false &&
    canUserExport(csvConfig?.permissions, csvObjectKey)
  const importTooltip =
    csvEnabled && csvConfig?.allowImport !== false && !canImportCsv
      ? getImportDisabledTooltip(csvConfig?.permissions, csvObjectKey, roleName)
      : undefined
  const exportTooltip =
    csvEnabled && csvConfig?.allowExport !== false && !canExportCsv
      ? getExportDisabledTooltip(csvConfig?.permissions, csvObjectKey, roleName)
      : undefined

  async function handleExportCsv() {
    if (!canExportCsv || exportingCsv) return
    setExportingCsv(true)
    setCsvError('')
    try {
      const result = await exportCsvRecords(csvWorkspaceSlug, csvObjectKey)
      if (result.status === 401) {
        csvConfig?.onSessionExpired?.()
        return
      }
      if (!result.ok) {
        setCsvError(result.error || 'Unable to export CSV.')
      }
    } catch {
      setCsvError('Network error while exporting CSV.')
    } finally {
      setExportingCsv(false)
    }
  }
  const effectiveColumns = useMemo(() => {
    const permitted = columns.filter(
      (col) => !col.fieldRightKey || !isFieldHidden(fieldRights, col.fieldRightKey),
    )
    if (!Array.isArray(visibleColumnKeys) || visibleColumnKeys.length === 0) {
      return permitted
    }
    const byKey = new Map(permitted.map((c) => [c.key, c]))
    const ordered = visibleColumnKeys.map((k) => byKey.get(k)).filter(Boolean)
    return ordered.length > 0 ? ordered : permitted
  }, [columns, visibleColumnKeys, fieldRights])

  const selectedSet = useMemo(() => new Set(selectedIds || []), [selectedIds])
  const allPageSelected =
    selectable &&
    records.length > 0 &&
    records.every((rec) => selectedSet.has(rec.id))

  const toolbarBar = (
    <div className="px-4 py-3 border-b crm-border flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2">
      <span className="text-xs text-sub min-w-0">{toolbarCaption}</span>
      <div className="flex flex-wrap items-center gap-2">
        {onSearchChange ? (
          <input
            type="search"
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="crm-input px-3 py-1.5 text-xs w-44"
          />
        ) : null}
        {filters}
        {tagFilterWorkspaceSlug && onTagFilterChange ? (
          <TagFilterDropdown
            workspaceSlug={tagFilterWorkspaceSlug}
            selectedTagIds={selectedTagIds}
            onChange={onTagFilterChange}
          />
        ) : null}
        {(hasActiveFilters || Boolean(searchValue) || selectedTagIds.length > 0) &&
        onClearFilters ? (
          <Button
            type="button"
            variant="secondary"
            onClick={onClearFilters}
            className="px-2.5 py-1.5 text-xs inline-flex items-center gap-1.5 shrink-0"
          >
            <ClearFilterIcon />
            <span>Clear filters</span>
          </Button>
        ) : null}
        <span className="text-xs font-semibold text-main num-tabular shrink-0">
          {totalCount} {totalCount === 1 ? itemLabel : pluralLabel}
        </span>
      </div>
    </div>
  )

  const paginationBar = (
    <PaginationBar
      page={page}
      totalPages={totalPages}
      totalCount={totalCount}
      hasPrevious={hasPrevious}
      hasNext={hasNext}
      loading={loading}
      onPageChange={onPageChange}
      itemLabel={itemLabel}
      pluralLabel={pluralLabel}
    />
  )

  return (
    <section id={id} className="space-y-5 w-full">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-4 border-b crm-border">
        <div>
          <h1 className="text-xl font-semibold text-main tracking-tight flex items-center gap-2">
            {titleIcon ? <span className="shrink-0 text-sub flex items-center">{titleIcon}</span> : null}
            <span>{title}</span>
          </h1>
          <p className="text-xs text-sub mt-0.5">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {headerActions}
          {canRead && csvEnabled && csvConfig?.allowImport !== false ? (
            <Button
              type="button"
              variant="secondary"
              disabled={!canImportCsv}
              data-tooltip={importTooltip}
              onClick={() => {
                setCsvError('')
                setImportModalOpen(true)
              }}
              className="px-3 py-1.5 text-xs"
            >
              Import CSV
            </Button>
          ) : null}
          {canRead && csvEnabled && csvConfig?.allowExport !== false ? (
            <Button
              type="button"
              variant="secondary"
              disabled={!canExportCsv || exportingCsv}
              data-tooltip={exportTooltip}
              onClick={handleExportCsv}
              className="px-3 py-1.5 text-xs"
            >
              {exportingCsv ? 'Exporting...' : 'Export CSV'}
            </Button>
          ) : null}
          {canRead && onCreateClick ? (
            <Button
              type="button"
              variant="primary"
              disabled={!canCreate}
              data-tooltip={
                canCreate
                  ? undefined
                  : workspaceReadOnly
                    ? WORKSPACE_UNPAID_TOOLTIP
                    : `Your ${roleName} role does not have create permission`
              }
              onClick={onCreateClick}
              className="px-3 py-1.5 text-xs flex items-center space-x-1.5"
            >
              <svg
                className="w-3.5 h-3.5 shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                aria-hidden="true"
              >
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              <span>{createLabel}</span>
            </Button>
          ) : null}
        </div>
      </div>

      {!canRead ? (
        <Card className="p-6 space-y-2">
          <span className="badge badge-warn">Access restricted</span>
          <h2 className="text-sm font-semibold text-main">
            Read access is disabled for {roleName}
          </h2>
          <p className="text-xs text-sub">
            Your current role ({roleName}) does not have read permission for {title}. Contact a workspace administrator or update role permissions under Settings / Roles.
          </p>
        </Card>
      ) : (
        <>
          {(stats.length > 0 || statsAddon) ? (
            <div className="flex flex-wrap items-stretch gap-4">
              {stats.map((stat) => (
                <Card
                  key={stat.label}
                  className="p-4 w-max max-w-xs min-w-[11rem] min-h-[6.75rem]"
                >
                  <span className="text-xs font-medium text-sub">{stat.label}</span>
                  <div className="mt-1 text-xl font-bold text-main num-tabular">
                    {stat.value}
                  </div>
                  {stat.caption ? (
                    <span className="text-[11px] text-sub">{stat.caption}</span>
                  ) : null}
                </Card>
              ))}
              {statsAddon}
            </div>
          ) : null}

          {extraContent}

          {savedViewBar}

          {bulkActionBar}

          <FeedbackNotice tone="danger" message={error || csvError} />

          {hideTable && keepToolbarWhenTableHidden ? (
            <Card className="overflow-hidden">
              {toolbarBar}
            </Card>
          ) : null}

          {customTableContent}

          {hideTable &&
          keepToolbarWhenTableHidden &&
          !hidePaginationWhenTableHidden &&
          totalCount > 0 ? (
            <Card className="overflow-hidden">
              {paginationBar}
            </Card>
          ) : null}

          {!hideTable ? (
            <Card className="overflow-hidden">
              {toolbarBar}

              {loading && records.length === 0 ? (
                <TableSkeleton rows={6} label={`Loading ${pluralLabel}`} />
              ) : records.length === 0 && totalCount > 0 && page > totalPages ? (
                <div className="p-5 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-sub">
                    No {pluralLabel} on page {page}.
                  </span>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => onPageChange?.(1)}
                    className="px-3 py-1 text-xs"
                  >
                    Back to page 1
                  </Button>
                </div>
              ) : records.length === 0 ? (
                <div className="p-5">
                  <div className="crm-subtle px-3.5 py-3 text-xs text-sub">
                    {emptyMessage}
                  </div>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b crm-border text-[11px] font-semibold uppercase text-sub crm-subtle">
                        {selectable ? (
                          <th className="py-3 pl-4 pr-2 w-8">
                            <Checkbox
                              checked={allPageSelected}
                              onChange={() => onSelectAllOnPage?.(records)}
                              aria-label="Select all rows on page"
                            />
                          </th>
                        ) : null}
                        {effectiveColumns.map((col) => {
                          const canSort = Boolean(onSortChange && col.sortKey)
                          const isSorted = canSort && sortBy === col.sortKey
                          return (
                            <th
                              key={col.key}
                              className={`py-3 px-4 font-medium ${col.align === 'right' ? 'text-right' : ''}`.trim()}
                            >
                              {canSort ? (
                                <button
                                  type="button"
                                  onClick={() => onSortChange(col.sortKey)}
                                  className={`inline-flex items-center gap-1 hover:text-main transition-colors ${
                                    col.align === 'right' ? 'flex-row-reverse' : ''
                                  }`.trim()}
                                >
                                  <span>{col.label}</span>
                                  {isSorted ? (
                                    <svg
                                      className="w-3 h-3 shrink-0"
                                      viewBox="0 0 24 24"
                                      fill="none"
                                      stroke="currentColor"
                                      strokeWidth="2.2"
                                      aria-hidden="true"
                                    >
                                      {sortDir === 'asc' ? (
                                        <polyline points="18 15 12 9 6 15" />
                                      ) : (
                                        <polyline points="6 9 12 15 18 9" />
                                      )}
                                    </svg>
                                  ) : null}
                                </button>
                              ) : (
                                col.label
                              )}
                            </th>
                          )
                        })}
                      </tr>
                    </thead>
                    <tbody className="divide-y crm-border text-xs">
                      {records.map((rec) => renderRow(rec, effectiveColumns))}
                    </tbody>
                  </table>
                </div>
              )}

              {paginationBar}
            </Card>
          ) : null}
        </>
      )}

      {csvEnabled ? (
        <CsvImportModal
          open={importModalOpen}
          onClose={() => setImportModalOpen(false)}
          workspaceSlug={csvWorkspaceSlug}
          objectKey={csvObjectKey}
          objectLabel={csvConfig?.objectLabel || title}
          onImportComplete={(data) => {
            csvConfig?.onImported?.(data)
          }}
          onSessionExpired={csvConfig?.onSessionExpired}
        />
      ) : null}
    </section>
  )
}
