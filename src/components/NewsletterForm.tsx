import { useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { useShop } from '../lib/shop'
import { classNames } from '../lib/format'

export function NewsletterForm({ variant = 'glass' }: { variant?: 'glass' | 'solid' }) {
  const { toast } = useShop()
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!email.trim() || busy) return
    setBusy(true)
    try {
      const res = await api<{ message: string }>('/api/newsletter', {
        method: 'POST',
        body: { email },
      })
      toast(res.message || "You're in. Watch your inbox.", 'success')
      setDone(true)
      setEmail('')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Subscription failed. Please try again.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className={classNames('news-form', variant === 'solid' && 'news-form-solid')} onSubmit={submit}>
      <input
        type="email"
        required
        value={email}
        onChange={(e) => {
          setEmail(e.target.value)
          setDone(false)
        }}
        placeholder={done ? "You're on the list ✓" : 'Subscribe to newsletter'}
        aria-label="Email address"
      />
      <button type="submit" disabled={busy}>
        {busy ? 'Joining…' : 'Subscribe'}
      </button>
    </form>
  )
}
