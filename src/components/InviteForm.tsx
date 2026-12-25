'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export function InviteForm({ token }: { token: string }) {
  const router = useRouter()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError('')
    const form = new FormData(event.currentTarget)
    const password = String(form.get('password') || '')
    const confirm = String(form.get('confirm') || '')
    if (password.length < 8) {
      setPending(false)
      setError('Use at least 8 characters.')
      return
    }
    if (password !== confirm) {
      setPending(false)
      setError('Passwords do not match.')
      return
    }
    const response = await fetch(`/api/invite/${token}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    })
    const data = await response.json().catch(() => ({}))
    setPending(false)
    if (!response.ok) {
      setError(data.error || 'This invite is invalid or expired.')
      return
    }
    router.push('/my-nails')
    router.refresh()
  }

  return (
    <form className="stack" onSubmit={onSubmit}>
      <div className="field">
        <label htmlFor="password">Create a password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" enterKeyHint="next" minLength={8} required />
      </div>
      <div className="field">
        <label htmlFor="confirm">Confirm password</label>
        <input id="confirm" name="confirm" type="password" autoComplete="new-password" enterKeyHint="done" minLength={8} required />
      </div>
      {error ? <p className="error">{error}</p> : null}
      <button className="btn btn-primary" type="submit" disabled={pending}>
        {pending ? 'Saving…' : 'Open my nail history'}
      </button>
    </form>
  )
}
