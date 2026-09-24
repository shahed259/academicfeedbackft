/** Google adapter against a mocked fetch: JWT auth + the exact Sheets API calls. */
import { generateKeyPairSync, createVerify } from 'node:crypto'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })

interface Call {
  url: string
  method: string
  body: unknown
}
const calls: Call[] = []

beforeAll(() => {
  process.env.GOOGLE_CLIENT_EMAIL = 'bot@test.iam.gserviceaccount.com'
  process.env.GOOGLE_PRIVATE_KEY = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString().replace(/\n/g, '\\n')
  delete process.env.FT_LOCAL_DEV
  delete process.env.STORAGE_ADAPTER
})
afterEach(() => vi.unstubAllGlobals())

function mockGoogle() {
  const tabs = [
    { properties: { sheetId: 11, title: '03_Course_Responses', gridProperties: { rowCount: 1000, columnCount: 13 } } },
  ]
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const body = typeof init.body === 'string' ? init.body : init.body instanceof URLSearchParams ? init.body.toString() : undefined
      calls.push({ url, method: init.method ?? 'GET', body: body && body.startsWith('{') ? JSON.parse(body) : body })
      const ok = (data: unknown) => new Response(JSON.stringify(data), { status: 200, headers: { 'content-type': 'application/json' } })
      if (url.startsWith('https://oauth2.googleapis.com/token')) return ok({ access_token: 'tok', expires_in: 3600 })
      if (url.includes('values:batchGet')) {
        return ok({ valueRanges: [{ values: [['submission_id', 'student_uuid', 'batch_id', 'course_id', 'course_name', 'clarity', 'submitted_at']] }] })
      }
      if (url.includes(':batchUpdate')) return ok({ replies: [] })
      if (url.includes('/spreadsheets/')) return ok({ spreadsheetId: 'SHEET', spreadsheetUrl: 'https://x', properties: { title: 'Master' }, sheets: tabs })
      return new Response('{}', { status: 404 })
    }),
  )
}

describe('Google Sheets adapter', () => {
  it('signs a valid RS256 JWT and appends rows mapped by header with one batchUpdate', async () => {
    mockGoogle()
    const { GoogleWorkbook } = await import('../netlify/utils/workbook/googleWorkbook')
    const { TableStore } = await import('../netlify/utils/tableStore')
    const store = new TableStore(new GoogleWorkbook(), 'SHEET', {})
    await store.commit([
      {
        type: 'append',
        tab: '03_Course_Responses',
        rows: [{ submission_id: 's1', course_id: 'physics', clarity: 5, new_question: 'yes', comment_like: '=SUM(A1)' }],
      },
    ])

    const tokenCall = calls.find((c) => c.url.startsWith('https://oauth2.googleapis.com/token'))!
    const assertion = new URLSearchParams(tokenCall.body as string).get('assertion')!
    const [h, p, sig] = assertion.split('.')
    const verifier = createVerify('RSA-SHA256')
    verifier.update(`${h}.${p}`)
    expect(verifier.verify(publicKey, Buffer.from(sig, 'base64url'))).toBe(true)
    expect(JSON.parse(Buffer.from(p, 'base64url').toString()).scope).toContain('spreadsheets')

    const update = calls.find((c) => c.url.includes(':batchUpdate'))!
    const requests = (update.body as { requests: Array<Record<string, any>> }).requests
    // Header grows with the new question keys (appended at the end, never reordered).
    const header = requests.find((r) => r.updateCells)!.updateCells.rows[0].values.map((v: any) => v.userEnteredValue.stringValue)
    expect(header).toEqual(['submission_id', 'student_uuid', 'batch_id', 'course_id', 'course_name', 'clarity', 'submitted_at', 'new_question', 'comment_like'])
    const append = requests.find((r) => r.appendCells)!.appendCells
    expect(append.sheetId).toBe(11)
    const cells = append.rows[0].values
    expect(cells[0]).toEqual({ userEnteredValue: { stringValue: 's1' } })
    expect(cells[5]).toEqual({ userEnteredValue: { numberValue: 5 } })
    // User text starting with "=" is stored as a string, never evaluated as a formula.
    expect(cells[8]).toEqual({ userEnteredValue: { stringValue: '=SUM(A1)' } })
  })
})
