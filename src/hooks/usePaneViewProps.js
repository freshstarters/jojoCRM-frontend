import { useMemo } from 'react'
import { useSavedView } from './useSavedView.js'

export function usePaneViewProps({
  pane,
  workspaceSlug,
  objectKey,
  columns = [],
  defaultColumnKeys = [],
  initialViewId = null,
  onViewUrlChange,
  onSessionExpired,
  canAddToCampaign = false,
}) {
  const savedView = useSavedView({
    workspaceSlug,
    objectKey,
    canRead: Boolean(pane?.rights?.canRead),
    fieldRights: pane?.fieldRights || {},
    availableColumns: columns,
    defaultColumnKeys,
    initialViewId,
    onApplyViewState: pane?.applyViewState,
    onViewChange: onViewUrlChange,
    onSessionExpired,
  })

  const listViewProps = useMemo(
    () => ({
      columns,
      visibleColumnKeys: savedView.visibleColumnKeys,
      fieldRights: pane?.fieldRights || {},
      totalCount: Number(pane?.totalCount ?? 0),
      page: Number(pane?.page ?? 1),
      totalPages: Number(pane?.totalPages ?? 1),
      hasPrevious: Boolean(pane?.hasPrevious),
      hasNext: Boolean(pane?.hasNext),
      onPageChange: pane?.setPage,
      sortBy: pane?.sortBy || '',
      sortDir: pane?.sortDir || 'desc',
      onSortChange: pane?.toggleSort,
      selectable: Boolean(
        pane?.rights?.canUpdate || pane?.rights?.canDelete || canAddToCampaign,
      ),
      selectedIds: pane?.selectedIds || [],
      onSelectAllOnPage: pane?.selectAllOnPage,
      hasActiveFilters: Boolean(pane?.hasActiveFilters),
      onClearFilters: pane?.clearFilters,
    }),
    [
      columns,
      savedView.visibleColumnKeys,
      pane?.fieldRights,
      pane?.totalCount,
      pane?.page,
      pane?.totalPages,
      pane?.hasPrevious,
      pane?.hasNext,
      pane?.setPage,
      pane?.sortBy,
      pane?.sortDir,
      pane?.toggleSort,
      pane?.rights?.canUpdate,
      pane?.rights?.canDelete,
      canAddToCampaign,
      pane?.selectedIds,
      pane?.selectAllOnPage,
      pane?.hasActiveFilters,
      pane?.clearFilters,
    ],
  )

  const savedViewBarProps = useMemo(
    () => ({
      views: savedView.views,
      activeView: savedView.activeView,
      activeViewId: savedView.activeViewId,
      savingView: savedView.savingView,
      viewsError: savedView.viewsError,
      availableColumns: columns,
      visibleColumnKeys: savedView.visibleColumnKeys,
      defaultColumnKeys,
      fieldRights: pane?.fieldRights || {},
      currentFilters: pane?.filters || {},
      currentSearch: pane?.search || '',
      currentSortBy: pane?.sortBy || '',
      currentSortDir: pane?.sortDir || 'desc',
      onSelectView: savedView.selectView,
      onColumnsChange: savedView.setVisibleColumnKeys,
      onSaveNewView: savedView.saveNewView,
      onUpdateCurrentView: savedView.updateCurrentView,
      onDeleteView: savedView.removeView,
      onSetDefaultView: savedView.markDefaultView,
    }),
    [savedView, columns, defaultColumnKeys, pane?.fieldRights, pane?.filters, pane?.search, pane?.sortBy, pane?.sortDir],
  )

  const bulkActionBarProps = useMemo(
    () => ({
      workspaceSlug,
      objectKey,
      selectedIds: pane?.selectedIds || [],
      rights: pane?.rights || {},
      fieldRights: pane?.fieldRights || {},
      optionsData: pane?.optionsData || {},
      busy: Boolean(pane?.bulkBusy),
      error: pane?.bulkError || '',
      notice: pane?.bulkNotice || '',
      canAddToCampaign: Boolean(canAddToCampaign),
      workspaceReadOnly: Boolean(pane?.rights && !pane.rights.canUpdate && !pane.rights.canDelete && pane.permissions?.workspace_read_only),
      onClearSelection: pane?.clearSelection,
      onRunBulkAction: pane?.runBulkAction,
    }),
    [workspaceSlug, objectKey, pane, canAddToCampaign],
  )

  return {
    savedView,
    listViewProps,
    savedViewBarProps,
    bulkActionBarProps,
  }
}
