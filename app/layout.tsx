import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Copy Lab',
  description: 'Start with your product. Choose a message direction. Make the words yours.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
