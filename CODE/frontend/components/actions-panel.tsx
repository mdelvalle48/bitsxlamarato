'use client'

import Link from 'next/link'
import { CalendarClock, CalendarDays, ChevronRight } from 'lucide-react'
import { useRole } from '@/components/role-provider'

export function ActionsPanel() {
  const { session } = useRole()

  return (
    <section
      aria-labelledby="actions-title"
      className="flex flex-col gap-6 rounded-2xl border border-border bg-card/60 p-6 shadow-sm backdrop-blur-sm md:p-10 lg:col-span-7"
    >
      <div className="flex flex-col gap-1">
        <h1 id="actions-title" className="text-2xl font-bold text-balance md:text-3xl">
          Buenos días{session ? `, ${session.name}` : ''}
        </h1>
        <p className="leading-relaxed text-muted-foreground">
          Gestiona tus franjas horarias disponibles y revisa tus próximas citas.
        </p>
      </div>

      <div className="flex flex-1 flex-col justify-center gap-4">
        <Link
          href="/disponibilitat"
          className="group flex items-center gap-5 rounded-2xl border border-border bg-background p-5 text-left transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:outline-2 focus-visible:outline-ring md:p-6"
        >
          <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-mint text-foreground transition-colors group-hover:bg-accent group-hover:text-primary">
            <CalendarClock className="size-7" strokeWidth={1.75} />
          </span>
          <span className="flex flex-1 flex-col gap-0.5">
            <span className="text-lg font-semibold">Mi disponibilidad</span>
            <span className="text-sm leading-relaxed text-muted-foreground">
              Añade, recorta o bloquea tus franjas horarias libres
            </span>
          </span>
          <ChevronRight className="size-5 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" />
        </Link>

        <a
          href="#appointments-title"
          className="group flex items-center gap-5 rounded-2xl border border-border bg-background p-5 text-left transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:outline-2 focus-visible:outline-ring md:p-6"
        >
          <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-mint text-foreground transition-colors group-hover:bg-accent group-hover:text-primary">
            <CalendarDays className="size-7" strokeWidth={1.75} />
          </span>
          <span className="flex flex-1 flex-col gap-0.5">
            <span className="text-lg font-semibold">Mis citas</span>
            <span className="text-sm leading-relaxed text-muted-foreground">
              Consulta tus visitas programadas y sus horarios
            </span>
          </span>
          <ChevronRight className="size-5 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" />
        </a>
      </div>
    </section>
  )
}
