import { Suspense } from 'react'
import { LeiselRoseLogo } from '@/components/Logo'
import { LoginForm } from '@/components/LoginForm'

export default function LoginPage() {
  return (
    <div className="auth-card panel">
      <LeiselRoseLogo size="hero" />
      <p className="kicker">Invite-only</p>
      <h1>Sign in</h1>
      <p className="lede">Enter your phone number and we will text a 6-digit sign-in code. You can use email instead if that is what the studio has on file. There is no public sign-up.</p>
      <Suspense>
        <LoginForm />
      </Suspense>
    </div>
  )
}
