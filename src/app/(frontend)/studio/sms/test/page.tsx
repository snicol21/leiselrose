import Link from 'next/link'
import { StudioTestSms } from '@/components/StudioTestSms'
import { getCurrentUser } from '@/lib/auth'
import { formatPhoneDisplay, normalizePhoneToE164 } from '@/lib/phone'

export const dynamic = 'force-dynamic'

export default async function StudioTestSmsPage() {
  const user = await getCurrentUser()
  const phone = normalizePhoneToE164(user?.phone)
  const phoneDisplay = phone ? formatPhoneDisplay(phone) : ''

  return (
    <>
      <h1 className="page-title">Send me a test text</h1>
      <p className="lede">
        Send a client text to your own phone so you can check the invite, receipt, sign-in link, and
        reminder without messaging anyone else.
      </p>
      {phoneDisplay ? (
        <p className="meta">Texts go only to {phoneDisplay}.</p>
      ) : (
        <p className="meta">Add a phone number to your admin account before sending a test text.</p>
      )}
      <StudioTestSms phoneDisplay={phoneDisplay} />
      <p className="section">
        <Link className="btn btn-ghost" href="/studio/sms">
          Back to SMS activity log
        </Link>
      </p>
    </>
  )
}
