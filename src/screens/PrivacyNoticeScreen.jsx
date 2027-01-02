import { useEffect, useState } from 'react'
import { Button } from '../components/Button.jsx'
import { Card } from '../components/Card.jsx'
import { FeedbackNotice } from '../components/FeedbackNotice.jsx'
import { CardListSkeleton } from '../components/LoadingSkeleton.jsx'
import { PrivacyNoticeContent } from '../components/PrivacyNoticeContent.jsx'
import { PublicSiteShell } from '../components/marketing/PublicSiteShell.jsx'
import { fetchPublicPrivacyNotice } from '../service/privacyService.js'

export function PrivacyNoticeScreen({
  activeWorkspaceSlug = '',
  activeWorkspaceName = '',
  onNavigate,
}) {
  const [notice, setNotice] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    fetchPublicPrivacyNotice()
      .then(({ response, data }) => {
        if (cancelled) return
        if (!response.ok) {
          setError(data?.error || 'Could not load the privacy notice.')
          return
        }
        setNotice(data)
        setError('')
      })
      .catch(() => {
        if (!cancelled) {
          setError('Unable to reach the server to load the privacy notice.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <PublicSiteShell
      activeRoute="privacy"
      authenticatedWorkspaceSlug={activeWorkspaceSlug}
      authenticatedWorkspaceName={activeWorkspaceName}
      onNavigate={onNavigate}
    >
      <div className="max-w-4xl mx-auto pt-4">
        <Card className="p-6 sm:p-8 space-y-5">
          <div className="space-y-1.5 border-b crm-border pb-4">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-sub">
              jojoCRM Legal &amp; Privacy
            </span>
            <h1 className="text-xl sm:text-2xl font-semibold text-main tracking-tight">
              Privacy Notice &amp; Data Processing Terms
            </h1>
            <p className="text-xs text-sub leading-relaxed">
              Hosting regions, active sub-processors, Ghana Data Protection Act (Act 843) roles, and workspace export and deletion rights.
            </p>
          </div>

          {loading ? (
            <CardListSkeleton count={4} label="Loading privacy notice" />
          ) : error ? (
            <FeedbackNotice tone="danger" message={error} />
          ) : (
            <PrivacyNoticeContent notice={notice} />
          )}

          <div className="border-t crm-border pt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-sub">
            <span>
              {activeWorkspaceSlug
                ? `Return to /${activeWorkspaceSlug} to manage export or deletion.`
                : 'Questions about data processing are managed by your workspace Owner.'}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => onNavigate?.('/terms')}
                className="px-3 py-1.5 text-xs"
              >
                Terms &amp; Agreement
              </Button>
              {activeWorkspaceSlug ? (
                <Button
                  type="button"
                  variant="primary"
                  onClick={() =>
                    onNavigate?.(`/${activeWorkspaceSlug}/settings/privacy`)
                  }
                  className="px-3 py-1.5 text-xs"
                >
                  Back to workspace privacy
                </Button>
              ) : (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => onNavigate?.('/contact')}
                    className="px-3 py-1.5 text-xs"
                  >
                    Contact us
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => onNavigate?.('/login')}
                    className="px-3 py-1.5 text-xs"
                  >
                    Sign in
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    onClick={() => onNavigate?.('/signup')}
                    className="px-3 py-1.5 text-xs"
                  >
                    Create workspace
                  </Button>
                </>
              )}
            </div>
          </div>
        </Card>
      </div>
    </PublicSiteShell>
  )
}
