import { useMemo, useState } from 'react'
import type { AppData, GradeType, Semester } from '../lib/types'
import { GRADE_LABELS, averageScore, rankFromAverage, uid } from '../lib/types'
import type { Store } from '../lib/store'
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

  const students = useMemo(
    () => data.students.filter((s) => s.classId === classId).sort((a, b) => a.name.localeCompare(b.name, 'vi')),
    [data.students, classId],
  )
  const grades = useMemo(
    () => data.grades.filter((g) => g.classId === classId && g.semester === semester),
    [data.grades, classId, semester],
  )
  const selectedClass = data.classes.find((c) => c.id === classId)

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
            <select id="grade-class" value={classId} onChange={(e) => { setClassId(e.target.value); setStudentId('') }}>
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
    </div>
  )
}
