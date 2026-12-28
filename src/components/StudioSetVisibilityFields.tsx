'use client'

import styles from './StudioSetUx.module.css'

export function StudioSetVisibilityFields({
  featuredInLookbook,
  leiselsPick,
  onFeaturedInLookbookChange,
  onLeiselsPickChange,
  disabled = false,
}: {
  featuredInLookbook?: boolean
  leiselsPick?: boolean
  onFeaturedInLookbookChange?: (next: boolean) => void
  onLeiselsPickChange?: (next: boolean) => void
  disabled?: boolean
}) {
  const featuredControlled = typeof featuredInLookbook === 'boolean'
  const pickControlled = typeof leiselsPick === 'boolean'

  return (
    <fieldset className={styles.visibility} disabled={disabled}>
      <legend>Visibility</legend>
      <div className={styles.visibilityRow}>
        <label>
          <input
            type="checkbox"
            name="featuredInLookbook"
            {...(featuredControlled
              ? {
                  checked: featuredInLookbook,
                  onChange: (event) => onFeaturedInLookbookChange?.(event.target.checked),
                }
              : {})}
          />
          Featured in Lookbook
        </label>
        <label>
          <input
            type="checkbox"
            name="leiselsPick"
            {...(pickControlled
              ? {
                  checked: leiselsPick,
                  onChange: (event) => onLeiselsPickChange?.(event.target.checked),
                }
              : {})}
          />
          Leisel&apos;s pick
        </label>
      </div>
    </fieldset>
  )
}
