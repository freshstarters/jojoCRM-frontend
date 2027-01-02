import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import { AuthCardShell } from './components/AuthCardShell.jsx'
import { Button } from './components/Button.jsx'
import { CrmTooltipLayer } from './components/CrmTooltipLayer.jsx'
import { FeedbackNotice } from './components/FeedbackNotice.jsx'
import { ViewSkeleton } from './components/LoadingSkeleton.jsx'
import { LoginScreen } from './screens/LoginScreen.jsx'
import { SignupScreen } from './screens/SignupScreen.jsx'
import {
  apiPost,
  fetchAuthSession,
  fetchWorkspaceDetail,
  subscribePermissionsVersion,
} from './utils/api.js'
import {
  clearWorkspaceClientCaches,
  invalidateWorkspaceClientCache,
  setActiveWorkspaceScope,
} from './utils/clientCache.js'
import { clearAllOfflineQueuesForUser } from './utils/offlineQueue.js'
import {
  INSPECTABLE_OBJECT_PANES,
  buildWorkspacePath,
} from './utils/catalog.js'
import { applyEffectiveTheme } from './utils/theme.js'

const AcceptInviteScreen = lazy(() =>
  import('./screens/AcceptInviteScreen.jsx').then((m) => ({
    default: m.AcceptInviteScreen,
  })),
)
const ForgotPasswordScreen = lazy(() =>
  import('./screens/ForgotPasswordScreen.jsx').then((m) => ({
    default: m.ForgotPasswordScreen,
  })),
)
const ResetPasswordScreen = lazy(() =>
  import('./screens/ResetPasswordScreen.jsx').then((m) => ({
    default: m.ResetPasswordScreen,
  })),
)
const PrivacyNoticeScreen = lazy(() =>
  import('./screens/PrivacyNoticeScreen.jsx').then((m) => ({
    default: m.PrivacyNoticeScreen,
  })),
)
const PublicHomeScreen = lazy(() =>
  import('./screens/PublicHomeScreen.jsx').then((m) => ({
    default: m.PublicHomeScreen,
  })),
)
const PublicAboutScreen = lazy(() =>
  import('./screens/PublicAboutScreen.jsx').then((m) => ({
    default: m.PublicAboutScreen,
  })),
)
const PublicPricingScreen = lazy(() =>
  import('./screens/PublicPricingScreen.jsx').then((m) => ({
    default: m.PublicPricingScreen,
  })),
)
const PublicFaqScreen = lazy(() =>
  import('./screens/PublicFaqScreen.jsx').then((m) => ({
    default: m.PublicFaqScreen,
  })),
)
const PublicContactScreen = lazy(() =>
  import('./screens/PublicContactScreen.jsx').then((m) => ({
    default: m.PublicContactScreen,
  })),
)
const PublicTermsScreen = lazy(() =>
  import('./screens/PublicTermsScreen.jsx').then((m) => ({
    default: m.PublicTermsScreen,
  })),
)
const VerifyEmailScreen = lazy(() =>
  import('./screens/VerifyEmailScreen.jsx').then((m) => ({
    default: m.VerifyEmailScreen,
  })),
)
const WorkspaceShell = lazy(() =>
  import('./screens/WorkspaceShell.jsx').then((m) => ({
    default: m.WorkspaceShell,
  })),
)

const AUTH_ROUTES = new Set([
  '',
  'about',
  'pricing',
  'faq',
  'contact',
  'signup',
  'login',
  'privacy',
  'terms',
  'verify-email',
  'forgot-password',
  'reset-password',
  'accept-invite',
])

const PUBLIC_MARKETING_ROUTES = new Set([
  'root',
  'about',
  'pricing',
  'faq',
  'contact',
  'privacy',
  'terms',
])

const RECOVERY_ROUTES = new Set(['login', 'signup'])

function safeDecodeSegment(value) {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

function parseInspectParam(rawInspect) {
  const cleaned = String(rawInspect || '').trim()
  if (!cleaned) {
    return { inspectId: null, inspectPane: '' }
  }
  if (/^\d+$/.test(cleaned)) {
    const num = Number(cleaned)
    return { inspectId: num > 0 ? num : null, inspectPane: '' }
  }
  const match = cleaned.match(/^([a-zA-Z_-]+):(\d+)$/)
  if (match) {
    const mappedPane = INSPECTABLE_OBJECT_PANES[match[1].toLowerCase()] || ''
    const num = Number(match[2])
    return {
      inspectId: num > 0 ? num : null,
      inspectPane: mappedPane,
    }
  }
  return { inspectId: null, inspectPane: '' }
}

function parseLocation(locationObj) {
  const pathname = locationObj?.pathname || '/'
  const search = locationObj?.search || ''
  const trimmed = pathname.replace(/^\/+|\/+$/g, '')
  const segments = trimmed ? trimmed.split('/').filter(Boolean) : []
  const firstSegment = segments[0] || ''
  const params = new URLSearchParams(search)
  const token = params.get('token') || ''

  if (AUTH_ROUTES.has(firstSegment)) {
    return {
      route: firstSegment || 'root',
      slug: null,
      pane: '',
      subtab: '',
      inspectId: null,
      viewId: null,
      page: 1,
      token,
    }
  }

  const queryPane = params.get('pane') || ''
  const querySubtab = params.get('tab') || ''
  const { inspectId, inspectPane } = parseInspectParam(params.get('inspect'))
  const rawView = Number(params.get('view'))
  const viewId = Number.isInteger(rawView) && rawView > 0 ? rawView : null
  const rawPage = Number(params.get('page'))
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1
  const rawPane = safeDecodeSegment(segments[1] || queryPane || '').toLowerCase()
  const resolvedPane = rawPane || inspectPane || 'dashboard'

  return {
    route: 'workspace',
    slug: safeDecodeSegment(firstSegment),
    pane: resolvedPane,
    subtab: safeDecodeSegment(segments[2] || querySubtab || '').toLowerCase(),
    inspectId,
    viewId,
    page,
    token: '',
  }
}

function App() {
  const [routeState, setRouteState] = useState(() =>
    parseLocation(window.location)
  )
  const [workspaceData, setWorkspaceData] = useState(null)
  const [fetchedSlugState, setFetchedSlugState] = useState({
    slug: null,
    status: 'idle',
    error: '',
    unverifiedEmail: '',
  })
  const [sessionRecoveryChecked, setSessionRecoveryChecked] = useState(false)
  const [publicSessionChecked, setPublicSessionChecked] = useState(false)
  const [initialSignupSession, setInitialSignupSession] = useState(null)
  const [sessionNotice, setSessionNotice] = useState('')
  const [sessionSuccessNotice, setSessionSuccessNotice] = useState('')
  const [resendFeedback, setResendFeedback] = useState('')
  const [resending, setResending] = useState(false)
  const [permissionsRevision, setPermissionsRevision] = useState(0)
  const [permissionsToast, setPermissionsToast] = useState('')
  const permissionsVersionRef = useRef('')
  const syncInFlightRef = useRef(false)
  const toastTimerRef = useRef(null)

  const currentPermissionsVersion =
    workspaceData?.permissions_version ||
    workspaceData?.permissions?.permissions_version ||
    ''

  useEffect(() => {
    permissionsVersionRef.current = currentPermissionsVersion
  }, [currentPermissionsVersion])

  const showPermissionsToast = useCallback((message) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current)
    }
    setPermissionsToast(message)
    toastTimerRef.current = setTimeout(() => {
      setPermissionsToast('')
      toastTimerRef.current = null
    }, 4500)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    }
  }, [])

  const activeSlug = routeState.slug
  useEffect(() => {
    setActiveWorkspaceScope(activeSlug || '')
  }, [activeSlug])

  const isRecoveryRoute = !activeSlug && RECOVERY_ROUTES.has(routeState.route)
  const isPublicMarketingRoute =
    !activeSlug && PUBLIC_MARKETING_ROUTES.has(routeState.route)
  const isAlreadyVerifiedForActiveSlug = Boolean(
    activeSlug &&
      workspaceData?.workspace?.slug === activeSlug &&
      workspaceData?.user?.email_verified
  )

  function navigateTo(nextUrl, { replace = false } = {}) {
    setResendFeedback('')
    setSessionNotice('')
    setSessionSuccessNotice('')
    if (nextUrl !== window.location.pathname + window.location.search) {
      if (replace) {
        window.history.replaceState({}, '', nextUrl)
      } else {
        window.history.pushState({}, '', nextUrl)
      }
    }
    setRouteState(parseLocation(window.location))
  }

  function handleNavigatePane(paneId, subtabId = '', options = {}) {
    if (!activeSlug) return
    const samePane = (paneId || 'dashboard').toLowerCase() === (routeState.pane || 'dashboard').toLowerCase()
    const nextPath = buildWorkspacePath(activeSlug, paneId, subtabId, {
      inspect: options.inspect,
      viewId: options.viewId !== undefined ? options.viewId : samePane ? routeState.viewId : null,
      page: options.page !== undefined ? options.page : samePane ? routeState.page : 1,
    })
    navigateTo(nextPath, { replace: Boolean(options.replace) })
  }

  function handleInspectRecord(recordId, options = {}) {
    if (!activeSlug || !recordId) return
    const targetPane = options.paneId || routeState.pane || 'dashboard'
    const samePane = targetPane === (routeState.pane || 'dashboard')
    const targetSubtab =
      options.subtabId !== undefined
        ? options.subtabId
        : samePane
          ? routeState.subtab || ''
          : targetPane === 'deals'
            ? 'kanban'
            : ''
    const nextPath = buildWorkspacePath(activeSlug, targetPane, targetSubtab, {
      inspect: recordId,
      viewId: samePane ? routeState.viewId : null,
      page: samePane ? routeState.page : 1,
    })
    navigateTo(nextPath, { replace: Boolean(options.replace) })
  }

  function handleCloseInspect(options = {}) {
    if (!activeSlug) return
    const currentPane = routeState.pane || 'dashboard'
    const currentSubtab = routeState.subtab || ''
    const nextPath = buildWorkspacePath(activeSlug, currentPane, currentSubtab, {
      viewId: routeState.viewId,
      page: routeState.page,
    })
    navigateTo(nextPath, { replace: Boolean(options.replace) })
  }

  function handleViewUrlChange(nextViewId) {
    if (!activeSlug) return
    const nextPath = buildWorkspacePath(
      activeSlug,
      routeState.pane || 'dashboard',
      routeState.subtab || '',
      {
        viewId: nextViewId || null,
        page: 1,
        inspect: routeState.inspectId,
      },
    )
    navigateTo(nextPath, { replace: true })
  }

  function handlePageUrlChange(nextPage) {
    if (!activeSlug) return
    const nextPath = buildWorkspacePath(
      activeSlug,
      routeState.pane || 'dashboard',
      routeState.subtab || '',
      {
        viewId: routeState.viewId,
        page: nextPage,
        inspect: routeState.inspectId,
      },
    )
    navigateTo(nextPath, { replace: true })
  }

  function handleWorkspaceUpdated(nextData) {
    if (!nextData) return
    if (activeSlug) {
      invalidateWorkspaceClientCache(activeSlug, ['dashboard', 'options', 'packs', 'pipelines'])
    }
    const nextWorkspace = nextData.workspace || nextData
    const nextPermVer =
      nextData.permissions_version ||
      nextData.permissions?.permissions_version ||
      ''
    setWorkspaceData((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        workspace: {
          ...prev.workspace,
          ...nextWorkspace,
        },
        ...(nextData.role ? { role: nextData.role } : {}),
        ...(nextData.permissions ? { permissions: nextData.permissions } : {}),
        ...(nextPermVer ? { permissions_version: nextPermVer } : {}),
        ...(nextData.user ? { user: { ...prev.user, ...nextData.user } } : {}),
        ...(nextData.seat_billing ? { seat_billing: { ...(prev.seat_billing || {}), ...nextData.seat_billing } } : {}),
      }
    })
  }

  useEffect(() => {
    function handlePopState() {
      setResendFeedback('')
      setSessionNotice('')
      const nextRoute = parseLocation(window.location)
      setRouteState(nextRoute)
      if (!nextRoute.slug && RECOVERY_ROUTES.has(nextRoute.route)) {
        setSessionRecoveryChecked(false)
      }
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  useEffect(() => {
    if (
      !isPublicMarketingRoute ||
      publicSessionChecked ||
      (workspaceData?.workspace?.slug && workspaceData?.user?.email_verified)
    ) {
      return
    }

    let cancelled = false

    fetchAuthSession()
      .then(({ response: res, data: body }) => {
        if (cancelled) return
        if (res.ok && body?.authenticated && body?.workspace?.slug) {
          setWorkspaceData(body)
          setFetchedSlugState({
            slug: body.workspace.slug,
            status: 'open',
            unverifiedEmail: '',
            error: '',
          })
        }
        setPublicSessionChecked(true)
      })
      .catch(() => {
        if (!cancelled) {
          setPublicSessionChecked(true)
        }
      })

    return () => {
      cancelled = true
    }
  }, [isPublicMarketingRoute, publicSessionChecked, workspaceData])

  useEffect(() => {
    if (!isRecoveryRoute || sessionRecoveryChecked) {
      return
    }

    let cancelled = false

    fetchAuthSession()
      .then(({ response: res, data: body }) => {
        if (cancelled) return

        if (res.ok && body?.authenticated && body?.workspace?.slug) {
          const targetSlug = body.workspace.slug
          setWorkspaceData(body)
          setInitialSignupSession(null)
          setFetchedSlugState({
            slug: targetSlug,
            status: 'open',
            unverifiedEmail: '',
            error: '',
          })
          setSessionRecoveryChecked(true)
          window.history.replaceState({}, '', `/${targetSlug}`)
          setRouteState(parseLocation(window.location))
          if (body.workspace?.name) {
            document.title = `jojoCRM — ${body.workspace.name}`
          }
          return
        }

        if (res.ok && body?.verification_required && body?.workspace?.slug) {
          if (routeState.route === 'signup') {
            setInitialSignupSession({
              verificationRequired: true,
              email: body.email || '',
              workspace: body.workspace,
            })
            setSessionRecoveryChecked(true)
            return
          }
          const targetSlug = body.workspace.slug
          setFetchedSlugState({
            slug: targetSlug,
            status: 'unverified',
            unverifiedEmail: body.email || '',
            error:
              body.error ||
              'Verify your email address from the verification message before opening this workspace.',
          })
          setSessionRecoveryChecked(true)
          window.history.replaceState({}, '', `/${targetSlug}`)
          setRouteState(parseLocation(window.location))
          return
        }

        setInitialSignupSession(null)
        setSessionRecoveryChecked(true)
      })
      .catch(() => {
        if (!cancelled) {
          setInitialSignupSession(null)
          setSessionRecoveryChecked(true)
        }
      })

    return () => {
      cancelled = true
    }
  }, [isRecoveryRoute, sessionRecoveryChecked, routeState.route])

  useEffect(() => {
    if (!activeSlug) {
      if (routeState.route === 'login') {
        document.title = 'jojoCRM — Sign In'
      } else if (routeState.route === 'signup') {
        document.title = 'jojoCRM — Create Workspace'
      } else if (routeState.route === 'about') {
        document.title = 'jojoCRM — About'
      } else if (routeState.route === 'pricing') {
        document.title = 'jojoCRM — Pricing (GHS Per-Seat Billing)'
      } else if (routeState.route === 'faq') {
        document.title = 'jojoCRM — FAQ'
      } else if (routeState.route === 'contact') {
        document.title = 'jojoCRM — Contact'
      } else if (routeState.route === 'privacy') {
        document.title = 'jojoCRM — Privacy Notice & Processing Terms'
      } else if (routeState.route === 'terms') {
        document.title = 'jojoCRM — Terms & Agreement'
      } else if (routeState.route === 'verify-email') {
        document.title = 'jojoCRM — Verify Email'
      } else if (routeState.route === 'forgot-password') {
        document.title = 'jojoCRM — Reset Password'
      } else if (routeState.route === 'reset-password') {
        document.title = 'jojoCRM — Set New Password'
      } else if (routeState.route === 'accept-invite') {
        document.title = 'jojoCRM — Accept Invitation'
      } else {
        document.title = 'jojoCRM — Ghana-Ready AI CRM'
      }
      return
    }

    if (isAlreadyVerifiedForActiveSlug) {
      document.title = `jojoCRM — ${workspaceData.workspace.name}`
      return
    }

    let cancelled = false

    fetchWorkspaceDetail(activeSlug)
      .then(({ response: res, data: body }) => {
        if (cancelled) return

        if (!res.ok) {
          if (res.status === 403 && body.verification_required) {
            setFetchedSlugState({
              slug: activeSlug,
              status: 'unverified',
              unverifiedEmail: body.email || '',
              error:
                body.error ||
                'Verify your email address from the verification message before opening this workspace.',
            })
            return
          }
          if (res.status === 401) {
            setFetchedSlugState({
              slug: activeSlug,
              status: 'unauthenticated',
              unverifiedEmail: '',
              error:
                body.error ||
                'Sign in with a verified account to open this workspace.',
            })
            return
          }
          setFetchedSlugState({
            slug: activeSlug,
            status: 'closed',
            unverifiedEmail: '',
            error: body.error || 'Could not load workspace details.',
          })
          return
        }

        setWorkspaceData(body)
        setFetchedSlugState({
          slug: activeSlug,
          status: 'open',
          unverifiedEmail: '',
          error: '',
        })
        if (body.workspace?.name) {
          document.title = `jojoCRM — ${body.workspace.name}`
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFetchedSlugState({
            slug: activeSlug,
            status: 'closed',
            unverifiedEmail: '',
            error: 'Could not load workspace details.',
          })
        }
      })

    return () => {
      cancelled = true
    }
  }, [
    activeSlug,
    isAlreadyVerifiedForActiveSlug,
    routeState.route,
    workspaceData,
  ])

  function handleAuthenticatedWorkspace(data) {
    const slug = data.workspace.slug
    clearWorkspaceClientCaches({ broadcast: false })
    setActiveWorkspaceScope(slug)
    setWorkspaceData(data)
    setFetchedSlugState({
      slug,
      status: 'open',
      unverifiedEmail: '',
      error: '',
    })
    setSessionRecoveryChecked(true)
    setSessionNotice('')
    navigateTo(`/${slug}`)
  }

  function handleUserUpdated(nextUser) {
    if (!nextUser) return
    setWorkspaceData((prev) =>
      prev ? { ...prev, user: { ...prev.user, ...nextUser } } : prev
    )
  }

  const handleThemeUpdated = useCallback((nextThemeBundle) => {
    if (!nextThemeBundle) return
    if (nextThemeBundle.effective) {
      applyEffectiveTheme(nextThemeBundle.effective)
    }
    setWorkspaceData((prev) =>
      prev ? { ...prev, theme: nextThemeBundle } : prev
    )
  }, [])

  useEffect(() => {
    if (workspaceData?.theme?.effective) {
      applyEffectiveTheme(workspaceData.theme.effective)
    }
  }, [workspaceData?.theme])

  const handleSessionExpired = useCallback((message = '') => {
    clearWorkspaceClientCaches({ broadcast: false })
    clearAllOfflineQueuesForUser()
    setWorkspaceData(null)
    setFetchedSlugState({
      slug: null,
      status: 'idle',
      unverifiedEmail: '',
      error: '',
    })
    setSessionRecoveryChecked(true)
    setSessionNotice(
      message || 'Your session has ended. Sign in again to continue.'
    )
    window.history.replaceState({}, '', '/login')
    setRouteState(parseLocation(window.location))
  }, [])

  const syncLivePermissions = useCallback(
    async ({ viaSession = false } = {}) => {
      if (!activeSlug || !isAlreadyVerifiedForActiveSlug || syncInFlightRef.current) {
        return
      }
      syncInFlightRef.current = true
      try {
        const result = viaSession
          ? await fetchAuthSession()
          : await fetchWorkspaceDetail(activeSlug)
        const { response, data } = result
        if (response.status === 401 || (viaSession && response.ok && data?.authenticated === false)) {
          handleSessionExpired(data?.error || data?.detail)
          return
        }
        if (!response.ok || !data?.permissions) return
        const nextVersion =
          data.permissions_version || data.permissions?.permissions_version || ''
        if (nextVersion && nextVersion !== permissionsVersionRef.current) {
          permissionsVersionRef.current = nextVersion
          setWorkspaceData((prev) =>
            prev
              ? {
                  ...prev,
                  workspace: {
                    ...prev.workspace,
                    ...(data.workspace || {}),
                  },
                  role: data.role || prev.role,
                  permissions: data.permissions,
                  permissions_version: nextVersion,
                  ...(data.seat_billing ? { seat_billing: data.seat_billing } : {}),
                  ...(data.user ? { user: { ...prev.user, ...data.user } } : {}),
                }
              : data,
          )
          setPermissionsRevision((prev) => prev + 1)
          const roleName = data.role?.name || data.permissions?.role_name || ''
          showPermissionsToast(
            roleName
              ? `Your workspace permissions were updated (${roleName}).`
              : 'Your workspace permissions were updated.',
          )
        }
      } catch {
        // Ignore transient network failures during background permission sync.
      } finally {
        syncInFlightRef.current = false
      }
    },
    [
      activeSlug,
      isAlreadyVerifiedForActiveSlug,
      handleSessionExpired,
      showPermissionsToast,
    ],
  )

  useEffect(() => {
    if (!activeSlug || !isAlreadyVerifiedForActiveSlug) return undefined

    const unsubscribe = subscribePermissionsVersion((incomingVersion) => {
      if (
        incomingVersion &&
        permissionsVersionRef.current &&
        incomingVersion !== permissionsVersionRef.current
      ) {
        syncLivePermissions({ viaSession: false })
      }
    })

    function handleWorkspaceUnpaidEvent(event) {
      const detail = event?.detail || {}
      setWorkspaceData((prev) => {
        if (!prev) return prev
        return {
          ...prev,
          permissions: {
            ...(prev.permissions || {}),
            workspace_read_only: true,
          },
          seat_billing: {
            ...(prev.seat_billing || {}),
            status: 'unpaid',
            is_unpaid: true,
            read_only: true,
          },
        }
      })
      if (detail?.error) {
        showPermissionsToast(detail.error)
      }
    }

    function handleSeatBillingUpdatedEvent(event) {
      const sub = event?.detail
      if (sub && typeof sub === 'object' && typeof sub.status === 'string') {
        const nextUnpaid = Boolean(sub.is_unpaid || sub.status === 'unpaid')
        setWorkspaceData((prev) => {
          if (!prev) return prev
          const prevUnpaid = Boolean(
            prev.permissions?.workspace_read_only ||
              prev.seat_billing?.is_unpaid ||
              prev.seat_billing?.status === 'unpaid',
          )
          if (prevUnpaid !== nextUnpaid) {
            setPermissionsRevision((r) => r + 1)
          }
          return {
            ...prev,
            permissions: {
              ...(prev.permissions || {}),
              workspace_read_only: nextUnpaid,
            },
            seat_billing: {
              ...(prev.seat_billing || {}),
              ...sub,
              is_unpaid: nextUnpaid,
              read_only: nextUnpaid,
            },
          }
        })
      }
    }

    window.addEventListener('jojocrm:workspace-unpaid', handleWorkspaceUnpaidEvent)
    window.addEventListener('jojocrm:seat-billing-updated', handleSeatBillingUpdatedEvent)

    function handleReconnectedEvent(event) {
      const slug = event?.detail?.workspaceSlug || activeSlug
      if (slug) {
        invalidateWorkspaceClientCache(slug)
      }
      setPermissionsRevision((prev) => prev + 1)
      syncLivePermissions({ viaSession: true })
    }
    window.addEventListener('jojocrm:reconnected', handleReconnectedEvent)

    let lastFocusSyncAt = 0
    function handleFocusOrVisible() {
      if (document.visibilityState === 'visible') {
        const now = Date.now()
        if (now - lastFocusSyncAt < 4000) return
        lastFocusSyncAt = now
        syncLivePermissions({ viaSession: true })
      }
    }

    window.addEventListener('focus', handleFocusOrVisible)
    document.addEventListener('visibilitychange', handleFocusOrVisible)
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        syncLivePermissions({ viaSession: true })
      }
    }, 12000)

    return () => {
      unsubscribe()
      window.removeEventListener('jojocrm:workspace-unpaid', handleWorkspaceUnpaidEvent)
      window.removeEventListener('jojocrm:seat-billing-updated', handleSeatBillingUpdatedEvent)
      window.removeEventListener('jojocrm:reconnected', handleReconnectedEvent)
      window.removeEventListener('focus', handleFocusOrVisible)
      document.removeEventListener('visibilitychange', handleFocusOrVisible)
      window.clearInterval(intervalId)
    }
  }, [activeSlug, isAlreadyVerifiedForActiveSlug, syncLivePermissions, showPermissionsToast])

  const handleWorkspaceDeleted = useCallback((message = '') => {
    clearWorkspaceClientCaches({ broadcast: true })
    clearAllOfflineQueuesForUser()
    setWorkspaceData(null)
    setInitialSignupSession(null)
    setFetchedSlugState({
      slug: null,
      status: 'idle',
      unverifiedEmail: '',
      error: '',
    })
    setSessionRecoveryChecked(true)
    setSessionNotice('')
    setSessionSuccessNotice(
      message || 'Your workspace has been permanently deleted.',
    )
    window.history.replaceState({}, '', '/login')
    setRouteState(parseLocation(window.location))
  }, [])

  async function handleLogout() {
    try {
      await apiPost('/api/v1/logout/')
    } catch {
      // Proceed to login screen even if network fails
    }
    clearWorkspaceClientCaches({ broadcast: true })
    clearAllOfflineQueuesForUser()
    setWorkspaceData(null)
    setInitialSignupSession(null)
    setFetchedSlugState({
      slug: null,
      status: 'idle',
      unverifiedEmail: '',
      error: '',
    })
    setSessionRecoveryChecked(true)
    setPublicSessionChecked(true)
    setSessionNotice('')
    navigateTo('/login')
  }

  async function handleResendFromGate() {
    const targetEmail = fetchedSlugState.unverifiedEmail
    if (!targetEmail) return
    setResending(true)
    setResendFeedback('')
    try {
      const { response, data } = await apiPost('/api/v1/resend-verification/', {
        email: targetEmail,
      })
      if (!response.ok) {
        setFetchedSlugState((prev) => ({
          ...prev,
          error: data.error || 'Could not resend verification message.',
        }))
      } else {
        setResendFeedback(
          data.message || 'A new verification message has been sent.'
        )
      }
    } catch {
      setFetchedSlugState((prev) => ({
        ...prev,
        error: 'Unable to reach the server. Please try again.',
      }))
    } finally {
      setResending(false)
    }
  }

  function renderContent() {
    if (!activeSlug) {
      if (isRecoveryRoute && !sessionRecoveryChecked) {
        return (
          <AuthCardShell
            eyebrow="jojoCRM"
            title="Checking session..."
            subtitle="Opening your workspace if you are already signed in."
          />
        )
      }
      const authedSlug = workspaceData?.user?.email_verified
        ? workspaceData?.workspace?.slug || ''
        : ''
      const authedName = workspaceData?.user?.email_verified
        ? workspaceData?.workspace?.name || ''
        : ''

      if (routeState.route === 'root') {
        return (
          <PublicHomeScreen
            authenticatedWorkspaceSlug={authedSlug}
            authenticatedWorkspaceName={authedName}
            onNavigate={navigateTo}
          />
        )
      }
      if (routeState.route === 'about') {
        return (
          <PublicAboutScreen
            authenticatedWorkspaceSlug={authedSlug}
            authenticatedWorkspaceName={authedName}
            onNavigate={navigateTo}
          />
        )
      }
      if (routeState.route === 'pricing') {
        return (
          <PublicPricingScreen
            authenticatedWorkspaceSlug={authedSlug}
            authenticatedWorkspaceName={authedName}
            onNavigate={navigateTo}
          />
        )
      }
      if (routeState.route === 'faq') {
        return (
          <PublicFaqScreen
            authenticatedWorkspaceSlug={authedSlug}
            authenticatedWorkspaceName={authedName}
            onNavigate={navigateTo}
          />
        )
      }
      if (routeState.route === 'contact') {
        return (
          <PublicContactScreen
            authenticatedWorkspaceSlug={authedSlug}
            authenticatedWorkspaceName={authedName}
            onNavigate={navigateTo}
          />
        )
      }
      if (routeState.route === 'terms') {
        return (
          <PublicTermsScreen
            authenticatedWorkspaceSlug={authedSlug}
            authenticatedWorkspaceName={authedName}
            onNavigate={navigateTo}
          />
        )
      }
      if (routeState.route === 'login') {
        return (
          <LoginScreen
            key={sessionNotice || sessionSuccessNotice || 'login'}
            initialError={sessionNotice}
            initialSuccess={sessionSuccessNotice}
            onLoginSuccess={handleAuthenticatedWorkspace}
            onNavigate={navigateTo}
          />
        )
      }
      if (routeState.route === 'privacy') {
        return (
          <PrivacyNoticeScreen
            activeWorkspaceSlug={authedSlug}
            activeWorkspaceName={authedName}
            onNavigate={navigateTo}
          />
        )
      }
      if (routeState.route === 'verify-email') {
        return (
          <VerifyEmailScreen
            token={routeState.token}
            onVerifiedSuccess={handleAuthenticatedWorkspace}
            onNavigate={navigateTo}
          />
        )
      }
      if (routeState.route === 'forgot-password') {
        return <ForgotPasswordScreen onNavigate={navigateTo} />
      }
      if (routeState.route === 'reset-password') {
        return (
          <ResetPasswordScreen
            token={routeState.token}
            onResetSuccess={handleAuthenticatedWorkspace}
            onNavigate={navigateTo}
          />
        )
      }
      if (routeState.route === 'accept-invite') {
        return (
          <AcceptInviteScreen
            token={routeState.token}
            onAcceptSuccess={handleAuthenticatedWorkspace}
            onNavigate={navigateTo}
          />
        )
      }
      return (
        <SignupScreen
          initialSessionInfo={initialSignupSession}
          onSignedOut={() => setInitialSignupSession(null)}
          onSignupSuccess={handleAuthenticatedWorkspace}
          onNavigate={navigateTo}
        />
      )
    }

    const effectiveStatus = isAlreadyVerifiedForActiveSlug
      ? 'open'
      : fetchedSlugState.slug === activeSlug
        ? fetchedSlugState.status
        : 'loading'

    const effectiveError =
      fetchedSlugState.slug === activeSlug ? fetchedSlugState.error : ''
    const effectiveUnverifiedEmail =
      fetchedSlugState.slug === activeSlug
        ? fetchedSlugState.unverifiedEmail
        : ''

    if (effectiveStatus !== 'open') {
      return (
        <AuthCardShell
          eyebrow={`/${activeSlug}`}
          eyebrowUppercase={false}
          title={
            effectiveStatus === 'loading'
              ? 'Checking workspace access...'
              : 'Workspace is closed'
          }
          subtitle={
            effectiveStatus === 'loading'
              ? 'Confirming your session and email verification status.'
              : 'This workspace is only accessible to a signed-in account with a verified email address.'
          }
        >
          <FeedbackNotice message={effectiveError} tone="danger" />
          <FeedbackNotice message={resendFeedback} tone="success" />

          {effectiveStatus === 'unverified' && effectiveUnverifiedEmail && (
            <Button
              type="button"
              variant="secondary"
              disabled={resending}
              onClick={handleResendFromGate}
              className="w-full py-2 text-xs font-medium"
            >
              {resending
                ? 'Sending verification email...'
                : 'Resend verification email'}
            </Button>
          )}

          {effectiveStatus !== 'loading' && (
            <div className="flex items-center space-x-2 pt-1">
              <Button
                type="button"
                variant="primary"
                onClick={() => navigateTo('/login')}
                className="flex-1 py-2 text-xs font-medium"
              >
                Sign in
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => navigateTo('/signup')}
                className="flex-1 py-2 text-xs font-medium"
              >
                Create workspace
              </Button>
            </div>
          )}
        </AuthCardShell>
      )
    }

    return (
      <WorkspaceShell
        workspace={
          workspaceData?.workspace?.slug === activeSlug
            ? workspaceData.workspace
            : { name: activeSlug, slug: activeSlug }
        }
        user={workspaceData?.user}
        permissions={workspaceData?.permissions}
        seatBilling={workspaceData?.seat_billing || null}
        permissionsRevision={permissionsRevision}
        permissionsToast={permissionsToast}
        onDismissPermissionsToast={() => setPermissionsToast('')}
        activePane={routeState.pane || 'dashboard'}
        activeSubtab={routeState.subtab || ''}
        activeViewId={routeState.viewId ?? null}
        activePage={routeState.page ?? 1}
        inspectRecordId={routeState.inspectId ?? null}
        onNavigatePane={handleNavigatePane}
        onInspectRecord={handleInspectRecord}
        onCloseInspect={handleCloseInspect}
        onViewUrlChange={handleViewUrlChange}
        onPageUrlChange={handlePageUrlChange}
        onWorkspaceUpdated={handleWorkspaceUpdated}
        themeData={workspaceData?.theme || null}
        onThemeUpdated={handleThemeUpdated}
        errorMessage={effectiveError}
        onLogout={handleLogout}
        onWorkspaceDeleted={handleWorkspaceDeleted}
        onUserUpdated={handleUserUpdated}
        onSessionExpired={handleSessionExpired}
      />
    )
  }

  return (
    <>
      <Suspense
        fallback={
          <div className="min-h-screen w-full p-6 max-w-4xl mx-auto">
            <ViewSkeleton label="Loading view" />
          </div>
        }
      >
        {renderContent()}
      </Suspense>
      <CrmTooltipLayer />
    </>
  )
}

export default App
