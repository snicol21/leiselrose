export function ViewerIcon({ name }: { name: 'prev' | 'next' | 'plus' | 'minus' }) {
  const path =
    name === 'prev'
      ? 'M14.5 6 8.5 12l6 6'
      : name === 'next'
        ? 'M9.5 6l6 6-6 6'
        : name === 'plus'
          ? 'M12 6v12M6 12h12'
          : 'M6 12h12'

  return (
    <svg className="viewer-icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
      <path d={path} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
