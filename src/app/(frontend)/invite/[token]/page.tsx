import { InviteForm } from '@/components/InviteForm'
import { hashInviteToken, isInviteExpired } from '@/lib/invites'
import { getPayloadClient } from '@/lib/payload'
import { formatPhoneDisplay } from '@/lib/phone'

export const dynamic = 'force-dynamic'

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'users',
    overrideAccess: true,
    limit: 1,
    where: { inviteTokenHash: { equals: hashInviteToken(token) } },
  })
  const user = result.docs[0]
  const valid = Boolean(user && !user.inviteAcceptedAt && !isInviteExpired(user.inviteExpiresAt))

  return (
    <div className="auth-card panel">
      <p className="kicker">Private invite</p>
      <h1>Welcome to Leisel Rose</h1>
      {valid && user ? (
        <>
          <p className="lede">
            Hi {user.displayName}. Confirm this is your number, then choose a password to open your nail
            history.
          </p>
          <p className="notice">{formatPhoneDisplay(user.phone)}</p>
          <InviteForm token={token} />
        </>
      ) : (
        <p className="error">This invite is invalid or expired. Ask Leisel for a new text.</p>
      )}
    </div>
  )
}
