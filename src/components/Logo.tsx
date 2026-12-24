type LogoProps = {
  variant?: 'full' | 'mark'
  className?: string
}

export function RoseMark({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M32 58c0-10 0-18 0-24
           M32 34c-7 1-12-3-12-9 0-5 4-8 8-7 2-6 8-8 12-4 5-2 10 2 9 8 4 2 5 8 1 11-3 3-8 3-12 1
           M28 22c2 3 6 4 9 2
           M24 40c-5 1-9-1-11-5
           M40 41c5 1 9-1 11-5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function Logo({ variant = 'full', className }: LogoProps) {
  if (variant === 'mark') {
    return (
      <span className={className} aria-label="Leisel Rose">
        <RoseMark className="logo-mark" />
      </span>
    )
  }

  return (
    <span className={`logo ${className || ''}`.trim()}>
      <RoseMark className="logo-mark" />
      <span className="logo-wordmark">
        Leisel <em>Rose</em>
      </span>
    </span>
  )
}
