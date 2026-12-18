import { useState } from 'react'

export function UserAvatar({
  email = '',
  avatarUrl = null,
  size = 'md',
  className = '',
  title = '',
}) {
  const [failedUrl, setFailedUrl] = useState('')
  const initial = (email || '?').trim().charAt(0).toUpperCase() || '?'
  const sizeClass =
    size === 'xs'
      ? 'w-5 h-5 text-[10px]'
      : size === 'sm'
        ? 'w-7 h-7 text-[11px]'
        : size === 'lg'
          ? 'w-12 h-12 text-base'
          : 'w-8 h-8 text-xs'

  if (avatarUrl && failedUrl !== avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={title || email || 'User avatar'}
        onError={() => setFailedUrl(avatarUrl)}
        className={`${sizeClass} rounded-full object-cover border crm-border shrink-0 bg-[var(--bg-modal)] ${className}`.trim()}
      />
    )
  }

  return (
    <div
      className={`${sizeClass} rounded-full crm-subtle flex items-center justify-center font-bold text-main shrink-0 ${className}`.trim()}
      aria-hidden="true"
    >
      {initial}
    </div>
  )
}
