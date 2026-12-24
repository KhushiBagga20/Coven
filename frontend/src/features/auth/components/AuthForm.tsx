import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { validateAuth, type AuthErrors, type AuthMode, type AuthValues } from '@/features/auth/validate'

type AuthFormProps = {
  mode: AuthMode
  onSubmit: (input: { name: string; email: string; password: string }) => Promise<void>
}

const COPY = {
  signin: {
    title: 'Good to see you',
    lead: 'Your spaces are exactly as you left them.',
    action: 'Sign in',
    busy: 'Signing in',
    altText: 'No account yet?',
    altLabel: 'Create one',
    altHref: '/signup',
  },
  signup: {
    title: 'Join the table',
    lead: 'A name, an email, a password. Then we’ll deal you a card.',
    action: 'Create account',
    busy: 'Creating',
    altText: 'Already have an account?',
    altLabel: 'Sign in',
    altHref: '/signin',
  },
} as const

/** The line under a box that says what's wrong with it. */
function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <span id={id} role="alert" className="mt-1.5 block px-2 text-[0.9rem] font-medium text-signal-bright">
      {message}
    </span>
  )
}

export function AuthForm({ mode, onSubmit }: AuthFormProps) {
  const copy = COPY[mode]
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [problems, setProblems] = useState<AuthErrors>({})

  /* A box stops complaining as soon as you start fixing it. */
  const edit = (key: keyof AuthValues, set: (value: string) => void) => (value: string) => {
    set(value)
    setProblems((current) => ({ ...current, [key]: undefined }))
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy) return

    const found = validateAuth(mode, { name, email, password })
    setProblems(found)
    if (Object.keys(found).length > 0) return

    setBusy(true)
    setError(null)
    try {
      await onSubmit({ name, email, password })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Something went wrong')
      setBusy(false)
    }
  }

  return (
    <div className="w-full">
      <h1 className="title title-l">
        {copy.title}
      </h1>
      <p className="mt-4 text-[1.1rem] text-mist">{copy.lead}</p>

      {/* `noValidate`: our own messages, under each box, instead of the browser's pop-ups. */}
      <form onSubmit={handleSubmit} noValidate className="mt-8 flex flex-col gap-4">
        {mode === 'signup' && (
          <label>
            <span className="mb-1.5 block font-semibold">Your name</span>
            <input
              value={name}
              onChange={(event) => edit('name', setName)(event.target.value)}
              placeholder="What friends call you"
              autoComplete="name"
              required
              maxLength={40}
              aria-invalid={!!problems.name}
              aria-describedby={problems.name ? 'name-error' : undefined}
              className="field"
            />
            <FieldError id="name-error" message={problems.name} />
          </label>
        )}

        <label>
          <span className="mb-1.5 block font-semibold">Email</span>
          <input
            type="email"
            value={email}
            onChange={(event) => edit('email', setEmail)(event.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            required
            aria-invalid={!!problems.email}
            aria-describedby={problems.email ? 'email-error' : undefined}
            className="field"
          />
          <FieldError id="email-error" message={problems.email} />
        </label>

        <label>
          <span className="mb-1.5 block font-semibold">Password</span>
          <input
            type="password"
            value={password}
            onChange={(event) => edit('password', setPassword)(event.target.value)}
            placeholder="At least 8 characters"
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            required
            minLength={8}
            aria-invalid={!!problems.password}
            aria-describedby={problems.password ? 'password-error' : undefined}
            className="field"
          />
          <FieldError id="password-error" message={problems.password} />
        </label>

        {error && (
          <p role="alert" className="text-[0.95rem] font-medium text-signal-bright">
            {error}
          </p>
        )}

        <Button type="submit" size="lg" className="btn-main mt-2 w-full" disabled={busy}>
          {busy ? copy.busy : copy.action}
        </Button>
      </form>

      <p className="mt-7 text-mist">
        {copy.altText}{' '}
        <Link to={copy.altHref} className="link text-chalk">
          {copy.altLabel}
        </Link>
      </p>
    </div>
  )
}
