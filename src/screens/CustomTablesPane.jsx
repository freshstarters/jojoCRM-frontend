import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '../components/Button.jsx'
import { Card } from '../components/Card.jsx'
import { CustomTableIcon } from '../components/Icons.jsx'
import { ViewSkeleton } from '../components/LoadingSkeleton.jsx'
import { Subtabs } from '../components/Subtabs.jsx'
import { BulkActionBar } from '../components/crm/BulkActionBar.jsx'
import { CrmListPage, SelectRowCell } from '../components/crm/CrmListPage.jsx'
import { SavedViewBar } from '../components/crm/SavedViewBar.jsx'
import { CustomFieldsModal } from '../components/custom-tables/CustomFieldsModal.jsx'
import { CustomRecordInspectorDrawer } from '../components/custom-tables/CustomRecordInspectorDrawer.jsx'
import { CustomRecordModal } from '../components/custom-tables/CustomRecordModal.jsx'
import { CustomTableModal } from '../components/custom-tables/CustomTableModal.jsx'
import { useSavedView } from '../hooks/useSavedView.js'
import {
  createCrmRecord,
  deleteCrmRecord,
  fetchCrmOptions,
  getCrmRecord,
  isFieldHidden,
  isWorkspaceReadOnly,
  listCrmRecords,
  updateCrmRecord,
} from '../service/crmService.js'
import { runBulkRecordAction } from '../service/savedViewService.js'
import { runCustomTableScript } from '../service/scriptService.js'
import {
  createCustomField,
  createCustomTable,
  deleteCustomField,
  deleteCustomTable,
  listCustomTables,
  reorderCustomFields,
  updateCustomField,
  updateCustomTable,
} from '../service/customTableService.js'

const SHARING_LABELS = {
  workspace: 'Workspace',
  role: 'Role',
  owner: 'Owner only',
}

export function CustomTablesPane({
  workspace,
  user,
  permissions,
  permissionsRevision = 0,
  activeSubtab = '',
  onSubtabChange,
  initialViewId = null,
  initialPage = 1,
  onViewUrlChange,
  onPageUrlChange,
  urlInspectRecordId = null,
  onInspectRecord,
  onCloseInspect,
  onOpenLinkedRecord,
  onWorkspaceUpdated,
  onAuditRecorded,
  onSessionExpired,
}) {
  const workspaceSlug = workspace?.slug || ''
  const workspaceReadOnly = isWorkspaceReadOnly(permissions)
  const isOwner = Boolean(permissions?.is_owner)
  const schemaRights = permissions?.object_rights?.custom_table || {}
  const canCreateTable = !workspaceReadOnly && (isOwner || Boolean(schemaRights.create))
  const canEditTable = !workspaceReadOnly && (isOwner || Boolean(schemaRights.update))
  const canDeleteTable = !workspaceReadOnly && (isOwner || Boolean(schemaRights.delete))

  const [tablesData, setTablesData] = useState(null)
  const [tablesLoading, setTablesLoading] = useState(true)
  const [tablesError, setTablesError] = useState('')
  const [optionsData, setOptionsData] = useState(null)

  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [selectedTagIds, setSelectedTagIds] = useState([])
  const [sortBy, setSortBy] = useState('')
  const [sortDir, setSortDir] = useState('desc')
  const [page, setPage] = useState(initialPage || 1)

  const [recordsData, setRecordsData] = useState(null)
  const [recordsLoading, setRecordsLoading] = useState(false)
  const [recordsError, setRecordsError] = useState('')
  const [selectedIds, setSelectedIds] = useState([])
  const [bulkBusy, setBulkBusy] = useState(false)
  const [bulkError, setBulkError] = useState('')

  // Schema modals
  const [tableModalOpen, setTableModalOpen] = useState(false)
  const [tableModalMode, setTableModalMode] = useState('create')
  const [tableModalSaving, setTableModalSaving] = useState(false)
  const [tableModalDeleting, setTableModalDeleting] = useState(false)
  const [tableModalError, setTableModalError] = useState('')
  const [fieldsModalOpen, setFieldsModalOpen] = useState(false)

  // Row create modal
  const [createRowOpen, setCreateRowOpen] = useState(false)
  const [creatingRow, setCreatingRow] = useState(false)
  const [createRowError, setCreateRowError] = useState('')

  // Inspector drawer
  const [inspectorOpen, setInspectorOpen] = useState(false)
  const [inspectorLoading, setInspectorLoading] = useState(false)
  const [inspectorSaving, setInspectorSaving] = useState(false)
  const [inspectorDeleting, setInspectorDeleting] = useState(false)
  const [rerunningScripts, setRerunningScripts] = useState(false)
  const [inspectorError, setInspectorError] = useState('')
  const [inspectorNotice, setInspectorNotice] = useState('')
  const [activeRecord, setActiveRecord] = useState(null)
  const [recordAuditRevision, setRecordAuditRevision] = useState(0)
  const inspectReqIdRef = useRef(0)
  const lastOpenedIdRef = useRef('')

  const customTables = useMemo(
    () => tablesData?.custom_tables || [],
    [tablesData?.custom_tables],
  )

  const activeTable = useMemo(() => {
    if (!customTables.length) return null
    const matched = customTables.find((t) => t.object_key === activeSubtab)
    return matched || customTables[0]
  }, [customTables, activeSubtab])

  const activeObjectKey = activeTable?.object_key || ''

  const [tablesRefreshTick, setTablesRefreshTick] = useState(0)
  const [recordsRefreshTick, setRecordsRefreshTick] = useState(0)

  const loadTables = useCallback(() => {
    setTablesRefreshTick((prev) => prev + 1)
  }, [])

  useEffect(() => {
    if (!workspaceSlug) return undefined
    let cancelled = false
    listCustomTables(workspaceSlug)
      .then(({ response, data }) => {
        if (cancelled) return
        if (!response.ok) {
          if (response.status === 401) {
            onSessionExpired?.(data?.error || data?.detail)
            return
          }
          setTablesError(data?.error || 'Could not load custom tables.')
          return
        }
        setTablesError('')
        setTablesData(data)
      })
      .catch(() => {
        if (!cancelled) setTablesError('Network error while loading custom tables.')
      })
      .finally(() => {
        if (!cancelled) setTablesLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [workspaceSlug, tablesRefreshTick, permissionsRevision, onSessionExpired])

  useEffect(() => {
    if (!workspaceSlug) return
    fetchCrmOptions(workspaceSlug).then(({ response, data }) => {
      if (response.ok) setOptionsData(data)
    })
  }, [workspaceSlug, permissionsRevision])

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchInput.trim()), 250)
    return () => clearTimeout(timer)
  }, [searchInput])

  const records = useMemo(() => recordsData?.records || [], [recordsData?.records])
  const fieldRights = useMemo(
    () => recordsData?.field_rights || permissions?.field_rights?.[activeObjectKey] || {},
    [recordsData?.field_rights, permissions?.field_rights, activeObjectKey],
  )

  const activeObjRights = permissions?.object_rights?.[activeObjectKey] || {}
  const canReadRows = isOwner || activeObjRights.read !== false
  const canCreateRows = !workspaceReadOnly && (isOwner || Boolean(activeObjRights.create))
  const canUpdateRows = !workspaceReadOnly && (isOwner || Boolean(activeObjRights.update))
  const canDeleteRows = !workspaceReadOnly && (isOwner || Boolean(activeObjRights.delete))

  const columns = useMemo(() => {
    const fields = activeTable?.fields || []
    const cols = []
    for (const f of fields) {
      if (isFieldHidden(fieldRights, f.key)) continue
      cols.push({
        key: f.key,
        label: f.label,
        fieldRightKey: f.key,
        sortable: f.field_type !== 'script' && f.field_type !== 'relation',
      })
    }
    cols.push({ key: 'sharing', label: 'Sharing', sortable: false })
    cols.push({ key: 'tags', label: 'Tags', sortable: false })
    return cols
  }, [activeTable?.fields, fieldRights])

  const defaultColumnKeys = useMemo(() => columns.map((c) => c.key), [columns])

  const savedViews = useSavedView({
    workspaceSlug,
    objectKey: activeObjectKey,
    canRead: canReadRows && Boolean(activeObjectKey),
    fieldRights,
    availableColumns: columns,
    defaultColumnKeys,
    initialViewId,
    onViewChange: onViewUrlChange,
    onApplyViewState: (viewState) => {
      const nextTags = Array.isArray(viewState?.filters?.tag_ids)
        ? viewState.filters.tag_ids.map(Number).filter(Boolean)
        : []
      setSelectedTagIds(nextTags)
      setSortBy(viewState?.sortBy || '')
      setSortDir(viewState?.sortDir || 'desc')
      if (typeof viewState?.search === 'string') {
        setSearchInput(viewState.search)
        setDebouncedSearch(viewState.search.trim())
      }
      setPage(1)
    },
    onSessionExpired,
  })

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds])

  const toggleOneSelection = useCallback((id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }, [])

  const toggleAllOnPage = useCallback(() => {
    const pageIds = records.map((r) => r.id)
    if (!pageIds.length) return
    setSelectedIds((prev) => {
      const prevSet = new Set(prev)
      const allSelected = pageIds.every((id) => prevSet.has(id))
      if (allSelected) {
        return prev.filter((id) => !pageIds.includes(id))
      }
      const next = new Set(prev)
      for (const id of pageIds) next.add(id)
      return Array.from(next)
    })
  }, [records])

  // Reset per-table state when switching subtabs
  const [prevObjectKey, setPrevObjectKey] = useState(activeObjectKey)
  if (prevObjectKey !== activeObjectKey) {
    setPrevObjectKey(activeObjectKey)
    setSortBy('')
    setSortDir('desc')
    setSelectedTagIds([])
    setSearchInput('')
    setDebouncedSearch('')
    setSelectedIds([])
    setBulkError('')
    setPage(1)
  }

  const loadRecords = useCallback(() => {
    setRecordsRefreshTick((prev) => prev + 1)
  }, [])

  useEffect(() => {
    if (!workspaceSlug || !activeObjectKey) {
      return undefined
    }
    const objRights = permissions?.object_rights?.[activeObjectKey] || {}
    if (!isOwner && objRights.read === false) {
      return undefined
    }
    let cancelled = false
    listCrmRecords(workspaceSlug, activeObjectKey, {
      page,
      page_size: 25,
      ...(debouncedSearch ? { q: debouncedSearch } : {}),
      ...(sortBy ? { sort_by: sortBy, sort_dir: sortDir } : {}),
      ...(selectedTagIds.length ? { tag_ids: selectedTagIds.join(',') } : {}),
    })
      .then(({ response, data }) => {
        if (cancelled) return
        if (!response.ok) {
          if (response.status === 401) {
            onSessionExpired?.(data?.error || data?.detail)
            return
          }
          setRecordsError(data?.error || 'Could not load rows.')
          return
        }
        setRecordsError('')
        setRecordsData(data)
      })
      .catch(() => {
        if (!cancelled) setRecordsError('Network error while loading rows.')
      })
      .finally(() => {
        if (!cancelled) setRecordsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [
    workspaceSlug,
    activeObjectKey,
    page,
    debouncedSearch,
    sortBy,
    sortDir,
    selectedTagIds,
    permissions,
    isOwner,
    recordsRefreshTick,
    onSessionExpired,
  ])

  const openInspectorForId = useCallback(
    async (recordId, { updateUrl = true } = {}) => {
      if (!workspaceSlug || !activeObjectKey || !recordId) return
      const reqId = ++inspectReqIdRef.current
      lastOpenedIdRef.current = `${activeObjectKey}:${recordId}`
      setInspectorOpen(true)
      setInspectorLoading(true)
      setInspectorError('')
      setInspectorNotice('')
      try {
        const { response, data } = await getCrmRecord(
          workspaceSlug,
          activeObjectKey,
          recordId,
        )
        if (reqId !== inspectReqIdRef.current) return
        if (!response.ok) {
          if (response.status === 401) {
            onSessionExpired?.(data?.error || data?.detail)
            return
          }
          setInspectorError(data?.error || 'Could not load row details.')
          return
        }
        setActiveRecord(data.record)
        if (updateUrl) {
          onInspectRecord?.(recordId)
        }
      } catch {
        if (reqId !== inspectReqIdRef.current) return
        setInspectorError('Network error while loading row details.')
      } finally {
        if (reqId === inspectReqIdRef.current) {
          setInspectorLoading(false)
        }
      }
    },
    [workspaceSlug, activeObjectKey, onInspectRecord, onSessionExpired],
  )

  const openInspectorRef = useRef(openInspectorForId)
  useEffect(() => {
    openInspectorRef.current = openInspectorForId
  }, [openInspectorForId])

  useEffect(() => {
    if (!urlInspectRecordId || !activeObjectKey) {
      lastOpenedIdRef.current = ''
      return undefined
    }
    if (`${activeObjectKey}:${urlInspectRecordId}` === lastOpenedIdRef.current) {
      return undefined
    }
    let cancelled = false
    Promise.resolve().then(() => {
      if (!cancelled) {
        openInspectorRef.current(urlInspectRecordId, { updateUrl: false })
      }
    })
    return () => {
      cancelled = true
    }
  }, [urlInspectRecordId, activeObjectKey])

  const effectiveVisibleCols = savedViews.visibleColumnKeys || defaultColumnKeys

  async function handleTableSubmit(payload) {
    setTableModalSaving(true)
    setTableModalError('')
    try {
      const { response, data } =
        tableModalMode === 'edit'
          ? await updateCustomTable(workspaceSlug, activeTable.object_key, payload)
          : await createCustomTable(workspaceSlug, payload)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setTableModalError(data?.error || 'Could not save custom table.')
        return
      }
      setTableModalOpen(false)
      await loadTables()
      await onWorkspaceUpdated?.()
      onAuditRecorded?.()
      if (tableModalMode === 'create' && data?.custom_table?.object_key) {
        onSubtabChange?.(data.custom_table.object_key)
      }
    } finally {
      setTableModalSaving(false)
    }
  }

  async function handleDeleteTable(tbl) {
    setTableModalDeleting(true)
    setTableModalError('')
    try {
      const { response, data } = await deleteCustomTable(workspaceSlug, tbl.object_key)
      if (!response.ok) {
        setTableModalError(data?.error || 'Could not delete custom table.')
        return
      }
      setTableModalOpen(false)
      await loadTables()
      await onWorkspaceUpdated?.()
      onAuditRecorded?.()
    } finally {
      setTableModalDeleting(false)
    }
  }

  async function handleCreateField(payload) {
    const { response, data } = await createCustomField(
      workspaceSlug,
      activeTable.object_key,
      payload,
    )
    if (!response.ok) {
      return { ok: false, error: data?.error || 'Could not add field.' }
    }
    await loadTables()
    await loadRecords()
    onAuditRecorded?.()
    return { ok: true }
  }

  async function handleUpdateField(fieldId, payload) {
    const { response, data } = await updateCustomField(
      workspaceSlug,
      activeTable.object_key,
      fieldId,
      payload,
    )
    if (!response.ok) {
      return { ok: false, error: data?.error || 'Could not update field.' }
    }
    await loadTables()
    await loadRecords()
    onAuditRecorded?.()
    return { ok: true }
  }

  async function handleDeleteField(fieldId) {
    const { response, data } = await deleteCustomField(
      workspaceSlug,
      activeTable.object_key,
      fieldId,
    )
    if (!response.ok) {
      return { ok: false, error: data?.error || 'Could not delete field.' }
    }
    await loadTables()
    await loadRecords()
    onAuditRecorded?.()
    return { ok: true }
  }

  async function handleReorderFields(fieldIds) {
    const { response } = await reorderCustomFields(
      workspaceSlug,
      activeTable.object_key,
      fieldIds,
    )
    if (response.ok) {
      await loadTables()
    }
  }

  async function handleCreateRow(payload) {
    setCreatingRow(true)
    setCreateRowError('')
    try {
      const { response, data } = await createCrmRecord(
        workspaceSlug,
        activeObjectKey,
        payload,
      )
      if (!response.ok) {
        setCreateRowError(data?.error || 'Could not create row.')
        return
      }
      setCreateRowOpen(false)
      await loadRecords()
      await loadTables()
      onAuditRecorded?.()
    } finally {
      setCreatingRow(false)
    }
  }

  async function handleSaveInspector(payload) {
    if (!activeRecord) return
    setInspectorSaving(true)
    setInspectorError('')
    setInspectorNotice('')
    try {
      const { response, data } = await updateCrmRecord(
        workspaceSlug,
        activeObjectKey,
        activeRecord.id,
        payload,
      )
      if (!response.ok) {
        setInspectorError(data?.error || 'Could not update row.')
        return
      }
      setActiveRecord(data.record)
      setInspectorNotice('Saved changes.')
      setRecordAuditRevision((n) => n + 1)
      await loadRecords()
      onAuditRecorded?.()
    } finally {
      setInspectorSaving(false)
    }
  }

  async function handleDeleteInspector() {
    if (!activeRecord) return
    setInspectorDeleting(true)
    setInspectorError('')
    try {
      const { response, data } = await deleteCrmRecord(
        workspaceSlug,
        activeObjectKey,
        activeRecord.id,
      )
      if (!response.ok) {
        setInspectorError(data?.error || 'Could not delete row.')
        return
      }
      setInspectorOpen(false)
      setActiveRecord(null)
      onCloseInspect?.()
      await loadRecords()
      await loadTables()
      onAuditRecorded?.()
    } finally {
      setInspectorDeleting(false)
    }
  }

  async function handleTestScript(payload) {
    try {
      const { response, data } = await runCustomTableScript(
        workspaceSlug,
        activeObjectKey,
        payload,
      )
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
        }
        return { ok: false, error: data?.error || 'Could not test script.' }
      }
      return data
    } catch {
      return { ok: false, error: 'Unable to reach the server.' }
    }
  }

  async function handleRerunScripts() {
    if (!activeRecord || rerunningScripts) return
    setRerunningScripts(true)
    setInspectorError('')
    setInspectorNotice('')
    try {
      const { response, data } = await runCustomTableScript(
        workspaceSlug,
        activeObjectKey,
        { record_id: activeRecord.id, persist: true },
      )
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setInspectorError(data?.error || 'Could not re-run scripts.')
        return
      }
      if (data?.record) {
        setActiveRecord(data.record)
      }
      setInspectorNotice(data?.message || 'Re-ran script fields.')
      setRecordAuditRevision((n) => n + 1)
      await loadRecords()
      onAuditRecorded?.()
    } finally {
      setRerunningScripts(false)
    }
  }

  if (tablesLoading && !tablesData) {
    return (
      <section className="max-w-4xl mx-auto my-6">
        <ViewSkeleton label="Loading custom tables" />
      </section>
    )
  }

  if (tablesError && !customTables.length) {
    return (
      <section className="max-w-4xl mx-auto my-6">
        <Card className="p-5">
          <p className="text-xs text-sub">{tablesError}</p>
        </Card>
      </section>
    )
  }

  if (!customTables.length) {
    return (
      <section className="space-y-5 w-full">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-3 pb-4 border-b crm-border">
          <div>
            <h1 className="text-xl font-semibold text-main tracking-tight">Custom Tables</h1>
            <p className="text-xs text-sub mt-0.5">
              Create tenant tables with typed fields and many-to-one relations.
            </p>
          </div>
          {canCreateTable ? (
            <Button
              type="button"
              variant="primary"
              onClick={() => {
                setTableModalMode('create')
                setTableModalError('')
                setTableModalOpen(true)
              }}
            >
              + New Table
            </Button>
          ) : null}
        </div>
        <Card className="p-6 text-xs text-sub">
          No custom tables yet.{' '}
          {canCreateTable
            ? 'Click "+ New Table" to create your first custom table.'
            : 'Ask a role with custom table permissions to create one.'}
        </Card>
        <CustomTableModal
          open={tableModalOpen}
          mode={tableModalMode}
          saving={tableModalSaving}
          error={tableModalError}
          onClose={() => setTableModalOpen(false)}
          onSubmit={handleTableSubmit}
        />
      </section>
    )
  }

  const subtabs = customTables.map((tbl) => ({
    id: tbl.object_key,
    label: tbl.plural_name,
    icon: <CustomTableIcon iconKey={tbl.icon_key || 'table'} className="w-3.5 h-3.5" />,
  }))

  const pagination = recordsData?.pagination || {}

  return (
    <div className="space-y-4 w-full">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Subtabs
          tabs={subtabs}
          activeId={activeObjectKey}
          onChange={(nextKey) => onSubtabChange?.(nextKey)}
          ariaLabel="Custom tables"
        />
        <div className="flex flex-wrap items-center gap-2">
          {canEditTable && activeTable ? (
            <>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setFieldsModalOpen(true)}
              >
                Manage Fields
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setTableModalMode('edit')
                  setTableModalError('')
                  setTableModalOpen(true)
                }}
              >
                Table Settings
              </Button>
            </>
          ) : null}
          {canCreateTable ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setTableModalMode('create')
                setTableModalError('')
                setTableModalOpen(true)
              }}
            >
              + New Table
            </Button>
          ) : null}
        </div>
      </div>

      <CrmListPage
        id={`custom-table-${activeObjectKey}`}
        title={activeTable?.plural_name || 'Custom Tables'}
        titleIcon={
          activeTable ? (
            <CustomTableIcon iconKey={activeTable.icon_key || 'table'} className="w-5 h-5" />
          ) : null
        }
        subtitle={
          activeTable?.description ||
          'Custom table rows inherit role permissions, sharing, search, files, tags, saved views, bulk actions, and CSV.'
        }
        roleName={permissions?.role_name || 'Staff'}
        canRead={canReadRows}
        canCreate={canCreateRows}
        createLabel={`New ${activeTable?.name || 'Row'}`}
        onCreateClick={() => {
          setCreateRowError('')
          setCreateRowOpen(true)
        }}
        savedViewBar={
          <SavedViewBar
            views={savedViews.views}
            activeView={savedViews.activeView}
            activeViewId={savedViews.activeViewId}
            savingView={savedViews.savingView}
            viewsError={savedViews.viewsError}
            availableColumns={columns}
            visibleColumnKeys={effectiveVisibleCols}
            defaultColumnKeys={defaultColumnKeys}
            fieldRights={fieldRights}
            currentFilters={selectedTagIds.length ? { tag_ids: selectedTagIds } : {}}
            currentSearch={searchInput}
            currentSortBy={sortBy}
            currentSortDir={sortDir}
            onSelectView={savedViews.selectView}
            onColumnsChange={savedViews.setColumns}
            onSaveNewView={savedViews.saveNewView}
            onUpdateCurrentView={savedViews.updateCurrentView}
            onDeleteView={savedViews.deleteViewById}
            onSetDefaultView={savedViews.makeDefaultView}
          />
        }
        bulkActionBar={
          selectedIds.length > 0 ? (
            <BulkActionBar
              workspaceSlug={workspaceSlug}
              objectKey={activeObjectKey}
              selectedIds={selectedIds}
              rights={{ canUpdate: canUpdateRows, canDelete: canDeleteRows }}
              fieldRights={fieldRights}
              optionsData={optionsData || {}}
              busy={bulkBusy}
              error={bulkError}
              onClearSelection={() => {
                setSelectedIds([])
                setBulkError('')
              }}
              onRunBulkAction={async (action, payload) => {
                setBulkBusy(true)
                setBulkError('')
                try {
                  const { response, data } = await runBulkRecordAction(
                    workspaceSlug,
                    activeObjectKey,
                    { action, recordIds: selectedIds, payload },
                  )
                  if (!response.ok) {
                    setBulkError(data?.error || 'Bulk action failed.')
                    return { ok: false, error: data?.error || 'Bulk action failed.' }
                  }
                  setSelectedIds([])
                  await loadRecords()
                  await loadTables()
                  onAuditRecorded?.()
                  return { ok: true }
                } finally {
                  setBulkBusy(false)
                }
              }}
            />
          ) : null
        }
        searchValue={searchInput}
        onSearchChange={(val) => {
          setSearchInput(val)
          setPage(1)
        }}
        searchPlaceholder={`Search ${activeTable?.plural_name || 'rows'}...`}
        tagFilterWorkspaceSlug={workspaceSlug}
        selectedTagIds={selectedTagIds}
        onTagFilterChange={(nextTags) => {
          setSelectedTagIds(nextTags)
          setPage(1)
        }}
        hasActiveFilters={Boolean(searchInput.trim() || selectedTagIds.length > 0)}
        onClearFilters={() => {
          setSearchInput('')
          setDebouncedSearch('')
          setSelectedTagIds([])
          setPage(1)
        }}
        loading={recordsLoading}
        error={recordsError}
        records={records}
        emptyMessage={`No ${activeTable?.plural_name?.toLowerCase() || 'rows'} yet.`}
        columns={columns}
        visibleColumnKeys={effectiveVisibleCols}
        fieldRights={fieldRights}
        sortBy={sortBy}
        sortDir={sortDir}
        onSortChange={(colKey, nextDir) => {
          setSortBy(colKey)
          setSortDir(nextDir)
          setPage(1)
        }}
        selectable={canUpdateRows || canDeleteRows}
        selectedIds={selectedIds}
        onSelectAllOnPage={toggleAllOnPage}
        renderRow={(rec) => {
          const isSelected = selectedSet.has(rec.id)
          const visibleSet = new Set(effectiveVisibleCols)
          return (
            <tr
              key={rec.id}
              onClick={() => openInspectorForId(rec.id)}
              className="hover:bg-[var(--bg-subtle)] cursor-pointer transition-colors"
            >
              {canUpdateRows || canDeleteRows ? (
                <SelectRowCell
                  checked={isSelected}
                  onChange={() => toggleOneSelection(rec.id)}
                  ariaLabel={`Select ${rec.primary_label || rec.id}`}
                />
              ) : null}
              {(activeTable?.fields || []).map((field) => {
                if (isFieldHidden(fieldRights, field.key) || !visibleSet.has(field.key)) {
                  return null
                }
                const val = rec.values?.[field.key] ?? rec[field.key]
                let cellContent = val ?? '—'
                if (field.field_type === 'script') {
                  const meta = rec.script_meta?.[field.key]
                  if (meta?.status === 'error') {
                    cellContent = (
                      <span className="badge badge-danger" title={meta.error || 'Script error'}>
                        Script error
                      </span>
                    )
                  } else if (val === null || val === undefined || val === '') {
                    cellContent = <span className="text-sub">—</span>
                  } else if (typeof val === 'boolean') {
                    cellContent = val ? (
                      <span className="badge badge-success">Yes</span>
                    ) : (
                      <span className="badge badge-neutral">No</span>
                    )
                  } else if (typeof val === 'number') {
                    cellContent = <span className="num-tabular font-medium text-main">{val}</span>
                  } else {
                    cellContent = <span className="text-main">{String(val)}</span>
                  }
                } else if (field.field_type === 'checkbox') {
                  cellContent = val ? (
                    <span className="badge badge-success">Yes</span>
                  ) : (
                    <span className="badge badge-neutral">No</span>
                  )
                } else if (field.field_type === 'single_select' && val) {
                  cellContent = <span className="badge badge-info">{val}</span>
                } else if (field.field_type === 'relation') {
                  const rel = rec.relations?.[field.key]
                  cellContent = rel ? (
                    onOpenLinkedRecord && field.relation_target_object_key ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onOpenLinkedRecord(field.relation_target_object_key, rel.id)
                        }}
                        className="font-medium brand-text hover:underline text-left"
                      >
                        {rel.label}
                      </button>
                    ) : (
                      <span className="font-medium text-main">{rel.label}</span>
                    )
                  ) : (
                    <span className="text-sub">—</span>
                  )
                } else if (field.field_type === 'number' && val !== null && val !== undefined && val !== '') {
                  cellContent = <span className="num-tabular">{val}</span>
                } else if (field.is_primary) {
                  cellContent = (
                    <span className="font-semibold text-main">{val || rec.code}</span>
                  )
                } else if (val === '' || val === null || val === undefined) {
                  cellContent = <span className="text-sub">—</span>
                }
                return (
                  <td key={field.id} className="py-3 px-4 align-middle text-xs text-body">
                    {cellContent}
                  </td>
                )
              })}
              {visibleSet.has('sharing') ? (
                <td className="py-3 px-4 align-middle text-xs">
                  <span className="badge badge-neutral">
                    {rec.visibility === 'role' && rec.shared_role_name
                      ? rec.shared_role_name
                      : SHARING_LABELS[rec.visibility] || 'Workspace'}
                  </span>
                </td>
              ) : null}
              {visibleSet.has('tags') ? (
                <td className="py-3 px-4 align-middle text-xs">
                  <div className="flex flex-wrap gap-1">
                    {(rec.tags || []).slice(0, 3).map((tag) => (
                      <span key={tag.id} className="badge badge-neutral">
                        {tag.name}
                      </span>
                    ))}
                  </div>
                </td>
              ) : null}
              <td className="py-3 px-4 align-middle text-right text-xs">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation()
                    openInspectorForId(rec.id)
                  }}
                >
                  Open
                </Button>
              </td>
            </tr>
          )
        }}
        page={pagination.page || page}
        totalPages={pagination.total_pages || 1}
        totalCount={pagination.total_count ?? records.length}
        hasPrevious={Boolean(pagination.has_previous)}
        hasNext={Boolean(pagination.has_next)}
        onPageChange={(nextPage) => {
          setPage(nextPage)
          onPageUrlChange?.(nextPage)
        }}
        itemLabel={activeTable?.name || 'row'}
        pluralLabel={activeTable?.plural_name || 'rows'}
        csvConfig={{
          workspaceSlug,
          objectKey: activeObjectKey,
          permissions,
          onImported: () => {
            loadRecords()
            loadTables()
            onAuditRecorded?.()
          },
          onSessionExpired,
        }}
      />

      <CustomTableModal
        open={tableModalOpen}
        mode={tableModalMode}
        table={tableModalMode === 'edit' ? activeTable : null}
        canDelete={canDeleteTable}
        saving={tableModalSaving}
        deleting={tableModalDeleting}
        error={tableModalError}
        onClose={() => setTableModalOpen(false)}
        onSubmit={handleTableSubmit}
        onDelete={handleDeleteTable}
      />

      <CustomFieldsModal
        open={fieldsModalOpen}
        table={activeTable}
        relationTargets={tablesData?.relation_targets || []}
        sampleRecords={records}
        canEditSchema={canEditTable}
        canManageScripts={Boolean(tablesData?.can_manage_scripts || permissions?.switches?.scripts)}
        onClose={() => setFieldsModalOpen(false)}
        onCreateField={handleCreateField}
        onUpdateField={handleUpdateField}
        onDeleteField={handleDeleteField}
        onReorderFields={handleReorderFields}
        onTestScript={handleTestScript}
      />

      <CustomRecordModal
        open={createRowOpen}
        mode="create"
        table={activeTable}
        fieldRights={fieldRights}
        relationTargets={tablesData?.relation_targets || []}
        workspaceSlug={workspaceSlug}
        roles={optionsData?.roles || []}
        saving={creatingRow}
        error={createRowError}
        onClose={() => setCreateRowOpen(false)}
        onSubmit={handleCreateRow}
        onSessionExpired={onSessionExpired}
      />

      <CustomRecordInspectorDrawer
        open={inspectorOpen}
        table={activeTable}
        record={activeRecord}
        fieldRights={fieldRights}
        relationTargets={tablesData?.relation_targets || []}
        workspaceSlug={workspaceSlug}
        workspaceName={workspace?.name || ''}
        userTimezone={user?.timezone || 'Africa/Accra'}
        assignees={optionsData?.assignees || []}
        roles={optionsData?.roles || []}
        permissions={permissions}
        loading={inspectorLoading}
        saving={inspectorSaving}
        deleting={inspectorDeleting}
        error={inspectorError}
        notice={inspectorNotice}
        canUpdate={canUpdateRows}
        canDelete={canDeleteRows}
        canManageScripts={Boolean(tablesData?.can_manage_scripts || permissions?.switches?.scripts)}
        rerunningScripts={rerunningScripts}
        auditRefreshKey={recordAuditRevision}
        onClose={() => {
          inspectReqIdRef.current += 1
          lastOpenedIdRef.current = ''
          setInspectorOpen(false)
          setInspectorLoading(false)
          setActiveRecord(null)
          onCloseInspect?.()
        }}
        onSave={handleSaveInspector}
        onDelete={handleDeleteInspector}
        onRerunScripts={handleRerunScripts}
        onActivityChanged={() => openInspectorForId(activeRecord?.id)}
        onOpenLinkedRecord={onOpenLinkedRecord}
        onSessionExpired={onSessionExpired}
      />
    </div>
  )
}
