'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { HeartPulse, Plus, Stethoscope, UserRound } from 'lucide-react'
import { useRole, type UserRole } from '@/components/role-provider'

type UsuarioItem = {
  id: number
  name: string
  email: string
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
  const [creating, setCreating] = useState(false)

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

  function enterAs(rol: UserRole, user: UsuarioItem | undefined) {
    if (!user) return
    selectSession({ rol, usuariId: user.id, name: user.name })
    if (rol === 'especialista') {
      router.push('/disponibilitat')
    } else {
      router.push('/')
    }
  }

  async function handleCreateAndEnter(e: React.FormEvent, rol: UserRole) {
    e.preventDefault()
    const nom = (rol === 'pacient' ? nuevoPacient : nuevoEspecialista).trim()
    if (!nom) return

    setCreating(true)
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
      selectSession({ rol, usuariId: created.id, name: created.name })
      if (rol === 'especialista') {
        router.push('/disponibilitat')
      } else {
        router.push('/')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error creando el perfil')
    } finally {
      setCreating(false)
    }
  }

  const chosenPacient = users.pacients.find((p) => String(p.id) === selectedPacientId)
  const chosenEspecialista = users.especialistes.find((e) => String(e.id) === selectedEspecialistaId)

  return (
    <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center gap-6 px-4 py-10">
      <div className="flex flex-col items-center gap-2 text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card/80 px-4 py-1.5 text-xs font-semibold text-foreground shadow-xs">
          <HeartPulse className="size-4 text-primary" />
          Portal Clínico · Gestión de Disponibilidad
        </span>
        <h1 className="mt-1 text-3xl font-bold text-balance md:text-4xl">¿Eres paciente o especialista?</h1>
        <p className="max-w-xl text-sm leading-relaxed text-muted-foreground md:text-base">
          Elige tu tipo de perfil antes de entrar para mostrarte únicamente la vista y disponibilidades que te
          corresponden.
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

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* Tarjeta Paciente */}
        <section className="flex flex-col justify-between gap-5 rounded-2xl border border-border bg-card/80 p-6 shadow-sm backdrop-blur-sm md:p-8">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-4">
              <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-mint text-foreground">
                <UserRound className="size-7" strokeWidth={1.75} />
              </span>
              <div>
                <h2 className="text-xl font-bold">Soy Paciente</h2>
                <p className="text-sm text-muted-foreground">
                  Consulta tus citas programadas y gestiona tus franjas disponibles.
                </p>
              </div>
            </div>

            <label className="mt-2 flex flex-col gap-1.5 text-xs font-semibold text-muted-foreground">
              Selecciona tu perfil de paciente
              <select
                disabled={loading || users.pacients.length === 0}
                value={selectedPacientId}
                onChange={(e) => setSelectedPacientId(e.target.value)}
                className="rounded-xl border border-input bg-background px-3 py-2.5 text-sm font-medium text-foreground"
              >
                {loading && <option value="">Cargando pacientes...</option>}
                {!loading && users.pacients.length === 0 && <option value="">No hay pacientes</option>}
                {users.pacients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.email})
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              disabled={loading || !chosenPacient}
              onClick={() => enterAs('pacient', chosenPacient)}
              className="mt-1 inline-flex items-center justify-center rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              Entrar como Paciente
            </button>
          </div>

          <form
            onSubmit={(e) => handleCreateAndEnter(e, 'pacient')}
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
                disabled={creating || !nuevoPacient.trim()}
                className="inline-flex items-center gap-1 rounded-xl border border-border bg-mint px-3 py-2 text-xs font-semibold text-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                <Plus className="size-3.5" />
                Crear
              </button>
            </div>
          </form>
        </section>

        {/* Tarjeta Especialista */}
        <section className="flex flex-col justify-between gap-5 rounded-2xl border border-border bg-card/80 p-6 shadow-sm backdrop-blur-sm md:p-8">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-4">
              <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
                <Stethoscope className="size-7" strokeWidth={1.75} />
              </span>
              <div>
                <h2 className="text-xl font-bold">Soy Especialista</h2>
                <p className="text-sm text-muted-foreground">
                  Accede directamente a tu panel exclusivo de disponibilidad horaria.
                </p>
              </div>
            </div>

            <label className="mt-2 flex flex-col gap-1.5 text-xs font-semibold text-muted-foreground">
              Selecciona tu perfil de especialista
              <select
                disabled={loading || users.especialistes.length === 0}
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
              disabled={loading || !chosenEspecialista}
              onClick={() => enterAs('especialista', chosenEspecialista)}
              className="mt-1 inline-flex items-center justify-center rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              Entrar como Especialista
            </button>
          </div>

          <form
            onSubmit={(e) => handleCreateAndEnter(e, 'especialista')}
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
                disabled={creating || !nuevoEspecialista.trim()}
                className="inline-flex items-center gap-1 rounded-xl border border-border bg-accent px-3 py-2 text-xs font-semibold text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                <Plus className="size-3.5" />
                Crear
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  )
}
