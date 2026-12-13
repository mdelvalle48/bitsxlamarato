import { Clock, DoorOpen } from 'lucide-react'

export type Appointment = {
  id: string
  date: Date
  patient: string
  room: string
  subtitle?: string
}

type Props = {
  appointments: Appointment[]
  selected: Date | null
  onClear: () => void
  title?: string
}

export function AppointmentList({ appointments, selected, onClear, title }: Props) {
  return (
    <section
      aria-labelledby="appointments-title"
      className="flex flex-1 flex-col gap-4 rounded-2xl border border-border bg-card/60 p-5 shadow-sm backdrop-blur-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="appointments-title" className="text-lg font-semibold">
          {selected
            ? `Citas del ${selected.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}`
            : (title ?? 'Mis próximas citas')}
        </h2>
        {selected && (
          <button type="button" onClick={onClear} className="text-sm font-medium text-primary hover:underline">
            Ver todas
          </button>
        )}
      </div>

      {appointments.length === 0 ? (
        <p className="py-6 text-center text-sm leading-relaxed text-muted-foreground">
          {selected ? 'No hay citas este día.' : 'No tienes citas programadas.'}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {appointments.map((a) => (
            <li key={a.id} className="flex items-center gap-4 rounded-xl bg-background p-3 ring-1 ring-border">
              <div className="flex w-14 shrink-0 flex-col items-center rounded-lg bg-mint py-1.5">
                <span className="text-lg leading-none font-bold">{a.date.getDate()}</span>
                <span className="text-xs text-muted-foreground uppercase">
                  {a.date.toLocaleDateString('es-ES', { month: 'short' }).replace('.', '')}
                </span>
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="truncate font-semibold">{a.patient}</span>
                {a.subtitle && <span className="truncate text-xs text-muted-foreground">{a.subtitle}</span>}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <Clock className="size-3.5" aria-hidden="true" />
                    {a.date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <DoorOpen className="size-3.5" aria-hidden="true" />
                    {a.room}
                  </span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
