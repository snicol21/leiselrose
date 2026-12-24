import { Suspense } from 'react'
import { LoginForm } from '@/components/LoginForm'

export default function LoginPage() {
  return (
    <div className="auth-card panel">
      <p className="kicker">Invite-only</p>
      <h1>Sign in</h1>
      <p className="lede">Enter your phone number and we will text a 6-digit sign-in code. There is no public sign-up.</p>
      <Suspense>
        <LoginForm />
      </Suspense>
    </div>
  )
}
