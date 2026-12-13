'use client'

import { MedicalBackground } from '@/components/medical-background'
import { TopBar } from '@/components/top-bar'
import { DisponibilitatPanel } from '@/components/disponibilitat-panel'
import { RoleGate } from '@/components/role-gate'
import { useRole } from '@/components/role-provider'

export default function DisponibilitatPage() {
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
      ) : (
        <>
          <TopBar />
          <main className="relative z-10 flex-1 p-4 md:p-6">
            <DisponibilitatPanel />
          </main>
        </>
      )}
    </div>
  )
}
