import { ClientsManager } from '@/components/ClientsManager'
import { PendingReferrals } from '@/components/PendingReferrals'
import { isStaff } from '@/lib/access'
import { getPayloadClient } from '@/lib/payload'
import { getFullName } from '@/lib/names'
import { visibleEmail } from '@/lib/phone'
import { approvedReferralCounts, listPendingReferrals, referredByName } from '@/lib/referrals'
import {
  emptyClientNailHistory,
  groupClientNailHistory,
} from '@/lib/studio-client-history'
import { studioClientsWhere } from '@/lib/studio-clients'
import { videoPosterUrl } from '@/lib/media'
import { toStudioSetRecord } from '@/lib/studio-sets'
import type { NailSet } from '@/payload-types'

export default async function StudioClientsPage() {
  const payload = await getPayloadClient()
  const [result, sets, pendingReferrals, referralCounts] = await Promise.all([
    payload.find({
      collection: 'users',
      overrideAccess: true,
      depth: 1,
      limit: 200,
      sort: 'displayName',
      where: studioClientsWhere(),
    }),
    payload.find({
      collection: 'nail-sets',
      overrideAccess: true,
      depth: 1,
      limit: 1000,
      sort: '-completedAt',
    }),
    listPendingReferrals(payload),
    approvedReferralCounts(payload),
  ])
  const historyByClient = groupClientNailHistory(
    sets.docs.map((doc) => {
      const record = toStudioSetRecord(doc as NailSet)
      const photo = record.photos[0]
      const poster = videoPosterUrl(photo)
      return {
        id: record.id,
        title: record.title,
        completedAt: record.completedAt,
        createdAt: doc.createdAt,
        priceCents: record.priceCents,
        tipCents: record.tipCents,
        thumbnailUrl: poster || photo?.thumbUrl || photo?.cardUrl || photo?.url || null,
        thumbnailMimeType: poster ? null : photo?.mimeType || null,
        thumbnailBlurDataURL: photo?.blurDataURL || null,
        thumbnailDominantColor: photo?.dominantColor || null,
        clientId: record.clientId,
      }
    }),
  )

  return (
    <>
      <h1 className="page-title">Clients & invites</h1>
      <p className="lede">Search by name, phone, or email. Add a client when you are ready to send an invite.</p>
      <PendingReferrals referrals={pendingReferrals} />
      <ClientsManager
        clients={result.docs.map((client) => ({
          id: client.id,
          firstName: client.firstName,
          lastName: client.lastName,
          displayName: getFullName(client) || client.displayName,
          email: visibleEmail(client.email),
          phone: client.phone,
          smsOptIn: client.smsOptIn,
          inviteAcceptedAt: client.inviteAcceptedAt,
          accountEnabled: client.accountEnabled,
          welcomeSentAt: client.welcomeSentAt,
          firstSignedInAt: client.firstSignedInAt,
          lastLoginAt: client.lastLoginAt,
          updatedAt: client.updatedAt,
          createdAt: client.createdAt,
          isStudioAdmin: isStaff(client),
          referredByName: referredByName(client),
          referredCount: referralCounts.get(client.id) || 0,
          nailHistory: historyByClient.get(client.id) || emptyClientNailHistory(),
        }))}
        loaded
      />
    </>
  )
}
