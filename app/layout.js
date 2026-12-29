import './globals.css'
import { Exo_2, Share_Tech_Mono } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import { SITE_NAME, SITE_URL } from '@/lib/site'

// Downloaded once at build time and served by the app itself.
const body = Exo_2({ subsets: ['latin', 'latin-ext'], variable: '--font-exo', display: 'swap' })
const mono = Share_Tech_Mono({ subsets: ['latin'], weight: '400', variable: '--font-share-tech', display: 'swap' })

const title = 'CrystalEdu Lab: crystal structures, Miller indices and symmetry in 3D'
const description = 'Free 3D crystallography lab in the browser, in English and French: 14 Bravais lattices, NaCl, CsCl, ZnS, CaF₂ and diamond, Miller planes and directions, symmetry operations with their stereographic projection.'

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: title, template: `%s | ${SITE_NAME}` },
  description,
  alternates: { canonical: '/' },
  openGraph: { title, description, url: '/', siteName: SITE_NAME, type: 'website', images: [{ url: '/preview.png', width: 1200, height: 630, alt: 'CrystalEdu Lab' }] },
  twitter: { card: 'summary_large_image' },
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent' },
}

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
}

// Theme chosen by the visitor, set before the first paint (no dark flash on a
// light page). The text pages have no other script for it.
const themeScript = `try{var t=localStorage.getItem('crystaledu-theme');document.documentElement.dataset.theme=t==='light'||t==='dark'?t:matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'}catch(e){}`

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${body.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  )
}
