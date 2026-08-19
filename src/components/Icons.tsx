import type { SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement>

const base = {
  width: 20,
  height: 20,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
}

export const LockIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <rect x="4.5" y="10" width="15" height="10" rx="2" />
    <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v2.5" />
  </svg>
)

export const FileIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="M7 3.5h6l4 4V20H7z" />
    <path d="M13 3.5v4h4M9.5 12h5M9.5 15.5h5" />
  </svg>
)

export const SearchIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="m15.5 15.5 4 4" />
  </svg>
)

export const ArrowIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="M5 12h14M14 7l5 5-5 5" />
  </svg>
)

export const CheckIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="m5 12.5 4 4L19 7" />
  </svg>
)

export const ShieldIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="M12 3 5.5 5.5v5.8c0 4 2.5 7.4 6.5 9.2 4-1.8 6.5-5.2 6.5-9.2V5.5z" />
    <path d="m9 12 2 2 4-4" />
  </svg>
)

export const ExternalIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="M14 5h5v5M19 5l-8 8" />
    <path d="M18 13v5H6V6h5" />
  </svg>
)

export const WarningIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="M12 4 3.5 19h17zM12 9v4M12 16.5h.01" />
  </svg>
)
