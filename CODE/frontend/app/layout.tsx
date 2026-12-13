import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Nunito } from 'next/font/google'
import { RoleProvider } from '@/components/role-provider'
import './globals.css'

const _nunito = Nunito({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Panel clínico',
  description: 'Panel principal: disponibilidad, agenda, historial clínico y próximas citas.',
  generator: 'v0.app',
}

export const viewport: Viewport = {
  themeColor: '#defefe',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="es" className="bg-background">
      <body className="antialiased">
        <RoleProvider>{children}</RoleProvider>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
