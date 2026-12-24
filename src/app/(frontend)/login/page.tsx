import { Suspense } from 'react'
import { LoginForm } from '@/components/LoginForm'

export default function LoginPage() {
  return (
    <div className="auth-card panel">
      <p className="kicker">Invite-only</p>
      <h1>Sign in</h1>
      <p className="lede">Sign in with your phone number and password. There is no public sign-up.</p>
      <Suspense>
        <LoginForm />
      </Suspense>
    </div>
  )
}
