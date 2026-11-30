import { useMemo, useState } from 'react'
import type { AppData, AttendanceStatus, Student } from '../lib/types'
import { ATTENDANCE_LABELS, todayISO, uid } from '../lib/types'
import type { Store } from '../lib/store'
import { Badge, Card, EmptyState } from './ui'

interface Props {
  data: AppData
  store: Store
}

const STATUS_ORDER: AttendanceStatus[] = ['co-mat', 'vang-co-phep', 'vang-khong-phep', 'di-muon']

export default function Classes({ data, store }: Props) {
  const [selectedClassId, setSelectedClassId] = useState(data.classes[0]?.id ?? '')
  const [newClassName, setNewClassName] = useState('')
  const [newClassSubject, setNewClassSubject] = useState('TIN')
  const [newStudentName, setNewStudentName] = useState('')
  const [newStudentCode, setNewStudentCode] = useState('')
  const [bulkText, setBulkText] = useState('')
  const [attendanceDate, setAttendanceDate] = useState(todayISO())
  const [draft, setDraft] = useState<Record<string, AttendanceStatus>>({})
  const [message, setMessage] = useState('')

  const selectedClass = data.classes.find((c) => c.id === selectedClassId)
  const students = useMemo(
    () => data.students.filter((s) => s.classId === selectedClassId).sort((a, b) => a.name.localeCompare(b.name, 'vi')),
    [data.students, selectedClassId],
  )
  const savedAttendance = useMemo(
    () => data.attendance.filter((a) => a.classId === selectedClassId && a.date === attendanceDate),
    [data.attendance, selectedClassId, attendanceDate],
  )
  const statusOf = (studentId: string): AttendanceStatus =>
    draft[studentId] ?? savedAttendance.find((a) => a.studentId === studentId)?.status ?? 'co-mat'

  const summary = useMemo(() => {
    const counts: Record<AttendanceStatus, number> = {
      'co-mat': 0,
      'vang-co-phep': 0,
      'vang-khong-phep': 0,
      'di-muon': 0,
    }
    for (const s of students) counts[statusOf(s.id)] += 1
    return counts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [students, draft, savedAttendance])

  function addClass() {
    const name = newClassName.trim()
    if (!name) return
    store.addClass({ id: uid(), name, subject: newClassSubject.trim() || 'TIN', schoolYear: '', note: '' })
    setSelectedClassId(`lop-${name.toLowerCase()}`)
    setNewClassName('')
    setMessage(`Đã tạo lớp ${name}.`)
  }

  function addStudent() {
    const name = newStudentName.trim()
    if (!name || !selectedClassId) return
    store.addStudents([
      { id: uid(), classId: selectedClassId, name, code: newStudentCode.trim(), gender: '', note: '' },
    ])
    setNewStudentName('')
    setNewStudentCode('')
  }

  function addBulkStudents() {
    const names = bulkText
      .split('\n')
      .map((line) => line.replace(/^\s*\d+[.)]\s*/, '').trim())
      .filter(Boolean)
    if (names.length === 0 || !selectedClassId) return
    store.addStudents(
      names.map((name) => ({ id: uid(), classId: selectedClassId, name, code: '', gender: '', note: '' })),
    )
    setBulkText('')
    setMessage(`Đã thêm ${names.length} học sinh.`)
  }

  function saveAttendance() {
    if (!selectedClassId) return
    store.saveAttendance(
      selectedClassId,
      attendanceDate,
      students.map((s) => ({
        id: uid(),
        classId: selectedClassId,
        date: attendanceDate,
        studentId: s.id,
        status: statusOf(s.id),
      })),
    )
    setDraft({})
    setMessage(`Đã lưu điểm danh ngày ${attendanceDate}.`)
  }

  return (
    <div>
      <Card>
        <h2>Lớp học</h2>
        <div className="form-row">
          <div>
            <label htmlFor="class-name">Tên lớp mới</label>
            <input id="class-name" value={newClassName} onChange={(e) => setNewClassName(e.target.value)} placeholder="VD: 11A1" />
          </div>
          <div>
            <label htmlFor="class-subject">Môn</label>
            <input id="class-subject" value={newClassSubject} onChange={(e) => setNewClassSubject(e.target.value)} />
          </div>
          <div style={{ flex: '0 0 auto' }}>
            <button className="btn btn-primary" type="button" onClick={addClass}>
              Tạo lớp
            </button>
          </div>
        </div>
        {message ? <p className="muted">{message}</p> : null}
        <div className="form-row">
          <div>
            <label htmlFor="class-select">Chọn lớp</label>
            <select id="class-select" value={selectedClassId} onChange={(e) => setSelectedClassId(e.target.value)}>
              {data.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — {c.subject} ({data.students.filter((s) => s.classId === c.id).length} học sinh)
                </option>
              ))}
            </select>
          </div>
          {selectedClass ? (
            <div style={{ flex: '0 0 auto' }}>
              <button
                className="btn btn-danger"
                type="button"
                onClick={() => {
                  if (window.confirm(`Xóa lớp ${selectedClass.name} cùng học sinh, thời khóa biểu, điểm và điểm danh của lớp?`)) {
                    store.deleteClass(selectedClass.id)
                    setSelectedClassId(data.classes.find((c) => c.id !== selectedClass.id)?.id ?? '')
                  }
                }}
              >
                Xóa lớp này
              </button>
            </div>
          ) : null}
        </div>
      </Card>

      {selectedClass ? (
        <>
          <Card>
            <h3>
              Học sinh lớp {selectedClass.name} ({students.length} em)
            </h3>
            <div className="form-row">
              <div>
                <label htmlFor="student-name">Thêm từng em</label>
                <input id="student-name" value={newStudentName} onChange={(e) => setNewStudentName(e.target.value)} placeholder="Họ và tên" />
              </div>
              <div>
                <label htmlFor="student-code">Mã học sinh (không bắt buộc)</label>
                <input id="student-code" value={newStudentCode} onChange={(e) => setNewStudentCode(e.target.value)} />
              </div>
              <div style={{ flex: '0 0 auto' }}>
                <button className="btn btn-primary" type="button" onClick={addStudent}>
                  Thêm học sinh
                </button>
              </div>
            </div>
            <div>
              <label htmlFor="bulk-students">Hoặc dán cả danh sách (mỗi em một dòng)</label>
              <textarea
                id="bulk-students"
                rows={4}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={'Nguyễn Văn A\nTrần Thị B\nLê Văn C'}
              />
              <div style={{ marginTop: 8 }}>
                <button className="btn" type="button" onClick={addBulkStudents}>
                  Thêm cả danh sách
                </button>
              </div>
            </div>
            {students.length === 0 ? (
              <EmptyState text="Lớp này chưa có học sinh. Thêm học sinh ở trên." />
            ) : (
              <ul className="list">
                {students.map((s: Student) => (
                  <li key={s.id}>
                    <span>
                      {s.name}
                      {s.code ? <span className="muted"> · {s.code}</span> : null}
                    </span>
                    <button
                      className="btn btn-small btn-danger"
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Xóa học sinh ${s.name}?`)) store.deleteStudent(s.id)
                      }}
                    >
                      Xóa
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <h3>Điểm danh — {selectedClass.name}</h3>
            <div className="form-row">
              <div>
                <label htmlFor="att-date">Ngày điểm danh</label>
                <input
                  id="att-date"
                  type="date"
                  value={attendanceDate}
                  onChange={(e) => {
                    setAttendanceDate(e.target.value)
                    setDraft({})
                  }}
                />
              </div>
              <div>
                <span className="muted">
                  Có mặt: {summary['co-mat']} · Vắng có phép: {summary['vang-co-phep']} · Vắng không phép:{' '}
                  {summary['vang-khong-phep']} · Đi muộn: {summary['di-muon']}
                </span>
              </div>
            </div>
            {students.length === 0 ? (
              <EmptyState text="Thêm học sinh trước khi điểm danh." />
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Học sinh</th>
                      <th>Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {students.map((s) => (
                      <tr key={s.id}>
                        <td>{s.name}</td>
                        <td>
                          <select
                            value={statusOf(s.id)}
                            onChange={(e) =>
                              setDraft((prev) => ({ ...prev, [s.id]: e.target.value as AttendanceStatus }))
                            }
                          >
                            {STATUS_ORDER.map((st) => (
                              <option key={st} value={st}>
                                {ATTENDANCE_LABELS[st]}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div style={{ marginTop: 12 }}>
              <button className="btn btn-primary" type="button" onClick={saveAttendance} disabled={students.length === 0}>
                Lưu điểm danh
              </button>
            </div>
          </Card>
        </>
      ) : (
        <EmptyState text="Chưa có lớp nào. Hãy tạo lớp đầu tiên." />
      )}
      <p>
        <Badge tone="blue">Ghi chú</Badge>{' '}
        <span className="muted">Điểm danh được lưu theo từng ngày, lưu lại sẽ thay thế bảng điểm danh cũ của ngày đó.</span>
      </p>
    </div>
  )
}
