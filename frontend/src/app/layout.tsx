import '@mantine/core/styles.css'
// import other mantine extension styles after core package styles
import 'mantine-datatable/styles.layer.css'
import '@mantine/charts/styles.css'
import '@mantine/dropzone/styles.css'
import '@mantine/notifications/styles.css'
import 'leaflet/dist/leaflet.css'
import 'maplibre-gl/dist/maplibre-gl.css'
import {
  ColorSchemeScript,
  mantineHtmlProps,
} from '@mantine/core'
import '@/styles/globals.css'
import '@/styles/app/theme.scss'
import type { Metadata } from 'next'
import { Inter, Noto_Sans_TC, JetBrains_Mono, Golos_Text } from 'next/font/google'
import { LocaleRestorer } from '@/components/LocaleRestorer'
import { RootProvider } from './components/RootProvider'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
})

const notoSansTC = Noto_Sans_TC({
  subsets: ['latin'],
  weight: ['100', '300', '400', '500', '700', '900'],
  variable: '--font-noto-sans-tc',
})

const jetBrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['100', '300', '400', '500', '700'],
  variable: '--font-jetbrains-mono'
})

// Stat numbers on share images/videos only; not preloaded, the share dialog loads it on demand.
const golosText = Golos_Text({
  subsets: ['latin'],
  weight: ['700'],
  variable: '--font-golos-text',
  preload: false,
})

export const metadata: Metadata = {
  title: 'TrailKit',
  description: 'A hiking toolkit: FIT file viewer, Taiwan 100 Peaks tracker, 3D trail map, and multi-day trip planner.',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      {...mantineHtmlProps}
    >
      <head>
        <ColorSchemeScript />
      </head>
      <body
        className={`${inter.variable} ${notoSansTC.variable} ${jetBrainsMono.variable} ${golosText.variable} antialiased`}
      >
        <LocaleRestorer />
        <RootProvider>
          {children}
        </RootProvider>
      </body>
    </html>
  )
}
