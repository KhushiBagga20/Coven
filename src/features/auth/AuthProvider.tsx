import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'

import { AuthContext, type AuthState } from '@/features/auth/AuthContext'
import * as authApi from '@/features/auth/api'
import type { User } from '@/features/auth/api'

const DEVICE_KEY = 'coven.avatar.'

/**
 * A character saved here before, for a server that has none to give back —
 * one that was offline when it was saved, or is older than characters.
 */
function withDeviceAvatar(user: User): User {
  if (user.avatar) return user
  try {
    return { ...user, avatar: localStorage.getItem(DEVICE_KEY + user.id) }
  } catch {
    return user
  }
}

/**
 * Holds the signed-in user for the app.
 *
 * The session itself lives in an httpOnly cookie, so this is only a cache of
 * who that cookie belongs to — the server is always the authority. On mount it
 * asks `/auth/me` once; a 401 there just means "signed out", not an error.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    authApi
      .fetchMe()
      .then((me) => {
        if (!cancelled) setUser(withDeviceAvatar(me))
      })
      .catch(() => {
        if (!cancelled) setUser(null)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  const signIn = useCallback(async (input: { email: string; password: string }) => {
    setUser(withDeviceAvatar(await authApi.login(input)))
  }, [])

  const signUp = useCallback(
    async (input: { name: string; email: string; password: string }) => {
      setUser(await authApi.register(input))
    },
    [],
  )

  const signOut = useCallback(async () => {
    await authApi.logout()
    setUser(null)
  }, [])

  const userId = user?.id
  const saveAvatar = useCallback(
    async (code: string) => {
      setUser((current) => current && { ...current, avatar: code })
      try {
        if (userId) localStorage.setItem(DEVICE_KEY + userId, code)
      } catch {
        /* Private mode. The account is the copy that matters. */
      }
      try {
        await authApi.saveAvatar(code)
        return 'account' as const
      } catch {
        return 'device' as const
      }
    },
    [userId],
  )

  const value = useMemo<AuthState>(
    () => ({ user, loading, signIn, signUp, signOut, saveAvatar }),
    [user, loading, signIn, signUp, signOut, saveAvatar],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
