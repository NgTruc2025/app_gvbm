import { useMemo, useState } from 'react'
import type { AppData, ExamStatus, GradeType, HomeworkSubmissionStatus, Semester } from '../lib/types'
import { EXAM_LABELS, GRADE_LABELS, HOMEWORK_SUBMISSION_LABELS, todayISO, uid } from '../lib/types'
import type { Store } from '../lib/store'
import { Badge, Card, EmptyState } from './ui'

interface Props {
  data: AppData
  store: Store
}

const EXAM_TONE: Record<ExamStatus, 'blue' | 'amber' | 'green'> = {
  'sap-dien-ra': 'blue',
  'da-kiem-tra': 'amber',
  'da-cham': 'green',
}

interface SubDraft {
  status: HomeworkSubmissionStatus
  score: string
  submittedDate: string
  note: string
}

const EMPTY_DRAFT: SubDraft = { status: 'chua-nop', score: '', submittedDate: '', note: '' }

export default function Exams({ data, store }: Props) {
  const [classId, setClassId] = useState(data.classes[0]?.id ?? '')

  // --- Form bài kiểm tra ---
  const [examTitle, setExamTitle] = useState('')
  const [examSemester, setExamSemester] = useState<Semester>('HK1')
  const [examType, setExamType] = useState<GradeType>('tx')
  const [examDate, setExamDate] = useState('')
  const [examDuration, setExamDuration] = useState('')
  const [examScale, setExamScale] = useState('10')

  // --- Form bài tập ---
  const [hwTitle, setHwTitle] = useState('')
  const [hwContent, setHwContent] = useState('')
  const [hwLessonPlanId, setHwLessonPlanId] = useState('')
  const [hwDueDate, setHwDueDate] = useState('')

  // --- Theo dõi nộp bài ---
  const [openHwId, setOpenHwId] = useState('')
  const [drafts, setDrafts] = useState<Record<string, SubDraft>>({})

  const classById = useMemo(() => new Map(data.classes.map((c) => [c.id, c])), [data.classes])
  const students = useMemo(
    () => data.students.filter((s) => s.classId === classId),
    [data.students, classId],
  )
  const exams = useMemo(
    () =>
      data.exams
        .filter((e) => e.classId === classId)
        .sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    [data.exams, classId],
  )
  const homeworkList = useMemo(
    () =>
      data.homework
        .filter((h) => h.classId === classId)
        .sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || '')),
    [data.homework, classId],
  )
  const plansForClass = useMemo(
    () => data.lessonPlans.filter((p) => p.classId === classId),
    [data.lessonPlans, classId],
  )
  const planById = useMemo(() => new Map(data.lessonPlans.map((p) => [p.id, p])), [data.lessonPlans])
  const today = todayISO()

  function addExam() {
    if (!examTitle.trim() || !classId) return
    const duration = Number(examDuration)
    const scale = Number(examScale)
    store.addExam({
      id: uid(),
      classId,
      title: examTitle.trim(),
      semester: examSemester,
      type: examType,
      date: examDate,
      durationMinutes: Number.isFinite(duration) && duration > 0 ? duration : 0,
      scale: Number.isFinite(scale) && scale > 0 ? scale : 10,
      status: 'sap-dien-ra',
    })
    setExamTitle('')
    setExamDate('')
    setExamDuration('')
    setExamScale('10')
  }

  function addHomework() {
    if (!hwTitle.trim() || !classId) return
    store.addHomework({
      id: uid(),
      classId,
      title: hwTitle.trim(),
      content: hwContent.trim(),
      lessonPlanId: hwLessonPlanId,
      dueDate: hwDueDate,
    })
    setHwTitle('')
    setHwContent('')
    setHwLessonPlanId('')
    setHwDueDate('')
  }

  function openTracking(hwId: string) {
    if (openHwId === hwId) {
      setOpenHwId('')
      return
    }
    const next: Record<string, SubDraft> = {}
    for (const s of students) {
      const sub = data.homeworkSubmissions.find(
        (x) => x.homeworkId === hwId && x.studentId === s.id,
      )
      next[s.id] = sub
        ? {
            status: sub.status,
            score: sub.score === null ? '' : String(sub.score),
            submittedDate: sub.submittedDate,
            note: sub.note,
          }
        : { ...EMPTY_DRAFT }
    }
    setDrafts(next)
    setOpenHwId(hwId)
  }

  function saveTracking(hwId: string) {
    const rows = students.map((s) => {
      const d = drafts[s.id] ?? EMPTY_DRAFT
      const score = d.score.trim() === '' ? null : Number(d.score)
      const existing = data.homeworkSubmissions.find(
        (x) => x.homeworkId === hwId && x.studentId === s.id,
      )
      return {
        id: existing?.id ?? uid(),
        homeworkId: hwId,
        studentId: s.id,
        status: d.status,
        score: score !== null && Number.isFinite(score) ? score : null,
        submittedDate: d.submittedDate,
        note: d.note.trim(),
      }
    })
    store.saveHomeworkSubmissions(hwId, rows)
  }

  /** Nối bài kiểm tra với cột điểm cùng tên trong Sổ điểm (cùng lớp + học kỳ + loại). */
  function columnStats(examTitleValue: string, semester: Semester, type: GradeType) {
    const col = data.grades.filter(
      (g) =>
        g.classId === classId &&
        g.semester === semester &&
        g.type === type &&
        g.label.trim().toLowerCase() === examTitleValue.trim().toLowerCase(),
    )
    const studentIds = new Set(col.map((g) => g.studentId))
    const avg =
      col.length > 0 ? col.reduce((a, g) => a + g.score, 0) / col.length : null
    return { count: studentIds.size, avg }
  }

  return (
    <div>
      <Card>
        <h2>Kiểm tra & Bài tập</h2>
        <p className="muted">Chọn lớp để tạo bài kiểm tra và giao bài tập cho lớp đó.</p>
        <div className="form-row">
          <div>
            <label htmlFor="exam-class">Lớp</label>
            <select id="exam-class" value={classId} onChange={(e) => { setClassId(e.target.value); setOpenHwId('') }}>
              {data.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — {c.subject}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Card>

      <Card>
        <h3>Tạo bài kiểm tra</h3>
        <p className="muted">
          Đặt tên bài kiểm tra trùng với tên cột điểm trong Sổ điểm (VD: TX1, GK, CK) để app tự nối
          số điểm đã nhập và điểm trung bình của cột.
        </p>
        <div className="form-row">
          <div>
            <label htmlFor="exam-title">Tên bài kiểm tra</label>
            <input id="exam-title" value={examTitle} onChange={(e) => setExamTitle(e.target.value)} placeholder="VD: TX1, Kiểm tra 15 phút, GK" />
          </div>
          <div>
            <label htmlFor="exam-semester">Học kỳ</label>
            <select id="exam-semester" value={examSemester} onChange={(e) => setExamSemester(e.target.value as Semester)}>
              <option value="HK1">Học kỳ 1</option>
              <option value="HK2">Học kỳ 2</option>
            </select>
          </div>
          <div>
            <label htmlFor="exam-type">Loại điểm</label>
            <select id="exam-type" value={examType} onChange={(e) => setExamType(e.target.value as GradeType)}>
              {(Object.keys(GRADE_LABELS) as GradeType[]).map((t) => (
                <option key={t} value={t}>
                  {GRADE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="form-row">
          <div>
            <label htmlFor="exam-date">Ngày kiểm tra</label>
            <input id="exam-date" type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} />
          </div>
          <div>
            <label htmlFor="exam-duration">Thời lượng (phút)</label>
            <input id="exam-duration" type="number" min={0} value={examDuration} onChange={(e) => setExamDuration(e.target.value)} placeholder="VD: 15, 45" />
          </div>
          <div>
            <label htmlFor="exam-scale">Thang điểm</label>
            <input id="exam-scale" type="number" min={1} value={examScale} onChange={(e) => setExamScale(e.target.value)} />
          </div>
        </div>
        <button className="btn btn-primary" type="button" onClick={addExam}>
          Thêm bài kiểm tra
        </button>
      </Card>

      <Card>
        <h3>Danh sách bài kiểm tra — {classById.get(classId)?.name ?? ''}</h3>
        {exams.length === 0 ? (
          <EmptyState text="Chưa có bài kiểm tra nào cho lớp này. Tạo bài kiểm tra ở trên." />
        ) : (
          <ul className="list">
            {exams.map((e) => {
              const col = columnStats(e.title, e.semester, e.type)
              const overdue = e.status === 'sap-dien-ra' && e.date && e.date < today
              return (
                <li key={e.id}>
                  <div>
                    <strong>{e.title}</strong>{' '}
                    <span className="muted">
                      {e.semester} · {GRADE_LABELS[e.type]} · Thang {e.scale}
                      {e.durationMinutes ? ` · ${e.durationMinutes} phút` : ''}
                      {e.date ? ` · Ngày ${e.date}` : ''}
                    </span>
                    <div className="muted">
                      {col.count > 0
                        ? `Đã nhập ${col.count} điểm · TB cột ${col.avg !== null ? col.avg.toFixed(2) : '—'}`
                        : `Chưa nhập điểm — nhập ở Sổ điểm với tên cột “${e.title}”.`}
                    </div>
                  </div>
                  <span className="row-actions">
                    {overdue ? <Badge tone="red">Quá ngày kiểm tra</Badge> : null}
                    <select
                      value={e.status}
                      onChange={(ev) => store.updateExam({ ...e, status: ev.target.value as ExamStatus })}
                      aria-label="Trạng thái bài kiểm tra"
                    >
                      {(Object.keys(EXAM_LABELS) as ExamStatus[]).map((s) => (
                        <option key={s} value={s}>
                          {EXAM_LABELS[s]}
                        </option>
                      ))}
                    </select>
                    <Badge tone={EXAM_TONE[e.status]}>{EXAM_LABELS[e.status]}</Badge>
                    <button
                      className="btn btn-small btn-danger"
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Xóa bài kiểm tra “${e.title}”? Điểm đã nhập trong Sổ điểm vẫn giữ nguyên.`)) store.deleteExam(e.id)
                      }}
                    >
                      Xóa
                    </button>
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </Card>

      <Card>
        <h3>Giao bài tập về nhà</h3>
        <div className="form-row">
          <div>
            <label htmlFor="hw-title">Tên bài tập</label>
            <input id="hw-title" value={hwTitle} onChange={(e) => setHwTitle(e.target.value)} placeholder="VD: Bài tập chương 3 — Làm bài 1, 2, 3" />
          </div>
          <div>
            <label htmlFor="hw-due">Hạn nộp</label>
            <input id="hw-due" type="date" value={hwDueDate} onChange={(e) => setHwDueDate(e.target.value)} />
          </div>
          <div>
            <label htmlFor="hw-plan">Gắn với bài trong Giáo án</label>
            <select id="hw-plan" value={hwLessonPlanId} onChange={(e) => setHwLessonPlanId(e.target.value)}>
              <option value="">— Không gắn —</option>
              {plansForClass.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="hw-content">Nội dung bài tập</label>
          <textarea id="hw-content" rows={3} value={hwContent} onChange={(e) => setHwContent(e.target.value)} placeholder="Yêu cầu cụ thể, trang sách, hình thức nộp…" />
        </div>
        <div style={{ marginTop: 12 }}>
          <button className="btn btn-primary" type="button" onClick={addHomework}>
            Giao bài tập
          </button>
        </div>
      </Card>

      <Card>
        <h3>Bài tập đã giao — {classById.get(classId)?.name ?? ''}</h3>
        {homeworkList.length === 0 ? (
          <EmptyState text="Chưa giao bài tập nào cho lớp này." />
        ) : (
          <ul className="list">
            {homeworkList.map((h) => {
              const subs = data.homeworkSubmissions.filter((s) => s.homeworkId === h.id)
              const done = subs.filter((s) => s.status === 'da-nop' || s.status === 'nop-muon').length
              const total = students.length
              const pct = total > 0 ? Math.round((done / total) * 100) : 0
              const overdue = h.dueDate && h.dueDate < today && done < total
              const plan = h.lessonPlanId ? planById.get(h.lessonPlanId) : undefined
              return (
                <li key={h.id}>
                  <div style={{ flex: 1, minWidth: 220 }}>
                    <strong>{h.title}</strong>{' '}
                    <span className="muted">
                      {h.dueDate ? `Hạn nộp ${h.dueDate}` : 'Chưa đặt hạn nộp'}
                      {plan ? ` · Gắn với bài: ${plan.title}` : ''}
                    </span>
                    {h.content ? <div className="muted">{h.content}</div> : null}
                    <div className="progress" aria-label={`Đã nộp ${done}/${total}`}>
                      <div className="progress-bar" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="muted">
                      Đã nộp {done}/{total} học sinh ({pct}%)
                    </div>
                  </div>
                  <span className="row-actions">
                    {overdue ? <Badge tone="red">Quá hạn nộp</Badge> : null}
                    <button className="btn btn-small" type="button" onClick={() => openTracking(h.id)}>
                      {openHwId === h.id ? 'Đóng theo dõi' : 'Theo dõi nộp bài'}
                    </button>
                    <button
                      className="btn btn-small btn-danger"
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Xóa bài tập “${h.title}” và toàn bộ dữ liệu nộp bài của nó?`)) store.deleteHomework(h.id)
                      }}
                    >
                      Xóa
                    </button>
                  </span>
                </li>
              )
            })}
          </ul>
        )}

        {openHwId ? (
          <div style={{ marginTop: 16 }}>
            <h3>
              Theo dõi nộp bài —{' '}
              {homeworkList.find((h) => h.id === openHwId)?.title ?? ''}
            </h3>
            {students.length === 0 ? (
              <EmptyState text="Lớp chưa có học sinh nào. Thêm học sinh ở mục “Lớp học” trước." />
            ) : (
              <>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Học sinh</th>
                        <th>Trạng thái</th>
                        <th>Điểm</th>
                        <th>Ngày nộp</th>
                        <th>Ghi chú</th>
                      </tr>
                    </thead>
                    <tbody>
                      {students.map((s) => {
                        const d = drafts[s.id] ?? EMPTY_DRAFT
                        const late =
                          d.submittedDate &&
                          homeworkList.find((h) => h.id === openHwId)?.dueDate &&
                          d.submittedDate > (homeworkList.find((h) => h.id === openHwId)?.dueDate ?? '')
                        return (
                          <tr key={s.id}>
                            <td>
                              {s.name}
                              {s.code ? <div className="muted">{s.code}</div> : null}
                            </td>
                            <td>
                              <select
                                value={d.status}
                                onChange={(e) =>
                                  setDrafts((prev) => ({
                                    ...prev,
                                    [s.id]: { ...d, status: e.target.value as HomeworkSubmissionStatus },
                                  }))
                                }
                                aria-label={`Trạng thái nộp bài của ${s.name}`}
                              >
                                {(Object.keys(HOMEWORK_SUBMISSION_LABELS) as HomeworkSubmissionStatus[]).map((st) => (
                                  <option key={st} value={st}>
                                    {HOMEWORK_SUBMISSION_LABELS[st]}
                                  </option>
                                ))}
                              </select>
                              {late && d.status === 'da-nop' ? (
                                <div>
                                  <Badge tone="amber">Nộp sau hạn</Badge>
                                </div>
                              ) : null}
                            </td>
                            <td>
                              <input
                                className="score-input"
                                type="number"
                                min={0}
                                max={10}
                                step={0.5}
                                value={d.score}
                                onChange={(e) =>
                                  setDrafts((prev) => ({ ...prev, [s.id]: { ...d, score: e.target.value } }))
                                }
                                placeholder="—"
                                aria-label={`Điểm bài tập của ${s.name}`}
                              />
                            </td>
                            <td>
                              <input
                                type="date"
                                value={d.submittedDate}
                                onChange={(e) =>
                                  setDrafts((prev) => ({ ...prev, [s.id]: { ...d, submittedDate: e.target.value } }))
                                }
                                aria-label={`Ngày nộp bài của ${s.name}`}
                              />
                            </td>
                            <td>
                              <input
                                value={d.note}
                                onChange={(e) =>
                                  setDrafts((prev) => ({ ...prev, [s.id]: { ...d, note: e.target.value } }))
                                }
                                placeholder="Ghi chú"
                                aria-label={`Ghi chú nộp bài của ${s.name}`}
                              />
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
                <div style={{ marginTop: 12 }}>
                  <button className="btn btn-primary" type="button" onClick={() => saveTracking(openHwId)}>
                    Lưu theo dõi nộp bài
                  </button>
                </div>
              </>
            )}
          </div>
        ) : null}
      </Card>
    </div>
  )
}
