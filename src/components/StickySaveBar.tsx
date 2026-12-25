'use client'

import styles from './StudioSetUx.module.css'

export function StickySaveBar({
  dirty,
  pending,
  label,
}: {
  dirty: boolean
  pending: boolean
  label: string
}) {
  if (!dirty) return null
  return (
    <div className={styles.stickySave}>
      <p className="meta">Unsaved changes</p>
      <button className="btn btn-primary" type="submit" disabled={pending}>
        {pending ? 'Saving...' : label}
      </button>
    </div>
  )
}
