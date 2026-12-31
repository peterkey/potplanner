import type { Metadata } from "next"
import { Figtree, Gabarito } from "next/font/google"
import { ThemeProvider } from "next-themes"
import "./globals.css"

// The variable goes on <html>, where the theme reads it. On <body> it is out of
// reach and the whole app silently falls back to the browser's serif font.
const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin"] })
const gabarito = Gabarito({ variable: "--font-gabarito", subsets: ["latin"] })

export const metadata: Metadata = {
  title: "PotPlanner",
  description: "Household budgeting app",
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'PotPlanner',
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={`${figtree.variable} ${gabarito.variable}`} suppressHydrationWarning>
      <head>
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <meta name="theme-color" content="#ffc83a" />
      </head>
      <body>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          {children}
        </ThemeProvider>
      </body>
    </html>
  )
}
