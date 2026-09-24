/**
 * Lowest storage layer: a "workbook" of named tabs holding 2-D cell grids.
 * Implemented by Google Sheets (production) and a JSON file store (local dev only).
 * Everything above this layer — tables, repositories, services — is shared.
 */
import type { StorageKind } from '../../../src/types'

export type Cell = string | number | boolean | null

export interface TabInfo {
  title: string
  sheetId: number
  rowCount: number
  columnCount: number
}

export interface WorkbookMeta {
  id: string
  title: string
  url: string
  tabs: TabInfo[]
}

export type WorkbookOp =
  | { kind: 'append'; tab: string; rows: Cell[][] }
  /** Overwrite a row starting at column 0 (0-based row index, 0 = header). */
  | { kind: 'setRow'; tab: string; rowIndex: number; values: Cell[] }
  | { kind: 'setCells'; tab: string; rowIndex: number; cells: Array<{ col: number; value: Cell }> }

export interface WorkbookBackend {
  readonly kind: StorageKind
  create(title: string, tabs: string[], folderId: string, timeZone: string): Promise<{ id: string; url: string }>
  meta(id: string, fresh?: boolean): Promise<WorkbookMeta>
  addTabs(id: string, titles: string[]): Promise<void>
  /** Full contents of each tab. */
  read(id: string, tabs: string[]): Promise<Record<string, Cell[][]>>
  /** Header rows only. */
  readHeaders(id: string, tabs: string[]): Promise<Record<string, string[]>>
  /** Applies ops atomically where the backend supports it (Google: one batchUpdate). */
  apply(id: string, ops: WorkbookOp[]): Promise<void>
  /** Replaces all values of a tab. `formulas` lets strings starting with = be evaluated. */
  replaceTab(id: string, tab: string, values: Cell[][], opts?: { formulas?: boolean }): Promise<void>
}
