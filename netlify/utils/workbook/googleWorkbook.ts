import { AppError } from '../errors'
import { googleDriveService } from '../google/googleDriveService'
import { columnLetter, googleSheetsService, quoteTab, toCellData } from '../google/googleSheetsService'
import type { Cell, TabInfo, WorkbookBackend, WorkbookMeta, WorkbookOp } from './types'

const META_TTL = 60_000
const metaCache = new Map<string, { meta: WorkbookMeta; at: number }>()

function toMeta(res: Awaited<ReturnType<typeof googleSheetsService.getSpreadsheet>>): WorkbookMeta {
  return {
    id: res.spreadsheetId,
    title: res.properties.title,
    url: res.spreadsheetUrl,
    tabs: res.sheets.map((s) => ({
      title: s.properties.title,
      sheetId: s.properties.sheetId,
      rowCount: s.properties.gridProperties?.rowCount ?? 1000,
      columnCount: s.properties.gridProperties?.columnCount ?? 26,
    })),
  }
}

function headerFormatRequests(tab: TabInfo) {
  return [
    {
      updateSheetProperties: {
        properties: { sheetId: tab.sheetId, gridProperties: { frozenRowCount: 1 } },
        fields: 'gridProperties.frozenRowCount',
      },
    },
    {
      repeatCell: {
        range: { sheetId: tab.sheetId, startRowIndex: 0, endRowIndex: 1 },
        cell: { userEnteredFormat: { textFormat: { bold: true }, backgroundColor: { red: 0.9, green: 0.95, blue: 1 } } },
        fields: 'userEnteredFormat(textFormat,backgroundColor)',
      },
    },
  ]
}

export class GoogleWorkbook implements WorkbookBackend {
  readonly kind = 'google' as const

  async meta(id: string, fresh = false): Promise<WorkbookMeta> {
    const hit = metaCache.get(id)
    if (!fresh && hit && Date.now() - hit.at < META_TTL) return hit.meta
    const meta = toMeta(await googleSheetsService.getSpreadsheet(id))
    metaCache.set(id, { meta, at: Date.now() })
    return meta
  }

  private async tab(id: string, title: string): Promise<TabInfo> {
    let meta = await this.meta(id)
    let tab = meta.tabs.find((t) => t.title === title)
    if (!tab) {
      meta = await this.meta(id, true)
      tab = meta.tabs.find((t) => t.title === title)
    }
    if (!tab) throw new AppError('NOT_INITIALIZED', `Tab "${title}" is missing. Open Admin › Forms & Sheets and run "Initialize tabs".`)
    return tab
  }

  async create(title: string, tabs: string[], folderId: string, timeZone: string): Promise<{ id: string; url: string }> {
    let id: string
    if (folderId) {
      const file = await googleDriveService.createSpreadsheetFile(title, folderId)
      id = file.id
      const meta = await this.meta(id, true)
      const first = meta.tabs[0]
      await googleSheetsService.batchUpdate(id, [
        { updateSpreadsheetProperties: { properties: { locale: 'en_US', timeZone }, fields: 'locale,timeZone' } },
        { updateSheetProperties: { properties: { sheetId: first.sheetId, title: tabs[0] }, fields: 'title' } },
        ...tabs.slice(1).map((t) => ({ addSheet: { properties: { title: t } } })),
      ])
    } else {
      const res = await googleSheetsService.createSpreadsheet(title, tabs, timeZone)
      id = res.spreadsheetId
    }
    const meta = await this.meta(id, true)
    await googleSheetsService.batchUpdate(id, meta.tabs.flatMap(headerFormatRequests))
    return { id, url: meta.url }
  }

  async addTabs(id: string, titles: string[]): Promise<void> {
    const meta = await this.meta(id, true)
    const missing = titles.filter((t) => !meta.tabs.some((x) => x.title === t))
    if (!missing.length) return
    await googleSheetsService.batchUpdate(
      id,
      missing.map((t) => ({ addSheet: { properties: { title: t, gridProperties: { frozenRowCount: 1 } } } })),
    )
    const updated = await this.meta(id, true)
    await googleSheetsService.batchUpdate(
      id,
      updated.tabs.filter((t) => missing.includes(t.title)).flatMap(headerFormatRequests),
    )
  }

  async read(id: string, tabs: string[]): Promise<Record<string, Cell[][]>> {
    const values = await googleSheetsService.batchGetValues(id, tabs.map(quoteTab))
    return Object.fromEntries(tabs.map((t, i) => [t, values[i]]))
  }

  async readHeaders(id: string, tabs: string[]): Promise<Record<string, string[]>> {
    const values = await googleSheetsService.batchGetValues(id, tabs.map((t) => `${quoteTab(t)}!1:1`))
    return Object.fromEntries(tabs.map((t, i) => [t, (values[i][0] ?? []).map((c) => String(c ?? '').trim())]))
  }

  async apply(id: string, ops: WorkbookOp[]): Promise<void> {
    if (!ops.length) return
    const requests: unknown[] = []
    const widthNeeded = new Map<string, number>()
    for (const op of ops) {
      const width =
        op.kind === 'append'
          ? Math.max(0, ...op.rows.map((r) => r.length))
          : op.kind === 'setRow'
            ? op.values.length
            : Math.max(0, ...op.cells.map((c) => c.col + 1))
      widthNeeded.set(op.tab, Math.max(widthNeeded.get(op.tab) ?? 0, width))
    }
    const tabs = new Map<string, TabInfo>()
    for (const title of widthNeeded.keys()) tabs.set(title, await this.tab(id, title))

    let grew = false
    for (const [title, width] of widthNeeded) {
      const tab = tabs.get(title)!
      if (width > tab.columnCount) {
        requests.push({ appendDimension: { sheetId: tab.sheetId, dimension: 'COLUMNS', length: width - tab.columnCount } })
        grew = true
      }
    }

    for (const op of ops) {
      const { sheetId } = tabs.get(op.tab)!
      if (op.kind === 'append') {
        if (!op.rows.length) continue
        requests.push({
          appendCells: {
            sheetId,
            rows: op.rows.map((r) => ({ values: r.map(toCellData) })),
            fields: 'userEnteredValue',
          },
        })
      } else if (op.kind === 'setRow') {
        requests.push({
          updateCells: {
            start: { sheetId, rowIndex: op.rowIndex, columnIndex: 0 },
            rows: [{ values: op.values.map(toCellData) }],
            fields: 'userEnteredValue',
          },
        })
      } else {
        for (const cell of op.cells) {
          requests.push({
            updateCells: {
              start: { sheetId, rowIndex: op.rowIndex, columnIndex: cell.col },
              rows: [{ values: [toCellData(cell.value)] }],
              fields: 'userEnteredValue',
            },
          })
        }
      }
    }
    await googleSheetsService.batchUpdate(id, requests)
    if (grew) metaCache.delete(id)
  }

  async replaceTab(id: string, title: string, values: Cell[][], opts: { formulas?: boolean } = {}): Promise<void> {
    const tab = await this.tab(id, title)
    const width = Math.max(1, ...values.map((r) => r.length))
    const height = Math.max(1, values.length)
    const grow: unknown[] = []
    if (width > tab.columnCount) grow.push({ appendDimension: { sheetId: tab.sheetId, dimension: 'COLUMNS', length: width - tab.columnCount } })
    if (height > tab.rowCount) grow.push({ appendDimension: { sheetId: tab.sheetId, dimension: 'ROWS', length: height - tab.rowCount + 50 } })
    if (grow.length) {
      await googleSheetsService.batchUpdate(id, grow)
      metaCache.delete(id)
    }
    await googleSheetsService.updateValues(id, `${quoteTab(title)}!A1`, values, opts.formulas)
    // Clear anything left below / to the right of the new data.
    const current = await this.tab(id, title)
    const lastCol = columnLetter(Math.max(current.columnCount, width))
    if (current.rowCount > height) {
      await googleSheetsService.clearValues(id, `${quoteTab(title)}!A${height + 1}:${lastCol}${current.rowCount}`)
    }
    if (current.columnCount > width) {
      await googleSheetsService.clearValues(id, `${quoteTab(title)}!${columnLetter(width + 1)}1:${lastCol}${height}`)
    }
  }
}
