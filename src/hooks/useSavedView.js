import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { isFieldHidden } from '../service/crmService.js'
import {
  createSavedView,
  deleteSavedView,
  listSavedViews,
  setDefaultSavedView,
  updateSavedView,
} from '../service/savedViewService.js'

export function useSavedView({
  workspaceSlug,
  objectKey,
  canRead = true,
  fieldRights = {},
  availableColumns = [],
  defaultColumnKeys = [],
  initialViewId = null,
  onApplyViewState,
  onViewChange,
  onSessionExpired,
}) {
  const [views, setViews] = useState([])
  const [loadingViews, setLoadingViews] = useState(false)
  const [viewsError, setViewsError] = useState('')
  const [savingView, setSavingView] = useState(false)
  const [activeViewId, setActiveViewId] = useState(
    initialViewId ? Number(initialViewId) : null,
  )
  const [customColumnKeys, setCustomColumnKeys] = useState(null)
  const initializedRef = useRef(false)
  const onApplyRef = useRef(onApplyViewState)
  useEffect(() => {
    onApplyRef.current = onApplyViewState
  })

  const allowedColumnKeys = useMemo(() => {
    const keys = []
    for (const col of availableColumns) {
      if (col.fieldRightKey && isFieldHidden(fieldRights, col.fieldRightKey)) {
        continue
      }
      keys.push(col.key)
    }
    return keys
  }, [availableColumns, fieldRights])

  const allowedSet = useMemo(() => new Set(allowedColumnKeys), [allowedColumnKeys])

  const sanitizedDefaultKeys = useMemo(() => {
    const base = defaultColumnKeys.length > 0 ? defaultColumnKeys : allowedColumnKeys
    const filtered = base.filter((k) => allowedSet.has(k))
    return filtered.length > 0 ? filtered : allowedColumnKeys
  }, [defaultColumnKeys, allowedColumnKeys, allowedSet])

  const activeView = useMemo(
    () => views.find((v) => Number(v.id) === Number(activeViewId)) || null,
    [views, activeViewId],
  )

  const visibleColumnKeys = useMemo(() => {
    const source =
      customColumnKeys !== null
        ? customColumnKeys
        : activeView?.columns?.length
          ? activeView.columns
          : sanitizedDefaultKeys
    const filtered = source.filter((k) => allowedSet.has(k))
    return filtered.length > 0 ? filtered : sanitizedDefaultKeys
  }, [customColumnKeys, activeView, sanitizedDefaultKeys, allowedSet])

  const applyViewObject = useCallback(
    (view, { notifyUrl = true } = {}) => {
      if (!view) {
        setActiveViewId(null)
        setCustomColumnKeys(null)
        onApplyRef.current?.({
          filters: {},
          search: '',
          sortBy: '',
          sortDir: 'desc',
        })
        if (notifyUrl) onViewChange?.(null)
        return
      }
      setActiveViewId(view.id)
      setCustomColumnKeys(null)
      const viewFilters = { ...(view.filters || {}) }
      const q = typeof viewFilters.q === 'string' ? viewFilters.q : ''
      delete viewFilters.q
      onApplyRef.current?.({
        filters: viewFilters,
        search: q,
        sortBy: view.sort_by || '',
        sortDir: view.sort_dir || 'desc',
      })
      if (notifyUrl) onViewChange?.(view.id)
    },
    [onViewChange],
  )

  const fetchViews = useCallback(async () => {
    if (!workspaceSlug || !objectKey || !canRead) {
      setViews([])
      return
    }
    setLoadingViews(true)
    setViewsError('')
    try {
      const { response, data } = await listSavedViews(workspaceSlug, objectKey)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setViewsError(data?.error || 'Could not load saved views.')
        return
      }
      const loaded = Array.isArray(data?.views) ? data.views : []
      setViews(loaded)

      if (!initializedRef.current) {
        initializedRef.current = true
        const target =
          (initialViewId && loaded.find((v) => Number(v.id) === Number(initialViewId))) ||
          loaded.find((v) => v.is_default && v.is_owner) ||
          null
        if (target) {
          applyViewObject(target, { notifyUrl: false })
        }
      }
    } catch {
      setViewsError('Network error while loading saved views.')
    } finally {
      setLoadingViews(false)
    }
  }, [
    workspaceSlug,
    objectKey,
    canRead,
    initialViewId,
    applyViewObject,
    onSessionExpired,
  ])

  const scopeKey = `${workspaceSlug || ''}:${objectKey || ''}:${canRead}`
  const [prevScopeKey, setPrevScopeKey] = useState(scopeKey)
  if (prevScopeKey !== scopeKey) {
    setPrevScopeKey(scopeKey)
    setActiveViewId(initialViewId ? Number(initialViewId) : null)
    setCustomColumnKeys(null)
  }

  useEffect(() => {
    initializedRef.current = false
    let cancelled = false
    Promise.resolve().then(() => {
      if (!cancelled) {
        fetchViews()
      }
    })
    return () => {
      cancelled = true
    }
  }, [workspaceSlug, objectKey, canRead]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const nextId = initialViewId ? Number(initialViewId) : null
    if (nextId === activeViewId) return undefined
    let cancelled = false
    Promise.resolve().then(() => {
      if (cancelled) return
      if (!nextId) {
        applyViewObject(null, { notifyUrl: false })
        return
      }
      const found = views.find((v) => Number(v.id) === nextId)
      if (found) {
        applyViewObject(found, { notifyUrl: false })
      }
    })
    return () => {
      cancelled = true
    }
  }, [initialViewId, views]) // eslint-disable-line react-hooks/exhaustive-deps

  const saveNewView = useCallback(
    async ({ name, filters, search, sortBy, sortDir, isShared = false, isDefault = false }) => {
      if (!workspaceSlug || !objectKey) return { ok: false, error: 'Workspace unavailable.' }
      setSavingView(true)
      setViewsError('')
      try {
        const mergedFilters = { ...(filters || {}) }
        if (search && search.trim()) {
          mergedFilters.q = search.trim()
        }
        const { response, data } = await createSavedView(workspaceSlug, objectKey, {
          name,
          columns: visibleColumnKeys,
          filters: mergedFilters,
          sort_by: sortBy || '',
          sort_dir: sortDir || 'desc',
          is_shared: isShared,
          is_default: isDefault,
        })
        if (!response.ok) {
          if (response.status === 401) {
            onSessionExpired?.(data?.error || data?.detail)
            return { ok: false, error: '' }
          }
          const msg = data?.error || 'Could not save view.'
          setViewsError(msg)
          return { ok: false, error: msg }
        }
        const created = data?.view
        if (created) {
          setViews((prev) => {
            const next = isDefault
              ? prev.map((v) => (v.is_owner ? { ...v, is_default: false } : v))
              : [...prev]
            return [...next, created]
          })
          setActiveViewId(created.id)
          setCustomColumnKeys(null)
          onViewChange?.(created.id)
        }
        return { ok: true, view: created, message: data?.message }
      } catch {
        const msg = 'Network error while saving view.'
        setViewsError(msg)
        return { ok: false, error: msg }
      } finally {
        setSavingView(false)
      }
    },
    [
      workspaceSlug,
      objectKey,
      visibleColumnKeys,
      onViewChange,
      onSessionExpired,
    ],
  )

  const updateCurrentView = useCallback(
    async ({ name, filters, search, sortBy, sortDir, isShared, isDefault } = {}) => {
      if (!workspaceSlug || !objectKey || !activeView) {
        return { ok: false, error: 'No active saved view.' }
      }
      setSavingView(true)
      setViewsError('')
      try {
        const body = {
          columns: visibleColumnKeys,
        }
        if (name !== undefined) body.name = name
        if (filters !== undefined || search !== undefined) {
          const mergedFilters = { ...(filters || {}) }
          if (search && search.trim()) {
            mergedFilters.q = search.trim()
          }
          body.filters = mergedFilters
        }
        if (sortBy !== undefined) body.sort_by = sortBy || ''
        if (sortDir !== undefined) body.sort_dir = sortDir || 'desc'
        if (isShared !== undefined) body.is_shared = Boolean(isShared)
        if (isDefault !== undefined) body.is_default = Boolean(isDefault)

        const { response, data } = await updateSavedView(
          workspaceSlug,
          objectKey,
          activeView.id,
          body,
        )
        if (!response.ok) {
          if (response.status === 401) {
            onSessionExpired?.(data?.error || data?.detail)
            return { ok: false, error: '' }
          }
          const msg = data?.error || 'Could not update saved view.'
          setViewsError(msg)
          return { ok: false, error: msg }
        }
        const updated = data?.view
        if (updated) {
          setViews((prev) =>
            prev.map((v) => {
              if (v.id === updated.id) return updated
              if (updated.is_default && v.is_owner) return { ...v, is_default: false }
              return v
            }),
          )
          setCustomColumnKeys(null)
        }
        return { ok: true, view: updated, message: data?.message }
      } catch {
        const msg = 'Network error while updating saved view.'
        setViewsError(msg)
        return { ok: false, error: msg }
      } finally {
        setSavingView(false)
      }
    },
    [workspaceSlug, objectKey, activeView, visibleColumnKeys, onSessionExpired],
  )

  const removeView = useCallback(
    async (viewId) => {
      if (!workspaceSlug || !objectKey || !viewId) return { ok: false }
      setSavingView(true)
      setViewsError('')
      try {
        const { response, data } = await deleteSavedView(
          workspaceSlug,
          objectKey,
          viewId,
        )
        if (!response.ok) {
          if (response.status === 401) {
            onSessionExpired?.(data?.error || data?.detail)
            return { ok: false, error: '' }
          }
          const msg = data?.error || 'Could not delete saved view.'
          setViewsError(msg)
          return { ok: false, error: msg }
        }
        setViews((prev) => prev.filter((v) => v.id !== viewId))
        if (Number(activeViewId) === Number(viewId)) {
          applyViewObject(null)
        }
        return { ok: true, message: data?.message }
      } catch {
        const msg = 'Network error while deleting saved view.'
        setViewsError(msg)
        return { ok: false, error: msg }
      } finally {
        setSavingView(false)
      }
    },
    [workspaceSlug, objectKey, activeViewId, applyViewObject, onSessionExpired],
  )

  const markDefaultView = useCallback(
    async (viewId) => {
      if (!workspaceSlug || !objectKey || !viewId) return { ok: false }
      setSavingView(true)
      setViewsError('')
      try {
        const { response, data } = await setDefaultSavedView(
          workspaceSlug,
          objectKey,
          viewId,
        )
        if (!response.ok) {
          if (response.status === 401) {
            onSessionExpired?.(data?.error || data?.detail)
            return { ok: false, error: '' }
          }
          const msg = data?.error || 'Could not set default view.'
          setViewsError(msg)
          return { ok: false, error: msg }
        }
        const updated = data?.view
        if (updated) {
          setViews((prev) =>
            prev.map((v) => {
              if (v.id === updated.id) return updated
              if (v.is_owner) return { ...v, is_default: false }
              return v
            }),
          )
        }
        return { ok: true, view: updated, message: data?.message }
      } catch {
        const msg = 'Network error while setting default view.'
        setViewsError(msg)
        return { ok: false, error: msg }
      } finally {
        setSavingView(false)
      }
    },
    [workspaceSlug, objectKey, onSessionExpired],
  )

  return {
    views,
    loadingViews,
    viewsError,
    savingView,
    activeView,
    activeViewId,
    visibleColumnKeys,
    setVisibleColumnKeys: setCustomColumnKeys,
    selectView: applyViewObject,
    saveNewView,
    updateCurrentView,
    removeView,
    markDefaultView,
    reloadViews: fetchViews,
  }
}
