import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react'
import { AppearancePopover } from '../components/AppearancePopover.jsx'
import { AuditLogDrawer } from '../components/AuditLogDrawer.jsx'
import { BillingExpiryWarningBanner } from '../components/BillingExpiryWarningBanner.jsx'
import { JojoChatDrawer } from '../components/ai/JojoChatDrawer.jsx'
import { JojoIcon } from '../components/ai/JojoIcon.jsx'
import { Button } from '../components/Button.jsx'
import { Card } from '../components/Card.jsx'
import { GlobalSearchBar } from '../components/GlobalSearchBar.jsx'
import { CustomTableIcon } from '../components/Icons.jsx'
import { ViewSkeleton } from '../components/LoadingSkeleton.jsx'
import { Modal } from '../components/Modal.jsx'
import { NotificationCenterPopover } from '../components/NotificationCenterPopover.jsx'
import { OfflineStatusBanner } from '../components/OfflineStatusBanner.jsx'
import { ThemeToggleButton } from '../components/ThemeToggleButton.jsx'
import { UnpaidWorkspaceBanner } from '../components/UnpaidWorkspaceBanner.jsx'
import { UserAvatar } from '../components/UserAvatar.jsx'
import { WorkspaceLogoMark } from '../components/WorkspaceLogoMark.jsx'
import { useMailboxAutoSync } from '../hooks/useMailboxAutoSync.js'
import { fetchAutomations } from '../service/automationService.js'
import {
  fetchCrmOptions,
  fetchDashboardSummary,
  getObjectRights,
  listCrmRecords,
} from '../service/crmService.js'
import { listCustomTables } from '../service/customTableService.js'
import {
  fetchSeatBillingOverview,
  formatBillingStatusBadge,
} from '../service/seatBillingService.js'
import { fetchSmsWalletOverview, formatGhs } from '../service/smsWalletService.js'
import {
  buildSidebarGroups,
  getActiveTableSummary,
  resolvePaneState,
} from '../utils/catalog.js'

const PANE_CHUNK_LOADERS = {
  accounts: () => import('./AccountsPane.jsx'),
  activities: () => import('./ActivitiesPane.jsx'),
  appointments: () => import('./AppointmentsPane.jsx'),
  automations: () => import('./AutomationsPane.jsx'),
  campaigns: () => import('./CampaignsPane.jsx'),
  contacts: () => import('./ContactsPane.jsx'),
  contracts: () => import('./ContractsPane.jsx'),
  'custom-tables': () => import('./CustomTablesPane.jsx'),
  dashboard: () => import('./DashboardPane.jsx'),
  deals: () => import('./DealsPane.jsx'),
  jobs: () => import('./JobsPane.jsx'),
  invoicing: () => import('./InvoicingPane.jsx'),
  leads: () => import('./LeadsPane.jsx'),
  policies: () => import('./PoliciesPane.jsx'),
  products: () => import('./ProductsPane.jsx'),
  suppliers: () => import('./CatalogPackPanes.jsx'),
  purchases: () => import('./CatalogPackPanes.jsx'),
  shipments: () => import('./CatalogPackPanes.jsx'),
  programs: () => import('./CatalogPackPanes.jsx'),
  enrollments: () => import('./CatalogPackPanes.jsx'),
  memberships: () => import('./CatalogPackPanes.jsx'),
  bookings: () => import('./CatalogPackPanes.jsx'),
  vehicles: () => import('./CatalogPackPanes.jsx'),
  properties: () => import('./CatalogPackPanes.jsx'),
  assets: () => import('./CatalogPackPanes.jsx'),
  settings: () => import('./SettingsPane.jsx'),
  tickets: () => import('./TicketsPane.jsx'),
  visits: () => import('./VisitsPane.jsx'),
}

const PANE_OBJECT_KEY_MAP = {
  accounts: 'account',
  activities: 'activity',
  appointments: 'appointment',
  campaigns: 'campaign',
  contacts: 'contact',
  contracts: 'contract',
  deals: 'deal',
  jobs: 'job',
  leads: 'lead',
  policies: 'policy',
  products: 'product',
  suppliers: 'supplier',
  purchases: 'purchase',
  shipments: 'shipment',
  programs: 'program',
  enrollments: 'enrollment',
  memberships: 'membership',
  bookings: 'booking',
  vehicles: 'vehicle',
  properties: 'property',
  assets: 'asset',
  tickets: 'ticket',
  visits: 'visit',
}

const AccountsPane = lazy(() =>
  PANE_CHUNK_LOADERS.accounts().then((m) => ({ default: m.AccountsPane })),
)
const ActivitiesPane = lazy(() =>
  PANE_CHUNK_LOADERS.activities().then((m) => ({ default: m.ActivitiesPane })),
)
const AppointmentsPane = lazy(() =>
  PANE_CHUNK_LOADERS.appointments().then((m) => ({ default: m.AppointmentsPane })),
)
const AutomationsPane = lazy(() =>
  PANE_CHUNK_LOADERS.automations().then((m) => ({ default: m.AutomationsPane })),
)
const CampaignsPane = lazy(() =>
  PANE_CHUNK_LOADERS.campaigns().then((m) => ({ default: m.CampaignsPane })),
)
const ContactsPane = lazy(() =>
  PANE_CHUNK_LOADERS.contacts().then((m) => ({ default: m.ContactsPane })),
)
const ContractsPane = lazy(() =>
  PANE_CHUNK_LOADERS.contracts().then((m) => ({ default: m.ContractsPane })),
)
const CustomTablesPane = lazy(() =>
  PANE_CHUNK_LOADERS['custom-tables']().then((m) => ({ default: m.CustomTablesPane })),
)
const DashboardPane = lazy(() =>
  PANE_CHUNK_LOADERS.dashboard().then((m) => ({ default: m.DashboardPane })),
)
const DealsPane = lazy(() =>
  PANE_CHUNK_LOADERS.deals().then((m) => ({ default: m.DealsPane })),
)
const JobsPane = lazy(() =>
  PANE_CHUNK_LOADERS.jobs().then((m) => ({ default: m.JobsPane })),
)
const InvoicingPane = lazy(() =>
  PANE_CHUNK_LOADERS.invoicing().then((m) => ({ default: m.InvoicingPane })),
)
const LeadsPane = lazy(() =>
  PANE_CHUNK_LOADERS.leads().then((m) => ({ default: m.LeadsPane })),
)
const PoliciesPane = lazy(() =>
  PANE_CHUNK_LOADERS.policies().then((m) => ({ default: m.PoliciesPane })),
)
const ProductsPane = lazy(() =>
  PANE_CHUNK_LOADERS.products().then((m) => ({ default: m.ProductsPane })),
)
const SuppliersPane = lazy(() =>
  PANE_CHUNK_LOADERS.suppliers().then((m) => ({ default: m.SuppliersPane })),
)
const PurchasesPane = lazy(() =>
  PANE_CHUNK_LOADERS.purchases().then((m) => ({ default: m.PurchasesPane })),
)
const ShipmentsPane = lazy(() =>
  PANE_CHUNK_LOADERS.shipments().then((m) => ({ default: m.ShipmentsPane })),
)
const ProgramsPane = lazy(() =>
  PANE_CHUNK_LOADERS.programs().then((m) => ({ default: m.ProgramsPane })),
)
const EnrollmentsPane = lazy(() =>
  PANE_CHUNK_LOADERS.enrollments().then((m) => ({ default: m.EnrollmentsPane })),
)
const MembershipsPane = lazy(() =>
  PANE_CHUNK_LOADERS.memberships().then((m) => ({ default: m.MembershipsPane })),
)
const BookingsPane = lazy(() =>
  PANE_CHUNK_LOADERS.bookings().then((m) => ({ default: m.BookingsPane })),
)
const VehiclesPane = lazy(() =>
  PANE_CHUNK_LOADERS.vehicles().then((m) => ({ default: m.VehiclesPane })),
)
const PropertiesPane = lazy(() =>
  PANE_CHUNK_LOADERS.properties().then((m) => ({ default: m.PropertiesPane })),
)
const AssetsPane = lazy(() =>
  PANE_CHUNK_LOADERS.assets().then((m) => ({ default: m.AssetsPane })),
)
const SettingsPane = lazy(() =>
  PANE_CHUNK_LOADERS.settings().then((m) => ({ default: m.SettingsPane })),
)
const TicketsPane = lazy(() =>
  PANE_CHUNK_LOADERS.tickets().then((m) => ({ default: m.TicketsPane })),
)
const VisitsPane = lazy(() =>
  PANE_CHUNK_LOADERS.visits().then((m) => ({ default: m.VisitsPane })),
)

function SidebarIcon({ id, isActive = false, iconKey = '' }) {
  const secondaryClass = `w-4 h-4 shrink-0 ${isActive ? '' : 'text-sub'}`.trim()

  if (id.startsWith('custom-') && iconKey) {
    return <CustomTableIcon iconKey={iconKey} className={secondaryClass} />
  }

  switch (id) {
    case 'dashboard':
      return (
        <svg className={secondaryClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
        </svg>
      )
    case 'deals':
      return (
        <svg className={secondaryClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <rect x="3" y="4" width="5" height="16" rx="1" />
          <rect x="10" y="4" width="5" height="11" rx="1" />
          <rect x="17" y="4" width="4" height="14" rx="1" />
        </svg>
      )
    case 'invoicing':
      return (
        <svg className={secondaryClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
        </svg>
      )
    case 'accounts':
      return (
        <svg className={secondaryClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path d="M3 21h18" />
          <path d="M5 21V7l8-4v18" />
          <path d="M19 21V11l-6-4" />
        </svg>
      )
    case 'contacts':
      return (
        <svg className={secondaryClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      )
    case 'leads':
      return (
        <svg className={secondaryClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
        </svg>
      )
    case 'contracts':
      return (
        <svg className={secondaryClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path d="M9 11l3 3L22 4" />
          <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
        </svg>
      )
    case 'products':
      return (
        <svg className={secondaryClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
        </svg>
      )
    case 'policies':
      return (
        <svg className={secondaryClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      )
    case 'memberships':
      return (
        <svg className={secondaryClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <line x1="2" y1="10" x2="22" y2="10" />
        </svg>
      )
    case 'activities':
      return (
        <svg className={secondaryClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path d="M9 11l3 3L22 4" />
          <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
        </svg>
      )
    case 'tickets':
      return (
        <svg className={secondaryClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      )
    case 'jobs':
      return (
        <svg className={secondaryClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <rect x="2" y="7" width="20" height="14" rx="2" />
          <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
        </svg>
      )
    case 'appointments':
      return (
        <svg className={secondaryClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
      )
    case 'visits':
      return (
        <svg className={secondaryClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
        </svg>
      )
    case 'bookings':
      return (
        <svg className={secondaryClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path d="M3 7v11m0-4h18m0 4v-8a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2" />
        </svg>
      )
    case 'programs':
      return (
        <svg className={secondaryClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      )
    case 'enrollments':
      return (
        <svg className={secondaryClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="8.5" cy="7" r="4" />
          <polyline points="17 11 19 13 23 9" />
        </svg>
      )
    case 'properties':
      return (
        <svg className={secondaryClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path d="M3 21h18" />
          <path d="M9 8h1m-1 4h1m4-4h1m-1 4h1M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16" />
        </svg>
      )
    case 'vehicles':
      return (
        <svg className={secondaryClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path d="M5 17h14v-5l-2-5H7L5 12v5z" />
          <circle cx="7.5" cy="17.5" r="1.5" />
          <circle cx="16.5" cy="17.5" r="1.5" />
        </svg>
      )
    case 'assets':
      return (
        <svg className={secondaryClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path d="M20 7l-8-4-8 4 8 4 8-4z" />
          <path d="M4 7v10l8 4 8-4V7" />
        </svg>
      )
    case 'suppliers':
      return (
        <svg className={secondaryClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        </svg>
      )
    case 'purchases':
      return (
        <svg className={secondaryClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <circle cx="9" cy="21" r="1" />
          <circle cx="20" cy="21" r="1" />
          <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
        </svg>
      )
    case 'shipments':
      return (
        <svg className={secondaryClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <rect x="1" y="3" width="15" height="13" />
          <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
          <circle cx="5.5" cy="18.5" r="2.5" />
          <circle cx="18.5" cy="18.5" r="2.5" />
        </svg>
      )
    case 'campaigns':
      return (
        <svg className={secondaryClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
          <polyline points="22,6 12,13 2,6" />
        </svg>
      )
    case 'automations':
      return (
        <svg className={secondaryClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <circle cx="12" cy="12" r="3" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      )
    case 'settings':
      return (
        <svg className={secondaryClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.05 1.42 1.2.15.04.3.05.46.05H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      )
    case 'custom-tables':
    default:
      return (
        <svg className={secondaryClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <line x1="3" y1="9" x2="21" y2="9" />
          <line x1="9" y1="21" x2="9" y2="9" />
        </svg>
      )
  }
}

export function WorkspaceShell({
  workspace,
  user,
  permissions,
  seatBilling = null,
  permissionsRevision = 0,
  permissionsToast = '',
  onDismissPermissionsToast,
  activePane = 'dashboard',
  activeSubtab = '',
  activeViewId = null,
  activePage = 1,
  inspectRecordId = null,
  onNavigatePane,
  onInspectRecord,
  onCloseInspect,
  onViewUrlChange,
  onPageUrlChange,
  onWorkspaceUpdated,
  themeData = null,
  onThemeUpdated,
  onLogout,
  onWorkspaceDeleted,
  onUserUpdated,
  onSessionExpired,
}) {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [customTablesDropdownOpen, setCustomTablesDropdownOpen] = useState(false)
  const [auditDrawerOpen, setAuditDrawerOpen] = useState(false)
  const [jojoDrawerOpen, setJojoDrawerOpen] = useState(false)
  const [jojoInitialContext, setJojoInitialContext] = useState(null)

  useEffect(() => {
    function handleOpenJojoChat(event) {
      const detail = event?.detail || null
      if (detail?.object_key && detail?.record_id) {
        setJojoInitialContext(detail)
      }
      setJojoDrawerOpen(true)
    }
    window.addEventListener('jojocrm:open-jojo-chat', handleOpenJojoChat)
    return () => window.removeEventListener('jojocrm:open-jojo-chat', handleOpenJojoChat)
  }, [])
  const [auditRefreshKey, setAuditRefreshKey] = useState(0)
  const [logoutModalOpen, setLogoutModalOpen] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const [visitPrefill, setVisitPrefill] = useState(null)
  const [visitPrefillNonce, setVisitPrefillNonce] = useState(0)
  const [policyPrefill, setPolicyPrefill] = useState(null)
  const [policyPrefillNonce, setPolicyPrefillNonce] = useState(0)
  const [ticketPrefill, setTicketPrefill] = useState(null)
  const [ticketPrefillNonce, setTicketPrefillNonce] = useState(0)
  const [purchasePrefill, setPurchasePrefill] = useState(null)
  const [purchasePrefillNonce, setPurchasePrefillNonce] = useState(0)
  const [shipmentPrefill, setShipmentPrefill] = useState(null)
  const [shipmentPrefillNonce, setShipmentPrefillNonce] = useState(0)
  const [enrollmentPrefill, setEnrollmentPrefill] = useState(null)
  const [enrollmentPrefillNonce, setEnrollmentPrefillNonce] = useState(0)
  const [quickCreateRequest, setQuickCreateRequest] = useState(null)
  const [smsWalletSummary, setSmsWalletSummary] = useState(null)
  const [liveSeatBilling, setSeatBillingSummary] = useState(null)
  const workspaceSlug = workspace?.slug || ''

  const seatBillingSummary = useMemo(() => {
    if (seatBilling && liveSeatBilling) {
      return { ...seatBilling, ...liveSeatBilling }
    }
    return liveSeatBilling || seatBilling || null
  }, [seatBilling, liveSeatBilling])

  const isWorkspaceUnpaid = Boolean(
    permissions?.workspace_read_only ||
      seatBillingSummary?.is_unpaid ||
      seatBillingSummary?.status === 'unpaid' ||
      seatBilling?.is_unpaid ||
      seatBilling?.status === 'unpaid',
  )
  const unpaidReason = String(
    seatBillingSummary?.unpaid_reason || seatBilling?.unpaid_reason || '',
  )
  const [clockNowMs, setClockNowMs] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setClockNowMs(Date.now()), 60_000)
    return () => window.clearInterval(id)
  }, [])
  const setupGraceCountdownText = useMemo(() => {
    const iso = seatBillingSummary?.setup_grace_ends_at
    if (!iso) return ''
    const diffMs = new Date(iso).getTime() - clockNowMs
    if (!Number.isFinite(diffMs) || diffMs <= 0) return ''
    const hours = Math.ceil(diffMs / 3_600_000)
    if (hours >= 48) {
      const days = Math.floor(hours / 24)
      const remHours = hours % 24
      return remHours > 0 ? `${days}d ${remHours}h remaining` : `${days}d remaining`
    }
    return `${hours}h remaining`
  }, [seatBillingSummary?.setup_grace_ends_at, clockNowMs])
  const canViewBillingTab = Boolean(
    permissions?.is_owner ||
      (seatBillingSummary?.can_view_billing_tab ??
        seatBilling?.can_view_billing_tab ??
        !seatBillingSummary?.hide_billing_from_non_owners),
  )

  const loadSmsWalletSummary = useCallback(() => {
    if (!workspaceSlug) return
    fetchSmsWalletOverview(workspaceSlug)
      .then(({ response, data }) => {
        if (response.ok && data?.wallet) {
          setSmsWalletSummary(data.wallet)
        }
      })
      .catch(() => {})
  }, [workspaceSlug])

  const loadSeatBillingSummary = useCallback(() => {
    if (!workspaceSlug) return
    fetchSeatBillingOverview(workspaceSlug)
      .then(({ response, data }) => {
        if (response.status === 403) {
          setSeatBillingSummary({ hide_billing_from_non_owners: true })
          return
        }
        if (response.ok && data?.subscription) {
          setSeatBillingSummary({
            ...data.subscription,
            expiry_warning: data.expiry_warning ?? null,
            active_seat_count: data.seats?.active_seat_count ?? 0,
          })
        }
      })
      .catch(() => {})
  }, [workspaceSlug])

  useEffect(() => {
    loadSmsWalletSummary()
    loadSeatBillingSummary()
  }, [loadSmsWalletSummary, loadSeatBillingSummary, permissionsRevision])

  useEffect(() => {
    function handleWalletEvent() {
      loadSmsWalletSummary()
    }
    function handleBillingEvent(event) {
      if (event?.detail && typeof event.detail === 'object') {
        setSeatBillingSummary((prev) => ({ ...(prev || {}), ...event.detail }))
      } else {
        loadSeatBillingSummary()
      }
    }
    window.addEventListener('jojocrm:sms-wallet-updated', handleWalletEvent)
    window.addEventListener('jojocrm:seat-billing-updated', handleBillingEvent)
    return () => {
      window.removeEventListener('jojocrm:sms-wallet-updated', handleWalletEvent)
      window.removeEventListener('jojocrm:seat-billing-updated', handleBillingEvent)
    }
  }, [loadSmsWalletSummary, loadSeatBillingSummary])

  const [notificationRefreshKey, setNotificationRefreshKey] = useState(0)

  const handleClearQuickCreate = useCallback(() => {
    setQuickCreateRequest(null)
  }, [])

  const handleAuditRecorded = useCallback(() => {
    setAuditRefreshKey((prev) => prev + 1)
    setNotificationRefreshKey((prev) => prev + 1)
  }, [])

  const preloadPane = useCallback(
    (paneId) => {
      if (!paneId) return
      const loader = PANE_CHUNK_LOADERS[paneId]
      if (loader) {
        loader().catch(() => {})
      }
      if (!workspaceSlug || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
        return
      }
      if (paneId === 'dashboard') {
        fetchDashboardSummary(workspaceSlug).catch(() => {})
        return
      }
      if (paneId === 'automations') {
        fetchAutomations(workspaceSlug).catch(() => {})
        return
      }
      if (paneId === 'custom-tables') {
        listCustomTables(workspaceSlug).catch(() => {})
        return
      }
      const objectKey = PANE_OBJECT_KEY_MAP[paneId]
      if (objectKey && getObjectRights(permissions, objectKey).canRead) {
        listCrmRecords(workspaceSlug, objectKey, { page: 1, page_size: 25 }).catch(() => {})
      }
    },
    [workspaceSlug, permissions],
  )

  useEffect(() => {
    if (!workspaceSlug) return undefined
    const warmIdle = () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return
      fetchCrmOptions(workspaceSlug).catch(() => {})
      const candidates = ['accounts', 'contacts', 'deals', 'leads', 'invoicing']
      const enabled = Array.isArray(workspace?.enabled_object_keys)
        ? new Set(workspace.enabled_object_keys)
        : null
      for (const paneId of candidates) {
        const objKey = PANE_OBJECT_KEY_MAP[paneId]
        if (enabled && objKey && !enabled.has(objKey)) continue
        PANE_CHUNK_LOADERS[paneId]?.().catch(() => {})
      }
    }
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(warmIdle, { timeout: 2500 })
      return () => window.cancelIdleCallback?.(id)
    }
    const timer = window.setTimeout(warmIdle, 1500)
    return () => window.clearTimeout(timer)
  }, [workspaceSlug, workspace?.enabled_object_keys])

  const mailboxConn = user?.mailbox_connection || null
  const isTwoWayAutoSyncEnabled = Boolean(
    mailboxConn?.connected && mailboxConn?.mode === 'two_way_sync',
  )
  useMailboxAutoSync({
    enabled: isTwoWayAutoSyncEnabled,
    onSynced: useCallback(() => {
      onUserUpdated?.()
      setAuditRefreshKey((prev) => prev + 1)
    }, [onUserUpdated]),
    onNeedsReconnect: useCallback(() => {
      onUserUpdated?.()
    }, [onUserUpdated]),
    onSessionExpired,
  })

  const handleClearVisitPrefill = useCallback(() => {
    setVisitPrefill(null)
  }, [])

  const handleClearPolicyPrefill = useCallback(() => {
    setPolicyPrefill(null)
  }, [])

  const handleClearTicketPrefill = useCallback(() => {
    setTicketPrefill(null)
  }, [])

  const handleStartRecordVisit = useCallback(
    (prefill) => {
      setMobileSidebarOpen(false)
      setVisitPrefill(prefill || {})
      setVisitPrefillNonce((prev) => prev + 1)
      onNavigatePane?.('visits', '')
    },
    [onNavigatePane],
  )

  const handleStartCreatePolicy = useCallback(
    (prefill) => {
      setMobileSidebarOpen(false)
      setPolicyPrefill(prefill || {})
      setPolicyPrefillNonce((prev) => prev + 1)
      onNavigatePane?.('policies', '')
    },
    [onNavigatePane],
  )

  const handleStartCreatePurchase = useCallback(
    (prefill) => {
      setMobileSidebarOpen(false)
      setPurchasePrefill(prefill || {})
      setPurchasePrefillNonce((prev) => prev + 1)
      onNavigatePane?.('purchases', '')
    },
    [onNavigatePane],
  )

  const handleClearPurchasePrefill = useCallback(() => {
    setPurchasePrefill(null)
  }, [])

  const handleStartCreateShipment = useCallback(
    (prefill) => {
      setMobileSidebarOpen(false)
      setShipmentPrefill(prefill || {})
      setShipmentPrefillNonce((prev) => prev + 1)
      onNavigatePane?.('shipments', '')
    },
    [onNavigatePane],
  )

  const handleClearShipmentPrefill = useCallback(() => {
    setShipmentPrefill(null)
  }, [])

  const handleStartCreateEnrollment = useCallback(
    (prefill) => {
      setMobileSidebarOpen(false)
      setEnrollmentPrefill(prefill || {})
      setEnrollmentPrefillNonce((prev) => prev + 1)
      onNavigatePane?.('enrollments', '')
    },
    [onNavigatePane],
  )

  const handleClearEnrollmentPrefill = useCallback(() => {
    setEnrollmentPrefill(null)
  }, [])

  const handleStartCreateTicket = useCallback(
    (prefill) => {
      setMobileSidebarOpen(false)
      setTicketPrefill(prefill || {})
      setTicketPrefillNonce((prev) => prev + 1)
      onNavigatePane?.('tickets', '')
    },
    [onNavigatePane],
  )

  const handleSelectGlobalSearchCommand = useCallback(
    (cmd) => {
      if (!cmd) return
      setMobileSidebarOpen(false)
      if (cmd.action === 'open_audit_log') {
        setAuditDrawerOpen(true)
        return
      }
      if (cmd.pane_id) {
        onNavigatePane?.(cmd.pane_id, cmd.subtab || '')
      }
    },
    [onNavigatePane],
  )

  const handleGlobalQuickCreate = useCallback(
    (qc) => {
      if (!qc?.pane_id) return
      setMobileSidebarOpen(false)
      setQuickCreateRequest({
        objectKey: qc.object_key,
        prefill: qc.prefill || {},
        nonce: Date.now(),
      })
      onNavigatePane?.(qc.pane_id, qc.object_key === 'deal' ? 'list' : '')
    },
    [onNavigatePane],
  )

  const sidebarGroups = useMemo(
    () => buildSidebarGroups(workspace).filter((group) => group.visibleItems.length > 0),
    [workspace],
  )
  const resolvedPane = useMemo(
    () => resolvePaneState(activePane, activeSubtab, workspace),
    [activePane, activeSubtab, workspace],
  )
  const activeTablesSummary = useMemo(
    () => getActiveTableSummary(workspace),
    [workspace],
  )

  const workspaceName = workspace?.name || 'Workspace'
  const roleLabel =
    permissions?.role_name || (permissions?.is_owner ? 'Owner' : 'Staff')
  const canManageUsers = Boolean(
    permissions?.can_manage_users_and_roles ?? permissions?.can_manage_invites,
  )
  const activeEntryLabel = resolvedPane.item?.label || 'Workspace'
  const activeSubtabObj =
    resolvedPane.item?.subtabs?.find((tab) => tab.id === resolvedPane.subtab) || null

  function selectPane(paneId, subtabId = '', options = {}) {
    setMobileSidebarOpen(false)
    onNavigatePane?.(paneId, subtabId, options)
  }

  function handleOpenLinkedRecord(paneId, recordId, subtabId = '') {
    if (!paneId || !recordId) return
    setMobileSidebarOpen(false)
    const rawKey = String(paneId)
    if (rawKey.startsWith('custom_')) {
      onInspectRecord?.(recordId, { paneId: 'custom-tables', subtabId: rawKey })
      return
    }
    const singularPaneMap = {
      account: 'accounts',
      contact: 'contacts',
      lead: 'leads',
      deal: 'deals',
      contract: 'contracts',
      policy: 'policies',
      product: 'products',
      job: 'jobs',
      appointment: 'appointments',
      visit: 'visits',
      ticket: 'tickets',
      campaign: 'campaigns',
      activity: 'activities',
      invoice: 'invoicing',
      customer_subscription: 'invoicing',
    }
    const normalizedPane = singularPaneMap[rawKey] || rawKey
    const targetSubtab =
      subtabId ||
      (normalizedPane === 'deals'
        ? resolvedPane.paneId === 'deals' && resolvedPane.subtab
          ? resolvedPane.subtab
          : 'kanban'
        : normalizedPane === 'invoicing'
          ? rawKey === 'customer_subscription'
            ? 'subscriptions'
            : 'invoices'
          : '')
    onInspectRecord?.(recordId, { paneId: normalizedPane, subtabId: targetSubtab })
  }

  const handleInspectInCurrentPane = useCallback(
    (recordId) => {
      if (!recordId) return
      onInspectRecord?.(recordId, {
        paneId: resolvedPane.paneId,
        subtabId: resolvedPane.subtab,
      })
    },
    [onInspectRecord, resolvedPane.paneId, resolvedPane.subtab],
  )

  function handleSelectGlobalSearchResult(hit) {
    const targetPane = hit?.inspect_pane_id || hit?.pane_id
    const targetRecordId = hit?.inspect_record_id || hit?.record_id
    if (!targetPane || !targetRecordId) return
    handleOpenLinkedRecord(
      targetPane,
      targetRecordId,
      hit?.inspect_subtab_id || hit?.subtab || '',
    )
  }

  return (
    <div className="flex flex-1 h-full overflow-hidden relative">
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 z-30 lg:hidden"
          onClick={() => setMobileSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Desktop Compact Dock Spacer */}
      <div className="hidden lg:block w-[5.25rem] shrink-0" />

      {/* Floating Compact-by-Default Left CRM Sidebar */}
      <aside
        id="sidebar"
        className={`floating-sidebar crm-sidebar flex flex-col justify-between shrink-0 overflow-y-auto z-40 ${
          mobileSidebarOpen ? 'flex mobile-open' : 'hidden lg:flex'
        }`}
      >
        <div className="p-2.5 space-y-3">
          {/* Workspace Header Card */}
          <Card className="sb-brand-card p-2 rounded-lg flex items-center justify-between">
            <div className="flex items-center space-x-2.5 min-w-0">
              <WorkspaceLogoMark
                workspaceName={workspaceName}
                logoUrl={themeData?.effective?.logo_url}
                size="md"
              />
              <div className="sb-label min-w-0">
                <div className="flex items-center space-x-1.5">
                  <span className="font-semibold text-sm text-main truncate">
                    {workspaceName}
                  </span>
                </div>
                <div className="text-xs text-sub truncate">
                  {workspace?.business_type_label || `/${workspace?.slug}`}
                </div>
              </div>
            </div>
            <span
              className="sb-label w-2 h-2 rounded-full bg-emerald-500 shrink-0 ml-1"
              data-tooltip="Workspace Active"
            />
          </Card>

          {/* Dynamic Pack-Aware Sidebar Navigation */}
          {sidebarGroups.map((group) => (
            <div key={group.title}>
              <div className="sb-collapse-hide px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-sub whitespace-nowrap">
                {group.title}
              </div>
              <nav className="space-y-1">
                {group.visibleItems.map((item) => {
                  const isActive =
                    resolvedPane.status === 'active' &&
                    (item.targetPaneId
                      ? resolvedPane.paneId === item.targetPaneId &&
                        resolvedPane.subtab === item.targetSubtab
                      : resolvedPane.paneId === item.id)
                  const defaultSubtab = item.targetSubtab || item.subtabs?.[0]?.id || ''
                  const hasCustomTableDropdown =
                    item.id === 'custom-tables' && Array.isArray(item.subtabs) && item.subtabs.length > 0
                  const isDropdownOpen =
                    hasCustomTableDropdown &&
                    (customTablesDropdownOpen || resolvedPane.paneId === 'custom-tables')

                  return (
                    <div key={item.id} className="space-y-0.5">
                      <Button
                        variant="nav"
                        data-tooltip={item.label}
                        data-nav-pane={item.id}
                        onMouseEnter={() => preloadPane(item.targetPaneId || item.id)}
                        onFocus={() => preloadPane(item.targetPaneId || item.id)}
                        onClick={() => {
                          if (hasCustomTableDropdown) {
                            setCustomTablesDropdownOpen((prev) =>
                              resolvedPane.paneId === 'custom-tables' ? !prev : true,
                            )
                          }
                          selectPane(item.targetPaneId || item.id, defaultSubtab)
                        }}
                        className={isActive ? 'active' : ''}
                      >
                        <div className="flex items-center space-x-3 min-w-0">
                          <SidebarIcon id={item.id} isActive={isActive} iconKey={item.iconKey} />
                          <span className="sb-label">{item.label}</span>
                        </div>
                        {hasCustomTableDropdown ? (
                          <svg
                            className={`sb-label w-3.5 h-3.5 shrink-0 text-sub transition-transform ${
                              isDropdownOpen ? 'rotate-180' : ''
                            }`}
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.75"
                            aria-hidden="true"
                          >
                            <polyline points="6 9 12 15 18 9" />
                          </svg>
                        ) : null}
                      </Button>
                      {hasCustomTableDropdown && isDropdownOpen ? (
                        <div className="sb-collapse-hide pl-8 pr-2 py-0.5 space-y-0.5">
                          {item.subtabs.map((sub) => {
                            const subActive =
                              resolvedPane.paneId === 'custom-tables' &&
                              resolvedPane.subtab === sub.id
                            return (
                              <button
                                key={sub.id}
                                type="button"
                                onClick={() => selectPane('custom-tables', sub.id)}
                                className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs truncate transition-colors flex items-center gap-2 ${
                                  subActive
                                    ? 'brand-soft text-brand font-medium'
                                    : 'text-sub hover:text-main hover:bg-[var(--bg-subtle)]'
                                }`}
                              >
                                <CustomTableIcon iconKey={sub.iconKey || 'table'} className="w-3.5 h-3.5" />
                                <span className="truncate">{sub.label}</span>
                              </button>
                            )
                          })}
                        </div>
                      ) : null}
                    </div>
                  )
                })}
              </nav>
            </div>
          ))}
        </div>

        {user?.email && (
          <div className="p-2.5 border-t crm-border space-y-2.5">
            <div className="sb-compact-only flex-col items-center space-y-2 py-0.5">
              <button
                type="button"
                onClick={() => selectPane('settings', 'sms-wallet')}
                data-tooltip={`SMS Wallet: ${formatGhs(smsWalletSummary?.balance_ghs || 0)}`}
                aria-label="Open SMS Wallet"
                className="w-8 h-8 rounded-md crm-card flex items-center justify-center text-emerald-600 dark:text-emerald-400 font-bold text-[10px] num-tabular cursor-pointer"
              >
                GHS
              </button>
              <div
                className="mx-auto flex items-center justify-center select-none"
                data-tooltip={user.email}
                tabIndex={0}
                aria-label={user.email}
              >
                <UserAvatar
                  email={user.email}
                  avatarUrl={user.avatar_url}
                  size="md"
                />
              </div>
            </div>
            <div className="sb-collapse-hide space-y-2.5">
              {permissions?.is_owner && seatBillingSummary ? (
                <div className="p-2.5 rounded-lg crm-card space-y-1">
                  <div className="flex items-center justify-between text-xs gap-1.5">
                    <span className="font-medium text-body">Seat Plan</span>
                    <span className={`${formatBillingStatusBadge(seatBillingSummary.status).className} text-[10px] py-0 px-1.5`}>
                      {formatBillingStatusBadge(seatBillingSummary.status).label}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-sub num-tabular">
                      {seatBillingSummary.active_seat_count ?? 1} seat(s) active
                    </span>
                    <button
                      type="button"
                      onClick={() => selectPane('settings', 'billing')}
                      className="text-xs font-medium hover:underline cursor-pointer"
                      style={{ color: 'var(--brand-text)' }}
                    >
                      Manage
                    </button>
                  </div>
                </div>
              ) : null}

              <div className="p-2.5 rounded-lg crm-card space-y-1.5">
                <div className="flex items-center justify-between text-xs gap-1.5">
                  <span className="font-medium text-body">SMS Wallet</span>
                  {smsWalletSummary?.approved_sender_id ? (
                    <span className="badge badge-success text-[10px] py-0 px-1.5">
                      ID: {smsWalletSummary.approved_sender_id}
                    </span>
                  ) : smsWalletSummary?.pending_sender_id ? (
                    <span className="badge badge-warn text-[10px] py-0 px-1.5">
                      Pending
                    </span>
                  ) : (
                    <span className="badge badge-neutral text-[10px] py-0 px-1.5">
                      No ID
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold num-tabular text-main">
                    {formatGhs(smsWalletSummary?.balance_ghs || 0)}
                  </span>
                  <button
                    type="button"
                    onClick={() => selectPane('settings', 'sms-wallet')}
                    className="text-xs font-medium hover:underline cursor-pointer"
                    style={{ color: 'var(--brand-text)' }}
                  >
                    {permissions?.can_manage_sms_wallet || permissions?.is_owner
                      ? '+ Top up'
                      : 'Details'}
                  </button>
                </div>
                <div className="text-[11px] text-sub">
                  Paystack Mobile Money / Card · Arkesel
                </div>
              </div>

              <div className="px-2 py-1 flex items-center gap-2.5">
                <UserAvatar
                  email={user.email}
                  avatarUrl={user.avatar_url}
                  size="md"
                />
                <div className="min-w-0 space-y-0.5">
                  <div className="text-xs text-sub truncate">{user.email}</div>
                  <span
                    className={`badge ${
                      permissions?.is_owner ? 'badge-info' : 'badge-neutral'
                    }`}
                  >
                    {roleLabel}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </aside>

      {/* Main Workspace Column */}
      <div className="flex-1 flex flex-col h-full overflow-y-auto relative">
        {/* Floating Topbar */}
        <header className="floating-topbar sticky top-3 mx-3 sm:mx-4 px-4 sm:px-5 flex items-center justify-between shrink-0 z-30">
          <div className="flex items-center space-x-3">
            <Button
              variant="secondary-icon"
              className="lg:hidden"
              onClick={() => setMobileSidebarOpen((open) => !open)}
              aria-label="Toggle navigation"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </Button>
            <div className="flex items-center space-x-2 text-sm shrink-0">
              <span className="text-sub hidden sm:inline">{workspaceName}</span>
              <span className="text-sub hidden sm:inline">/</span>
              <span className="font-semibold text-main">{activeEntryLabel}</span>
              {activeSubtabObj ? (
                <>
                  <span className="text-sub hidden md:inline">/</span>
                  <span className="text-sub hidden md:inline">{activeSubtabObj.label}</span>
                </>
              ) : null}
            </div>
          </div>

          <GlobalSearchBar
            workspace={workspace}
            permissions={permissions}
            permissionsRevision={permissionsRevision}
            onSelectResult={handleSelectGlobalSearchResult}
            onSelectCommand={handleSelectGlobalSearchCommand}
            onQuickCreate={handleGlobalQuickCreate}
            onSessionExpired={onSessionExpired}
          />

          <div className="flex items-center space-x-2 shrink-0">
            {workspace?.business_type_label ? (
              <span className="badge badge-info hidden md:inline-flex">
                {workspace.business_type_label}
              </span>
            ) : null}
            <span className="badge badge-neutral num-tabular hidden sm:inline-flex">
              /{workspace?.slug}
            </span>
            <Button
              type="button"
              variant="icon"
              onClick={() => setJojoDrawerOpen(true)}
              data-tooltip="Jojo"
              aria-label="Jojo"
            >
              <JojoIcon className="w-4 h-4" />
            </Button>
            <Button
              type="button"
              variant="icon"
              onClick={() => setAuditDrawerOpen(true)}
              data-tooltip="Audit Log"
              aria-label="Audit Log"
            >
              <svg
                className="w-4 h-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </Button>
            <NotificationCenterPopover
              workspaceSlug={workspace?.slug || ''}
              refreshKey={notificationRefreshKey}
              onOpenLinkedRecord={(objKey, recId) => {
                const subtab = objKey === 'customer_subscription' ? 'subscriptions' : ''
                handleOpenLinkedRecord(objKey, recId, subtab)
              }}
              onOpenSettingsTab={(tabId) => selectPane('settings', tabId)}
              onSessionExpired={onSessionExpired}
            />
            <ThemeToggleButton
              workspaceSlug={workspace?.slug || ''}
              onThemeUpdated={onThemeUpdated}
            />
            <AppearancePopover
              workspaceSlug={workspace?.slug || ''}
              themeData={themeData}
              onThemeUpdated={onThemeUpdated}
              onOpenSettingsAppearance={() => selectPane('settings', 'appearance')}
              onSessionExpired={onSessionExpired}
            />
            {onLogout && (
              <Button
                type="button"
                variant="icon"
                onClick={() => setLogoutModalOpen(true)}
                data-tooltip="Sign out"
                aria-label="Sign out"
              >
                <svg
                  className="w-4 h-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
              </Button>
            )}
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 pt-3 pb-6 px-3 sm:px-4 w-full">
          <OfflineStatusBanner
            workspaceSlug={workspaceSlug}
            userId={user?.id || ''}
            onSessionExpired={onSessionExpired}
            onSynced={() => {
              setAuditRefreshKey((prev) => prev + 1)
              setNotificationRefreshKey((prev) => prev + 1)
            }}
          />
          {isWorkspaceUnpaid ? (
            <UnpaidWorkspaceBanner
              isOwner={Boolean(permissions?.is_owner)}
              canViewBillingTab={canViewBillingTab}
              unpaidReason={unpaidReason}
              onBillingPage={resolvedPane.paneId === 'settings' && resolvedPane.subtab === 'billing'}
              onOpenBilling={() => selectPane('settings', 'billing')}
            />
          ) : null}
          {!isWorkspaceUnpaid && permissions?.is_owner && seatBillingSummary?.expiry_warning ? (
            <BillingExpiryWarningBanner
              warning={seatBillingSummary.expiry_warning}
              onBillingPage={resolvedPane.paneId === 'settings' && resolvedPane.subtab === 'billing'}
              onOpenBilling={() => selectPane('settings', 'billing')}
            />
          ) : null}
          {!isWorkspaceUnpaid &&
          permissions?.is_owner &&
          seatBillingSummary?.status === 'pending_setup' &&
          !(resolvedPane.paneId === 'settings' && resolvedPane.subtab === 'billing') ? (
            <div className="mb-3 rounded-xl border crm-border brand-soft px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="text-body">
                <span className="font-semibold text-main">Start your 60-day trial:</span>{' '}
                Authorize a card in Settings &gt; Billing to begin your trial. Your first seat charge runs on day 60.
                {setupGraceCountdownText ? (
                  <span className="ml-2 badge badge-warn num-tabular">
                    {setupGraceCountdownText}
                  </span>
                ) : null}
              </div>
              <Button
                type="button"
                variant="primary"
                className="px-3 py-1 text-xs font-medium shrink-0"
                onClick={() => selectPane('settings', 'billing')}
              >
                Open Billing
              </Button>
            </div>
          ) : null}
          {permissionsToast ? (
            <div
              role="status"
              aria-live="polite"
              className="fixed bottom-4 right-4 z-50 brand-soft backdrop-blur-md border crm-border rounded-xl px-4 py-2.5 shadow-lg flex items-center gap-3 text-xs font-medium max-w-sm"
            >
              <span>{permissionsToast}</span>
              <button
                type="button"
                onClick={onDismissPermissionsToast}
                className="text-sub hover:text-main text-[11px] font-semibold"
                aria-label="Dismiss notification"
              >
                Dismiss
              </button>
            </div>
          ) : null}
          <Suspense fallback={<ViewSkeleton className="my-2" label="Loading view" />}>
            {resolvedPane.status === 'active' && resolvedPane.paneId === 'settings' ? (
            <SettingsPane
              workspace={workspace}
              user={user}
              permissions={permissions}
              permissionsRevision={permissionsRevision}
              seatBillingSummary={seatBillingSummary}
              activeTab={resolvedPane.subtab}
              onTabChange={(nextTab) => selectPane('settings', nextTab)}
              onWorkspaceUpdated={onWorkspaceUpdated}
              themeData={themeData}
              onThemeUpdated={onThemeUpdated}
              onUserUpdated={onUserUpdated}
              onAuditRecorded={handleAuditRecorded}
              onSessionExpired={onSessionExpired}
              onWorkspaceDeleted={onWorkspaceDeleted}
            />
          ) : resolvedPane.status === 'active' && resolvedPane.paneId === 'custom-tables' ? (
            <CustomTablesPane
              workspace={workspace}
              user={user}
              permissions={permissions}
              permissionsRevision={permissionsRevision}
              activeSubtab={resolvedPane.subtab}
              onSubtabChange={(nextTab) => selectPane('custom-tables', nextTab)}
              initialViewId={activeViewId}
              initialPage={activePage}
              onViewUrlChange={onViewUrlChange}
              onPageUrlChange={onPageUrlChange}
              urlInspectRecordId={inspectRecordId}
              onInspectRecord={handleInspectInCurrentPane}
              onCloseInspect={onCloseInspect}
              onOpenLinkedRecord={handleOpenLinkedRecord}
              onWorkspaceUpdated={onWorkspaceUpdated}
              onAuditRecorded={handleAuditRecorded}
              onNotificationsChanged={() => setNotificationRefreshKey((prev) => prev + 1)}
              onSessionExpired={onSessionExpired}
            />
          ) : resolvedPane.status === 'active' && resolvedPane.paneId === 'automations' ? (
            <AutomationsPane
              workspace={workspace}
              permissions={permissions}
              onAuditRecorded={handleAuditRecorded}
              onNotificationsChanged={() => setNotificationRefreshKey((prev) => prev + 1)}
              onSessionExpired={onSessionExpired}
            />
          ) : resolvedPane.status === 'active' && resolvedPane.paneId === 'dashboard' ? (
            <DashboardPane
              workspace={workspace}
              user={user}
              permissions={permissions}
              permissionsRevision={permissionsRevision}
              activeTablesSummary={activeTablesSummary}
              onSelectPane={selectPane}
              onOpenRecord={handleOpenLinkedRecord}
              onOpenAuditLog={() => setAuditDrawerOpen(true)}
              onAuditRecorded={handleAuditRecorded}
              onWorkspaceUpdated={onWorkspaceUpdated}
              onSessionExpired={onSessionExpired}
            />
          ) : resolvedPane.status === 'active' &&
            [
              'activities',
              'accounts',
              'contacts',
              'leads',
              'deals',
              'contracts',
              'policies',
              'products',
              'invoicing',
              'jobs',
              'appointments',
              'visits',
              'tickets',
              'campaigns',
              'suppliers',
              'purchases',
              'shipments',
              'programs',
              'enrollments',
              'memberships',
              'bookings',
              'vehicles',
              'properties',
              'assets',
            ].includes(resolvedPane.paneId) ? (
            (() => {
              const crmProps = {
                workspace,
                user,
                permissions,
                permissionsRevision,
                initialViewId: activeViewId,
                initialPage: activePage,
                onViewUrlChange,
                onPageUrlChange,
                quickCreateRequest,
                onClearQuickCreate: handleClearQuickCreate,
                urlInspectRecordId: inspectRecordId,
                onInspectRecord: handleInspectInCurrentPane,
                onCloseInspect,
                onOpenLinkedRecord: handleOpenLinkedRecord,
                onAuditRecorded: handleAuditRecorded,
                onSessionExpired,
              }
              if (resolvedPane.paneId === 'activities') {
                return <ActivitiesPane {...crmProps} />
              }
              if (resolvedPane.paneId === 'accounts') {
                return (
                  <AccountsPane
                    {...crmProps}
                    onCreatePolicy={handleStartCreatePolicy}
                    onCreateTicket={handleStartCreateTicket}
                  />
                )
              }
              if (resolvedPane.paneId === 'contacts') {
                return (
                  <ContactsPane
                    {...crmProps}
                    onRecordVisit={handleStartRecordVisit}
                    onCreatePolicy={handleStartCreatePolicy}
                    onCreateTicket={handleStartCreateTicket}
                  />
                )
              }
              if (resolvedPane.paneId === 'leads') return <LeadsPane {...crmProps} />
              if (resolvedPane.paneId === 'deals') {
                return (
                  <DealsPane
                    {...crmProps}
                    activeSubtab={resolvedPane.subtab}
                    onSubtabChange={(nextTab) => selectPane('deals', nextTab)}
                    onOpenPipelineSettings={() => selectPane('settings', 'pipelines')}
                    onOpenCreatedInvoice={(invoiceId) =>
                      handleOpenLinkedRecord('invoicing', invoiceId)
                    }
                    onOpenCreatedContract={(contractId) =>
                      handleOpenLinkedRecord('contracts', contractId)
                    }
                    onOpenCreatedJob={(jobId) =>
                      handleOpenLinkedRecord('jobs', jobId)
                    }
                  />
                )
              }
              if (resolvedPane.paneId === 'contracts') {
                return <ContractsPane {...crmProps} />
              }
              if (resolvedPane.paneId === 'policies') {
                return (
                  <PoliciesPane
                    key={policyPrefillNonce}
                    {...crmProps}
                    prefillCreate={policyPrefill}
                    onClearPrefillCreate={handleClearPolicyPrefill}
                  />
                )
              }
              if (resolvedPane.paneId === 'products') {
                return (
                  <ProductsPane
                    {...crmProps}
                    onOpenInventory={() => selectPane('invoicing', 'inventory')}
                  />
                )
              }
              if (resolvedPane.paneId === 'invoicing') {
                return (
                  <InvoicingPane
                    {...crmProps}
                    subtabs={resolvedPane.item?.subtabs || []}
                    activeSubtab={resolvedPane.subtab}
                    onSubtabChange={(nextTab) => selectPane('invoicing', nextTab)}
                    onOpenInvoiceStatusSettings={() =>
                      selectPane('settings', 'invoice-statuses')
                    }
                  />
                )
              }
              if (resolvedPane.paneId === 'jobs') return <JobsPane {...crmProps} />
              if (resolvedPane.paneId === 'appointments') {
                return (
                  <AppointmentsPane
                    {...crmProps}
                    activeSubtab={resolvedPane.subtab}
                    onSubtabChange={(nextTab) => selectPane('appointments', nextTab)}
                    onRecordVisit={handleStartRecordVisit}
                  />
                )
              }
              if (resolvedPane.paneId === 'visits') {
                return (
                  <VisitsPane
                    key={visitPrefillNonce}
                    {...crmProps}
                    activeSubtab={resolvedPane.subtab}
                    onSubtabChange={(nextTab) => selectPane('visits', nextTab)}
                    prefillCreate={visitPrefill}
                    onClearPrefillCreate={handleClearVisitPrefill}
                  />
                )
              }
              if (resolvedPane.paneId === 'campaigns') {
                return <CampaignsPane {...crmProps} />
              }
              if (resolvedPane.paneId === 'suppliers') {
                return (
                  <SuppliersPane
                    {...crmProps}
                    onStartCreatePurchase={handleStartCreatePurchase}
                  />
                )
              }
              if (resolvedPane.paneId === 'purchases') {
                return (
                  <PurchasesPane
                    key={purchasePrefillNonce}
                    {...crmProps}
                    prefillCreate={purchasePrefill}
                    onClearPrefillCreate={handleClearPurchasePrefill}
                    onStartCreateShipment={handleStartCreateShipment}
                  />
                )
              }
              if (resolvedPane.paneId === 'shipments') {
                return (
                  <ShipmentsPane
                    key={shipmentPrefillNonce}
                    {...crmProps}
                    prefillCreate={shipmentPrefill}
                    onClearPrefillCreate={handleClearShipmentPrefill}
                  />
                )
              }
              if (resolvedPane.paneId === 'programs') {
                return (
                  <ProgramsPane
                    {...crmProps}
                    onStartCreateEnrollment={handleStartCreateEnrollment}
                  />
                )
              }
              if (resolvedPane.paneId === 'enrollments') {
                return (
                  <EnrollmentsPane
                    key={enrollmentPrefillNonce}
                    {...crmProps}
                    prefillCreate={enrollmentPrefill}
                    onClearPrefillCreate={handleClearEnrollmentPrefill}
                  />
                )
              }
              if (resolvedPane.paneId === 'memberships') {
                return <MembershipsPane {...crmProps} />
              }
              if (resolvedPane.paneId === 'bookings') {
                return (
                  <BookingsPane
                    {...crmProps}
                    activeSubtab={resolvedPane.subtab}
                    onSubtabChange={(nextTab) => selectPane('bookings', nextTab)}
                  />
                )
              }
              if (resolvedPane.paneId === 'vehicles') {
                return <VehiclesPane {...crmProps} />
              }
              if (resolvedPane.paneId === 'properties') {
                return <PropertiesPane {...crmProps} />
              }
              if (resolvedPane.paneId === 'assets') {
                return <AssetsPane {...crmProps} />
              }
              return (
                <TicketsPane
                  key={ticketPrefillNonce}
                  {...crmProps}
                  prefillCreate={ticketPrefill}
                  onClearPrefillCreate={handleClearTicketPrefill}
                  onOpenTicketStatusSettings={() =>
                    selectPane('settings', 'ticket-statuses')
                  }
                />
              )
            })()
          ) : (
            <section id="pane-unavailable" className="max-w-4xl mx-auto my-6">
              <Card className="p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b crm-border pb-4">
                  <div>
                    <span className="badge badge-warn">
                      {resolvedPane.status === 'disabled' ? 'Table turned off' : 'Not found'}
                    </span>
                    <h1 className="text-xl font-semibold text-main tracking-tight mt-1.5">
                      {resolvedPane.item?.label || 'Module unavailable'}
                    </h1>
                    <p className="text-xs text-sub mt-0.5">
                      {resolvedPane.status === 'disabled'
                        ? `${resolvedPane.item?.label} is not active in this workspace. Enable a pack or turn on the table in Settings / Packs.`
                        : 'This workspace route does not match an active pane.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => selectPane('dashboard')}
                      className="px-3 py-1.5 text-xs"
                    >
                      Dashboard
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      onClick={() => selectPane('settings', 'packs')}
                      className="px-3 py-1.5 text-xs"
                    >
                      Manage Packs
                    </Button>
                  </div>
                </div>
              </Card>
            </section>
          )}
          </Suspense>
        </main>
      </div>

      <AuditLogDrawer
        open={auditDrawerOpen}
        onClose={() => setAuditDrawerOpen(false)}
        workspaceSlug={workspace?.slug}
        userTimezone={user?.timezone || 'Africa/Accra'}
        contactLabel={workspace?.contact_label || 'Contact'}
        canManageUsers={canManageUsers}
        refreshKey={auditRefreshKey}
        permissionsRevision={permissionsRevision}
        onInspectRecord={handleOpenLinkedRecord}
        onSessionExpired={onSessionExpired}
      />

      <JojoChatDrawer
        open={jojoDrawerOpen}
        onClose={() => setJojoDrawerOpen(false)}
        workspaceSlug={workspace?.slug || ''}
        activePane={activePane}
        initialRecordContext={jojoInitialContext}
        workspaceReadOnly={isWorkspaceUnpaid}
        onClearInitialRecordContext={() => setJojoInitialContext(null)}
        userTimezone={user?.timezone || 'Africa/Accra'}
        onOpenRecord={(objKey, recId) => {
          const subtab = objKey === 'customer_subscription' ? 'subscriptions' : ''
          handleOpenLinkedRecord(objKey, recId, subtab)
        }}
        onOpenMailboxSettings={() => selectPane('settings', 'mailbox')}
        onMutated={(execResult) => {
          setAuditRefreshKey((k) => k + 1)
          if (execResult?.workspace) {
            onWorkspaceUpdated?.(execResult.workspace)
          }
        }}
        onSessionExpired={onSessionExpired}
      />

      <Modal
        open={logoutModalOpen}
        title="Sign out"
        subtitle={`End your active session in ${workspaceName}?`}
        onClose={() => {
          if (!loggingOut) setLogoutModalOpen(false)
        }}
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              disabled={loggingOut}
              onClick={() => setLogoutModalOpen(false)}
              className="px-3 py-1.5 text-xs"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={loggingOut}
              onClick={async () => {
                setLoggingOut(true)
                try {
                  await onLogout?.()
                } finally {
                  setLoggingOut(false)
                  setLogoutModalOpen(false)
                }
              }}
              className="px-3 py-1.5 text-xs"
            >
              {loggingOut ? 'Signing out...' : 'Sign out'}
            </Button>
          </>
        }
      >
        <p className="text-xs text-sub">
          You will be signed out of{' '}
          <span className="font-medium text-main">{workspaceName}</span> and
          returned to the sign-in screen.
        </p>
      </Modal>
    </div>
  )
}

