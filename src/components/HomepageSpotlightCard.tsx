'use client'

import { useMemo, useState } from 'react'
import { NAIL_SET_TAG_LABELS, formatTagDisplayLabel } from '@/lib/constants'
import {
  PRESET_SPOTLIGHT_TAGS,
  countMatchingSpotlightSets,
  homepageSpotlightIsDirty,
  saveSpotlightDisabled,
  type HomepageSpotlightSettings,
  type SpotlightTagSet,
} from '@/lib/homepage-spotlight'
import { useToast } from './ToastProvider'
import styles from './HomepageSpotlightCard.module.css'

const CUSTOM_TAG_VALUE = '__custom__'

function tagSelectValue(tag: string, customTags: string[]): string {
  const needle = tag.trim()
  if (!needle) return CUSTOM_TAG_VALUE
  if ((PRESET_SPOTLIGHT_TAGS as readonly string[]).includes(needle)) return needle
  if (customTags.some((item) => item.toLowerCase() === needle.toLowerCase())) {
    return customTags.find((item) => item.toLowerCase() === needle.toLowerCase()) || needle
  }
  return CUSTOM_TAG_VALUE
}

export function HomepageSpotlightCard({
  initial,
  customTags,
  featuredSets,
}: {
  initial: HomepageSpotlightSettings
  customTags: string[]
  featuredSets: SpotlightTagSet[]
}) {
  const { showToast } = useToast()
  const [saved, setSaved] = useState(initial)
  const [enabled, setEnabled] = useState(initial.spotlightEnabled)
  const [title, setTitle] = useState(initial.spotlightTitle)
  const [tag, setTag] = useState(initial.spotlightTag)
  const [customMode, setCustomMode] = useState(
    tagSelectValue(initial.spotlightTag, customTags) === CUSTOM_TAG_VALUE,
  )
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  const draft: HomepageSpotlightSettings = {
    spotlightEnabled: enabled,
    spotlightTitle: title,
    spotlightTag: tag,
  }
  const dirty = homepageSpotlightIsDirty(saved, draft)
  const matchCount = useMemo(() => countMatchingSpotlightSets(featuredSets, tag), [featuredSets, tag])
  const selectValue = customMode ? CUSTOM_TAG_VALUE : tagSelectValue(tag, customTags)

  async function saveSpotlight() {
    if (saveSpotlightDisabled(dirty, pending)) return
    setPending(true)
    setError('')
    try {
      const response = await fetch('/api/studio/homepage-spotlight', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          spotlightEnabled: enabled,
          spotlightTitle: title,
          spotlightTag: tag,
        }),
      })
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string
        settings?: HomepageSpotlightSettings
      }
      if (!response.ok || !payload.settings) {
        setError(payload.error || 'Could not save homepage spotlight settings.')
        return
      }
      setSaved(payload.settings)
      setEnabled(payload.settings.spotlightEnabled)
      setTitle(payload.settings.spotlightTitle)
      setTag(payload.settings.spotlightTag)
      setCustomMode(tagSelectValue(payload.settings.spotlightTag, customTags) === CUSTOM_TAG_VALUE)
      showToast('Homepage spotlight saved.')
    } catch {
      setError('Could not save homepage spotlight settings.')
    } finally {
      setPending(false)
    }
  }

  return (
    <section className={`panel ${styles.card}`} aria-labelledby="homepage-spotlight-heading">
      <div>
        <h2 id="homepage-spotlight-heading">Homepage spotlight</h2>
        <p className="meta">Choose the homepage row title, tag, and whether the spotlight is visible.</p>
      </div>

      <label className={styles.toggle}>
        <input
          type="checkbox"
          checked={enabled}
          onChange={(event) => setEnabled(event.target.checked)}
        />
        Show spotlight on homepage
      </label>

      <div className="field">
        <label htmlFor="homepage-spotlight-title">Spotlight title</label>
        <input
          id="homepage-spotlight-title"
          value={title}
          maxLength={80}
          placeholder="Valentine's spotlight, spring pastels..."
          onChange={(event) => setTitle(event.target.value)}
        />
      </div>

      <div className="field">
        <label htmlFor="homepage-spotlight-tag">Spotlight tag</label>
        <select
          id="homepage-spotlight-tag"
          value={selectValue}
          onChange={(event) => {
            const next = event.target.value
            if (next === CUSTOM_TAG_VALUE) {
              setCustomMode(true)
              if ((PRESET_SPOTLIGHT_TAGS as readonly string[]).includes(tag) || customTags.includes(tag)) {
                setTag('')
              }
              return
            }
            setCustomMode(false)
            setTag(next)
          }}
        >
          <optgroup label="Studio tags">
            {PRESET_SPOTLIGHT_TAGS.map((preset) => (
              <option key={preset} value={preset}>
                {NAIL_SET_TAG_LABELS[preset]}
              </option>
            ))}
          </optgroup>
          {customTags.length ? (
            <optgroup label="Color and vibe tags">
              {customTags.map((custom) => (
                <option key={custom} value={custom}>
                  {formatTagDisplayLabel(custom)}
                </option>
              ))}
            </optgroup>
          ) : null}
          <option value={CUSTOM_TAG_VALUE}>Custom tag...</option>
        </select>
      </div>

      {customMode ? (
        <div className={`field ${styles.customTag}`}>
          <label htmlFor="homepage-spotlight-custom-tag">Custom tag</label>
          <input
            id="homepage-spotlight-custom-tag"
            value={tag}
            maxLength={40}
            placeholder="prom, cherry, glass..."
            onChange={(event) => setTag(event.target.value)}
          />
        </div>
      ) : null}

      <p className={matchCount ? `meta ${styles.preview}` : styles.previewEmpty} role="status">
        {matchCount === 1
          ? '1 matching set in Lookbook'
          : `${matchCount} matching sets in Lookbook`}
        {matchCount === 0 ? '. Tag a featured set first so this row can appear.' : ''}
      </p>

      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}

      <div className={styles.actions}>
        <button
          className="btn btn-primary"
          type="button"
          disabled={saveSpotlightDisabled(dirty, pending)}
          onClick={() => void saveSpotlight()}
        >
          {pending ? 'Saving...' : 'Save spotlight'}
        </button>
      </div>
    </section>
  )
}
