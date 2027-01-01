import axios from 'axios'

interface ExportResponse {
  filename: string
  markdown: string
  revisionVersionNo: number | null
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function isTableSeparator(line: string): boolean {
  return /^\|?(\s*:?-+:?\s*\|)+\s*:?-+:?\s*\|?$/.test(line.trim())
}

function splitTableCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim())
}

/**
 * Markdown 원문(제목, 표, 코드블록, 인용문)을 MS Word(.doc)에서 깔끔하게 열리는 HTML 문서로 변환한다.
 */
function markdownToWordHtml(markdown: string, title: string): string {
  const lines = markdown.split(/\r?\n/)
  const htmlLines: string[] = []
  let inCodeBlock = false
  let inTable = false

  const closeTableIfOpen = () => {
    if (inTable) {
      htmlLines.push('</tbody></table>')
      inTable = false
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (line.startsWith('```')) {
      closeTableIfOpen()
      if (!inCodeBlock) {
        inCodeBlock = true
        htmlLines.push(
          '<pre style="background:#f3f4f6;padding:10px;border:1px solid #d1d5db;font-family:Consolas,monospace;font-size:9pt;">'
        )
      } else {
        inCodeBlock = false
        htmlLines.push('</pre>')
      }
      continue
    }
    if (inCodeBlock) {
      htmlLines.push(escapeHtml(line))
      continue
    }

    // Markdown 표 처리
    if (line.trim().startsWith('|') && line.trim().endsWith('|')) {
      if (!inTable && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
        const headers = splitTableCells(line)
        htmlLines.push(
          '<table style="border-collapse:collapse;width:100%;margin:10px 0;font-size:9.5pt;"><thead><tr>' +
            headers
              .map(
                (h) =>
                  `<th style="border:1px solid #cbd5e1;background:#f1f5f9;padding:6px 8px;text-align:left;">${escapeHtml(h)}</th>`
              )
              .join('') +
            '</tr></thead><tbody>'
        )
        inTable = true
        i++ // 구분선 건너뜀
        continue
      }
      if (inTable) {
        const cells = splitTableCells(line)
        htmlLines.push(
          '<tr>' +
            cells
              .map((c) => `<td style="border:1px solid #cbd5e1;padding:6px 8px;">${escapeHtml(c)}</td>`)
              .join('') +
            '</tr>'
        )
        continue
      }
    } else {
      closeTableIfOpen()
    }

    if (line.startsWith('#### ')) {
      htmlLines.push(`<h4>${escapeHtml(line.slice(5))}</h4>`)
    } else if (line.startsWith('### ')) {
      htmlLines.push(`<h3>${escapeHtml(line.slice(4))}</h3>`)
    } else if (line.startsWith('## ')) {
      htmlLines.push(
        `<h2 style="border-bottom:1px solid #cbd5e1;padding-bottom:4px;margin-top:18px;">${escapeHtml(line.slice(3))}</h2>`
      )
    } else if (line.startsWith('# ')) {
      htmlLines.push(`<h1 style="color:#1e3a8a;">${escapeHtml(line.slice(2))}</h1>`)
    } else if (line.startsWith('> ')) {
      htmlLines.push(
        `<blockquote style="border-left:3px solid #3b82f6;padding-left:10px;color:#475569;">${escapeHtml(line.slice(2))}</blockquote>`
      )
    } else if (line.trim() === '') {
      htmlLines.push('<br/>')
    } else {
      htmlLines.push(`<p style="margin:4px 0;line-height:1.6;">${escapeHtml(line)}</p>`)
    }
  }
  closeTableIfOpen()

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="ko">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
  body { font-family: 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif; font-size: 10.5pt; color: #111827; margin: 24px; }
</style>
</head>
<body>
${htmlLines.join('\n')}
</body>
</html>`
}

export async function exportEngagementReport(
  engagementId: number,
  format: 'md' | 'doc',
  revisionId?: number
): Promise<void> {
  const { data } = await axios.get<ExportResponse>(`/api/engagements/${engagementId}/export/markdown`, {
    params: revisionId ? { revisionId } : undefined,
  })

  if (format === 'md') {
    const blob = new Blob([data.markdown], { type: 'text/markdown;charset=utf-8' })
    triggerDownload(blob, data.filename)
  } else {
    const docName = data.filename.replace(/\.md$/, '.doc')
    const html = markdownToWordHtml(data.markdown, docName)
    const blob = new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' })
    triggerDownload(blob, docName)
  }
}
