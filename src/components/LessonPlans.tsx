import { useMemo, useState } from 'react'
import type { AppData, LessonPlanStatus } from '../lib/types'
import { LESSON_PLAN_LABELS, uid } from '../lib/types'
import type { Store } from '../lib/store'
import { Badge, Card, EmptyState } from './ui'

interface Props {
  data: AppData
  store: Store
}

const STATUS_TONE: Record<LessonPlanStatus, 'gray' | 'amber' | 'blue' | 'green'> = {
  'chua-soan': 'gray',
  'dang-soan': 'amber',
  'da-soan': 'blue',
  'da-day': 'green',
}

export default function LessonPlans({ data, store }: Props) {
  const [classId, setClassId] = useState(data.classes[0]?.id ?? '')
  const [title, setTitle] = useState('')
  const [date, setDate] = useState('')
  const [content, setContent] = useState('')
  const [filter, setFilter] = useState<'all' | LessonPlanStatus>('all')

  const plans = useMemo(() => {
    const list = [...data.lessonPlans].sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    return filter === 'all' ? list : list.filter((p) => p.status === filter)
  }, [data.lessonPlans, filter])

  const classById = new Map(data.classes.map((c) => [c.id, c]))

  function addPlan() {
    if (!title.trim() || !classId) return
    store.addLessonPlan({
      id: uid(),
      classId,
      title: title.trim(),
      date,
      status: 'chua-soan',
      content: content.trim(),
    })
    setTitle('')
    setDate('')
    setContent('')
  }

  return (
    <div>
      <Card>
        <h2>Giáo án</h2>
        <p className="muted">Theo dõi trạng thái: Chưa soạn → Đang soạn → Đã soạn → Đã dạy.</p>
        <div className="form-row">
          <div>
            <label htmlFor="plan-class">Lớp</label>
            <select id="plan-class" value={classId} onChange={(e) => setClassId(e.target.value)}>
              {data.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — {c.subject}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="plan-title">Tên bài / giáo án</label>
            <input id="plan-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="VD: Bài 5 — Mạng máy tính" />
          </div>
          <div>
            <label htmlFor="plan-date">Ngày dạy (không bắt buộc)</label>
            <input id="plan-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>
        <div>
          <label htmlFor="plan-content">Nội dung chính (không bắt buộc)</label>
          <textarea id="plan-content" rows={3} value={content} onChange={(e) => setContent(e.target.value)} placeholder="Mục tiêu, hoạt động chính, bài tập về nhà…" />
        </div>
        <div style={{ marginTop: 12 }}>
          <button className="btn btn-primary" type="button" onClick={addPlan}>
            Thêm giáo án
          </button>
        </div>
      </Card>

      <Card>
        <h3>Danh sách giáo án</h3>
        <div className="form-row">
          <div>
            <label htmlFor="plan-filter">Lọc theo trạng thái</label>
            <select id="plan-filter" value={filter} onChange={(e) => setFilter(e.target.value as 'all' | LessonPlanStatus)}>
              <option value="all">Tất cả</option>
              {(Object.keys(LESSON_PLAN_LABELS) as LessonPlanStatus[]).map((s) => (
                <option key={s} value={s}>
                  {LESSON_PLAN_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
        </div>
        {plans.length === 0 ? (
          <EmptyState text="Chưa có giáo án nào. Thêm giáo án ở trên." />
        ) : (
          <ul className="list">
            {plans.map((p) => {
              const cls = classById.get(p.classId)
              return (
                <li key={p.id}>
                  <div>
                    <strong>{p.title}</strong>
                    <div className="muted">
                      {cls ? `${cls.name} — ${cls.subject}` : ''} {p.date ? `· ${p.date}` : ''}
                    </div>
                    {p.content ? <div className="muted">{p.content}</div> : null}
                  </div>
                  <span className="row-actions">
                    <select
                      value={p.status}
                      onChange={(e) => store.updateLessonPlan({ ...p, status: e.target.value as LessonPlanStatus })}
                      aria-label="Trạng thái giáo án"
                    >
                      {(Object.keys(LESSON_PLAN_LABELS) as LessonPlanStatus[]).map((s) => (
                        <option key={s} value={s}>
                          {LESSON_PLAN_LABELS[s]}
                        </option>
                      ))}
                    </select>
                    <Badge tone={STATUS_TONE[p.status]}>{LESSON_PLAN_LABELS[p.status]}</Badge>
                    <button
                      className="btn btn-small btn-danger"
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Xóa giáo án “${p.title}”?`)) store.deleteLessonPlan(p.id)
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
    </div>
  )
}
