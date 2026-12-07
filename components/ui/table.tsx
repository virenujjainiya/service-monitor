import type { ComponentProps } from "react"
import { cn } from "@/lib/utils"

export function Table({ className, ...props }: ComponentProps<"table">) {
  return <table data-slot="table" className={cn("w-full border-separate border-spacing-0 text-sm", className)} {...props} />
}

export function TableHead({ className, ...props }: ComponentProps<"th">) {
  return <th scope="col" data-slot="table-head" className={cn("h-10 border-b border-border px-4 text-left font-medium", className)} {...props} />
}

export function TableCell({ className, ...props }: ComponentProps<"td">) {
  return <td data-slot="table-cell" className={cn("h-11 border-b border-border px-4 whitespace-nowrap", className)} {...props} />
}
