'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { HeartPulse, Lock, Plus, ShieldCheck, Stethoscope, UserRound } from 'lucide-react'
import { useRole, type UserRole } from '@/components/role-provider'

type UsuarioItem = {
  id: number
  name: string
  especialitat?: string
}

type UsuariosResponse = {
  pacients: UsuarioItem[]
  especialistes: UsuarioItem[]
}

export function RoleGate() {
  const { selectSession } = useRole()
  const router = useRouter()

  const [users, setUsers] = useState<UsuariosResponse>({ pacients: [], especialistes: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [selectedPacientId, setSelectedPacientId] = useState('')
  const [selectedEspecialistaId, setSelectedEspecialistaId] = useState('')

  const [nuevoPacient, setNuevoPacient] = useState('')
  const [nuevoEspecialista, setNuevoEspecialista] = useState('')
  const [coordinatorPasscode, setCoordinatorPasscode] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const loadUsers = useCallback(async () => {
    try {
      setError(null)
      const res = await fetch('/backend-api/usuaris', { cache: 'no-store' })
      const data = (await res.json()) as UsuariosResponse
      if (!res.ok) {
        throw new Error('No se pudieron cargar los perfiles desde el backend')
      }
      setUsers(data)
      setSelectedPacientId((prev) =>
        prev && data.pacients.some((p) => String(p.id) === prev) ? prev : String(data.pacients[0]?.id ?? ''),
      )
      setSelectedEspecialistaId((prev) =>
        prev && data.especialistes.some((e) => String(e.id) === prev)
          ? prev
          : String(data.especialistes[0]?.id ?? ''),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error conectando con el backend')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadUsers()
  }, [loadUsers])

  async function enterAs(rol: 'pacient' | 'especialista', user: UsuarioItem | undefined) {
    if (!user) return
    setSubmitting(true)
    setError(null)
    try {
      const res = await fetch('/backend-api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rol, usuariId: user.id }),
      })
      const sessionData = await res.json()
      if (!res.ok) {
        throw new Error(sessionData.error || 'No se pudo iniciar sesión')
      }
      selectSession({
        rol: sessionData.rol,
        usuariId: sessionData.usuariId,
        name: sessionData.name,
        token: sessionData.token,
        especialitat: sessionData.especialitat,
      })
      if (rol === 'especialista') {
        router.push('/disponibilitat')
      } else {
        router.push('/')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al iniciar sesión')
    } finally {
      setSubmitting(false)
    }
  }

  async function enterAsCoordinator(e: React.FormEvent) {
    e.preventDefault()
    if (!coordinatorPasscode.trim()) return

    setSubmitting(true)
    setError(null)
    try {
      const res = await fetch('/backend-api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rol: 'coordinador', passcode: coordinatorPasscode.trim() }),
      })
      const sessionData = await res.json()
      if (!res.ok) {
        throw new Error(sessionData.error || 'Código de coordinador incorrecto')
      }
      selectSession({
        rol: 'coordinador',
        usuariId: sessionData.usuariId,
        name: sessionData.name,
        token: sessionData.token,
      })
      router.push('/')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al validar coordinador')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleCreateAndEnter(e: React.FormEvent, rol: Extract<UserRole, 'pacient' | 'especialista'>) {
    e.preventDefault()
    const nom = (rol === 'pacient' ? nuevoPacient : nuevoEspecialista).trim()
    if (!nom) return

    setSubmitting(true)
    setError(null)
    try {
      const res = await fetch('/backend-api/usuari', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nom, rol }),
      })
      const created = await res.json()
      if (!res.ok) {
        throw new Error(created.error || 'No se pudo crear el usuario')
      }
      selectSession({
        rol,
        usuariId: created.usuariId,
        name: created.name,
        token: created.token,
        especialitat: created.especialitat,
      })
      if (rol === 'especialista') {
        router.push('/disponibilitat')
      } else {
        router.push('/')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error creando el perfil')
    } finally {
      setSubmitting(false)
    }
  }

  const chosenPacient = users.pacients.find((p) => String(p.id) === selectedPacientId)
  const chosenEspecialista = users.especialistes.find((e) => String(e.id) === selectedEspecialistaId)

  return (
    <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-6 px-4 py-10">
      <div className="flex flex-col items-center gap-2 text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card/80 px-4 py-1.5 text-xs font-semibold text-foreground shadow-xs">
          <HeartPulse className="size-4 text-primary" />
          Portal Clínico · Acceso Protegido por Rol
        </span>
        <h1 className="mt-1 text-3xl font-bold text-balance md:text-4xl">Selecciona tu perfil de acceso</h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base">
          Los datos clínicos están protegidos por sesión. Pacientes y especialistas solo acceden a su propia
          información; únicamente el coordinador puede consultar todas las disponibilidades y asignaciones.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mx-auto w-full max-w-2xl rounded-2xl border border-primary/40 bg-accent/80 px-5 py-3 text-center text-sm font-medium text-accent-foreground"
        >
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Tarjeta Paciente */}
        <section className="flex flex-col justify-between gap-5 rounded-2xl border border-border bg-card/80 p-6 shadow-sm backdrop-blur-sm">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-4">
              <span className="flex size-13 shrink-0 items-center justify-center rounded-2xl bg-mint text-foreground">
                <UserRound className="size-6" strokeWidth={1.75} />
              </span>
              <div>
                <h2 className="text-xl font-bold">Soy Paciente</h2>
                <p className="text-xs text-muted-foreground">
                  Consulta únicamente tus citas y tus franjas disponibles.
                </p>
              </div>
            </div>

            <label className="mt-2 flex flex-col gap-1.5 text-xs font-semibold text-muted-foreground">
              Selecciona tu perfil de paciente
              <select
                disabled={loading || submitting || users.pacients.length === 0}
                value={selectedPacientId}
                onChange={(e) => setSelectedPacientId(e.target.value)}
                className="rounded-xl border border-input bg-background px-3 py-2.5 text-sm font-medium text-foreground"
              >
                {loading && <option value="">Cargando pacientes...</option>}
                {!loading && users.pacients.length === 0 && <option value="">No hay pacientes</option>}
                {users.pacients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              disabled={loading || submitting || !chosenPacient}
              onClick={() => void enterAs('pacient', chosenPacient)}
              className="mt-1 inline-flex items-center justify-center rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              Entrar como Paciente
            </button>
          </div>

          <form
            onSubmit={(e) => void handleCreateAndEnter(e, 'pacient')}
            className="flex flex-col gap-2 border-t border-border pt-4"
          >
            <span className="text-xs font-semibold text-muted-foreground">¿Nuevo paciente?</span>
            <div className="flex gap-2">
              <input
                type="text"
                value={nuevoPacient}
                onChange={(e) => setNuevoPacient(e.target.value)}
                placeholder="Nombre del paciente"
                className="flex-1 rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground"
              />
              <button
                type="submit"
                disabled={submitting || !nuevoPacient.trim()}
                className="inline-flex items-center gap-1 rounded-xl border border-border bg-mint px-3 py-2 text-xs font-semibold text-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                <Plus className="size-3.5" />
                Crear
              </button>
            </div>
          </form>
        </section>

        {/* Tarjeta Especialista */}
        <section className="flex flex-col justify-between gap-5 rounded-2xl border border-border bg-card/80 p-6 shadow-sm backdrop-blur-sm">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-4">
              <span className="flex size-13 shrink-0 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
                <Stethoscope className="size-6" strokeWidth={1.75} />
              </span>
              <div>
                <h2 className="text-xl font-bold">Soy Especialista</h2>
                <p className="text-xs text-muted-foreground">
                  Accede exclusivamente a tu panel de disponibilidad horaria.
                </p>
              </div>
            </div>

            <label className="mt-2 flex flex-col gap-1.5 text-xs font-semibold text-muted-foreground">
              Selecciona tu perfil de especialista
              <select
                disabled={loading || submitting || users.especialistes.length === 0}
                value={selectedEspecialistaId}
                onChange={(e) => setSelectedEspecialistaId(e.target.value)}
                className="rounded-xl border border-input bg-background px-3 py-2.5 text-sm font-medium text-foreground"
              >
                {loading && <option value="">Cargando especialistas...</option>}
                {!loading && users.especialistes.length === 0 && <option value="">No hay especialistas</option>}
                {users.especialistes.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} {e.especialitat ? `· ${e.especialitat}` : ''}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              disabled={loading || submitting || !chosenEspecialista}
              onClick={() => void enterAs('especialista', chosenEspecialista)}
              className="mt-1 inline-flex items-center justify-center rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              Entrar como Especialista
            </button>
          </div>

          <form
            onSubmit={(e) => void handleCreateAndEnter(e, 'especialista')}
            className="flex flex-col gap-2 border-t border-border pt-4"
          >
            <span className="text-xs font-semibold text-muted-foreground">¿Nuevo especialista?</span>
            <div className="flex gap-2">
              <input
                type="text"
                value={nuevoEspecialista}
                onChange={(e) => setNuevoEspecialista(e.target.value)}
                placeholder="Nombre del especialista"
                className="flex-1 rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground"
              />
              <button
                type="submit"
                disabled={submitting || !nuevoEspecialista.trim()}
                className="inline-flex items-center gap-1 rounded-xl border border-border bg-accent px-3 py-2 text-xs font-semibold text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                <Plus className="size-3.5" />
                Crear
              </button>
            </div>
          </form>
        </section>

        {/* Tarjeta Coordinador */}
        <section className="flex flex-col justify-between gap-5 rounded-2xl border-2 border-primary/40 bg-card/90 p-6 shadow-sm backdrop-blur-sm">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-4">
              <span className="flex size-13 shrink-0 items-center justify-center rounded-2xl bg-primary/15 text-primary">
                <ShieldCheck className="size-6" strokeWidth={1.75} />
              </span>
              <div>
                <h2 className="text-xl font-bold">Soy Coordinador</h2>
                <p className="text-xs text-muted-foreground">
                  Acceso completo a todos los datos y a la asignación de actividades según disponibilidades.
                </p>
              </div>
            </div>

            <form onSubmit={(e) => void enterAsCoordinator(e)} className="mt-2 flex flex-col gap-3">
              <label className="flex flex-col gap-1.5 text-xs font-semibold text-muted-foreground">
                Código de acceso de coordinador
                <div className="relative flex items-center">
                  <Lock className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
                  <input
                    type="password"
                    value={coordinatorPasscode}
                    onChange={(e) => setCoordinatorPasscode(e.target.value)}
                    placeholder="Introduce el código (ej. COORD2026)"
                    className="w-full rounded-xl border border-input bg-background py-2.5 pr-3 pl-9 text-sm text-foreground"
                  />
                </div>
              </label>

              <button
                type="submit"
                disabled={submitting || !coordinatorPasscode.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-foreground px-4 py-3 text-sm font-semibold text-background transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                <ShieldCheck className="size-4" />
                Entrar como Coordinador
              </button>
            </form>
          </div>

          <div className="rounded-xl border border-border bg-muted/80 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
            Protección activa: ningún paciente o especialista puede visualizar datos ajenos ni la matriz global. Código
            por defecto: <code className="font-semibold text-foreground">COORD2026</code>.
          </div>
        </section>
      </div>
    </div>
  )
}
