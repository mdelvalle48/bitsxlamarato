'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  CalendarCheck2,
  CalendarClock,
  CheckCircle2,
  Clock,
  Database,
  DoorOpen,
  Filter,
  GitCompareArrows,
  Layers,
  Play,
  Plus,
  RefreshCw,
  ShieldBan,
  ShieldCheck,
  Stethoscope,
  UserRound,
} from 'lucide-react'
import { useRole } from '@/components/role-provider'

type SerializedSlot = {
  inici: string
  fi: string
  duradaMinuts: number
}

type CoordinatorPatient = {
  id: number
  name: string
  email: string
  franges: SerializedSlot[]
}

type CoordinatorSpecialist = {
  id: number
  name: string
  email: string
  especialitat: string
  franges: SerializedSlot[]
}

type CitaSerialitzada = {
  id: string
  citaNumericId: number
  pacientId: number
  pacientNom: string
  especialistaId: number | null
  especialistaNom: string
  especialitat: string
  visitaId: number
  visitaNom: string
  activitatId: number
  activitat: string
  inici: string
  fi: string
  duradaMinuts: number
  sala: string
  recursos: string[]
  estat: string
  pacientFranges: SerializedSlot[]
  especialistaFranges: SerializedSlot[]
}

type ActivitatPendent = {
  pacientId: number
  pacientNom: string
  visitaNom: string
  activitatNom: string
  obligatoria: boolean
  motiu: string
  pacientFrangesCount: number
}

type Planificacio = {
  datasetMode: 'demo' | 'neuro-ruta'
  executatEn: string
  totalEsperades: number
  totalAssignades: number
  totalPendents: number
  cites: CitaSerialitzada[]
  noAssignades: ActivitatPendent[]
  d0Planificats: Record<number, string>
  conflictes: string[]
}

type CoordinatorState = {
  rol: 'coordinador'
  usuari: { id: number; name: string; email: string }
  pacients: CoordinatorPatient[]
  especialistes: CoordinatorSpecialist[]
  interseccions: SerializedSlot[]
  matriu: Record<number, Record<number, SerializedSlot[]>>
  estadistiques: {
    totalPacients: number
    totalEspecialistes: number
    parellsPossibles: number
    parellsAmbInterseccio: number
    totalFrangesInterseccio: number
    estalviEspaiPercentatge: number
  }
  planificacio: Planificacio
}

function fmtDateTime(iso: string): string {
  return new Date(iso).toLocaleString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function fmtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

function slotCoversAppointment(slot: SerializedSlot, citaInici: string, citaFi: string): boolean {
  const sInici = new Date(slot.inici).getTime()
  const sFi = new Date(slot.fi).getTime()
  const cInici = new Date(citaInici).getTime()
  const cFi = new Date(citaFi).getTime()
  return sInici <= cInici && cFi <= sFi
}

export function CoordinatorPanel() {
  const { session, getAuthHeaders, clearSession } = useRole()
  const [data, setData] = useState<CoordinatorState | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [tab, setTab] = useState<'assignacions' | 'disponibilitats'>('assignacions')
  const [filterPacientId, setFilterPacientId] = useState<string>('ALL')
  const [filterEspecialistaId, setFilterEspecialistaId] = useState<string>('ALL')

  // Quick availability editor for coordinator testing
  const [editTargetId, setEditTargetId] = useState<string>('')
  const [editFecha, setEditFecha] = useState('2026-12-15')
  const [editInici, setEditInici] = useState('18:00')
  const [editFi, setEditFi] = useState('20:00')

  const loadData = useCallback(async () => {
    if (!session || session.rol !== 'coordinador') {
      setLoading(false)
      return
    }
    try {
      setError(null)
      const res = await fetch('/backend-api/coordinador/planificacio', {
        headers: getAuthHeaders(),
        cache: 'no-store',
      })
      if (res.status === 401) {
        clearSession()
        return
      }
      const payload = await res.json()
      if (!res.ok) {
        throw new Error(payload.error || 'No se pudo cargar el panel de coordinador')
      }
      setData(payload as CoordinatorState)
      setEditTargetId((prev) => {
        if (prev) return prev
        const firstEsp = payload.especialistes?.[0]?.id
        return firstEsp ? String(firstEsp) : String(payload.pacients?.[0]?.id ?? '')
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error conectando con el backend')
    } finally {
      setLoading(false)
    }
  }, [session, getAuthHeaders, clearSession])

  useEffect(() => {
    void loadData()
  }, [loadData])

  async function runAction(endpoint: string) {
    setBusy(true)
    setError(null)
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: getAuthHeaders(),
      })
      if (res.status === 401) {
        clearSession()
        return
      }
      const payload = await res.json()
      if (!res.ok) {
        throw new Error(payload.error || 'Error ejecutando la acción')
      }
      await loadData()
      if (endpoint.includes('dataset-greedy')) {
        setEditFecha('2027-02-01')
        setFilterPacientId('ALL')
        setFilterEspecialistaId('ALL')
      } else if (endpoint.includes('exemple')) {
        setEditFecha('2026-12-15')
        setFilterPacientId('ALL')
        setFilterEspecialistaId('ALL')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado')
    } finally {
      setBusy(false)
    }
  }

  async function mutateAvailability(url: string, method: 'POST' | 'DELETE') {
    if (!editTargetId) return
    setBusy(true)
    setError(null)
    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        body: JSON.stringify({
          usuariId: Number(editTargetId),
          inici: new Date(`${editFecha}T${editInici}:00`).toISOString(),
          fi: new Date(`${editFecha}T${editFi}:00`).toISOString(),
        }),
      })
      if (res.status === 401) {
        clearSession()
        return
      }
      const payload = await res.json()
      if (!res.ok) {
        throw new Error(payload.error || 'Error actualizando disponibilidad')
      }
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado')
    } finally {
      setBusy(false)
    }
  }

  const filteredCites = useMemo(() => {
    const cites = data?.planificacio.cites ?? []
    return cites.filter((c) => {
      if (filterPacientId !== 'ALL' && String(c.pacientId) !== filterPacientId) return false
      if (filterEspecialistaId !== 'ALL' && String(c.especialistaId ?? '') !== filterEspecialistaId) return false
      return true
    })
  }, [data, filterPacientId, filterEspecialistaId])

  const filteredPendents = useMemo(() => {
    const pendents = data?.planificacio.noAssignades ?? []
    return pendents.filter((p) => {
      if (filterPacientId !== 'ALL' && String(p.pacientId) !== filterPacientId) return false
      return true
    })
  }, [data, filterPacientId])

  if (!session || session.rol !== 'coordinador') {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-primary/40 bg-card/80 p-8 text-center">
        <p className="text-sm font-semibold text-primary">
          Acceso denegado: esta vista es exclusiva para el coordinador.
        </p>
      </div>
    )
  }

  const plan = data?.planificacio
  const stats = data?.estadistiques

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      {/* Cabecera de Coordinador */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card/80 p-6 shadow-sm backdrop-blur-sm">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-foreground px-3 py-1 text-xs font-semibold text-background">
              <ShieldCheck className="size-3.5" />
              Acceso Exclusivo Coordinador
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-mint px-3 py-1 text-xs font-semibold text-foreground">
              <Database className="size-3.5 text-primary" />
              {plan?.datasetMode === 'neuro-ruta' ? 'Dataset NEURO-RUTA 02 (2027)' : 'Demo Interactiva (2026)'}
            </span>
          </div>
          <h1 className="text-2xl font-bold md:text-3xl">Asignación de Actividades por Disponibilidad</h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Observa cómo el algoritmo Greedy asigna cada actividad clínica en las franjas donde coinciden las
            disponibilidades establecidas por los pacientes y los especialistas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void runAction('/backend-api/coordinador/planificar')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            <Play className="size-3.5" />
            Recalcular asignación (Greedy)
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void runAction('/backend-api/exemple')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs font-semibold transition-colors hover:bg-mint disabled:opacity-50"
          >
            <RefreshCw className="size-3.5 text-primary" />
            Demo Interactiva
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void runAction('/backend-api/coordinador/dataset-greedy')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-accent px-3.5 py-2.5 text-xs font-semibold text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            <Database className="size-3.5" />
            Cargar NEURO-RUTA 02
          </button>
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

      {/* Tarjetas de métricas */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-border bg-card/80 p-4 shadow-sm">
          <div className="text-xs font-semibold text-muted-foreground">Actividades asignadas</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-primary">{plan?.totalAssignades ?? 0}</span>
            <span className="text-xs text-muted-foreground">/ {plan?.totalEsperades ?? 0} esperadas</span>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card/80 p-4 shadow-sm">
          <div className="text-xs font-semibold text-muted-foreground">Pendientes / sin solapamiento</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold">{plan?.totalPendents ?? 0}</span>
            <span className="text-xs text-muted-foreground">actividades</span>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card/80 p-4 shadow-sm">
          <div className="text-xs font-semibold text-muted-foreground">Usuarios registrados</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold">{data?.pacients.length ?? 0}</span>
            <span className="text-xs text-muted-foreground">
              pac. · {data?.especialistes.length ?? 0} esp.
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card/80 p-4 shadow-sm">
          <div className="text-xs font-semibold text-muted-foreground">Pares con intersección</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold">{stats?.parellsAmbInterseccio ?? 0}</span>
            <span className="text-xs text-muted-foreground">
              / {stats?.parellsPossibles ?? 0} ({stats?.totalFrangesInterseccio ?? 0} franjas)
            </span>
          </div>
        </div>
      </section>

      {/* Filtros y pestañas */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card/80 p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('assignacions')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              tab === 'assignacions'
                ? 'bg-primary text-primary-foreground'
                : 'border border-border bg-background text-foreground hover:bg-mint'
            }`}
          >
            <CalendarCheck2 className="size-4" />
            Asignación de actividades ({filteredCites.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('disponibilitats')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              tab === 'disponibilitats'
                ? 'bg-primary text-primary-foreground'
                : 'border border-border bg-background text-foreground hover:bg-mint'
            }`}
          >
            <GitCompareArrows className="size-4" />
            Disponibilidades e intersecciones
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground">
            <Filter className="size-3.5" />
            Filtrar:
          </span>
          <select
            value={filterPacientId}
            onChange={(e) => setFilterPacientId(e.target.value)}
            className="rounded-xl border border-input bg-background px-3 py-1.5 text-xs font-medium text-foreground"
          >
            <option value="ALL">Todos los pacientes</option>
            {(data?.pacients ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={filterEspecialistaId}
            onChange={(e) => setFilterEspecialistaId(e.target.value)}
            className="rounded-xl border border-input bg-background px-3 py-1.5 text-xs font-medium text-foreground"
          >
            <option value="ALL">Todos los especialistas</option>
            {(data?.especialistes ?? []).map((e) => (
              <option key={e.id} value={e.id}>
                {e.name} ({e.especialitat})
              </option>
            ))}
          </select>
        </div>
      </section>

      {loading ? (
        <div className="rounded-2xl border border-border bg-card/70 p-8 text-center text-sm text-muted-foreground">
          Cargando planificación y disponibilidades globales...
        </div>
      ) : tab === 'assignacions' ? (
        <div className="flex flex-col gap-6">
          {/* Actividades no asignadas / dependientes de disponibilidad */}
          {filteredPendents.length > 0 && (
            <section className="rounded-2xl border border-primary/30 bg-accent/30 p-5 shadow-sm">
              <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-accent-foreground">
                <AlertTriangle className="size-5" />
                Actividades no asignadas por falta de coincidencia en disponibilidades ({filteredPendents.length})
              </h2>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {filteredPendents.map((item, idx) => (
                  <div
                    key={`${item.pacientId}-${item.visitaNom}-${item.activitatNom}-${idx}`}
                    className="flex flex-col gap-1.5 rounded-xl border border-primary/20 bg-background p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold">{item.activitatNom}</span>
                      <span className="rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-semibold text-accent-foreground">
                        {item.visitaNom}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-foreground">
                      Paciente: {item.pacientNom} ({item.pacientFrangesCount} franjas definidas)
                    </div>
                    <div className="text-xs text-muted-foreground">Motivo: {item.motiu}</div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Lista de actividades asignadas mostrando disponibilidades de paciente y especialista */}
          <section className="flex flex-col gap-3">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Layers className="size-5 text-primary" />
              Actividades asignadas ({filteredCites.length})
            </h2>

            {filteredCites.length === 0 ? (
              <div className="rounded-2xl border border-border bg-card/70 p-8 text-center text-sm text-muted-foreground">
                No hay actividades asignadas para el filtro seleccionado.
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {filteredCites.slice(0, 120).map((cita) => (
                  <article
                    key={cita.id}
                    className="grid grid-cols-1 gap-4 rounded-2xl border border-border bg-card/80 p-4 shadow-sm lg:grid-cols-12"
                  >
                    {/* Detalle de la actividad asignada */}
                    <div className="flex flex-col gap-1.5 lg:col-span-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-mint px-2.5 py-0.5 text-[11px] font-bold text-foreground">
                          {cita.visitaNom}
                        </span>
                        <span className="rounded-full border border-border bg-background px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                          {cita.estat}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-foreground">{cita.activitat}</h3>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1 font-semibold text-foreground">
                          <Clock className="size-3.5 text-primary" />
                          {fmtDateTime(cita.inici)} – {fmtTime(cita.fi)} ({cita.duradaMinuts} min)
                        </span>
                        <span className="flex items-center gap-1">
                          <DoorOpen className="size-3.5" />
                          {cita.sala} ({cita.recursos.join(', ')})
                        </span>
                      </div>
                    </div>

                    {/* Disponibilidad del Paciente */}
                    <div className="flex flex-col gap-1.5 rounded-xl border border-border bg-background p-3 lg:col-span-3">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                        <UserRound className="size-3.5 text-primary" />
                        Paciente: {cita.pacientNom}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {cita.pacientFranges.slice(0, 4).map((f, i) => {
                          const match = slotCoversAppointment(f, cita.inici, cita.fi)
                          return (
                            <span
                              key={i}
                              className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-medium ${
                                match
                                  ? 'border border-emerald-500/40 bg-mint font-bold text-foreground'
                                  : 'bg-muted text-muted-foreground'
                              }`}
                            >
                              {match && <CheckCircle2 className="size-3 text-emerald-700" />}
                              {fmtDateTime(f.inici)}–{fmtTime(f.fi)}
                            </span>
                          )
                        })}
                        {cita.pacientFranges.length > 4 && (
                          <span className="text-[11px] text-muted-foreground">
                            +{cita.pacientFranges.length - 4} franjas más
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Disponibilidad del Especialista */}
                    <div className="flex flex-col gap-1.5 rounded-xl border border-border bg-background p-3 lg:col-span-4">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                        <Stethoscope className="size-3.5 text-primary" />
                        Especialista: {cita.especialistaNom} ({cita.especialitat})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {cita.especialistaFranges.length === 0 ? (
                          <span className="text-[11px] text-muted-foreground">
                            Recurso técnico / equipo de imagen
                          </span>
                        ) : (
                          cita.especialistaFranges.slice(0, 4).map((f, i) => {
                            const match = slotCoversAppointment(f, cita.inici, cita.fi)
                            return (
                              <span
                                key={i}
                                className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-medium ${
                                  match
                                    ? 'border border-emerald-500/40 bg-accent font-bold text-accent-foreground'
                                    : 'bg-muted text-muted-foreground'
                                }`}
                              >
                                {match && <CheckCircle2 className="size-3 text-emerald-700" />}
                                {fmtDateTime(f.inici)}–{fmtTime(f.fi)}
                              </span>
                            )
                          })
                        )}
                        {cita.especialistaFranges.length > 4 && (
                          <span className="text-[11px] text-muted-foreground">
                            +{cita.especialistaFranges.length - 4} franjas más
                          </span>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
                {filteredCites.length > 120 && (
                  <p className="text-center text-xs text-muted-foreground">
                    Mostrando las primeras 120 de {filteredCites.length} citas. Usa los filtros por paciente o
                    especialista para inspeccionar un subconjunto concreto.
                  </p>
                )}
              </div>
            )}
          </section>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {/* Simulador de disponibilidad por Coordinador */}
          <section className="rounded-2xl border border-border bg-card/80 p-5 shadow-sm">
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold">
              <CalendarClock className="size-5 text-primary" />
              Ajustar disponibilidad y observar reasignación automática
            </h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-6">
              <select
                value={editTargetId}
                onChange={(e) => setEditTargetId(e.target.value)}
                className="rounded-xl border border-input bg-background px-3 py-2 text-xs font-medium md:col-span-2"
              >
                <optgroup label="Pacientes">
                  {(data?.pacients ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      Paciente: {p.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Especialistas">
                  {(data?.especialistes ?? []).map((e) => (
                    <option key={e.id} value={e.id}>
                      Especialista: {e.name}
                    </option>
                  ))}
                </optgroup>
              </select>
              <input
                type="date"
                value={editFecha}
                onChange={(e) => setEditFecha(e.target.value)}
                className="rounded-xl border border-input bg-background px-3 py-2 text-xs"
              />
              <input
                type="time"
                value={editInici}
                onChange={(e) => setEditInici(e.target.value)}
                className="rounded-xl border border-input bg-background px-3 py-2 text-xs"
              />
              <input
                type="time"
                value={editFi}
                onChange={(e) => setEditFi(e.target.value)}
                className="rounded-xl border border-input bg-background px-3 py-2 text-xs"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void mutateAvailability('/backend-api/disponibilitat', 'POST')}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground"
                >
                  <Plus className="size-3.5" />
                  Añadir
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void mutateAvailability('/backend-api/indisponibilitat', 'POST')}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-border bg-accent px-3 py-2 text-xs font-semibold text-accent-foreground"
                >
                  <ShieldBan className="size-3.5" />
                  Bloquear
                </button>
              </div>
            </div>
          </section>

          {/* Disponibilidades de Pacientes y Especialistas */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card/80 p-5 shadow-sm">
              <h2 className="flex items-center gap-2 text-base font-bold">
                <UserRound className="size-5 text-primary" />
                Disponibilidades de Pacientes ({data?.pacients.length ?? 0})
              </h2>
              <div className="flex flex-col gap-3">
                {(data?.pacients ?? [])
                  .filter((p) => filterPacientId === 'ALL' || String(p.id) === filterPacientId)
                  .map((p) => (
                    <div key={p.id} className="rounded-xl border border-border bg-background p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold">{p.name}</span>
                        <span className="text-xs text-muted-foreground">{p.email}</span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {p.franges.length === 0 ? (
                          <span className="text-xs text-muted-foreground">Sin franjas registradas</span>
                        ) : (
                          p.franges.slice(0, 8).map((f, idx) => (
                            <span
                              key={idx}
                              className="rounded-lg bg-mint px-2 py-0.5 text-[11px] font-medium text-foreground"
                            >
                              {fmtDateTime(f.inici)}–{fmtTime(f.fi)}
                            </span>
                          ))
                        )}
                        {p.franges.length > 8 && (
                          <span className="text-[11px] text-muted-foreground">+{p.franges.length - 8} más</span>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            </div>

            <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card/80 p-5 shadow-sm">
              <h2 className="flex items-center gap-2 text-base font-bold">
                <Stethoscope className="size-5 text-primary" />
                Disponibilidades de Especialistas ({data?.especialistes.length ?? 0})
              </h2>
              <div className="flex flex-col gap-3">
                {(data?.especialistes ?? [])
                  .filter((e) => filterEspecialistaId === 'ALL' || String(e.id) === filterEspecialistaId)
                  .map((e) => (
                    <div key={e.id} className="rounded-xl border border-border bg-background p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold">
                          {e.name} · <span className="text-primary">{e.especialitat}</span>
                        </span>
                        <span className="text-xs text-muted-foreground">{e.email}</span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {e.franges.length === 0 ? (
                          <span className="text-xs text-muted-foreground">Sin franjas registradas</span>
                        ) : (
                          e.franges.slice(0, 8).map((f, idx) => (
                            <span
                              key={idx}
                              className="rounded-lg bg-accent px-2 py-0.5 text-[11px] font-medium text-accent-foreground"
                            >
                              {fmtDateTime(f.inici)}–{fmtTime(f.fi)}
                            </span>
                          ))
                        )}
                        {e.franges.length > 8 && (
                          <span className="text-[11px] text-muted-foreground">+{e.franges.length - 8} más</span>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </section>

          {/* Matriz de Intersecciones */}
          <section className="rounded-2xl border border-border bg-card/80 p-5 shadow-sm">
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold">
              <GitCompareArrows className="size-5 text-primary" />
              Matriz dispersa de intersecciones (Paciente × Especialista)
            </h2>
            {Object.keys(data?.matriu ?? {}).length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No hay coincidencias horarias actuales entre pacientes y especialistas.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {Object.entries(data?.matriu ?? {}).map(([pacId, espMap]) => {
                  if (filterPacientId !== 'ALL' && pacId !== filterPacientId) return null
                  const pacNom = data?.pacients.find((p) => String(p.id) === pacId)?.name ?? `Paciente ${pacId}`
                  return Object.entries(espMap).map(([espId, slots]) => {
                    if (filterEspecialistaId !== 'ALL' && espId !== filterEspecialistaId) return null
                    const esp = data?.especialistes.find((e) => String(e.id) === espId)
                    return (
                      <div key={`${pacId}-${espId}`} className="rounded-xl border border-border bg-background p-3.5">
                        <div className="text-xs font-bold text-foreground">
                          {pacNom} × {esp?.name ?? `Esp ${espId}`}
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {slots.slice(0, 6).map((s, idx) => (
                            <span
                              key={idx}
                              className="rounded-lg border border-border bg-mint/70 px-2 py-0.5 text-[11px] font-medium"
                            >
                              {fmtDateTime(s.inici)}–{fmtTime(s.fi)} ({s.duradaMinuts}m)
                            </span>
                          ))}
                          {slots.length > 6 && (
                            <span className="text-[11px] text-muted-foreground">+{slots.length - 6} más</span>
                          )}
                        </div>
                      </div>
                    )
                  })
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
