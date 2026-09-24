import type { ExportTable } from '@/types'
import { downloadBlob, safeCell } from './tables'

function escape(value: string | number): string {
  const v = String(safeCell(value))
  return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
}

export function tableToCsv(table: ExportTable): string {
  return [table.columns, ...table.rows].map((row) => row.map(escape).join(',')).join('\r\n')
}

/** UTF-8 with BOM so Excel shows Bengali text correctly. */
export function downloadCsv(table: ExportTable, filename: string) {
  downloadBlob(new Blob(['﻿' + tableToCsv(table)], { type: 'text/csv;charset=utf-8' }), filename)
}
