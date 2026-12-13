'use client'

import { useEffect, useState } from 'react'
import { MiniCalendar } from '@/components/mini-calendar'
import { AppointmentList, type Appointment } from '@/components/appointment-list'
import { useRole } from '@/components/role-provider'

type BackendCita = {
  id: string
  especialistaNom: string
  especialitat: string
  activitat: string
  inici: string
  duradaMinuts: number
  sala: string
}

export const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

export function AgendaPanel() {
  const { session, getAuthHeaders, clearSession } = useRole()
  const [today] = useState(() => new Date())
  const [selected, setSelected] = useState<Date | null>(null)
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!session || session.rol !== 'pacient') {
      setAppointments([])
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)

    fetch('/backend-api/estat', {
      headers: getAuthHeaders(),
      cache: 'no-store',
    })
      .then(async (res) => {
        if (res.status === 401) {
          clearSession()
          return null
        }
        return res.json()
      })
      .then((data) => {
        if (cancelled || !data) return
        const mapped: Appointment[] = (data.cites || []).map((c: BackendCita) => ({
          id: c.id,
          date: new Date(c.inici),
          patient: c.activitat,
          subtitle: `${c.especialistaNom} · ${c.especialitat} (${c.duradaMinuts} min)`,
          room: c.sala,
        }))
        setAppointments(mapped)
      })
      .catch(() => {
        if (!cancelled) setAppointments([])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [session, getAuthHeaders, clearSession])

  const visible = selected ? appointments.filter((a) => sameDay(a.date, selected)) : appointments

  return (
    <div className="flex flex-col gap-6 lg:col-span-5">
      <MiniCalendar
        today={today}
        selected={selected}
        onSelect={(d) => setSelected((prev) => (prev && sameDay(prev, d) ? null : d))}
        markedDays={appointments.map((a) => a.date)}
      />
      {loading ? (
        <section className="rounded-2xl border border-border bg-card/60 p-5 text-sm text-muted-foreground shadow-sm">
          Cargando tus citas...
        </section>
      ) : (
        <AppointmentList
          appointments={visible}
          selected={selected}
          onClear={() => setSelected(null)}
          title="Mis próximas citas"
        />
      )}
    </div>
  )
}
