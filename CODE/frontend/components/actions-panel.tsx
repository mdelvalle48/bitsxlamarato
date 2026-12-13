import { CalendarClock, CalendarDays, FileHeart, ChevronRight } from 'lucide-react'

const actions = [
  { label: 'Disponibilidad', description: 'Gestiona tus horarios libres', Icon: CalendarClock },
  { label: 'Agenda', description: 'Consulta y organiza tus citas', Icon: CalendarDays },
  { label: 'Historial clínico', description: 'Accede a los expedientes de pacientes', Icon: FileHeart },
]

export function ActionsPanel() {
  return (
    <section
      aria-labelledby="actions-title"
      className="flex flex-col gap-6 rounded-2xl border border-border bg-card/60 p-6 shadow-sm backdrop-blur-sm md:p-10 lg:col-span-7"
    >
      <div className="flex flex-col gap-1">
        <h1 id="actions-title" className="text-2xl font-bold text-balance md:text-3xl">
          Buenos días
        </h1>
        <p className="leading-relaxed text-muted-foreground">¿Qué quieres hacer hoy?</p>
      </div>

      <div className="flex flex-1 flex-col justify-center gap-4">
        {actions.map(({ label, description, Icon }) => (
          <button
            key={label}
            type="button"
            className="group flex items-center gap-5 rounded-2xl border border-border bg-background p-5 text-left transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:outline-2 focus-visible:outline-ring md:p-6"
          >
            <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-mint text-foreground transition-colors group-hover:bg-accent group-hover:text-primary">
              <Icon className="size-7" strokeWidth={1.75} />
            </span>
            <span className="flex flex-1 flex-col gap-0.5">
              <span className="text-lg font-semibold">{label}</span>
              <span className="text-sm leading-relaxed text-muted-foreground">{description}</span>
            </span>
            <ChevronRight className="size-5 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" />
          </button>
        ))}
      </div>
    </section>
  )
}
