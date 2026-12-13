'use client'

import { createContext, useCallback, useContext, useEffect, useState } from 'react'

export type UserRole = 'pacient' | 'especialista' | 'coordinador'

export type ActiveSession = {
  rol: UserRole
  usuariId: number
  name: string
  token: string
  especialitat?: string
}

type RoleContextValue = {
  session: ActiveSession | null
  hydrated: boolean
  selectSession: (session: ActiveSession) => void
  clearSession: () => void
  getAuthHeaders: () => Record<string, string>
}

const STORAGE_KEY = 'bitsxlamarato_active_session'

const RoleContext = createContext<RoleContextValue | null>(null)

export function RoleProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<ActiveSession | null>(null)
  const [hydrated, setHydrated] = useState(false)

  const clearSession = useCallback(() => {
    setSession((prev) => {
      if (prev?.token) {
        void fetch('/backend-api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${prev.token}` },
        }).catch(() => {})
      }
      return null
    })
    try {
      window.sessionStorage.removeItem(STORAGE_KEY)
    } catch {
      // Ignorar errores de almacenamiento
    }
  }, [])

  useEffect(() => {
    let active = true

    async function restoreSession() {
      try {
        const raw = window.sessionStorage.getItem(STORAGE_KEY)
        if (!raw) {
          if (active) setHydrated(true)
          return
        }
        const parsed = JSON.parse(raw) as ActiveSession
        const validRole =
          parsed &&
          (parsed.rol === 'pacient' || parsed.rol === 'especialista' || parsed.rol === 'coordinador') &&
          Boolean(parsed.usuariId) &&
          Boolean(parsed.token)

        if (!validRole) {
          window.sessionStorage.removeItem(STORAGE_KEY)
          if (active) setHydrated(true)
          return
        }

        const res = await fetch('/backend-api/auth/me', {
          headers: { Authorization: `Bearer ${parsed.token}` },
          cache: 'no-store',
        })
        if (res.ok) {
          if (active) setSession(parsed)
        } else {
          window.sessionStorage.removeItem(STORAGE_KEY)
        }
      } catch {
        try {
          window.sessionStorage.removeItem(STORAGE_KEY)
        } catch {
          // Ignorar
        }
      } finally {
        if (active) setHydrated(true)
      }
    }

    void restoreSession()
    return () => {
      active = false
    }
  }, [])

  const selectSession = useCallback((next: ActiveSession) => {
    setSession(next)
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      // Ignorar errores de almacenamiento
    }
  }, [])

  const getAuthHeaders = useCallback((): Record<string, string> => {
    if (!session?.token) return {}
    return { Authorization: `Bearer ${session.token}` }
  }, [session])

  return (
    <RoleContext.Provider value={{ session, hydrated, selectSession, clearSession, getAuthHeaders }}>
      {children}
    </RoleContext.Provider>
  )
}

export function useRole() {
  const ctx = useContext(RoleContext)
  if (!ctx) {
    throw new Error('useRole debe usarse dentro de RoleProvider')
  }
  return ctx
}
