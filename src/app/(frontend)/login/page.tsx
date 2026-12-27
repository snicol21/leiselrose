import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Suspense } from 'react'
import { BackBreadcrumbBar } from '@/components/BackBreadcrumbBar'
import { LegalConsentNote } from '@/components/LegalConsentNote'
import { LeiselRoseLogo } from '@/components/Logo'
import { LoginForm } from '@/components/LoginForm'
import { FormSkeleton } from '@/components/Skeleton'
import { isStaff } from '@/lib/access'
import { getCurrentUser } from '@/lib/auth'

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to Leisel Rose with a 6-digit code.',
}

export default async function LoginPage() {
  const user = await getCurrentUser()
  if (user) redirect(isStaff(user) ? '/studio' : '/my-nails')

  return (
    <>
      <BackBreadcrumbBar currentLabel="Sign in" fallbackHref="/" />
      <div className="auth-card panel">
        <LeiselRoseLogo size="hero" />
        <p className="kicker">Invite-only</p>
        <h1>Sign in</h1>
        <p className="lede">Enter your phone number and we will text a 6-digit sign-in code. You can use email instead if that is what the studio has on file. There is no public sign-up.</p>
        <Suspense fallback={<FormSkeleton fields={2} />}>
          <LoginForm />
        </Suspense>
        <LegalConsentNote lead="By signing in, you agree to our" />
      </div>
    </>
  )
}
