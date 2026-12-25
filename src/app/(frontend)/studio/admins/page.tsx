import { AdminsManager } from '@/components/AdminsManager'
import { getCurrentUser } from '@/lib/auth'
import { getPayloadClient } from '@/lib/payload'
import { visibleEmail } from '@/lib/phone'

export default async function StudioAdminsPage() {
  const user = await getCurrentUser()
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'users',
    overrideAccess: true,
    limit: 200,
    sort: 'displayName',
  })

  return (
    <>
      <h1 className="page-title">Admins</h1>
      <p className="lede">Add another studio admin or promote a client. You cannot demote yourself or the last admin.</p>
      <AdminsManager
        currentUserId={user?.id || 0}
        users={result.docs.map((row) => ({
          id: row.id,
          displayName: row.displayName,
          phone: row.phone,
          email: visibleEmail(row.email),
          role: row.role,
        }))}
      />
    </>
  )
}
