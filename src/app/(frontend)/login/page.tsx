import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Suspense } from 'react'
import { LegalConsentNote } from '@/components/LegalConsentNote'
import { LeiselRoseLogo } from '@/components/Logo'
import { DelayedLoadingHold } from '@/components/DelayedLoading'
import { LoginForm } from '@/components/LoginForm'
import { RoseVineDivider } from '@/components/RoseVineDivider'
import { FormSkeleton } from '@/components/Skeleton'
import { isStaff } from '@/lib/access'
import { getCurrentUser } from '@/lib/auth'
import { invitationPreviewMetadata, isStudioReturnPath, studioPreviewMetadata } from '@/lib/og-share'

const LOGIN_USER_TIMEOUT_MS = 2500

async function currentUserForLogin() {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      getCurrentUser(),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), LOGIN_USER_TIMEOUT_MS)
      }),
    ])
  } catch {
    return null
  } finally {
    if (timer) clearTimeout(timer)
  }
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>
}): Promise<Metadata> {
  const { next } = await searchParams
  if (isStudioReturnPath(next)) return studioPreviewMetadata(next || '/studio', '/og/studio')
  return {
    ...invitationPreviewMetadata('/login'),
    title: 'Sign in',
    description: 'Sign in to Leisel Rose with a 6-digit code.',
  }
}

export default async function LoginPage() {
  const user = await currentUserForLogin()
  if (user) redirect(isStaff(user) ? '/studio' : '/my-nails')

  return (
    <div className="auth-card panel">
      <LeiselRoseLogo size="hero" />
      <p className="kicker">Invite-only</p>
      <h1>Sign in</h1>
      <RoseVineDivider />
      <p className="lede">Enter your phone number and we will text a 6-digit sign-in code. You can use email instead if that is what the studio has on file. There is no public sign-up.</p>
      <Suspense
        fallback={
          <DelayedLoadingHold>
            <FormSkeleton fields={1} />
          </DelayedLoadingHold>
        }
      >
        <LoginForm />
      </Suspense>
      <LegalConsentNote lead="By signing in, you agree to our" />
    </div>
  )
}
