import { useEffect, useState } from 'react'
import { AuthCardHeader } from '../components/AuthCardShell.jsx'
import { Button } from '../components/Button.jsx'
import { Card } from '../components/Card.jsx'
import { FeedbackNotice } from '../components/FeedbackNotice.jsx'
import { LoadingSpinner } from '../components/LoadingSpinner.jsx'
import { PrivacyNoticeContent } from '../components/PrivacyNoticeContent.jsx'
import { fetchPublicPrivacyNotice } from '../service/privacyService.js'

export function PrivacyNoticeScreen({ activeWorkspaceSlug = '', onNavigate }) {
  const [notice, setNotice] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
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
    <div className="flex-1 flex justify-center p-4 sm:p-6 overflow-y-auto">
      <Card className="my-auto w-full max-w-4xl p-6 space-y-5">
        <AuthCardHeader
          eyebrow="jojoCRM Legal & Privacy"
          title="Privacy Notice & Data Processing Terms"
          subtitle="Hosting regions, active sub-processors, Ghana Data Protection Act (Act 843) roles, and workspace export and deletion rights."
        />

        {loading ? (
          <div className="crm-subtle p-6 rounded-xl flex items-center justify-center gap-2 text-xs text-sub">
            <LoadingSpinner />
            <span>Loading privacy notice...</span>
          </div>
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
          <div className="flex items-center gap-2">
            {activeWorkspaceSlug ? (
              <Button
                type="button"
                variant="primary"
                onClick={() => onNavigate?.(`/${activeWorkspaceSlug}/settings/privacy`)}
                className="px-3 py-1.5 text-xs"
              >
                Back to workspace privacy
              </Button>
            ) : (
              <>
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
  )
}
