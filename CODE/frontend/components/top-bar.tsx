'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { House, CalendarClock, LogOut, ShieldCheck, Stethoscope, UserRound } from 'lucide-react'
import { useRole } from '@/components/role-provider'

export function TopBar() {
  const pathname = usePathname()
  const router = useRouter()
  const { session, clearSession } = useRole()

  if (!session) {
    return null
  }

  const navItems =
    session.rol === 'coordinador'
      ? [{ label: 'Panel Coordinador', Icon: ShieldCheck, href: '/' }]
      : session.rol === 'pacient'
        ? [
            { label: 'Inicio', Icon: House, href: '/' },
            { label: 'Mi disponibilidad', Icon: CalendarClock, href: '/disponibilitat' },
          ]
        : [{ label: 'Mi disponibilidad', Icon: CalendarClock, href: '/disponibilitat' }]

  function handleSwitchProfile() {
    clearSession()
    router.push('/')
  }

  return (
    <header className="relative z-10 border-b border-border bg-background/70 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 md:px-6">
        <nav aria-label="Navegación principal" className="flex items-center gap-2">
          {navItems.map(({ label, Icon, href }) => {
            const active =
              session.rol === 'especialista'
                ? pathname === '/disponibilitat' || pathname === '/'
                : pathname === href
            return (
              <Link
                key={label}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                  active ? 'bg-mint text-foreground' : 'text-muted-foreground hover:bg-mint/60 hover:text-foreground'
                }`}
              >
                <Icon className="size-4" strokeWidth={1.75} />
                <span>{label}</span>
              </Link>
            )
          })}
        </nav>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              session.rol === 'coordinador'
                ? 'bg-foreground text-background'
                : session.rol === 'pacient'
                  ? 'bg-mint text-foreground'
                  : 'bg-accent text-accent-foreground'
            }`}
          >
            {session.rol === 'coordinador' ? (
              <ShieldCheck className="size-3.5" />
            ) : session.rol === 'pacient' ? (
              <UserRound className="size-3.5" />
            ) : (
              <Stethoscope className="size-3.5" />
            )}
            <span>
              {session.rol === 'coordinador'
                ? 'Coordinador'
                : session.rol === 'pacient'
                  ? 'Paciente'
                  : 'Especialista'}{' '}
              · {session.name}
            </span>
          </span>

          <button
            type="button"
            onClick={handleSwitchProfile}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs font-semibold text-muted-foreground transition-colors hover:bg-mint/60 hover:text-foreground"
          >
            <LogOut className="size-3.5" />
            <span className="hidden sm:inline">Cambiar perfil</span>
          </button>
        </div>
      </div>
    </header>
  )
}
