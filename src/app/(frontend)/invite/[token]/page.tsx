import { InviteForm } from '@/components/InviteForm'

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params
  return (
    <div className="auth-card panel">
      <p className="kicker">Private invite</p>
      <h1>Welcome to Leisel Rose</h1>
      <p className="lede">Set a password to see your nail history and receipts. This link works once.</p>
      <InviteForm token={token} />
    </div>
  )
}
