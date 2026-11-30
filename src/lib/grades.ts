import type { Grade, GradeType, Semester, Student } from './types'
import { averageScore, rankFromAverage } from './types'

export type ExportView = Semester | 'CA_NAM'

/** Bỏ dấu tiếng Việt, chữ thường, gộp khoảng trắng — để khớp họ tên dù gõ không dấu. */
export function normalizeName(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

/**
 * Đọc một điểm: chấp nhận "6,5" (dấu phẩy thập phân kiểu Việt Nam) và "6.5".
 * Trả về null với ô trống; trả về NaN với giá trị không phải điểm hợp lệ.
 */
export function parseScore(raw: string): number | null {
  const t = raw.trim().replace(/\s+/g, '')
  if (t === '' || t === '-') return null
  const n = Number(t.replace(',', '.'))
  if (Number.isNaN(n)) return NaN
  return n
}

export function isValidScore(n: number): boolean {
  return Number.isFinite(n) && n >= 0 && n <= 10
}

/** Hiển thị điểm gọn: 8.5 thay vì 8.50, rỗng khi chưa có điểm. */
export function formatScoreValue(n: number | null | undefined): string {
  if (n === null || n === undefined) return ''
  return String(Number(n.toFixed(2)))
}

/** Điểm theo định dạng Việt Nam cho file CSV: dấu phẩy thập phân. */
export function formatScoreVi(n: number | null | undefined): string {
  const s = formatScoreValue(n)
  return s.replace('.', ',')
}

/** Sắp xếp tự nhiên cho tên cột TX1, TX2, TX10… */
export function naturalLabelSort(a: string, b: string): number {
  const split = (s: string) => s.split(/(\d+)/).map((p) => (/^\d+$/.test(p) ? Number(p) : p))
  const pa = split(a)
  const pb = split(b)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i]
    const y = pb[i]
    if (x === undefined) return -1
    if (y === undefined) return 1
    if (typeof x === 'number' && typeof y === 'number') {
      if (x !== y) return x - y
    } else if (String(x) !== String(y)) {
      return String(x).localeCompare(String(y), 'vi')
    }
  }
  return 0
}

// ---------------------------------------------------------------------------
// Dán nguyên bảng điểm copy từ Excel / Google Sheets
// ---------------------------------------------------------------------------

export interface PasteColumn {
  index: number
  header: string
  label: string
  detectedType: GradeType
}

export interface PasteCell {
  studentId: string
  studentName: string
  type: GradeType
  label: string
  score: number
}

export interface PasteResult {
  hasHeader: boolean
  columns: PasteColumn[]
  cells: PasteCell[]
  unmatchedNames: string[]
  invalid: { name: string; value: string; column: string }[]
  rowCount: number
  matchedStudentCount: number
}

function detectTypeFromHeader(header: string): GradeType | null {
  const h = normalizeName(header)
  if (/(^|\s)gk(\s|$)/.test(h) || h.includes('giua ky') || h.includes('giua ki')) return 'gk'
  if (/(^|\s)ck(\s|$)/.test(h) || h.includes('cuoi ky') || h.includes('cuoi ki')) return 'ck'
  if (
    /(^|\s)tx(\s|$)/.test(h) ||
    h.includes('thuong xuyen') ||
    h.includes('15 phut') ||
    h.includes('mieng')
  )
    return 'tx'
  return null
}

function splitRow(line: string): string[] {
  if (line.includes('\t')) return line.split('\t').map((c) => c.trim())
  if (line.includes(';')) return line.split(';').map((c) => c.trim())
  return line.split(',').map((c) => c.trim())
}

export function parsePastedTable(text: string, students: Student[]): PasteResult {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
  const empty: PasteResult = {
    hasHeader: false,
    columns: [],
    cells: [],
    unmatchedNames: [],
    invalid: [],
    rowCount: 0,
    matchedStudentCount: 0,
  }
  if (lines.length === 0) return empty

  const firstCells = splitRow(lines[0])
  const firstNorm = firstCells.map((c) => normalizeName(c))
  const hasHeader =
    firstNorm.some((c) => c.includes('ho ten') || c === 'ten' || c.includes('ma') || c.includes('stt')) ||
    firstCells.some((c) => detectTypeFromHeader(c) !== null) ||
    firstCells.every((c) => c !== '' && parseScore(c) !== null && Number.isNaN(parseScore(c) as number))

  const headerCells = hasHeader ? firstCells : []
  const dataLines = hasHeader ? lines.slice(1) : lines
  const colCount = Math.max(...lines.map((l) => splitRow(l).length))

  // Xác định cột họ tên / mã học sinh.
  let nameIdx = 0
  let codeIdx = -1
  if (hasHeader) {
    headerCells.forEach((h, i) => {
      const hn = normalizeName(h)
      if (hn.includes('ho ten') || hn === 'ten') nameIdx = i
      if (hn.includes('ma')) codeIdx = i
    })
  } else if (colCount >= 3) {
    // Không tiêu đề: cột 2 là mã khi nó không phải điểm (VD: HS01, 001).
    const second = splitRow(dataLines[0] ?? '')[1] ?? ''
    const asScore = parseScore(second)
    if (asScore === null || Number.isNaN(asScore as number)) codeIdx = 1
  }

  const scoreIndexes: number[] = []
  for (let i = 0; i < colCount; i++) {
    if (i !== nameIdx && i !== codeIdx) scoreIndexes.push(i)
  }

  const columns: PasteColumn[] = scoreIndexes.map((index, pos) => {
    const header = headerCells[index] ?? ''
    const detected = detectTypeFromHeader(header)
    let detectedType: GradeType
    if (detected) detectedType = detected
    else if (!hasHeader) detectedType = pos === 0 ? 'tx' : pos === 1 ? 'gk' : pos === 2 ? 'ck' : 'tx'
    else detectedType = 'tx'
    const label =
      header !== ''
        ? header
        : detectedType === 'tx'
          ? `TX${pos + 1}`
          : detectedType.toUpperCase()
    return { index, header, label, detectedType }
  })

  const byCode = new Map(students.map((s) => [normalizeName(s.code), s]))
  const byName = new Map(students.map((s) => [normalizeName(s.name), s]))

  const cells: PasteCell[] = []
  const unmatchedNames: string[] = []
  const invalid: PasteResult['invalid'] = []
  const matchedIds = new Set<string>()

  for (const line of dataLines) {
    const row = splitRow(line)
    const rawName = (row[nameIdx] ?? '').trim()
    const rawCode = codeIdx >= 0 ? (row[codeIdx] ?? '').trim() : ''
    if (!rawName && !rawCode) continue
    let student: Student | undefined
    if (rawCode) student = byCode.get(normalizeName(rawCode))
    if (!student && rawName) student = byName.get(normalizeName(rawName))
    if (!student) {
      unmatchedNames.push(rawName || rawCode)
      continue
    }
    matchedIds.add(student.id)
    for (const col of columns) {
      const raw = (row[col.index] ?? '').trim()
      if (raw === '') continue
      const value = parseScore(raw)
      if (value === null || Number.isNaN(value) || !isValidScore(value)) {
        invalid.push({ name: student.name, value: raw, column: col.label })
        continue
      }
      cells.push({
        studentId: student.id,
        studentName: student.name,
        type: col.detectedType,
        label: col.label,
        score: value,
      })
    }
  }

  return {
    hasHeader,
    columns,
    cells,
    unmatchedNames,
    invalid,
    rowCount: dataLines.length,
    matchedStudentCount: matchedIds.size,
  }
}

// ---------------------------------------------------------------------------
// Bảng tổng hợp để xuất
// ---------------------------------------------------------------------------

export interface SemesterSummaryRow {
  student: Student
  tx: Record<string, number | null>
  gk: number | null
  ck: number | null
  avg: number | null
  rank: string
}

export interface SemesterSummary {
  txLabels: string[]
  rows: SemesterSummaryRow[]
  stats: { gioi: number; kha: number; trungBinh: number; yeu: number; chuaCoDiem: number }
  classAvg: number | null
}

export function buildSemesterSummary(
  students: Student[],
  grades: Grade[],
  semester: Semester,
): SemesterSummary {
  const txLabels = [...new Set(grades.filter((g) => g.type === 'tx').map((g) => g.label.trim()))].sort(
    naturalLabelSort,
  )
  const rows: SemesterSummaryRow[] = students.map((student) => {
    const sg = grades.filter((g) => g.studentId === student.id && g.semester === semester)
    const tx: Record<string, number | null> = {}
    for (const label of txLabels) {
      const vals = sg.filter((g) => g.type === 'tx' && g.label.trim() === label).map((g) => g.score)
      tx[label] = vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : null
    }
    const avgOf = (type: GradeType): number | null => {
      const vals = sg.filter((g) => g.type === type).map((g) => g.score)
      return vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : null
    }
    const avg = averageScore(sg)
    return { student, tx, gk: avgOf('gk'), ck: avgOf('ck'), avg, rank: rankFromAverage(avg) }
  })
  const stats = { gioi: 0, kha: 0, trungBinh: 0, yeu: 0, chuaCoDiem: 0 }
  const avgs: number[] = []
  for (const r of rows) {
    if (r.avg === null) stats.chuaCoDiem++
    else {
      avgs.push(r.avg)
      if (r.rank === 'Giỏi') stats.gioi++
      else if (r.rank === 'Khá') stats.kha++
      else if (r.rank === 'Trung bình') stats.trungBinh++
      else stats.yeu++
    }
  }
  return {
    txLabels,
    rows,
    stats,
    classAvg: avgs.length > 0 ? avgs.reduce((a, b) => a + b, 0) / avgs.length : null,
  }
}

export interface YearRow {
  student: Student
  avg1: number | null
  avg2: number | null
  avgYear: number | null
  rank: string
}

export function buildYearSummary(students: Student[], grades: Grade[]): YearRow[] {
  return students.map((student) => {
    const avg1 = averageScore(grades.filter((g) => g.studentId === student.id && g.semester === 'HK1'))
    const avg2 = averageScore(grades.filter((g) => g.studentId === student.id && g.semester === 'HK2'))
    const avgYear = avg1 !== null && avg2 !== null ? (avg1 + 2 * avg2) / 3 : null
    return { student, avg1, avg2, avgYear, rank: rankFromAverage(avgYear) }
  })
}

// ---------------------------------------------------------------------------
// Xuất file
// ---------------------------------------------------------------------------

export function downloadFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function csvEscape(field: string): string {
  if (/[;"\n\r]/.test(field)) return `"${field.replace(/"/g, '""')}"`
  return field
}

/** CSV cho Excel tiếng Việt: BOM UTF-8, phân cách bằng dấu chấm phẩy, điểm dùng dấu phẩy. */
export function buildCsv(headers: string[], rows: string[][]): string {
  const lines = [headers, ...rows].map((r) => r.map(csvEscape).join(';'))
  return `\uFEFF${lines.join('\r\n')}`
}

/** Bảng TSV để sao chép rồi dán thẳng vào Google Sheets (tab phân cách, điểm dấu chấm). */
export function buildTsv(headers: string[], rows: string[][]): string {
  return [headers, ...rows].map((r) => r.join('\t')).join('\n')
}

/** File .xls dạng bảng HTML — Excel mở được ngay, giữ được tiếng Việt và định dạng điểm. */
export function buildXls(title: string, headers: string[], rows: string[][]): string {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const head = headers.map((h) => `<th>${esc(h)}</th>`).join('')
  const body = rows
    .map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`)
    .join('')
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="UTF-8"><title>${esc(title)}</title></head><body><h2>${esc(title)}</h2><table border="1"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></body></html>`
}

export function semesterExportTable(
  summary: SemesterSummary,
  className: string,
  semester: Semester,
): { title: string; headers: string[]; rows: string[][] } {
  const headers = ['STT', 'Họ tên', 'Mã HS', ...summary.txLabels, 'Giữa kỳ', 'Cuối kỳ', 'ĐTB', 'Xếp loại']
  const rows = summary.rows.map((r, i) => [
    String(i + 1),
    r.student.name,
    r.student.code,
    ...summary.txLabels.map((l) => formatScoreValue(r.tx[l])),
    formatScoreValue(r.gk),
    formatScoreValue(r.ck),
    r.avg === null ? '' : r.avg.toFixed(2),
    r.rank === '—' ? '' : r.rank,
  ])
  return {
    title: `Bảng điểm ${className} — ${semester}`,
    headers,
    rows,
  }
}

export function yearExportTable(rows: YearRow[], className: string): { title: string; headers: string[]; rows: string[][] } {
  const headers = ['STT', 'Họ tên', 'Mã HS', 'ĐTB HK1', 'ĐTB HK2', 'ĐTB cả năm', 'Xếp loại']
  const tableRows = rows.map((r, i) => [
    String(i + 1),
    r.student.name,
    r.student.code,
    r.avg1 === null ? '' : r.avg1.toFixed(2),
    r.avg2 === null ? '' : r.avg2.toFixed(2),
    r.avgYear === null ? '' : r.avgYear.toFixed(2),
    r.rank === '—' ? '' : r.rank,
  ])
  return { title: `Bảng điểm cả năm ${className}`, headers, rows: tableRows }
}

/** Chuyển bảng xuất sang dạng CSV tiếng Việt (điểm dùng dấu phẩy thập phân). */
export function tableToCsvVi(headers: string[], rows: string[][]): string {
  const toVi = (rowsIn: string[][]) =>
    rowsIn.map((r) =>
      r.map((c) => (/^\d+\.\d+$/.test(c) ? c.replace('.', ',') : c)),
    )
  return buildCsv(headers, toVi(rows))
}
