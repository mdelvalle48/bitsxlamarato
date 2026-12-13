import { MedicalBackground } from '@/components/medical-background'
import { TopBar } from '@/components/top-bar'
import { ActionsPanel } from '@/components/actions-panel'
import { AgendaPanel } from '@/components/agenda-panel'

export default function Home() {
  return (
    <div className="relative flex min-h-dvh flex-col bg-linear-to-br from-mint via-mint/40 to-background">
      <MedicalBackground />
      <TopBar />
      <main className="relative z-10 grid flex-1 grid-cols-1 gap-6 p-4 md:p-6 lg:grid-cols-12">
        <ActionsPanel />
        <AgendaPanel />
      </main>
    </div>
  )
}
