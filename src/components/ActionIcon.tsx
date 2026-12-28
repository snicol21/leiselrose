export function ActionIcon({
  name,
}: {
  name: 'edit' | 'share' | 'preview' | 'back' | 'history' | 'log' | 'menu' | 'close'
}) {
  const path =
    name === 'edit'
      ? 'M4 16.5V20h3.5L18.8 8.7l-3.5-3.5L4 16.5ZM16.7 4.3l3 3'
      : name === 'share'
        ? 'M12 4v10M8.5 7.5 12 4l3.5 3.5M6 12.5V19h12v-6.5'
        : name === 'preview'
          ? 'M2.5 12S6 6.5 12 6.5 21.5 12 21.5 12 18 17.5 12 17.5 2.5 12 2.5 12ZM12 14.2A2.2 2.2 0 1 0 12 9.8a2.2 2.2 0 0 0 0 4.4Z'
          : name === 'back'
            ? 'M15 6 9 12l6 6'
            : name === 'history'
              ? 'M5 12a7 7 0 1 0 2-4.9M5 5v4h4M12 8.5V12l2.5 1.5'
              : name === 'menu'
                ? 'M5 7h14M5 12h14M5 17h14'
                : name === 'close'
                  ? 'M6 6l12 12M18 6 6 18'
                  : 'M12 5v14M5 12h14'

  const size = name === 'menu' || name === 'close' ? 20 : 16

  return (
    <svg className="btn-icon" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
      <path d={path} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
