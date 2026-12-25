import type { Ref } from 'react'

export function ViewerCloseButton({
  onClick,
  label,
  buttonRef,
}: {
  onClick: () => void
  label: string
  buttonRef?: Ref<HTMLButtonElement>
}) {
  return (
    <button ref={buttonRef} className="viewer-close" type="button" aria-label={label} onClick={onClick}>
      <svg className="viewer-icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
        <path
          d="M6 6l12 12M18 6 6 18"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
      Close
    </button>
  )
}
