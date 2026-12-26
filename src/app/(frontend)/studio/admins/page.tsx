import { AdminsManager } from '@/components/AdminsManager'
import { getCurrentUser } from '@/lib/auth'
import { getPayloadClient } from '@/lib/payload'
import { getFullName } from '@/lib/names'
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
      <p className="lede">Add another studio admin. You cannot demote yourself or the last admin. Rare role changes stay tucked under Manage role.</p>
      <AdminsManager
        currentUserId={user?.id || 0}
        users={result.docs.map((row) => ({
          id: row.id,
          displayName: getFullName(row) || row.displayName,
          phone: row.phone,
          email: visibleEmail(row.email),
          role: row.role,
          alsoClient: row.alsoClient === true,
        }))}
      />
    </>
  )
}
