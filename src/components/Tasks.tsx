import { useMemo, useState } from 'react'
import type { Priority } from '../lib/types'
import { PRIORITY_LABELS, todayISO, uid } from '../lib/types'
import type { Store } from '../lib/store'
import { Badge, Card, EmptyState } from './ui'
import type { AppData } from '../lib/types'

interface Props {
  data: AppData
  store: Store
}

const CATEGORIES = ['Soạn giáo án', 'Chấm bài', 'Họp', 'Báo cáo', 'Khác']

export default function Tasks({ data, store }: Props) {
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState(CATEGORIES[0])
  const [dueDate, setDueDate] = useState('')
  const [priority, setPriority] = useState<Priority>('trung-binh')
  const [filter, setFilter] = useState<'all' | 'open' | 'overdue' | 'done'>('all')

  const today = todayISO()
  const tasks = useMemo(() => {
    const sorted = [...data.tasks].sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'))
    if (filter === 'open') return sorted.filter((t) => !t.done)
    if (filter === 'done') return sorted.filter((t) => t.done)
    if (filter === 'overdue') return sorted.filter((t) => !t.done && t.dueDate && t.dueDate < today)
    return sorted
  }, [data.tasks, filter, today])

  function addTask() {
    if (!title.trim()) return
    store.addTask({ id: uid(), title: title.trim(), category, dueDate, priority, done: false })
    setTitle('')
    setDueDate('')
    setPriority('trung-binh')
  }

  return (
    <div>
      <Card>
        <h2>Công việc</h2>
        <div className="form-row">
          <div>
            <label htmlFor="task-title">Việc cần làm</label>
            <input id="task-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="VD: Chấm bài kiểm tra 11X7" />
          </div>
          <div>
            <label htmlFor="task-category">Loại việc</label>
            <select id="task-category" value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="task-due">Hạn (không bắt buộc)</label>
            <input id="task-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>
          <div>
            <label htmlFor="task-priority">Mức ưu tiên</label>
            <select id="task-priority" value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
              <option value="thap">{PRIORITY_LABELS.thap}</option>
              <option value="trung-binh">{PRIORITY_LABELS['trung-binh']}</option>
              <option value="cao">{PRIORITY_LABELS.cao}</option>
            </select>
          </div>
          <div style={{ flex: '0 0 auto' }}>
            <button className="btn btn-primary" type="button" onClick={addTask}>
              Thêm việc
            </button>
          </div>
        </div>
      </Card>

      <Card>
        <h3>Danh sách công việc</h3>
        <div className="form-row">
          <div>
            <label htmlFor="task-filter">Lọc</label>
            <select id="task-filter" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}>
              <option value="all">Tất cả</option>
              <option value="open">Chưa xong</option>
              <option value="overdue">Quá hạn</option>
              <option value="done">Đã xong</option>
            </select>
          </div>
        </div>
        {tasks.length === 0 ? (
          <EmptyState text="Chưa có công việc nào trong mục lọc này." />
        ) : (
          <ul className="list">
            {tasks.map((t) => {
              const isOverdue = !t.done && t.dueDate && t.dueDate < today
              return (
                <li key={t.id}>
                  <span>
                    <input
                      className="checkbox"
                      type="checkbox"
                      checked={t.done}
                      onChange={(e) => store.updateTask({ ...t, done: e.target.checked })}
                      aria-label={`Đánh dấu hoàn thành: ${t.title}`}
                    />{' '}
                    <span className={t.done ? 'task-done' : ''}>{t.title}</span>
                  </span>
                  <span className="row-actions">
                    <Badge tone="gray">{t.category}</Badge>
                    <Badge tone={t.priority === 'cao' ? 'red' : t.priority === 'trung-binh' ? 'amber' : 'gray'}>
                      {PRIORITY_LABELS[t.priority]}
                    </Badge>
                    {t.dueDate ? (
                      <Badge tone={isOverdue ? 'red' : 'blue'}>{isOverdue ? `Quá hạn · ${t.dueDate}` : `Hạn ${t.dueDate}`}</Badge>
                    ) : null}
                    <button
                      className="btn btn-small btn-danger"
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Xóa việc “${t.title}”?`)) store.deleteTask(t.id)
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
