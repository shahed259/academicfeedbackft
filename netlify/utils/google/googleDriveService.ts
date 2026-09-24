/** Google Drive API (v3) — used to create spreadsheets inside a chosen folder. */
import { googleFetch } from './googleAuth'

const BASE = 'https://www.googleapis.com/drive/v3/files'

export interface DriveFile {
  id: string
  name: string
  mimeType: string
  driveId?: string
  webViewLink?: string
  trashed?: boolean
}

export const googleDriveService = {
  async createSpreadsheetFile(name: string, folderId: string): Promise<DriveFile> {
    const params = new URLSearchParams({ supportsAllDrives: 'true', fields: 'id,name,mimeType,webViewLink,driveId' })
    return googleFetch<DriveFile>(`${BASE}?${params}`, {
      method: 'POST',
      body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.spreadsheet', parents: [folderId] }),
    })
  },

  async getFile(fileId: string): Promise<DriveFile> {
    const params = new URLSearchParams({ supportsAllDrives: 'true', fields: 'id,name,mimeType,driveId,webViewLink,trashed' })
    return googleFetch<DriveFile>(`${BASE}/${encodeURIComponent(fileId)}?${params}`)
  },
}
