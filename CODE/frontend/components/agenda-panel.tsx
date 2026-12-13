'use client'

import { useMemo, useState, useSyncExternalStore } from 'react'
import { MiniCalendar } from '@/components/mini-calendar'
import { AppointmentList, type Appointment } from '@/components/appointment-list'

function buildAppointments(today: Date): Appointment[] {
  const at = (offset: number, h: number, m: number) =>
    new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset, h, m)
  return [
    { id: '1', date: at(0, 9, 30), patient: 'María López', room: 'Sala 2' },
    { id: '2', date: at(0, 12, 0), patient: 'Javier Ruiz', room: 'Sala 4' },
    { id: '3', date: at(1, 10, 15), patient: 'Lucía Fernández', room: 'Sala 1' },
    { id: '4', date: at(3, 16, 45), patient: 'Andrés Gil', room: 'Sala 3' },
    { id: '5', date: at(5, 11, 0), patient: 'Carmen Ortega', room: 'Sala 2' },
    { id: '6', date: at(8, 9, 0), patient: 'Pablo Martín', room: 'Sala 5' },
  ]
}

export const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

const subscribe = () => () => {}

export function AgendaPanel() {
  // Dates depend on the visitor's timezone, so render only on the client.
  const mounted = useSyncExternalStore(subscribe, () => true, () => false)
  if (!mounted) return <div className="lg:col-span-5" aria-busy="true" />
  return <AgendaContent />
}

function AgendaContent() {
  const [today] = useState(() => new Date())
  const [selected, setSelected] = useState<Date | null>(null)
  const appointments = useMemo(() => buildAppointments(today), [today])

  const visible = selected ? appointments.filter((a) => sameDay(a.date, selected)) : appointments

  return (
    <div className="flex flex-col gap-6 lg:col-span-5">
      <MiniCalendar
        today={today}
        selected={selected}
        onSelect={(d) => setSelected((prev) => (prev && sameDay(prev, d) ? null : d))}
        markedDays={appointments.map((a) => a.date)}
      />
      <AppointmentList appointments={visible} selected={selected} onClear={() => setSelected(null)} />
    </div>
  )
}
