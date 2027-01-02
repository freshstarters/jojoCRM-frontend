import { useId } from 'react'

const J_PATH =
  'M 78 12 H 103 V 77 A 39 39 0 0 1 25 77 H 50 A 14 14 0 0 0 78 77 Z'

const SIZE_CLASSES = {
  sm: 'w-7 h-7',
  md: 'w-8 h-8',
  lg: 'w-10 h-10',
}

/**
 * Reusable JojoCRM brand mark (Option 3 layered ribbon "J").
 *
 * - `variant="adaptive"` (default): derives layered ribbon planes from the active
 *   workspace/page `--brand-primary` and `--brand-hover` tokens so the mark
 *   stays harmonious across all 20 accent presets and light/dark themes.
 * - `variant="brand"`: locks to the signature cobalt/indigo/sky palette.
 */
export function JojoLogo({
  size = 'md',
  variant = 'adaptive',
  decorative = true,
  ariaLabel = 'jojoCRM',
  className = '',
}) {
  const rawId = useId()
  const prefix = `jojo-logo-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md
  const a11yProps = decorative
    ? { 'aria-hidden': 'true' }
    : { role: 'img', 'aria-label': ariaLabel }

  const isBrand = variant === 'brand'

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 128 128"
      fill="none"
      className={`${sizeClass} shrink-0 ${className}`.trim()}
      {...a11yProps}
    >
      <defs>
        <clipPath id={`${prefix}-clip`}>
          <path d={J_PATH} />
        </clipPath>
        {isBrand ? (
          <>
            <linearGradient
              id={`${prefix}-base`}
              x1="88"
              y1="12"
              x2="72"
              y2="112"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#60a5fa" />
              <stop offset="60%" stopColor="#4f8ef7" />
              <stop offset="100%" stopColor="#60a5fa" />
            </linearGradient>
            <linearGradient
              id={`${prefix}-diag`}
              x1="103"
              y1="12"
              x2="54"
              y2="108"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#2563eb" />
              <stop offset="48%" stopColor="#3b52e8" />
              <stop offset="82%" stopColor="#4f46e5" />
              <stop offset="100%" stopColor="#4338ca" />
            </linearGradient>
            <linearGradient
              id={`${prefix}-inner`}
              x1="103"
              y1="58"
              x2="50"
              y2="94"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#3730a3" stopOpacity="0.46" />
              <stop offset="100%" stopColor="#4f46e5" stopOpacity="0.18" />
            </linearGradient>
            <linearGradient
              id={`${prefix}-mid`}
              x1="103"
              y1="62"
              x2="48"
              y2="106"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#4f46e5" stopOpacity="0.88" />
              <stop offset="55%" stopColor="#4f6bef" stopOpacity="0.90" />
              <stop offset="100%" stopColor="#60a5fa" stopOpacity="0.92" />
            </linearGradient>
            <linearGradient
              id={`${prefix}-hook`}
              x1="25"
              y1="77"
              x2="88"
              y2="112"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#2563eb" />
              <stop offset="52%" stopColor="#3b82f6" />
              <stop offset="100%" stopColor="#60a5fa" />
            </linearGradient>
            <linearGradient
              id={`${prefix}-sky`}
              x1="103"
              y1="62"
              x2="64"
              y2="116"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#60a5fa" />
              <stop offset="100%" stopColor="#6eb2fb" />
            </linearGradient>
          </>
        ) : (
          <>
            <linearGradient
              id={`${prefix}-hi`}
              x1="88"
              y1="12"
              x2="64"
              y2="116"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.34" />
              <stop offset="60%" stopColor="#ffffff" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0.28" />
            </linearGradient>
            <linearGradient
              id={`${prefix}-sh`}
              x1="103"
              y1="12"
              x2="52"
              y2="108"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#0f172a" stopOpacity="0.06" />
              <stop offset="65%" stopColor="#0f172a" stopOpacity="0.20" />
              <stop offset="100%" stopColor="#312e81" stopOpacity="0.28" />
            </linearGradient>
            <linearGradient
              id={`${prefix}-mid-ad`}
              x1="103"
              y1="62"
              x2="48"
              y2="106"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0.36" />
            </linearGradient>
            <linearGradient
              id={`${prefix}-hook-ad`}
              x1="25"
              y1="77"
              x2="88"
              y2="112"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="var(--brand-hover, #1d4ed8)" />
              <stop offset="55%" stopColor="var(--brand-primary, #2563eb)" />
              <stop offset="100%" stopColor="var(--brand-primary, #2563eb)" />
            </linearGradient>
            <linearGradient
              id={`${prefix}-sky-ad`}
              x1="103"
              y1="62"
              x2="64"
              y2="116"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.30" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0.46" />
            </linearGradient>
          </>
        )}
      </defs>

      {isBrand ? (
        <g clipPath={`url(#${prefix}-clip)`}>
          <path d={J_PATH} fill={`url(#${prefix}-base)`} />
          <path
            d="M 103 12 L 106 12 L 106 120 L 22 120 L 22 76 L 56 76 C 65 61, 75 46, 85 33 C 91 25, 97 18, 103 12 Z"
            fill={`url(#${prefix}-diag)`}
          />
          <path
            d="M 105 58 C 98 88, 74 102, 50 86 L 50 75 A 14 14 0 0 0 78 75 C 88 76, 98 69, 105 58 Z"
            fill={`url(#${prefix}-inner)`}
          />
          <path
            d="M 105 61 C 99 95, 76 114, 52 104 C 46 101, 44 90, 48 79 L 50 77 C 54 98, 86 98, 105 61 Z"
            fill={`url(#${prefix}-mid)`}
          />
          <path
            d="M 22 76 L 50 76 C 50 96, 62 110, 84 111 C 91 111, 98 108, 105 102 L 105 122 L 22 122 Z"
            fill={`url(#${prefix}-hook)`}
          />
          <path
            d="M 105 62 C 107 97, 89 120, 56 118 C 78 112, 97 95, 105 62 Z"
            fill={`url(#${prefix}-sky)`}
          />
        </g>
      ) : (
        <g clipPath={`url(#${prefix}-clip)`}>
          <path d={J_PATH} style={{ fill: 'var(--brand-primary, #2563eb)' }} />
          <path d={J_PATH} fill={`url(#${prefix}-hi)`} />
          <path
            d="M 103 12 L 106 12 L 106 120 L 22 120 L 22 76 L 56 76 C 65 61, 75 46, 85 33 C 91 25, 97 18, 103 12 Z"
            fill={`url(#${prefix}-sh)`}
          />
          <path
            d="M 105 58 C 98 88, 74 102, 50 86 L 50 75 A 14 14 0 0 0 78 75 C 88 76, 98 69, 105 58 Z"
            fill="#0f172a"
            fillOpacity="0.22"
          />
          <path
            d="M 105 61 C 99 95, 76 114, 52 104 C 46 101, 44 90, 48 79 L 50 77 C 54 98, 86 98, 105 61 Z"
            fill={`url(#${prefix}-mid-ad)`}
          />
          <path
            d="M 22 76 L 50 76 C 50 96, 62 110, 84 111 C 91 111, 98 108, 105 102 L 105 122 L 22 122 Z"
            fill={`url(#${prefix}-hook-ad)`}
          />
          <path
            d="M 105 62 C 107 97, 89 120, 56 118 C 78 112, 97 95, 105 62 Z"
            fill={`url(#${prefix}-sky-ad)`}
          />
        </g>
      )}
    </svg>
  )
}
