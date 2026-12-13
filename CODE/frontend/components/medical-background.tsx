import {
  Stethoscope,
  Pill,
  Syringe,
  HeartPulse,
  Cross,
  Thermometer,
  Microscope,
  Activity,
  BriefcaseMedical,
  Bandage,
  type LucideIcon,
} from 'lucide-react'

const icons: { Icon: LucideIcon; top: string; left: string; size: number; rotate: number }[] = [
  { Icon: Stethoscope, top: '12%', left: '6%', size: 56, rotate: -12 },
  { Icon: Pill, top: '28%', left: '38%', size: 36, rotate: 25 },
  { Icon: Syringe, top: '70%', left: '10%', size: 48, rotate: 40 },
  { Icon: HeartPulse, top: '82%', left: '46%', size: 52, rotate: -8 },
  { Icon: Cross, top: '18%', left: '72%', size: 40, rotate: 0 },
  { Icon: Thermometer, top: '55%', left: '62%', size: 44, rotate: 18 },
  { Icon: Microscope, top: '88%', left: '84%', size: 50, rotate: -15 },
  { Icon: Activity, top: '45%', left: '24%', size: 40, rotate: 0 },
  { Icon: BriefcaseMedical, top: '8%', left: '50%', size: 38, rotate: 10 },
  { Icon: Bandage, top: '38%', left: '90%', size: 42, rotate: -30 },
  { Icon: Pill, top: '64%', left: '80%', size: 30, rotate: -40 },
  { Icon: Cross, top: '92%', left: '22%', size: 28, rotate: 0 },
]

export function MedicalBackground() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {icons.map(({ Icon, top, left, size, rotate }, i) => (
        <Icon
          key={i}
          className="absolute text-foreground/10"
          style={{ top, left, width: size, height: size, transform: `rotate(${rotate}deg)` }}
          strokeWidth={1.5}
        />
      ))}
    </div>
  )
}
