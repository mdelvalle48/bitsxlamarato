'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Clock,
  DoorOpen,
  Plus,
  Scissors,
  ShieldBan,
  Stethoscope,
  UserRound,
} from 'lucide-react'
import { useRole } from '@/components/role-provider'

type SerializedSlot = {
  inici: string
  fi: string
  duradaMinuts: number
}

type BackendCita = {
  id: string
  especialistaNom: string
  especialitat: string
  activitat: string
  inici: string
  duradaMinuts: number
  sala: string
  estat: string
}

type ScopedEstatResponse = {
  rol: 'pacient' | 'especialista'
  usuari: {
    id: number
    name: string
    email: string
    especialitat?: string
  }
  franges: SerializedSlot[]
  cites?: BackendCita[]
}

function formatDateTime(iso: string): string {
  const date = new Date(iso)
  return date.toLocaleString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function DisponibilitatPanel() {
  const { session, getAuthHeaders, clearSession } = useRole()
  const [data, setData] = useState<ScopedEstatResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [fecha, setFecha] = useState('2026-12-15')
  const [horaInici, setHoraInici] = useState('09:00')
  const [horaFi, setHoraFi] = useState('11:30')

  const fetchState = useCallback(async () => {
    if (!session || session.rol === 'coordinador') {
      setLoading(false)
      return
    }
    try {
      setError(null)
      const res = await fetch('/backend-api/estat', {
        headers: getAuthHeaders(),
        cache: 'no-store',
      })
      if (res.status === 401) {
        clearSession()
        return
      }
      const payload = await res.json()
      if (!res.ok) {
        throw new Error(payload.error || 'No se pudo cargar tu disponibilidad')
      }
      setData(payload)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al conectar con el backend')
    } finally {
      setLoading(false)
    }
  }, [session, getAuthHeaders, clearSession])

  useEffect(() => {
    void fetchState()
  }, [fetchState])

  if (!session) {
    return null
  }

  if (session.rol === 'coordinador') {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-4 rounded-2xl border border-border bg-card/80 p-8 text-center shadow-sm">
        <p className="text-sm text-muted-foreground">
          Como coordinador, gestiona todas las disponibilidades y asignaciones desde el Panel de Coordinador.
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"
        >
          <ArrowLeft className="size-4" />
          Ir al Panel de Coordinador
        </Link>
      </div>
    )
  }

  const isPacient = session.rol === 'pacient'

  async function mutate(url: string, method: 'POST' | 'DELETE') {
    if (!session) return
    setSubmitting(true)
    setError(null)
    try {
      const body = {
        usuariId: session.usuariId,
        inici: new Date(`${fecha}T${horaInici}:00`).toISOString(),
        fi: new Date(`${fecha}T${horaFi}:00`).toISOString(),
      }
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        body: JSON.stringify(body),
      })
      if (res.status === 401) {
        clearSession()
        return
      }
      const payload = await res.json()
      if (!res.ok) {
        throw new Error(payload.error || 'Error al actualizar tu disponibilidad')
      }
      await fetchState()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado')
    } finally {
      setSubmitting(false)
    }
  }

  const franges = data?.franges ?? []
  const cites = data?.cites ?? []
  const totalMinuts = franges.reduce((acc, f) => acc + f.duradaMinuts, 0)

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card/70 p-6 shadow-sm backdrop-blur-sm">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2.5">
            {isPacient && (
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs font-semibold text-muted-foreground transition-colors hover:bg-mint hover:text-foreground"
              >
                <ArrowLeft className="size-3.5" />
                Inicio
              </Link>
            )}
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                isPacient ? 'bg-mint text-foreground' : 'bg-accent text-accent-foreground'
              }`}
            >
              {isPacient ? <UserRound className="size-3.5" /> : <Stethoscope className="size-3.5" />}
              {isPacient ? 'Panel de Paciente' : 'Panel de Especialista'}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs font-semibold text-foreground">
              <CheckCircle2 className="size-3.5 text-emerald-700" />
              {data?.usuari.name ?? session.name}
              {data?.usuari.especialitat ? ` · ${data.usuari.especialitat}` : ''}
            </span>
          </div>

          <h1 className="mt-1 flex items-center gap-2.5 text-2xl font-bold md:text-3xl">
            <CalendarClock className="size-7 text-primary" />
            {isPacient ? 'Mi Disponibilidad y Citas' : 'Mi Panel de Disponibilidad'}
          </h1>
          <p className="text-sm text-muted-foreground">
            {isPacient
              ? 'Gestiona tus franjas horarias libres y consulta tus citas programadas.'
              : 'Gestiona exclusivamente tus horarios disponibles como especialista.'}
          </p>
        </div>

        <div className="flex gap-3">
          <div className="rounded-xl border border-border bg-background px-4 py-2 text-right">
            <div className="text-xs text-muted-foreground">Franjas activas</div>
            <div className="text-xl font-bold">{franges.length}</div>
          </div>
          <div className="rounded-xl border border-border bg-background px-4 py-2 text-right">
            <div className="text-xs text-muted-foreground">Horas totales</div>
            <div className="text-xl font-bold text-primary">{(totalMinuts / 60).toFixed(1)} h</div>
          </div>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-primary/40 bg-accent/80 px-5 py-3 text-sm font-medium text-accent-foreground"
        >
          {error}
        </div>
      )}

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Formulario de franjas para el perfil activo */}
        <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card/70 p-6 shadow-sm backdrop-blur-sm lg:col-span-5">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Clock className="size-5 text-primary" />
            Configurar franja horaria
          </h2>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground sm:col-span-2">
              Fecha
              <input
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="rounded-xl border border-input bg-background px-3 py-2 text-sm font-normal text-foreground"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">
              Hora inicio
              <input
                type="time"
                value={horaInici}
                onChange={(e) => setHoraInici(e.target.value)}
                className="rounded-xl border border-input bg-background px-3 py-2 text-sm font-normal text-foreground"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">
              Hora fin
              <input
                type="time"
                value={horaFi}
                onChange={(e) => setHoraFi(e.target.value)}
                className="rounded-xl border border-input bg-background px-3 py-2 text-sm font-normal text-foreground"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-2 pt-2 sm:grid-cols-3">
            <button
              type="button"
              disabled={submitting}
              onClick={() => mutate('/backend-api/disponibilitat', 'POST')}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-2.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              <Plus className="size-4" />
              Añadir libre
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => mutate('/backend-api/disponibilitat', 'DELETE')}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2.5 text-xs font-semibold transition-colors hover:bg-mint disabled:opacity-50"
            >
              <Scissors className="size-4 text-primary" />
              Recortar
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => mutate('/backend-api/indisponibilitat', 'POST')}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-primary/30 bg-accent/60 px-3 py-2.5 text-xs font-semibold text-accent-foreground transition-colors hover:bg-accent disabled:opacity-50"
            >
              <ShieldBan className="size-4" />
              Bloquear
            </button>
          </div>
        </div>

        {/* Lista de FranjaHoraria del usuario */}
        <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card/70 p-6 shadow-sm backdrop-blur-sm lg:col-span-7">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <CalendarClock className="size-5 text-primary" />
            Mis franjas disponibles ({franges.length})
          </h2>

          {loading ? (
            <p className="text-sm text-muted-foreground">Cargando tus franjas...</p>
          ) : franges.length === 0 ? (
            <p className="rounded-xl bg-muted px-4 py-6 text-center text-sm text-muted-foreground">
              No tienes franjas disponibles registradas todavía.
            </p>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {franges.map((slot, idx) => (
                <li
                  key={`${slot.inici}-${slot.fi}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background px-4 py-3"
                >
                  <span className="text-sm font-semibold">
                    {formatDateTime(slot.inici)} → {formatDateTime(slot.fi)}
                  </span>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      isPacient ? 'bg-mint text-foreground' : 'bg-accent text-accent-foreground'
                    }`}
                  >
                    {slot.duradaMinuts} min
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Sección de Citas: visible ÚNICAMENTE para pacientes */}
      {isPacient && (
        <section className="rounded-2xl border border-border bg-card/70 p-6 shadow-sm backdrop-blur-sm">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">
            <CalendarDays className="size-5 text-primary" />
            Mis citas programadas ({cites.length})
          </h2>

          {cites.length === 0 ? (
            <p className="rounded-xl bg-muted px-4 py-6 text-center text-sm text-muted-foreground">
              No tienes citas programadas actualmente.
            </p>
          ) : (
            <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {cites.map((cita) => {
                const iniciDate = new Date(cita.inici)
                return (
                  <li
                    key={cita.id}
                    className="flex items-center gap-4 rounded-xl border border-border bg-background p-4"
                  >
                    <div className="flex w-14 shrink-0 flex-col items-center rounded-lg bg-mint py-2">
                      <span className="text-lg leading-none font-bold">{iniciDate.getDate()}</span>
                      <span className="text-xs text-muted-foreground uppercase">
                        {iniciDate.toLocaleDateString('es-ES', { month: 'short' }).replace('.', '')}
                      </span>
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-semibold">{cita.activitat}</span>
                        <span className="rounded-full bg-mint px-2.5 py-0.5 text-[11px] font-semibold">
                          {cita.estat}
                        </span>
                      </div>
                      <span className="truncate text-xs text-muted-foreground">
                        {cita.especialistaNom} · {cita.especialitat}
                      </span>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Clock className="size-3.5" />
                          {iniciDate.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })} (
                          {cita.duradaMinuts} min)
                        </span>
                        <span className="flex items-center gap-1">
                          <DoorOpen className="size-3.5" />
                          {cita.sala}
                        </span>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}
