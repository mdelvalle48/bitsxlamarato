'use client'

import { MedicalBackground } from '@/components/medical-background'
import { TopBar } from '@/components/top-bar'
import { ActionsPanel } from '@/components/actions-panel'
import { AgendaPanel } from '@/components/agenda-panel'
import { RoleGate } from '@/components/role-gate'
import { useRole } from '@/components/role-provider'
import { DisponibilitatPanel } from '@/components/disponibilitat-panel'
import { CoordinatorPanel } from '@/components/coordinator-panel'

export default function Home() {
  const { session, hydrated } = useRole()

  return (
    <div className="relative flex min-h-dvh flex-col bg-linear-to-br from-mint via-mint/40 to-background">
      <MedicalBackground />

      {!hydrated ? (
        <main className="relative z-10 flex flex-1 items-center justify-center p-6 text-sm text-muted-foreground">
          Cargando portal clínico...
        </main>
      ) : !session ? (
        <RoleGate />
      ) : session.rol === 'coordinador' ? (
        <>
          <TopBar />
          <main className="relative z-10 flex-1 p-4 md:p-6">
            <CoordinatorPanel />
          </main>
        </>
      ) : session.rol === 'especialista' ? (
        <>
          <TopBar />
          <main className="relative z-10 flex-1 p-4 md:p-6">
            <DisponibilitatPanel />
          </main>
        </>
      ) : (
        <>
          <TopBar />
          <main className="relative z-10 grid flex-1 grid-cols-1 gap-6 p-4 md:p-6 lg:grid-cols-12">
            <ActionsPanel />
            <AgendaPanel />
          </main>
        </>
      )}
    </div>
  )
}
