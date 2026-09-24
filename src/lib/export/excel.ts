import type { ExportTable } from '@/types'
import { safeCell } from './tables'

/** Multi-sheet .xlsx via SheetJS (loaded on demand so students never download it). */
export async function downloadExcel(tables: ExportTable[], filename: string) {
  const XLSX = await import('xlsx')
  const wb = XLSX.utils.book_new()
  const used = new Set<string>()
  for (const table of tables) {
    let name = table.name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || 'Sheet'
    let i = 2
    while (used.has(name)) name = `${name.slice(0, 28)} ${i++}`
    used.add(name)
    const ws = XLSX.utils.aoa_to_sheet([table.columns, ...table.rows.map((r) => r.map(safeCell))])
    ws['!cols'] = table.columns.map((c, idx) => {
      const longest = Math.max(c.length, ...table.rows.slice(0, 200).map((r) => String(r[idx] ?? '').length))
      return { wch: Math.min(60, Math.max(10, longest + 2)) }
    })
    XLSX.utils.book_append_sheet(wb, ws, name)
  }
  XLSX.writeFile(wb, filename, { compression: true })
}
