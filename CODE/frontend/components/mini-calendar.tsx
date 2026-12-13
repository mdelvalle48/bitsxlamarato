'use client'

import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

const weekDays = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

const same = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

type Props = {
  today: Date
  selected: Date | null
  onSelect: (date: Date) => void
  markedDays: Date[]
}

export function MiniCalendar({ today, selected, onSelect, markedDays }: Props) {
  const [view, setView] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1))

  const year = view.getFullYear()
  const month = view.getMonth()
  const leading = (new Date(year, month, 1).getDay() + 6) % 7
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const cells: (Date | null)[] = [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(year, month, i + 1)),
  ]

  const rawTitle = view.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })
  const title = rawTitle.charAt(0).toUpperCase() + rawTitle.slice(1)

  return (
    <section
      aria-label="Calendario"
      className="flex flex-col gap-4 rounded-2xl border border-border bg-card/60 p-5 shadow-sm backdrop-blur-sm"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">{title}</h2>
        <div className="flex gap-1">
          <button
            type="button"
            aria-label="Mes anterior"
            onClick={() => setView(new Date(year, month - 1, 1))}
            className="flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-mint hover:text-foreground"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Mes siguiente"
            onClick={() => setView(new Date(year, month + 1, 1))}
            className="flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-mint hover:text-foreground"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {weekDays.map((d) => (
          <span key={d} className="py-1 text-xs font-semibold text-muted-foreground">
            {d}
          </span>
        ))}
        {cells.map((date, i) => {
          if (!date) return <span key={`e-${i}`} />
          const isToday = same(date, today)
          const isSelected = selected ? same(date, selected) : false
          const hasAppointment = markedDays.some((m) => same(m, date))
          return (
            <button
              key={date.toISOString()}
              type="button"
              onClick={() => onSelect(date)}
              aria-pressed={isSelected}
              aria-label={date.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}
              className={`relative mx-auto flex size-9 items-center justify-center rounded-full text-sm transition-colors ${
                isSelected
                  ? 'bg-primary font-semibold text-primary-foreground'
                  : isToday
                    ? 'bg-mint font-semibold text-foreground'
                    : 'text-foreground hover:bg-mint/60'
              }`}
            >
              {date.getDate()}
              {hasAppointment && (
                <span
                  className={`absolute bottom-1 size-1 rounded-full ${isSelected ? 'bg-primary-foreground' : 'bg-primary'}`}
                />
              )}
            </button>
          )
        })}
      </div>
    </section>
  )
}
