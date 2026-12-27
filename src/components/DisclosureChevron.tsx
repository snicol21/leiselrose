export function DisclosureChevron({ className = '' }: { className?: string }) {
  return (
    <svg
      className={`disclosure-chevron${className ? ` ${className}` : ''}`}
      viewBox="0 0 16 16"
      width="14"
      height="14"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M3.2 5.8 8 10.6l4.8-4.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
