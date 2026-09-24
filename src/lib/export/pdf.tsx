/**
 * Polished PDF reports. The report is rendered by the browser (so Bengali text
 * is shaped correctly), captured block-by-block with html-to-image, and laid
 * out on A4 pages with jsPDF. Blocks are never split unless taller than a page.
 */
import type { ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { downloadBlob } from './tables'

export interface PdfHeader {
  institution: string
  reportTitle: string
  reportType: string
  subject: string
  batch: string
  dateRange: string
  generatedAt: string
  logoUrl?: string
}

function Header({ h }: { h: PdfHeader }) {
  return (
    <div data-pdf-header style={{ padding: '4px 0 16px', borderBottom: '3px solid #0a7ce8', display: 'flex', gap: 16, alignItems: 'center' }}>
      {h.logoUrl && <img src={h.logoUrl} alt="" style={{ width: 72, height: 72, objectFit: 'contain' }} />}
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: '#f26b21', letterSpacing: 0.3 }}>{h.institution}</div>
        <div style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.25 }}>{h.reportTitle}</div>
        <div style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>
          {h.reportType} · {h.subject}
        </div>
        <div style={{ fontSize: 12, color: '#5b677a', marginTop: 4 }}>
          Batch: {h.batch} &nbsp;|&nbsp; Date range: {h.dateRange} &nbsp;|&nbsp; Generated: {h.generatedAt}
        </div>
      </div>
    </div>
  )
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function generatePdf(opts: { header: PdfHeader; body: ReactNode; filename: string; footer: string }) {
  const [{ jsPDF }, htmlToImage] = await Promise.all([import('jspdf'), import('html-to-image')])

  const host = document.createElement('div')
  host.setAttribute('aria-hidden', 'true')
  host.style.cssText = 'position:fixed;left:-12000px;top:0;z-index:-1;'
  document.body.appendChild(host)
  const root = createRoot(host)
  try {
    root.render(
      <div className="report-page font-sans" style={{ padding: 24 }}>
        <Header h={opts.header} />
        <div style={{ marginTop: 16 }}>{opts.body}</div>
      </div>,
    )
    await wait(700) // let charts measure and images/fonts load
    await document.fonts?.ready

    const page = host.querySelector<HTMLElement>('.report-page')!
    const blocks: HTMLElement[] = [page.querySelector<HTMLElement>('[data-pdf-header]')!]
    const bodyRoot = page.querySelector<HTMLElement>('[data-pdf-root]')
    if (bodyRoot) blocks.push(...(Array.from(bodyRoot.children) as HTMLElement[]))
    else blocks.push(...(Array.from(page.children[1]?.children ?? []) as HTMLElement[]))

    const fontEmbedCSS = await htmlToImage.getFontEmbedCSS(page).catch(() => undefined)
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
    const pageW = 210
    const pageH = 297
    const margin = 12
    const contentW = pageW - margin * 2
    const bottom = pageH - margin - 8
    const gap = 4
    let y = margin

    for (const block of blocks) {
      if (!block.offsetHeight) continue
      const canvas = await htmlToImage.toCanvas(block, {
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        fontEmbedCSS,
        cacheBust: false,
      })
      const mmPerPx = contentW / canvas.width
      const h = canvas.height * mmPerPx
      const available = bottom - margin
      if (h <= available) {
        if (y + h > bottom) {
          pdf.addPage()
          y = margin
        }
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', margin, y, contentW, h, undefined, 'FAST')
        y += h + gap
        continue
      }
      // Taller than a page (e.g. a long comment list): slice across pages.
      let offsetPx = 0
      while (offsetPx < canvas.height) {
        if (bottom - y < 30) {
          pdf.addPage()
          y = margin
        }
        const slicePx = Math.min(canvas.height - offsetPx, Math.floor((bottom - y) / mmPerPx))
        const slice = document.createElement('canvas')
        slice.width = canvas.width
        slice.height = slicePx
        slice.getContext('2d')!.drawImage(canvas, 0, offsetPx, canvas.width, slicePx, 0, 0, canvas.width, slicePx)
        pdf.addImage(slice.toDataURL('image/jpeg', 0.92), 'JPEG', margin, y, contentW, slicePx * mmPerPx, undefined, 'FAST')
        offsetPx += slicePx
        y += slicePx * mmPerPx + gap
      }
    }

    const pages = pdf.getNumberOfPages()
    for (let i = 1; i <= pages; i++) {
      pdf.setPage(i)
      pdf.setFontSize(8)
      pdf.setTextColor(120)
      pdf.text(opts.footer, margin, pageH - 7)
      pdf.text(`Page ${i} of ${pages}`, pageW - margin, pageH - 7, { align: 'right' })
    }
    downloadBlob(pdf.output('blob'), opts.filename)
  } finally {
    root.unmount()
    host.remove()
  }
}
