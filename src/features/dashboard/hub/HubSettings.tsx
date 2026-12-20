import { useState } from 'react'
import { LogOut } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import { useAuth } from '@/features/auth/AuthContext'
import { Portrait, Standing } from '@/features/avatar/Portrait'
import { ROOM_THEMES, findTheme } from '@/features/dashboard/hub/themes'
import type { HubPreferences } from '@/features/dashboard/hub/usePreferences'
import type { Character } from '@/lib/characters'
import { CLUB } from '@/lib/routes'
import { cn } from '@/lib/utils'

/** The things that are yours rather than the space's: who you are, and the light. */
export function HubSettings({ preferences, onChange, character }: { preferences: HubPreferences; onChange: (patch: Partial<HubPreferences>) => void; character: Character }) {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [leaving, setLeaving] = useState(false)
  const active = findTheme(preferences.sceneId)

  return (
    <div className="flex flex-col gap-8">
      {user && (
        <section className="flex items-center gap-3.5">
          <Portrait avatar={character.avatar} className="size-14" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[1.1rem] font-semibold">{user.name}</span>
            <span className="block truncate text-[0.9rem] text-ink-soft">{user.email}</span>
          </span>
          <button
            type="button"
            disabled={leaving}
            onClick={async () => {
              setLeaving(true)
              await signOut()
              navigate('/')
            }}
            className="piece piece-cream flex min-h-11 shrink-0 items-center gap-2 rounded-2xl px-4 text-[0.92rem] font-semibold disabled:opacity-50"
          >
            <LogOut aria-hidden className="size-4" /> {leaving ? 'Signing out…' : 'Sign out'}
          </button>
        </section>
      )}

      <Link to={CLUB.wardrobe} className="tile tile-link block h-52 bg-lavender p-5">
        <span className="font-poster block max-w-[7ch] text-[1.9rem]">Change your look</span>
        <Standing avatar={character.avatar} className="tile-art absolute -bottom-[55%] right-3 h-[145%]" />
      </Link>

      <fieldset>
        <legend className="text-[1.05rem] font-semibold">The light in here</legend>
        <p className="mb-3 mt-1 text-[0.92rem] text-ink-soft">Only you see this. Everyone lights their own room.</p>
        <div className="grid grid-cols-2 gap-3">
          {ROOM_THEMES.map((theme) => (
            <label key={theme.id} className={cn('cursor-pointer overflow-hidden rounded-[1.4rem] has-[:focus-visible]:outline-4 has-[:focus-visible]:outline-ink', theme.id === active.id && 'shadow-[0_0_0_4px_var(--color-ink)]')}>
              <input type="radio" name="theme" checked={theme.id === active.id} onChange={() => onChange({ sceneId: theme.id })} className="sr-only" />
              <svg viewBox="0 0 160 100" aria-hidden className="block w-full" style={{ background: theme.wall }}>
                <circle cx="80" cy="44" r="38" fill={theme.mural} />
                <path d="M0 68H160V100H0z" fill={theme.floor[1]} />
                <path d="M0 68H27V79H0zM53 68H80V79H53zM107 68H133V79H107zM27 79H53V100H27zM80 79H107V100H80zM133 79H160V100H133z" fill={theme.floor[0]} />
                <path d="M62 18a18 12 0 0 1 36 0z" fill={theme.lamp} />
                <ellipse cx="80" cy="75" rx="44" ry="14" fill={theme.rim} />
                <ellipse cx="80" cy="71" rx="44" ry="14" fill={theme.table} />
              </svg>
              <span className={cn('block px-3 py-2 font-semibold', theme.id === active.id ? 'bg-ink text-chalk' : 'bg-cream')}>{theme.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  )
}
