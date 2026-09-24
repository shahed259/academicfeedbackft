import type { ExportTable } from '@/types'

/** Guards against CSV/Excel formula injection from user-entered text. */
export function safeCell(value: string | number): string | number {
  if (typeof value === 'number') return value
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
}

export function fileSlug(text: string): string {
  return (
    text
      .normalize('NFKD')
      .replace(/[^\w\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .toLowerCase()
      .slice(0, 60) || 'report'
  )
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 2000)
}

/** The table a CSV export should contain (the main response rows). */
export function primaryTable(tables: ExportTable[]): ExportTable {
  return tables.find((t) => /Responses|Feedback/.test(t.name)) ?? tables[0]
}
