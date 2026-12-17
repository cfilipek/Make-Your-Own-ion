import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Geist, Pixelify_Sans } from 'next/font/google'
import { Toaster } from '@/components/ui/sonner'
import './globals.css'

const geist = Geist({ subsets: ['latin'], variable: '--font-geist' })
const pixelify = Pixelify_Sans({ subsets: ['latin'], variable: '--font-pixelify' })

export const metadata: Metadata = {
  title: {
    default: 'Make-Your-Own-ion',
    template: '%s · Make-Your-Own-ion',
  },
  description:
    'Same mechanics. Different worlds. A game creation studio for UA Maker Academy CTE Foundations students.',
  robots: { index: false, follow: false },
 icons: {
    icon: [
      {
        url: '/favicon.ico',
        type: 'image/svg+xml',
      },
    ],
  },
}

export const viewport: Viewport = {
  colorScheme: 'dark',
  themeColor: '#0b1026',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={`${geist.variable} ${pixelify.variable} bg-background`}>
      <body className="min-h-dvh font-sans antialiased">
        {children}
        <Toaster position="bottom-right" />
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
