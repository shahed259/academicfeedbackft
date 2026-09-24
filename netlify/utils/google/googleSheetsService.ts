/** Thin, typed wrapper over the Google Sheets REST API (v4). */
import { googleFetch } from './googleAuth'

const BASE = 'https://sheets.googleapis.com/v4/spreadsheets'

export type SheetCell = string | number | boolean | null

export interface SheetProperties {
  sheetId: number
  title: string
  index?: number
  gridProperties?: { rowCount?: number; columnCount?: number; frozenRowCount?: number }
}

export interface SpreadsheetResource {
  spreadsheetId: string
  spreadsheetUrl: string
  properties: { title: string; locale?: string; timeZone?: string }
  sheets: Array<{ properties: SheetProperties }>
}

export function quoteTab(title: string): string {
  return `'${title.replace(/'/g, "''")}'`
}

export function columnLetter(index1: number): string {
  let n = index1
  let s = ''
  while (n > 0) {
    const m = (n - 1) % 26
    s = String.fromCharCode(65 + m) + s
    n = Math.floor((n - 1) / 26)
  }
  return s || 'A'
}

export function toCellData(value: SheetCell): Record<string, unknown> {
  if (value === null || value === undefined || value === '') return {}
  if (typeof value === 'number') return { userEnteredValue: { numberValue: value } }
  if (typeof value === 'boolean') return { userEnteredValue: { boolValue: value } }
  return { userEnteredValue: { stringValue: value } }
}

export const googleSheetsService = {
  async getSpreadsheet(spreadsheetId: string): Promise<SpreadsheetResource> {
    const fields = 'spreadsheetId,spreadsheetUrl,properties(title,locale,timeZone),sheets.properties(sheetId,title,index,gridProperties)'
    return googleFetch<SpreadsheetResource>(`${BASE}/${encodeURIComponent(spreadsheetId)}?fields=${encodeURIComponent(fields)}`)
  },

  async createSpreadsheet(title: string, tabs: string[], timeZone: string): Promise<SpreadsheetResource> {
    return googleFetch<SpreadsheetResource>(BASE, {
      method: 'POST',
      body: JSON.stringify({
        properties: { title, locale: 'en_US', timeZone },
        sheets: tabs.map((t, index) => ({ properties: { title: t, index, gridProperties: { frozenRowCount: 1 } } })),
      }),
    })
  },

  /** Reads whole tabs (or A1 ranges). Returns one 2-D array per range, unformatted values. */
  async batchGetValues(spreadsheetId: string, ranges: string[]): Promise<SheetCell[][][]> {
    if (!ranges.length) return []
    const params = new URLSearchParams({
      valueRenderOption: 'UNFORMATTED_VALUE',
      dateTimeRenderOption: 'FORMATTED_STRING',
      majorDimension: 'ROWS',
    })
    for (const r of ranges) params.append('ranges', r)
    const data = await googleFetch<{ valueRanges?: Array<{ values?: SheetCell[][] }> }>(
      `${BASE}/${encodeURIComponent(spreadsheetId)}/values:batchGet?${params}`,
    )
    return ranges.map((_, i) => data.valueRanges?.[i]?.values ?? [])
  },

  async batchUpdate(spreadsheetId: string, requests: unknown[]): Promise<{ replies?: unknown[] }> {
    if (!requests.length) return { replies: [] }
    return googleFetch(`${BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`, {
      method: 'POST',
      body: JSON.stringify({ requests }),
    })
  },

  async updateValues(spreadsheetId: string, range: string, values: SheetCell[][], userEntered = false): Promise<void> {
    const params = new URLSearchParams({ valueInputOption: userEntered ? 'USER_ENTERED' : 'RAW' })
    await googleFetch(`${BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?${params}`, {
      method: 'PUT',
      body: JSON.stringify({ range, majorDimension: 'ROWS', values: values.map((r) => r.map((c) => c ?? '')) }),
    })
  },

  async clearValues(spreadsheetId: string, range: string): Promise<void> {
    await googleFetch(`${BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}:clear`, {
      method: 'POST',
      body: '{}',
    })
  },
}
