/** Resolves the storage backend and the master spreadsheet. */
import type { StorageStatus } from '../../src/types'
import { systemStore } from './blobService'
import { driveFolderFromEnv, env, googleAuthMode, storageAdapter } from './env'
import { AppError, isAppError } from './errors'
import { googleDriveService } from './google/googleDriveService'
import { ALL_TABS, TAB_HEADERS } from './schema'
import { initializeMaster } from './seedService'
import { TableStore } from './tableStore'
import { GoogleWorkbook } from './workbook/googleWorkbook'
import { LocalWorkbook, localWorkbookUrl } from './workbook/localWorkbook'
import type { WorkbookBackend } from './workbook/types'

export const LOCAL_MASTER_ID = 'local-master'
const MASTER_KEY = 'master_spreadsheet_id'

let google: GoogleWorkbook | null = null
let local: LocalWorkbook | null = null
let masterCache: { id: string; source: StorageStatus['master_source']; at: number } | null = null

export function getBackend(): WorkbookBackend {
  if (storageAdapter() === 'local') return (local ??= new LocalWorkbook())
  if (googleAuthMode() === 'none') {
    throw new AppError('GOOGLE_NOT_CONFIGURED', 'Google Sheets is not configured yet. Please contact the admin.')
  }
  return (google ??= new GoogleWorkbook())
}

export function getLocalBackend(): LocalWorkbook {
  return (local ??= new LocalWorkbook())
}

export async function resolveMasterId(): Promise<{ id: string; source: StorageStatus['master_source'] }> {
  if (storageAdapter() === 'local') return { id: LOCAL_MASTER_ID, source: 'local' }
  if (masterCache && Date.now() - masterCache.at < 30_000) return masterCache
  const stored = await systemStore.get(MASTER_KEY)
  const result = stored
    ? { id: stored, source: 'settings' as const }
    : env('MASTER_SPREADSHEET_ID')
      ? { id: env('MASTER_SPREADSHEET_ID'), source: 'env' as const }
      : { id: '', source: 'none' as const }
  masterCache = { ...result, at: Date.now() }
  return result
}

export async function setMasterId(id: string | null): Promise<void> {
  if (id) await systemStore.set(MASTER_KEY, id)
  else await systemStore.delete(MASTER_KEY)
  masterCache = null
}

export function masterStoreFor(id: string): TableStore {
  return new TableStore(getBackend(), id, TAB_HEADERS)
}

/**
 * The master spreadsheet as a TableStore. In local development the JSON
 * workbook is created (and seeded by the caller) on first use.
 */
export async function getMasterStore(): Promise<TableStore> {
  const backend = getBackend()
  const { id } = await resolveMasterId()
  if (!id) {
    throw new AppError(
      'NOT_INITIALIZED',
      'No master spreadsheet is connected yet. Admin › Forms & Sheets › Create or Connect Master Spreadsheet.',
    )
  }
  if (backend.kind === 'local') {
    const lw = backend as LocalWorkbook
    if (!(await lw.exists(id))) {
      // Local development convenience: create and seed the JSON workbook on first use.
      await lw.createWithId(id, 'SSC Academic Feedback — Master (local dev)', ALL_TABS)
      const store = new TableStore(backend, id, TAB_HEADERS)
      await initializeMaster(store)
      return store
    }
  }
  return new TableStore(backend, id, TAB_HEADERS)
}

export function spreadsheetUrl(id: string): string {
  if (!id) return ''
  if (id.startsWith('local')) return localWorkbookUrl(id)
  return `https://docs.google.com/spreadsheets/d/${id}/edit`
}

/** Accepts a spreadsheet URL or bare ID. */
export function parseSpreadsheetId(input: string): string {
  const match = input.match(/\/spreadsheets\/d\/([A-Za-z0-9_-]{20,})/)
  const id = match ? match[1] : input.trim()
  if (!/^[A-Za-z0-9_-]{20,}$/.test(id)) throw new AppError('VALIDATION', 'Paste a Google Sheets URL or spreadsheet ID.')
  return id
}

export async function getStorageStatus(driveFolderOverride = ''): Promise<StorageStatus> {
  const status: StorageStatus = {
    adapter: 'google',
    configured: false,
    master_spreadsheet_id: '',
    master_spreadsheet_url: '',
    master_title: '',
    master_source: 'none',
    tabs_ok: false,
    missing_tabs: [],
    drive_folder_id: driveFolderOverride || driveFolderFromEnv(),
    drive_folder_ok: null,
    drive_folder_name: '',
    auth_mode: 'none',
    service_account_email: env('GOOGLE_CLIENT_EMAIL'),
    error: '',
  }
  try {
    status.adapter = storageAdapter()
    status.auth_mode = status.adapter === 'local' ? 'local' : googleAuthMode()
    if (status.adapter === 'google' && status.auth_mode === 'none') {
      status.error = 'Google credentials are not set (GOOGLE_CLIENT_EMAIL / GOOGLE_PRIVATE_KEY).'
      return status
    }
    const backend = getBackend()
    const master = await resolveMasterId()
    status.master_source = master.source
    status.master_spreadsheet_id = master.id
    status.master_spreadsheet_url = spreadsheetUrl(master.id)
    if (master.id) {
      if (backend.kind === 'local') await getMasterStore()
      const meta = await backend.meta(master.id, true)
      status.master_title = meta.title
      status.master_spreadsheet_url = meta.url || status.master_spreadsheet_url
      status.missing_tabs = ALL_TABS.filter((t) => !meta.tabs.some((x) => x.title === t))
      status.tabs_ok = status.missing_tabs.length === 0
      status.configured = true
    }
    if (backend.kind === 'google' && status.drive_folder_id) {
      try {
        const folder = await googleDriveService.getFile(status.drive_folder_id)
        status.drive_folder_ok = folder.mimeType === 'application/vnd.google-apps.folder' && !folder.trashed
        status.drive_folder_name = folder.name
      } catch (error) {
        status.drive_folder_ok = false
        status.drive_folder_name = isAppError(error) ? error.message : 'Folder not accessible'
      }
    }
  } catch (error) {
    status.error = isAppError(error) ? error.message : 'Could not reach the storage backend.'
    if (!isAppError(error)) console.error('[storage status]', error)
  }
  return status
}
