/**
 * Header-mapped tables on top of a workbook. Rows are plain objects keyed by
 * column header, so column order in the sheet never matters and new question
 * keys simply become new columns.
 */
import type { Cell, WorkbookBackend, WorkbookOp } from './workbook/types'

export type Row = Record<string, Cell>
export interface StoredRow {
  /** 0-based sheet row index (header = 0). */
  __row: number
  data: Row
}

export type TableOp =
  | { type: 'append'; tab: string; rows: Row[] }
  | { type: 'update'; tab: string; rowIndex: number; patch: Row }

function isEmptyRow(row: Cell[]): boolean {
  return row.every((c) => c === null || c === undefined || c === '')
}

function mergeHeaders(existing: string[], base: string[], rows: Row[]): string[] {
  const header = existing.length ? [...existing] : [...base]
  const seen = new Set(header)
  const add = (k: string) => {
    if (!seen.has(k)) {
      seen.add(k)
      header.push(k)
    }
  }
  if (existing.length) base.forEach(add)
  for (const row of rows) Object.keys(row).forEach(add)
  return header
}

export class TableStore {
  readonly backend: WorkbookBackend
  readonly spreadsheetId: string
  private readonly baseHeaders: Record<string, string[]>

  constructor(backend: WorkbookBackend, spreadsheetId: string, baseHeaders: Record<string, string[]>) {
    this.backend = backend
    this.spreadsheetId = spreadsheetId
    this.baseHeaders = baseHeaders
  }

  async read<T extends string>(tabs: T[]): Promise<Record<T, StoredRow[]>> {
    const raw = await this.backend.read(this.spreadsheetId, tabs)
    const out = {} as Record<T, StoredRow[]>
    for (const tab of tabs) {
      const values = raw[tab] ?? []
      const header = (values[0] ?? []).map((h) => String(h ?? '').trim())
      const rows: StoredRow[] = []
      for (let i = 1; i < values.length; i++) {
        const cells = values[i] ?? []
        if (isEmptyRow(cells)) continue
        const data: Row = {}
        header.forEach((h, c) => {
          if (h) data[h] = cells[c] ?? null
        })
        rows.push({ __row: i, data })
      }
      out[tab] = rows
    }
    return out
  }

  /**
   * Applies appends/updates in one backend call. Headers are always re-read
   * fresh so concurrent writers can never misalign columns.
   */
  async commit(ops: TableOp[]): Promise<void> {
    if (!ops.length) return
    const tabs = [...new Set(ops.map((o) => o.tab))]
    const current = await this.backend.readHeaders(this.spreadsheetId, tabs)
    const low: WorkbookOp[] = []
    for (const tab of tabs) {
      const existing = [...(current[tab] ?? [])]
      while (existing.length && !existing[existing.length - 1]) existing.pop()
      const tabOps = ops.filter((o) => o.tab === tab)
      const rows = tabOps.map((o) => (o.type === 'append' ? o.rows : [o.patch])).flat()
      const header = mergeHeaders(existing, this.baseHeaders[tab] ?? [], rows)
      if (header.length !== existing.length || header.some((h, i) => h !== existing[i])) {
        low.push({ kind: 'setRow', tab, rowIndex: 0, values: header })
      }
      for (const op of tabOps) {
        if (op.type === 'append') {
          low.push({ kind: 'append', tab, rows: op.rows.map((r) => header.map((h) => (h in r ? r[h] : null))) })
        } else {
          low.push({
            kind: 'setCells',
            tab,
            rowIndex: op.rowIndex,
            cells: Object.entries(op.patch).map(([k, value]) => ({ col: header.indexOf(k), value })),
          })
        }
      }
    }
    await this.backend.apply(this.spreadsheetId, low)
  }

  /** Rewrites an entire tab (small metadata tabs and per-course sheets). */
  async replace(tab: string, rows: Row[], opts: { formulas?: boolean; header?: string[] } = {}): Promise<void> {
    const header = opts.header ?? mergeHeaders([], this.baseHeaders[tab] ?? [], rows)
    const values: Cell[][] = [header, ...rows.map((r) => header.map((h) => (h in r ? r[h] : null)))]
    await this.backend.replaceTab(this.spreadsheetId, tab, values, { formulas: opts.formulas })
  }

  /** Creates missing tabs and writes base headers into empty ones. Returns tabs that were created. */
  async ensureTabs(tabs: string[]): Promise<{ created: string[]; headersWritten: string[] }> {
    const meta = await this.backend.meta(this.spreadsheetId, true)
    const missing = tabs.filter((t) => !meta.tabs.some((x) => x.title === t))
    if (missing.length) await this.backend.addTabs(this.spreadsheetId, missing)
    const headers = await this.backend.readHeaders(this.spreadsheetId, tabs)
    const ops: WorkbookOp[] = []
    const headersWritten: string[] = []
    for (const tab of tabs) {
      const existing = headers[tab] ?? []
      const base = this.baseHeaders[tab] ?? []
      if (!existing.some(Boolean) && base.length) {
        ops.push({ kind: 'setRow', tab, rowIndex: 0, values: base })
        headersWritten.push(tab)
      }
    }
    await this.backend.apply(this.spreadsheetId, ops)
    return { created: missing, headersWritten }
  }
}
