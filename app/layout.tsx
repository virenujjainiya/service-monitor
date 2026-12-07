import type { Metadata } from "next"
import type { ReactNode } from "react"
import { TooltipProvider } from "@/components/ui/tooltip"
import "@fontsource-variable/geist"
import "react-day-picker/style.css"
import "./globals.css"

export const metadata: Metadata = {
  title: "Service usage | Service Monitor",
  description: "Monitor error trends, request volume, and regional service usage.",
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body><TooltipProvider>{children}</TooltipProvider></body>
    </html>
  )
}
