import { useEffect, useRef, useState } from 'react'
import { Button } from '../Button.jsx'
import { JojoLogo } from '../JojoLogo.jsx'
import { ArrowRightIcon } from '../Icons.jsx'
import { ThemeToggleButton } from '../ThemeToggleButton.jsx'
import { startSmoothViewTransition } from '../../utils/motion.js'
import { MagneticButton } from './MotionPrimitives.jsx'

const NAV_LINKS = [
  { id: 'root', label: 'Home', path: '/' },
  { id: 'pricing', label: 'Pricing', path: '/pricing' },
  { id: 'about', label: 'About', path: '/about' },
  { id: 'faq', label: 'FAQ', path: '/faq' },
  { id: 'contact', label: 'Contact', path: '/contact' },
]

export function PublicSiteShell({
  activeRoute = 'root',
  authenticatedWorkspaceSlug = '',
  authenticatedWorkspaceName = '',
  onNavigate,
  children,
}) {
  const scrollRef = useRef(null)
  const [scrollProgress, setScrollProgress] = useState(0)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    const node = scrollRef.current
    if (!node) return undefined

    node.scrollTo({ top: 0, behavior: 'auto' })

    function handleScroll() {
      const maxScroll = node.scrollHeight - node.clientHeight
      if (maxScroll <= 0) {
        setScrollProgress(0)
        return
      }
      setScrollProgress(Math.min(100, Math.max(0, (node.scrollTop / maxScroll) * 100)))
    }

    handleScroll()
    node.addEventListener('scroll', handleScroll, { passive: true })
    return () => node.removeEventListener('scroll', handleScroll)
  }, [activeRoute])

  function handleNav(path, event) {
    if (event) event.preventDefault()
    setMobileMenuOpen(false)
    if (!onNavigate) return
    startSmoothViewTransition(() => {
      onNavigate(path)
    })
  }

  const isAuthenticated = Boolean(authenticatedWorkspaceSlug)

  return (
    <div
      ref={scrollRef}
      className="flex-1 h-full overflow-y-auto overflow-x-hidden scroll-smooth relative"
    >
      {/* Subtle scroll-driven progress hairline */}
      <div
        className="mkt-scroll-progress"
        style={{ width: `${scrollProgress}%` }}
        aria-hidden="true"
      />

      {/* Sticky floating frosted header */}
      <header className="sticky top-0 z-40 px-3 sm:px-6 pt-3 pb-2">
        <div className="max-w-6xl mx-auto mkt-floating-nav px-3 sm:px-5 h-14 flex items-center justify-between gap-2 sm:gap-3">
          {/* Brand */}
          <a
            href="/"
            onClick={(e) => handleNav('/', e)}
            className="flex items-center gap-2.5 min-w-0 group focus:outline-none"
          >
            <JojoLogo
              size="md"
              decorative
              className="transition-transform duration-200 group-hover:scale-105"
            />
            <div className="flex flex-col leading-tight">
              <span className="text-sm font-semibold text-main tracking-tight truncate">
                jojoCRM
              </span>
              <span className="text-[10px] text-sub hidden sm:inline">
                Ghana-Ready Workspace CRM
              </span>
            </div>
          </a>

          {/* Primary desktop nav */}
          <nav
            aria-label="Primary marketing navigation"
            className="hidden md:flex items-center gap-1"
          >
            {NAV_LINKS.map((item) => {
              const isActive = activeRoute === item.id
              return (
                <a
                  key={item.id}
                  href={item.path}
                  onClick={(e) => handleNav(item.path, e)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`nav-item px-3 py-1.5 text-xs ${
                    isActive ? 'active' : ''
                  }`.trim()}
                >
                  {item.label}
                </a>
              )
            })}
          </nav>

          {/* Right controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <ThemeToggleButton />

            {isAuthenticated ? (
              <MagneticButton
                variant="primary"
                onClick={(e) => handleNav(`/${authenticatedWorkspaceSlug}`, e)}
                className="px-3.5 py-1.5 text-xs font-medium inline-flex items-center gap-1.5"
                title={
                  authenticatedWorkspaceName
                    ? `Open ${authenticatedWorkspaceName}`
                    : 'Open your workspace dashboard'
                }
              >
                <span>My Dashboard</span>
                <ArrowRightIcon className="w-3.5 h-3.5" />
              </MagneticButton>
            ) : (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={(e) => handleNav('/login', e)}
                  className="hidden sm:inline-flex px-3 py-1.5 text-xs"
                >
                  Sign in
                </Button>
                <MagneticButton
                  variant="primary"
                  onClick={(e) => handleNav('/signup', e)}
                  className="px-2.5 sm:px-3.5 py-1.5 text-[11px] sm:text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <span>Create workspace</span>
                  <ArrowRightIcon className="w-3.5 h-3.5 hidden sm:inline" />
                </MagneticButton>
              </>
            )}

            {/* Mobile menu toggle */}
            <Button
              type="button"
              variant="secondary-icon"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((open) => !open)}
              className="md:hidden"
            >
              {mobileMenuOpen ? (
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              ) : (
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <line x1="3" y1="12" x2="21" y2="12" />
                  <line x1="3" y1="18" x2="21" y2="18" />
                </svg>
              )}
            </Button>
          </div>
        </div>

        {/* Mobile dropdown nav */}
        {mobileMenuOpen ? (
          <div className="max-w-6xl mx-auto mt-2 crm-card p-3 space-y-1.5 md:hidden">
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
              {NAV_LINKS.map((item) => {
                const isActive = activeRoute === item.id
                return (
                  <a
                    key={item.id}
                    href={item.path}
                    onClick={(e) => handleNav(item.path, e)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`nav-item px-3 py-2 text-xs ${
                      isActive ? 'active' : ''
                    }`.trim()}
                  >
                    {item.label}
                  </a>
                )
              })}
              <a
                href="/privacy"
                onClick={(e) => handleNav('/privacy', e)}
                aria-current={activeRoute === 'privacy' ? 'page' : undefined}
                className={`nav-item px-3 py-2 text-xs ${
                  activeRoute === 'privacy' ? 'active' : ''
                }`.trim()}
              >
                Privacy &amp; Act 843
              </a>
              <a
                href="/terms"
                onClick={(e) => handleNav('/terms', e)}
                aria-current={activeRoute === 'terms' ? 'page' : undefined}
                className={`nav-item px-3 py-2 text-xs ${
                  activeRoute === 'terms' ? 'active' : ''
                }`.trim()}
              >
                Terms &amp; Agreement
              </a>
            </nav>

            {!isAuthenticated ? (
              <div className="pt-2 border-t crm-border flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={(e) => handleNav('/login', e)}
                  className="flex-1 py-2 text-xs"
                >
                  Sign in
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  onClick={(e) => handleNav('/signup', e)}
                  className="flex-1 py-2 text-xs"
                >
                  Create workspace
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}
      </header>

      {/* Main content */}
      <main className="mkt-vt-stage px-3 sm:px-6 pt-4 pb-16 overflow-x-clip">
        <div className="max-w-6xl mx-auto min-w-0">{children}</div>
      </main>

      {/* Global footer with explicit /privacy and Act 843 hosting/sub-processor links */}
      <footer className="px-3 sm:px-6 pb-8">
        <div className="max-w-6xl mx-auto crm-card p-6 sm:p-8 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 text-xs">
            <div className="space-y-2.5 lg:col-span-1">
              <div className="flex items-center gap-2.5">
                <JojoLogo size="sm" decorative />
                <span className="text-sm font-semibold text-main tracking-tight">
                  jojoCRM
                </span>
              </div>
              <p className="text-sub leading-relaxed">
                AI-enhanced multi-tenant CRM built for Ghanaian businesses across 20 industry packs, billed transparently in GHS.
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                <span className="badge badge-info">GHS Seat Billing</span>
                <span className="badge badge-neutral">Act 843 Ready</span>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-main">
                Product
              </h3>
              <ul className="space-y-1.5 text-sub">
                <li>
                  <a href="/" onClick={(e) => handleNav('/', e)} className="hover:text-main transition-colors">
                    Home &amp; Product Tour
                  </a>
                </li>
                <li>
                  <a href="/pricing" onClick={(e) => handleNav('/pricing', e)} className="hover:text-main transition-colors">
                    Pricing &amp; Seat Calculator
                  </a>
                </li>
                <li>
                  <a href="/faq" onClick={(e) => handleNav('/faq', e)} className="hover:text-main transition-colors">
                    Frequently Asked Questions
                  </a>
                </li>
                {isAuthenticated ? (
                  <li>
                    <a
                      href={`/${authenticatedWorkspaceSlug}`}
                      onClick={(e) => handleNav(`/${authenticatedWorkspaceSlug}`, e)}
                      className="hover:text-main transition-colors font-medium text-main"
                    >
                      My Dashboard
                    </a>
                  </li>
                ) : (
                  <>
                    <li>
                      <a href="/signup" onClick={(e) => handleNav('/signup', e)} className="hover:text-main transition-colors">
                        Create Workspace (60-Day Trial)
                      </a>
                    </li>
                    <li>
                      <a href="/login" onClick={(e) => handleNav('/login', e)} className="hover:text-main transition-colors">
                        Sign In
                      </a>
                    </li>
                  </>
                )}
              </ul>
            </div>

            <div className="space-y-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-main">
                Company
              </h3>
              <ul className="space-y-1.5 text-sub">
                <li>
                  <a href="/about" onClick={(e) => handleNav('/about', e)} className="hover:text-main transition-colors">
                    About jojoCRM
                  </a>
                </li>
                <li>
                  <a href="/contact" onClick={(e) => handleNav('/contact', e)} className="hover:text-main transition-colors">
                    Contact Sales &amp; Support
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-main">
                Privacy &amp; Compliance
              </h3>
              <ul className="space-y-1.5 text-sub">
                <li>
                  <a
                    href="/privacy"
                    onClick={(e) => handleNav('/privacy', e)}
                    className="hover:text-main transition-colors font-medium text-main underline underline-offset-2"
                  >
                    Privacy Notice &amp; Processing Terms
                  </a>
                </li>
                <li>
                  <a
                    href="/terms"
                    onClick={(e) => handleNav('/terms', e)}
                    className="hover:text-main transition-colors font-medium text-main underline underline-offset-2"
                  >
                    Terms &amp; Agreement
                  </a>
                </li>
                <li>
                  <a
                    href="/privacy"
                    onClick={(e) => handleNav('/privacy', e)}
                    className="hover:text-main transition-colors"
                  >
                    Ghana Act 843 &amp; Sub-processor List
                  </a>
                </li>
                <li>
                  <a
                    href="/privacy"
                    onClick={(e) => handleNav('/privacy', e)}
                    className="hover:text-main transition-colors"
                  >
                    Hosting Regions, Export &amp; Deletion
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="border-t crm-border pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-sub">
            <p>
              For workspace CRM records, the tenant is the Data Controller and jojoCRM is the Data Processor under Ghana&apos;s Data Protection Act, 2012 (Act 843).
            </p>
            <p className="shrink-0 num-tabular">
              © {new Date().getFullYear()} jojoCRM · Built for Ghana
            </p>
          </div>
        </div>
      </footer>
    </div>
  )
}
