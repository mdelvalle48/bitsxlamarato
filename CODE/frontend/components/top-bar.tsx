import { House, Bell, MessageCircle, Settings } from 'lucide-react'

const items = [
  { label: 'Inicio', Icon: House, active: true },
  { label: 'Notificaciones', Icon: Bell, badge: true },
  { label: 'Chat', Icon: MessageCircle },
  { label: 'Configuración', Icon: Settings },
]

export function TopBar() {
  return (
    <header className="relative z-10 border-b border-border bg-background/70 backdrop-blur-sm">
      <nav aria-label="Navegación principal" className="flex h-12 items-center justify-center gap-2 px-4">
        {items.map(({ label, Icon, active, badge }) => (
          <button
            key={label}
            type="button"
            aria-label={label}
            aria-current={active ? 'page' : undefined}
            className={`relative flex size-9 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
              active ? 'bg-mint text-foreground' : 'text-muted-foreground hover:bg-mint/60 hover:text-foreground'
            }`}
          >
            <Icon className="size-5" strokeWidth={1.75} />
            {badge && <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-primary" />}
          </button>
        ))}
      </nav>
    </header>
  )
}
