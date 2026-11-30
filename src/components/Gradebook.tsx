import { useMemo, useState } from 'react'
import type { AppData, GradeType, Semester } from '../lib/types'
import { GRADE_LABELS, averageScore, rankFromAverage, uid } from '../lib/types'
import type { Store } from '../lib/store'
import {
  buildSemesterSummary,
  buildTsv,
  buildXls,
  buildYearSummary,
  downloadFile,
  formatScoreValue,
  isValidScore,
  parsePastedTable,
  parseScore,
  semesterExportTable,
  tableToCsvVi,
  yearExportTable,
} from '../lib/grades'
import type { ExportView, PasteResult } from '../lib/grades'
import { Card, EmptyState } from './ui'

interface Props {
  data: AppData
  store: Store
}

export default function Gradebook({ data, store }: Props) {
  const [classId, setClassId] = useState(data.classes[0]?.id ?? '')
  const [semester, setSemester] = useState<Semester>('HK1')
  const [studentId, setStudentId] = useState('')
  const [type, setType] = useState<GradeType>('tx')
  const [score, setScore] = useState('')
  const [label, setLabel] = useState('')
  const [message, setMessage] = useState('')

  // --- Nhập điểm hàng loạt theo cột ---
  const [bulkType, setBulkType] = useState<GradeType>('tx')
  const [bulkLabel, setBulkLabel] = useState('TX1')
  const [bulkValues, setBulkValues] = useState<Record<string, string>>({})
  const [bulkLoadedLabel, setBulkLoadedLabel] = useState<string | null>(null)
  const [bulkMessage, setBulkMessage] = useState('')
  const [pasteColumn, setPasteColumn] = useState('')

  // --- Dán nguyên bảng điểm ---
  const [pasteText, setPasteText] = useState('')
  const [pasteResult, setPasteResult] = useState<PasteResult | null>(null)
  const [pasteOverrides, setPasteOverrides] = useState<Record<number, GradeType | 'bo-qua'>>({})
  const [pasteMessage, setPasteMessage] = useState('')

  // --- Xuất bảng điểm ---
  const [exportView, setExportView] = useState<ExportView>('HK1')
  const [exportMessage, setExportMessage] = useState('')

  const students = useMemo(
    () => data.students.filter((s) => s.classId === classId).sort((a, b) => a.name.localeCompare(b.name, 'vi')),
    [data.students, classId],
  )
  const grades = useMemo(
    () => data.grades.filter((g) => g.classId === classId && g.semester === semester),
    [data.grades, classId, semester],
  )
  const selectedClass = data.classes.find((c) => c.id === classId)
  const summary = useMemo(
    () => buildSemesterSummary(students, data.grades.filter((g) => g.classId === classId), semester),
    [students, data.grades, classId, semester],
  )
  const yearRows = useMemo(
    () => buildYearSummary(students, data.grades.filter((g) => g.classId === classId)),
    [students, data.grades, classId],
  )

  function changeClass(id: string) {
    setClassId(id)
    setStudentId('')
    setBulkValues({})
    setBulkLoadedLabel(null)
    setPasteResult(null)
    setPasteMessage('')
  }

  function addGrade() {
    const value = Number(score)
    if (!studentId || !classId || Number.isNaN(value) || value < 0 || value > 10) {
      setMessage('Hãy chọn học sinh và nhập điểm từ 0 đến 10.')
      return
    }
    store.addGrade({ id: uid(), studentId, classId, semester, type, score: value, label: label.trim() })
    setScore('')
    setLabel('')
    setMessage('Đã thêm điểm.')
  }

  // --- Nhập hàng loạt ---
  function fillBulkFromColumn() {
    const lines = pasteColumn.split(/\r?\n/).map((l) => l.trim())
    const next: Record<string, string> = {}
    students.forEach((s, i) => {
      next[s.id] = lines[i] ?? ''
    })
    setBulkValues(next)
    setBulkMessage(`Đã điền ${lines.filter((l) => l !== '').length} điểm từ cột đã dán (theo đúng thứ tự học sinh).`)
  }

  function loadBulkColumn() {
    const cleanLabel = bulkLabel.trim()
    if (!cleanLabel) {
      setBulkMessage('Hãy gõ tên cột cần nạp, ví dụ TX1, Kiểm tra 15 phút, GK.')
      return
    }
    const next: Record<string, string> = {}
    let found = 0
    for (const s of students) {
      const g = grades.find(
        (x) => x.studentId === s.id && x.type === bulkType && x.label.trim().toLowerCase() === cleanLabel.toLowerCase(),
      )
      next[s.id] = g ? formatScoreValue(g.score) : ''
      if (g) found++
    }
    setBulkValues(next)
    setBulkLoadedLabel(cleanLabel)
    setBulkMessage(
      found > 0
        ? `Đã nạp cột “${cleanLabel}” (${found}/${students.length} học sinh có điểm). Sửa rồi bấm “Lưu cả lớp”.`
        : `Không tìm thấy cột “${cleanLabel}” cho loại điểm này — bảng đang trống, bạn nhập mới rồi lưu.`,
    )
  }

  function saveBulkColumn() {
    const cleanLabel = bulkLabel.trim()
    if (!classId || !cleanLabel) {
      setBulkMessage('Hãy chọn lớp và gõ tên cột điểm.')
      return
    }
    const entries: { studentId: string; score: number | null }[] = []
    for (const s of students) {
      const raw = (bulkValues[s.id] ?? '').trim()
      if (raw === '') {
        entries.push({ studentId: s.id, score: null })
        continue
      }
      const value = parseScore(raw)
      if (value === null || Number.isNaN(value) || !isValidScore(value)) {
        setBulkMessage(`Điểm của ${s.name} (“${raw}”) không hợp lệ — điểm phải từ 0 đến 10, có thể viết 6,5 hoặc 6.5.`)
        return
      }
      entries.push({ studentId: s.id, score: value })
    }
    const filled = entries.filter((e) => e.score !== null).length
    store.saveGradeColumn(classId, semester, bulkType, cleanLabel, entries)
    setBulkLoadedLabel(cleanLabel)
    setBulkMessage(`Đã lưu cột “${cleanLabel}” cho cả lớp: ${filled} điểm${bulkLoadedLabel ? ' (ô trống đã xóa điểm cũ của cột này)' : ''}.`)
  }

  // --- Dán bảng ---
  function analyzePaste() {
    if (!pasteText.trim()) {
      setPasteMessage('Hãy dán bảng điểm copy từ Excel / Google Sheets vào ô trên.')
      return
    }
    const result = parsePastedTable(pasteText, students)
    setPasteResult(result)
    setPasteOverrides(Object.fromEntries(result.columns.map((c) => [c.index, c.detectedType])))
    setPasteMessage('')
  }

  function applyPaste() {
    if (!pasteResult) return
    const list = pasteResult.cells
      .map((c) => {
        const col = pasteResult.columns.find((x) => x.label === c.label)
        const override = col ? pasteOverrides[col.index] : undefined
        if (override === 'bo-qua') return null
        return {
          studentId: c.studentId,
          classId,
          semester,
          type: (override ?? c.type) as GradeType,
          score: c.score,
          label: c.label,
        }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
    if (list.length === 0) {
      setPasteMessage('Không có điểm nào để nhập — kiểm tra lại bảng đã dán hoặc cột bị đặt “Bỏ qua”.')
      return
    }
    store.upsertGrades(list)
    setPasteMessage(`Đã nhập ${list.length} điểm cho ${new Set(list.map((x) => x.studentId)).size} học sinh.`)
    setPasteResult(null)
    setPasteText('')
  }

  // --- Xuất bảng điểm ---
  function exportTable() {
    if (!selectedClass) return { title: '', headers: [] as string[], rows: [] as string[][] }
    if (exportView === 'CA_NAM') return yearExportTable(yearRows, selectedClass.name)
    const semSummary = buildSemesterSummary(
      students,
      data.grades.filter((g) => g.classId === classId),
      exportView as Semester,
    )
    return semesterExportTable(semSummary, selectedClass.name, exportView as Semester)
  }

  function exportCsv() {
    const { title, headers, rows } = exportTable()
    if (rows.length === 0) {
      setExportMessage('Lớp này chưa có học sinh để xuất bảng điểm.')
      return
    }
    downloadFile(`${title}.csv`, tableToCsvVi(headers, rows), 'text/csv;charset=utf-8')
    setExportMessage(`Đã tải file CSV “${title}.csv” (định dạng Excel tiếng Việt, dấu chấm phẩy, điểm dùng dấu phẩy).`)
  }

  function exportXls() {
    const { title, headers, rows } = exportTable()
    if (rows.length === 0) {
      setExportMessage('Lớp này chưa có học sinh để xuất bảng điểm.')
      return
    }
    downloadFile(`${title}.xls`, buildXls(title, headers, rows), 'application/vnd.ms-excel')
    setExportMessage(`Đã tải file Excel “${title}.xls”.`)
  }

  async function copyForSheets() {
    const { headers, rows } = exportTable()
    if (rows.length === 0) {
      setExportMessage('Lớp này chưa có học sinh để sao chép bảng điểm.')
      return
    }
    const tsv = buildTsv(headers, rows)
    try {
      await navigator.clipboard.writeText(tsv)
      setExportMessage('Đã sao chép bảng điểm — mở Google Sheets rồi dán (Ctrl+V) là xong.')
    } catch {
      const ta = document.createElement('textarea')
      ta.value = tsv
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
      setExportMessage('Đã sao chép bảng điểm — mở Google Sheets rồi dán (Ctrl+V) là xong.')
    }
  }

  const pastePreviewByStudent = useMemo(() => {
    if (!pasteResult) return []
    const byId = new Map<string, { name: string; cells: { label: string; type: GradeType; score: number }[] }>()
    for (const c of pasteResult.cells) {
      const col = pasteResult.columns.find((x) => x.label === c.label)
      const override = col ? pasteOverrides[col.index] : undefined
      if (override === 'bo-qua') continue
      const entry = byId.get(c.studentId) ?? { name: c.studentName, cells: [] }
      entry.cells.push({ label: c.label, type: (override ?? c.type) as GradeType, score: c.score })
      byId.set(c.studentId, entry)
    }
    return [...byId.values()]
  }, [pasteResult, pasteOverrides])

  return (
    <div>
      <Card>
        <h2>Sổ điểm</h2>
        <p className="muted">
          Thường xuyên hệ số 1 · Giữa kỳ hệ số 2 · Cuối kỳ hệ số 3. Điểm trung bình được tính tự động theo trọng số.
        </p>
        <div className="form-row">
          <div>
            <label htmlFor="grade-class">Lớp</label>
            <select id="grade-class" value={classId} onChange={(e) => changeClass(e.target.value)}>
              {data.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — {c.subject}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="grade-semester">Học kỳ</label>
            <select id="grade-semester" value={semester} onChange={(e) => setSemester(e.target.value as Semester)}>
              <option value="HK1">Học kỳ 1</option>
              <option value="HK2">Học kỳ 2</option>
            </select>
          </div>
        </div>
      </Card>

      <Card>
        <h3>Nhập điểm — {selectedClass ? selectedClass.name : ''} · {semester}</h3>
        {students.length === 0 ? (
          <EmptyState text="Lớp này chưa có học sinh. Thêm học sinh ở mục “Lớp học” trước." />
        ) : (
          <>
            <div className="form-row">
              <div>
                <label htmlFor="grade-student">Học sinh</label>
                <select id="grade-student" value={studentId} onChange={(e) => setStudentId(e.target.value)}>
                  <option value="">— Chọn học sinh —</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="grade-type">Loại điểm</label>
                <select id="grade-type" value={type} onChange={(e) => setType(e.target.value as GradeType)}>
                  <option value="tx">{GRADE_LABELS.tx}</option>
                  <option value="gk">{GRADE_LABELS.gk}</option>
                  <option value="ck">{GRADE_LABELS.ck}</option>
                </select>
              </div>
              <div>
                <label htmlFor="grade-score">Điểm (0–10)</label>
                <input id="grade-score" type="number" min={0} max={10} step={0.25} value={score} onChange={(e) => setScore(e.target.value)} placeholder="VD: 8.5" />
              </div>
              <div>
                <label htmlFor="grade-label">Tên bài / ghi chú</label>
                <input id="grade-label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="VD: Kiểm tra 15 phút" />
              </div>
              <div style={{ flex: '0 0 auto' }}>
                <button className="btn btn-primary" type="button" onClick={addGrade}>
                  Thêm điểm
                </button>
              </div>
            </div>
            {message ? <p className="muted">{message}</p> : null}
          </>
        )}
      </Card>

      <Card>
        <h3>Nhập điểm hàng loạt — {selectedClass ? selectedClass.name : ''} · {semester}</h3>
        <p className="muted">
          Nhập cả một cột điểm cho cả lớp rồi lưu một lần. Muốn sửa cột cũ, chọn đúng loại điểm và gõ đúng tên cột
          rồi bấm “Nạp cột để sửa”.
        </p>
        {students.length === 0 ? (
          <EmptyState text="Lớp này chưa có học sinh." />
        ) : (
          <>
            <div className="form-row">
              <div>
                <label htmlFor="bulk-type">Loại điểm</label>
                <select id="bulk-type" value={bulkType} onChange={(e) => setBulkType(e.target.value as GradeType)}>
                  <option value="tx">{GRADE_LABELS.tx}</option>
                  <option value="gk">{GRADE_LABELS.gk}</option>
                  <option value="ck">{GRADE_LABELS.ck}</option>
                </select>
              </div>
              <div>
                <label htmlFor="bulk-label">Tên cột điểm</label>
                <input
                  id="bulk-label"
                  value={bulkLabel}
                  onChange={(e) => setBulkLabel(e.target.value)}
                  placeholder="VD: TX1, Kiểm tra 15 phút, GK"
                />
              </div>
              <div style={{ flex: '0 0 auto' }}>
                <button className="btn" type="button" onClick={loadBulkColumn}>
                  Nạp cột để sửa
                </button>
              </div>
              <div style={{ flex: '0 0 auto' }}>
                <button className="btn btn-primary" type="button" onClick={saveBulkColumn}>
                  Lưu cả lớp
                </button>
              </div>
            </div>
            <div className="form-row">
              <div>
                <label htmlFor="bulk-paste">Dán một cột điểm từ Excel / Sheets (mỗi dòng một điểm, đúng thứ tự học sinh)</label>
                <textarea id="bulk-paste" rows={3} value={pasteColumn} onChange={(e) => setPasteColumn(e.target.value)} placeholder={'8,5\n7\n9'} />
              </div>
              <div style={{ flex: '0 0 auto' }}>
                <button className="btn" type="button" onClick={fillBulkFromColumn}>
                  Điền từ cột đã dán
                </button>
              </div>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>STT</th>
                    <th>Học sinh</th>
                    <th>Mã HS</th>
                    <th>Điểm — {bulkLabel.trim() || '…'}</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((s, i) => (
                    <tr key={s.id}>
                      <td>{i + 1}</td>
                      <td>{s.name}</td>
                      <td>{s.code}</td>
                      <td>
                        <input
                          className="score-input"
                          type="text"
                          inputMode="decimal"
                          value={bulkValues[s.id] ?? ''}
                          onChange={(e) => setBulkValues((prev) => ({ ...prev, [s.id]: e.target.value }))}
                          placeholder="VD: 8,5"
                          aria-label={`Điểm của ${s.name}`}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {bulkMessage ? <p className="muted">{bulkMessage}</p> : null}
          </>
        )}
      </Card>

      <Card>
        <h3>Dán nguyên bảng điểm từ Excel / Google Sheets</h3>
        <p className="muted">
          Copy cả bảng trong Excel / Sheets rồi dán vào đây. App tự khớp học sinh theo họ tên (kể cả gõ không dấu)
          hoặc mã học sinh, tự nhận cột GK / CK qua hàng tiêu đề, hiểu điểm viết dấu phẩy (6,5 → 6.5). Học sinh nào
          không khớp sẽ được báo rõ, điểm trống được bỏ qua.
        </p>
        <label htmlFor="paste-table">Bảng điểm đã copy</label>
        <textarea
          id="paste-table"
          rows={5}
          value={pasteText}
          onChange={(e) => setPasteText(e.target.value)}
          placeholder={'Họ tên\tMã HS\tTX1\tGK\tCK\nNguyễn Văn A\tHS01\t8,5\t7\t9'}
        />
        <div className="row-actions" style={{ marginTop: 8 }}>
          <button className="btn btn-primary" type="button" onClick={analyzePaste}>
            Phân tích bảng
          </button>
        </div>
        {pasteResult ? (
          <div style={{ marginTop: 12 }}>
            <p className="muted">
              Đã đọc {pasteResult.rowCount} dòng · khớp {pasteResult.matchedStudentCount} học sinh ·{' '}
              {pasteResult.cells.length} điểm hợp lệ
              {pasteResult.unmatchedNames.length > 0 ? ` · ${pasteResult.unmatchedNames.length} tên không khớp` : ''}
              {pasteResult.invalid.length > 0 ? ` · ${pasteResult.invalid.length} điểm không hợp lệ` : ''}.
            </p>
            <div className="form-row">
              {pasteResult.columns.map((col) => (
                <div key={col.index}>
                  <label htmlFor={`paste-col-${col.index}`}>Cột “{col.label}” là</label>
                  <select
                    id={`paste-col-${col.index}`}
                    value={pasteOverrides[col.index] ?? col.detectedType}
                    onChange={(e) =>
                      setPasteOverrides((prev) => ({
                        ...prev,
                        [col.index]: e.target.value as GradeType | 'bo-qua',
                      }))
                    }
                  >
                    <option value="tx">Thường xuyên (×1)</option>
                    <option value="gk">Giữa kỳ (×2)</option>
                    <option value="ck">Cuối kỳ (×3)</option>
                    <option value="bo-qua">Bỏ qua cột này</option>
                  </select>
                </div>
              ))}
            </div>
            {pasteResult.unmatchedNames.length > 0 ? (
              <p className="muted" style={{ color: '#991b1b' }}>
                Không khớp với học sinh nào trong lớp: {pasteResult.unmatchedNames.join('; ')}. Kiểm tra lại họ tên /
                mã học sinh rồi dán lại.
              </p>
            ) : null}
            {pasteResult.invalid.length > 0 ? (
              <p className="muted" style={{ color: '#991b1b' }}>
                Điểm không hợp lệ (đã bỏ qua):{' '}
                {pasteResult.invalid.map((x) => `${x.name} — “${x.value}” (cột ${x.column})`).join('; ')}.
              </p>
            ) : null}
            {pastePreviewByStudent.length > 0 ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Học sinh</th>
                      <th>Điểm sẽ nhập</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pastePreviewByStudent.map((row) => (
                      <tr key={row.name}>
                        <td>{row.name}</td>
                        <td>
                          {row.cells.map((c, i) => (
                            <span key={i} style={{ marginRight: 10 }}>
                              {c.label}: <strong>{formatScoreValue(c.score)}</strong> (
                              {c.type === 'tx' ? 'TX' : c.type === 'gk' ? 'GK' : 'CK'})
                            </span>
                          ))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
            <div className="row-actions" style={{ marginTop: 8 }}>
              <button className="btn btn-primary" type="button" onClick={applyPaste}>
                Áp dụng — nhập {pasteResult.cells.length} điểm
              </button>
            </div>
          </div>
        ) : null}
        {pasteMessage ? <p className="muted">{pasteMessage}</p> : null}
      </Card>

      <Card>
        <h3>Bảng điểm — {selectedClass ? selectedClass.name : ''} · {semester}</h3>
        {students.length === 0 ? (
          <EmptyState text="Chưa có học sinh." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Học sinh</th>
                  <th>Thường xuyên</th>
                  <th>Giữa kỳ</th>
                  <th>Cuối kỳ</th>
                  <th>Trung bình</th>
                  <th>Xếp loại</th>
                </tr>
              </thead>
              <tbody>
                {students.map((s) => {
                  const sg = grades.filter((g) => g.studentId === s.id)
                  const avg = averageScore(sg)
                  const cell = (t: GradeType) => (
                    <span>
                      {sg
                        .filter((g) => g.type === t)
                        .map((g) => (
                          <span key={g.id} style={{ marginRight: 6 }}>
                            {g.score}
                            <button
                              className="btn btn-small btn-danger"
                              type="button"
                              title={g.label || 'Xóa điểm này'}
                              onClick={() => {
                                if (window.confirm('Xóa điểm này?')) store.deleteGrade(g.id)
                              }}
                            >
                              ×
                            </button>
                          </span>
                        ))}
                    </span>
                  )
                  return (
                    <tr key={s.id}>
                      <td>{s.name}</td>
                      <td>{cell('tx')}</td>
                      <td>{cell('gk')}</td>
                      <td>{cell('ck')}</td>
                      <td>
                        <strong>{avg === null ? '—' : avg.toFixed(2)}</strong>
                      </td>
                      <td>{rankFromAverage(avg)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card>
        <h3>Xuất bảng điểm</h3>
        <p className="muted">
          Bảng tổng hợp theo lớp với các cột TX động, GK, CK, ĐTB theo hệ số TX×1 / GK×2 / CK×3 và xếp loại.
          ĐTB cả năm = (HK1 + 2×HK2) / 3.
        </p>
        <div className="form-row">
          <div>
            <label htmlFor="export-view">Bảng xuất</label>
            <select id="export-view" value={exportView} onChange={(e) => setExportView(e.target.value as ExportView)}>
              <option value="HK1">Học kỳ 1</option>
              <option value="HK2">Học kỳ 2</option>
              <option value="CA_NAM">Cả năm</option>
            </select>
          </div>
          <div style={{ flex: '0 0 auto' }}>
            <button className="btn" type="button" onClick={exportCsv}>
              Tải file CSV
            </button>
          </div>
          <div style={{ flex: '0 0 auto' }}>
            <button className="btn" type="button" onClick={exportXls}>
              Tải file Excel (.xls)
            </button>
          </div>
          <div style={{ flex: '0 0 auto' }}>
            <button className="btn btn-primary" type="button" onClick={copyForSheets}>
              Sao chép để dán vào Google Sheets
            </button>
          </div>
        </div>
        {exportView === 'CA_NAM' ? (
          <>
            <p className="muted">
              Thống kê cả năm: Giỏi{' '}
              {yearRows.filter((r) => r.rank === 'Giỏi').length} · Khá {yearRows.filter((r) => r.rank === 'Khá').length}{' '}
              · Trung bình {yearRows.filter((r) => r.rank === 'Trung bình').length} · Yếu{' '}
              {yearRows.filter((r) => r.rank === 'Yếu').length} · Chưa đủ điểm{' '}
              {yearRows.filter((r) => r.avgYear === null).length}
            </p>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>STT</th>
                    <th>Học sinh</th>
                    <th>Mã HS</th>
                    <th>ĐTB HK1</th>
                    <th>ĐTB HK2</th>
                    <th>ĐTB cả năm</th>
                    <th>Xếp loại</th>
                  </tr>
                </thead>
                <tbody>
                  {yearRows.map((r, i) => (
                    <tr key={r.student.id}>
                      <td>{i + 1}</td>
                      <td>{r.student.name}</td>
                      <td>{r.student.code}</td>
                      <td>{r.avg1 === null ? '—' : r.avg1.toFixed(2)}</td>
                      <td>{r.avg2 === null ? '—' : r.avg2.toFixed(2)}</td>
                      <td>
                        <strong>{r.avgYear === null ? '—' : r.avgYear.toFixed(2)}</strong>
                      </td>
                      <td>{r.rank}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <>
            <p className="muted">
              Thống kê {exportView}: Giỏi {summary.stats.gioi} · Khá {summary.stats.kha} · Trung bình{' '}
              {summary.stats.trungBinh} · Yếu {summary.stats.yeu} · Chưa có điểm {summary.stats.chuaCoDiem}
              {summary.classAvg !== null ? ` · ĐTB cả lớp ${summary.classAvg.toFixed(2)}` : ''}
            </p>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>STT</th>
                    <th>Học sinh</th>
                    <th>Mã HS</th>
                    {summary.txLabels.map((l) => (
                      <th key={l}>{l}</th>
                    ))}
                    <th>Giữa kỳ</th>
                    <th>Cuối kỳ</th>
                    <th>ĐTB</th>
                    <th>Xếp loại</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.rows.map((r, i) => (
                    <tr key={r.student.id}>
                      <td>{i + 1}</td>
                      <td>{r.student.name}</td>
                      <td>{r.student.code}</td>
                      {summary.txLabels.map((l) => (
                        <td key={l}>{formatScoreValue(r.tx[l]) || '—'}</td>
                      ))}
                      <td>{formatScoreValue(r.gk) || '—'}</td>
                      <td>{formatScoreValue(r.ck) || '—'}</td>
                      <td>
                        <strong>{r.avg === null ? '—' : r.avg.toFixed(2)}</strong>
                      </td>
                      <td>{r.rank}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        {exportMessage ? <p className="muted">{exportMessage}</p> : null}
      </Card>
    </div>
  )
}
