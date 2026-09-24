/**
 * LOCAL DEVELOPMENT ADAPTER ONLY.
 * Stores workbooks as JSON files under `.data/workbooks/` so the full app can
 * be exercised without Google credentials. `storageAdapter()` refuses to select
 * this outside `npm run dev` / `netlify dev`.
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { AppError } from '../errors'
import type { Cell, WorkbookBackend, WorkbookMeta, WorkbookOp } from './types'

interface LocalFile {
  title: string
  tabs: Array<{ title: string; values: Cell[][] }>
}

const DIR = path.resolve(process.cwd(), '.data', 'workbooks')
const locks = new Map<string, Promise<unknown>>()

function fileFor(id: string): string {
  if (!/^[a-z0-9-]+$/i.test(id)) throw new AppError('BAD_REQUEST', 'Invalid local workbook id.')
  return path.join(DIR, `${id}.json`)
}

async function load(id: string): Promise<LocalFile> {
  try {
    return JSON.parse(await fs.readFile(fileFor(id), 'utf8')) as LocalFile
  } catch {
    throw new AppError('NOT_FOUND', `Local workbook "${id}" not found.`)
  }
}

async function save(id: string, data: LocalFile): Promise<void> {
  await fs.mkdir(DIR, { recursive: true })
  const tmp = `${fileFor(id)}.${process.pid}.tmp`
  await fs.writeFile(tmp, JSON.stringify(data, null, 1))
  await fs.rename(tmp, fileFor(id))
}

/** Serializes read-modify-write cycles per workbook. */
async function mutate(id: string, fn: (data: LocalFile) => void): Promise<void> {
  const prev = locks.get(id) ?? Promise.resolve()
  const next = prev.then(async () => {
    const data = await load(id)
    fn(data)
    await save(id, data)
  })
  locks.set(id, next.catch(() => undefined))
  await next
}

function getTab(data: LocalFile, title: string) {
  const tab = data.tabs.find((t) => t.title === title)
  if (!tab) throw new AppError('NOT_INITIALIZED', `Tab "${title}" is missing. Run "Initialize tabs" in Forms & Sheets.`)
  return tab
}

export function localWorkbookUrl(id: string): string {
  return `local://${id}`
}

export class LocalWorkbook implements WorkbookBackend {
  readonly kind = 'local' as const

  async exists(id: string): Promise<boolean> {
    try {
      await fs.access(fileFor(id))
      return true
    } catch {
      return false
    }
  }

  async createWithId(id: string, title: string, tabs: string[]): Promise<void> {
    await save(id, { title, tabs: tabs.map((t) => ({ title: t, values: [] })) })
  }

  async create(title: string, tabs: string[]): Promise<{ id: string; url: string }> {
    const id = `local-${randomUUID().slice(0, 8)}`
    await this.createWithId(id, title, tabs)
    return { id, url: localWorkbookUrl(id) }
  }

  async meta(id: string): Promise<WorkbookMeta> {
    const data = await load(id)
    return {
      id,
      title: data.title,
      url: localWorkbookUrl(id),
      tabs: data.tabs.map((t, i) => ({
        title: t.title,
        sheetId: i,
        rowCount: t.values.length,
        columnCount: Math.max(0, ...t.values.map((r) => r.length)),
      })),
    }
  }

  async addTabs(id: string, titles: string[]): Promise<void> {
    await mutate(id, (data) => {
      for (const t of titles) if (!data.tabs.some((x) => x.title === t)) data.tabs.push({ title: t, values: [] })
    })
  }

  async read(id: string, tabs: string[]): Promise<Record<string, Cell[][]>> {
    const data = await load(id)
    return Object.fromEntries(tabs.map((t) => [t, structuredClone(getTab(data, t).values)]))
  }

  async readHeaders(id: string, tabs: string[]): Promise<Record<string, string[]>> {
    const data = await load(id)
    return Object.fromEntries(tabs.map((t) => [t, (getTab(data, t).values[0] ?? []).map((c) => String(c ?? ''))]))
  }

  async apply(id: string, ops: WorkbookOp[]): Promise<void> {
    await mutate(id, (data) => {
      for (const op of ops) {
        const tab = getTab(data, op.tab)
        if (op.kind === 'append') {
          tab.values.push(...op.rows.map((r) => [...r]))
        } else {
          while (tab.values.length <= op.rowIndex) tab.values.push([])
          const row = tab.values[op.rowIndex]
          const cells = op.kind === 'setRow' ? op.values.map((value, col) => ({ col, value })) : op.cells
          for (const { col, value } of cells) {
            while (row.length <= col) row.push(null)
            row[col] = value
          }
        }
      }
    })
  }

  async replaceTab(id: string, title: string, values: Cell[][]): Promise<void> {
    await mutate(id, (data) => {
      getTab(data, title).values = values.map((r) => [...r])
    })
  }
}
