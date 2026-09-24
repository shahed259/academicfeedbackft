/**
 * Small binary/JSON storage: Netlify Blobs in production, `.data/blobs` locally.
 * Used for uploaded teacher photos / logo and for system state such as the
 * connected master spreadsheet id (so the admin can connect it from the UI).
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { getStore } from '@netlify/blobs'
import { isLocalDev } from './env'

export interface StoredBlob {
  data: ArrayBuffer
  contentType: string
}

interface BlobBackend {
  get(key: string): Promise<StoredBlob | null>
  set(key: string, data: ArrayBuffer, contentType: string): Promise<void>
  delete(key: string): Promise<void>
}

function netlifyBackend(storeName: string): BlobBackend {
  const store = getStore({ name: storeName, consistency: 'strong' })
  return {
    async get(key) {
      const res = await store.getWithMetadata(key, { type: 'arrayBuffer' })
      if (!res) return null
      return { data: res.data, contentType: String(res.metadata?.contentType ?? 'application/octet-stream') }
    },
    async set(key, data, contentType) {
      await store.set(key, data, { metadata: { contentType } })
    },
    async delete(key) {
      await store.delete(key)
    },
  }
}

function localBackend(storeName: string): BlobBackend {
  const dir = path.resolve(process.cwd(), '.data', 'blobs', storeName)
  const safe = (key: string) => path.join(dir, key.replace(/[^a-z0-9._/-]/gi, '_'))
  return {
    async get(key) {
      try {
        const [data, meta] = await Promise.all([fs.readFile(safe(key)), fs.readFile(`${safe(key)}.meta`, 'utf8')])
        return { data: data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer, contentType: meta }
      } catch {
        return null
      }
    },
    async set(key, data, contentType) {
      await fs.mkdir(path.dirname(safe(key)), { recursive: true })
      await fs.writeFile(safe(key), Buffer.from(data))
      await fs.writeFile(`${safe(key)}.meta`, contentType)
    },
    async delete(key) {
      await fs.rm(safe(key), { force: true })
      await fs.rm(`${safe(key)}.meta`, { force: true })
    },
  }
}

function useLocal(): boolean {
  return process.env.FT_LOCAL_DEV === '1' || (isLocalDev() && !process.env.NETLIFY_BLOBS_CONTEXT)
}

export function blobStore(storeName: 'ft-assets' | 'ft-system'): BlobBackend {
  return useLocal() ? localBackend(storeName) : netlifyBackend(storeName)
}

/** Tiny key/value store for system state. */
export const systemStore = {
  async get(key: string): Promise<string | null> {
    try {
      const blob = await blobStore('ft-system').get(key)
      return blob ? new TextDecoder().decode(blob.data) : null
    } catch (error) {
      console.error('[systemStore.get]', error)
      return null
    }
  },
  async set(key: string, value: string): Promise<void> {
    const bytes = new TextEncoder().encode(value)
    await blobStore('ft-system').set(key, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, 'text/plain')
  },
  async delete(key: string): Promise<void> {
    await blobStore('ft-system').delete(key)
  },
}
