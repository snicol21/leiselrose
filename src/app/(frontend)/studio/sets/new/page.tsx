import Link from 'next/link'
import { ActionIcon } from '@/components/ActionIcon'
import { LogSetForm } from '@/components/LogSetForm'
import { getFullName } from '@/lib/names'
import { listStudioClients } from '@/lib/studio-clients'

export default async function NewSetPage({
  searchParams,
}: {
  searchParams: Promise<{ clientId?: string }>
}) {
  const { clientId } = await searchParams
  const requestedId = clientId ? Number(clientId) : NaN
  const clients = await listStudioClients({
    includeIds: Number.isFinite(requestedId) && requestedId > 0 ? [requestedId] : [],
  })
  const selected = clients.find((client) => String(client.id) === String(clientId || ''))

  return (
    <>
      <h1 className="page-title">{selected ? `Log a visit for ${getFullName(selected)}` : 'Log a finished set'}</h1>
      <p className="lede">
        Log a paid visit even without a photo or client yet. Lookbook only shows featured sets that have at least one photo.
      </p>
      <div className="hero-actions">
        <Link className="btn btn-ghost" href="/studio/sets">
          <ActionIcon name="back" />
          Back to sets
        </Link>
      </div>
      <div className="panel">
        <LogSetForm clients={clients} defaultClientId={selected ? String(selected.id) : undefined} />
      </div>
    </>
  )
}
