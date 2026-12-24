import Link from 'next/link'
import { EmptyState } from '@/components/EmptyState'
import { SetCard } from '@/components/SetCard'
import { LENGTHS, SHAPES, TECHNIQUES } from '@/lib/constants'
import { getPublicLookbook, lookbookTags } from '@/lib/queries'

export const dynamic = 'force-dynamic'

type Search = {
  q?: string
  shape?: string
  length?: string
  technique?: string
  tag?: string
}

export default async function LookbookPage({
  searchParams,
}: {
  searchParams: Promise<Search>
}) {
  const filters = await searchParams
  const all = await getPublicLookbook()
  const sets = await getPublicLookbook(filters)
  const tags = lookbookTags(all)

  return (
    <>
      <p className="kicker">Public lookbook</p>
      <h1 className="page-title">Finished sets</h1>
      <p className="lede">Search by shape, length, technique, color, or vibe. Client names stay private.</p>

      <form className="filters" method="get">
        <input
          className="search"
          type="search"
          name="q"
          placeholder="Search almond, chrome, cherry..."
          defaultValue={filters.q || ''}
          aria-label="Search lookbook"
        />
        <div className="filter-row">
          <select name="shape" defaultValue={filters.shape || ''} aria-label="Filter by shape">
            <option value="">All shapes</option>
            {SHAPES.map((shape) => (
              <option key={shape} value={shape}>
                {shape}
              </option>
            ))}
          </select>
          <select name="length" defaultValue={filters.length || ''} aria-label="Filter by length">
            <option value="">All lengths</option>
            {LENGTHS.map((length) => (
              <option key={length} value={length}>
                {length}
              </option>
            ))}
          </select>
          <select name="technique" defaultValue={filters.technique || ''} aria-label="Filter by technique">
            <option value="">All techniques</option>
            {TECHNIQUES.map((technique) => (
              <option key={technique} value={technique}>
                {technique}
              </option>
            ))}
          </select>
          <select name="tag" defaultValue={filters.tag || ''} aria-label="Filter by color or vibe">
            <option value="">All colors & vibes</option>
            {tags.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>
        </div>
        <div className="chip-row">
          <button className="btn btn-primary" type="submit">
            Apply filters
          </button>
          <Link className="btn btn-ghost" href="/lookbook">
            Clear
          </Link>
        </div>
      </form>

      {sets.length ? (
        <div className="card-grid">
          {sets.map((set) => (
            <SetCard key={set.id} set={set} href={`/lookbook/${set.id}`} />
          ))}
        </div>
      ) : (
        <EmptyState
          title={all.length ? 'No sets match those filters' : 'Lookbook photos coming soon'}
          body={
            all.length
              ? 'Try another shape, length, technique, or color.'
              : 'Finished sets will appear here once studio photos are uploaded.'
          }
        />
      )}
    </>
  )
}
