'use client'

import { createContext, useContext, useEffect, useState } from 'react'

export type UserRole = 'pacient' | 'especialista'

export type ActiveSession = {
  rol: UserRole
  usuariId: number
  name: string
}

type RoleContextValue = {
  session: ActiveSession | null
  hydrated: boolean
  selectSession: (session: ActiveSession) => void
  clearSession: () => void
}

const STORAGE_KEY = 'bitsxlamarato_active_session'

const RoleContext = createContext<RoleContextValue | null>(null)

export function RoleProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<ActiveSession | null>(null)
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as ActiveSession
        if (parsed && (parsed.rol === 'pacient' || parsed.rol === 'especialista') && parsed.usuariId) {
          setSession(parsed)
        }
      }
    } catch {
      // Ignorar sessionStorage corrupto
    } finally {
      setHydrated(true)
    }
  }, [])

  function selectSession(next: ActiveSession) {
    setSession(next)
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      // Ignorar errores de almacenamiento
    }
  }

  function clearSession() {
    setSession(null)
    try {
      window.sessionStorage.removeItem(STORAGE_KEY)
    } catch {
      // Ignorar errores de almacenamiento
    }
  }

  return (
    <RoleContext.Provider value={{ session, hydrated, selectSession, clearSession }}>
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
