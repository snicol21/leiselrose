type LogoProps = {
  variant?: 'full' | 'mark'
  size?: 'nav' | 'hero'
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
        d="M32 31c-8.4.6-13.6-4.2-13-10.4C19.6 14.8 24.4 11.2 29.2 13c1-4 5.8-5.2 9.4-2.4 4-2 9 1.2 8.6 6.4 3.4 1.6 4 6.6.6 9.4-2.6 2.4-7.6 3.4-11.6 2.6"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M28.2 17.2c1.8 3.2 6.2 4.2 9.2 2.1"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path d="M32 31.2v22.4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path
        d="M32 41.6c-6.4.7-10.8-2.4-12-7.4"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function RoseFlourish({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 280 28"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M10 16c32 8 74-6 118 2 26 5 50 0 70-3"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M92 16c-6-8-16-9-21-2 6 4 14 5 21 2"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M198 13c6-8 21-10 31-3 5 3 4 8-2 10-10 3-23-1-29-7"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M210 10c6-1 13 1 18 4"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M10 16c-5-2-6-7-1-10"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function LeiselRoseLogo({
  size = 'nav',
  className,
}: {
  size?: 'nav' | 'hero'
  className?: string
}) {
  return (
    <span className={`lr-logo lr-logo-${size} ${className || ''}`.trim()}>
      <span className="lr-logo-word">Leisel Rose</span>
      <RoseFlourish className="lr-logo-flourish" />
    </span>
  )
}

export function Logo({ variant = 'full', size = 'nav', className }: LogoProps) {
  if (variant === 'mark') {
    return (
      <span className={className} aria-label="Leisel Rose">
        <RoseMark className="logo-mark" />
      </span>
    )
  }

  return <LeiselRoseLogo size={size} className={className} />
}
