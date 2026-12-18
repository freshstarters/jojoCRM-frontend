import { useEffect, useState } from 'react'
import { readCurrentLogoUrl, subscribeThemeChange } from '../utils/theme.js'

export function WorkspaceLogoMark({
  workspaceName = 'W',
  logoUrl: controlledLogoUrl,
  size = 'md',
  className = '',
}) {
  const [docLogoUrl, setDocLogoUrl] = useState(readCurrentLogoUrl)
  const [failedUrl, setFailedUrl] = useState('')

  useEffect(() => {
    return subscribeThemeChange(() => {
      setDocLogoUrl(readCurrentLogoUrl())
      setFailedUrl('')
    })
  }, [])

  const resolvedUrl =
    controlledLogoUrl !== undefined ? controlledLogoUrl : docLogoUrl
  const initial = (workspaceName || 'W').trim().charAt(0).toUpperCase() || 'W'
  const sizeClass =
    size === 'sm'
      ? 'w-7 h-7 text-xs'
      : size === 'lg'
        ? 'w-10 h-10 text-base'
        : 'w-8 h-8 text-sm'

  if (resolvedUrl && failedUrl !== resolvedUrl) {
    return (
      <img
        src={resolvedUrl}
        alt={`${workspaceName || 'Workspace'} logo`}
        onError={() => setFailedUrl(resolvedUrl)}
        className={`${sizeClass} rounded-full object-cover border crm-border shrink-0 shadow-sm bg-[var(--bg-modal)] ${className}`.trim()}
      />
    )
  }

  return (
    <div
      className={`${sizeClass} rounded-full btn-primary flex items-center justify-center font-bold shrink-0 shadow-sm ${className}`.trim()}
      aria-hidden="true"
    >
      {initial}
    </div>
  )
}
