import { useState } from 'react'
import type { AppData, ClassItem, Session, TimetableEntry } from '../lib/types'
import { WEEKDAYS, uid } from '../lib/types'
import type { Store } from '../lib/store'
import { Card, EmptyState } from './ui'

interface Props {
  data: AppData
  store: Store
  classById: Map<string, ClassItem>
}

export default function Timetable({ data, store, classById }: Props) {
  const [weekday, setWeekday] = useState(2)
  const [period, setPeriod] = useState(1)
  const [session, setSession] = useState<Session>('sang')
  const [classId, setClassId] = useState(data.classes[0]?.id ?? '')
  const [room, setRoom] = useState('')
  const [note, setNote] = useState('')
  const [message, setMessage] = useState('')

  const maxPeriod = Math.max(5, ...data.timetable.map((e) => e.period))
  const periods = Array.from({ length: maxPeriod }, (_, i) => i + 1)

  function addEntry() {
    if (!classId) {
      setMessage('Hãy tạo lớp trước rồi mới thêm tiết dạy.')
      return
    }
    const exists = data.timetable.some(
      (e) => e.weekday === weekday && e.period === period && e.session === session,
    )
    if (exists) {
      setMessage('Khung giờ này đã có tiết dạy rồi. Hãy xóa tiết cũ trước khi thêm tiết mới.')
      return
    }
    const entry: TimetableEntry = { id: uid(), classId, weekday, period, session, room, note }
    store.addTimetableEntry(entry)
    setRoom('')
    setNote('')
    setMessage('Đã thêm tiết dạy.')
  }

  return (
    <div>
      <Card>
        <h2>Lịch dạy theo tuần</h2>
        <p className="muted">Bảng theo Thứ 2 – Thứ 7, buổi sáng / chiều, tiết và lớp. Nhấn × để xóa một tiết.</p>
        {data.timetable.length === 0 ? (
          <EmptyState text="Chưa có tiết dạy nào." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Buổi / Tiết</th>
                  {WEEKDAYS.map((d) => (
                    <th key={d.value}>{d.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {periods.map((p) => (
                  <tr key={p}>
                    <td>
                      <strong>Tiết {p}</strong>
                    </td>
                    {WEEKDAYS.map((d) => {
                      const entry = data.timetable.find((e) => e.weekday === d.value && e.period === p)
                      if (!entry) return <td key={d.value}>—</td>
                      const cls = classById.get(entry.classId)
                      return (
                        <td key={d.value}>
                          <strong>
                            {cls ? cls.name : '—'} — {cls ? cls.subject : ''}
                          </strong>
                          <div className="muted">
                            {entry.session === 'sang' ? 'Sáng' : 'Chiều'}
                            {entry.room ? ` · ${entry.room}` : ''}
                          </div>
                          <button
                            className="btn btn-small btn-danger"
                            type="button"
                            onClick={() => {
                              if (window.confirm('Xóa tiết dạy này?')) store.deleteTimetableEntry(entry.id)
                            }}
                          >
                            × Xóa
                          </button>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card>
        <h3>Thêm tiết dạy</h3>
        <div className="form-row">
          <div>
            <label htmlFor="tt-weekday">Thứ</label>
            <select id="tt-weekday" value={weekday} onChange={(e) => setWeekday(Number(e.target.value))}>
              {WEEKDAYS.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="tt-period">Tiết</label>
            <input
              id="tt-period"
              type="number"
              min={1}
              max={12}
              value={period}
              onChange={(e) => setPeriod(Number(e.target.value))}
            />
          </div>
          <div>
            <label htmlFor="tt-session">Buổi</label>
            <select id="tt-session" value={session} onChange={(e) => setSession(e.target.value as Session)}>
              <option value="sang">Sáng</option>
              <option value="chieu">Chiều</option>
            </select>
          </div>
          <div>
            <label htmlFor="tt-class">Lớp</label>
            <select id="tt-class" value={classId} onChange={(e) => setClassId(e.target.value)}>
              {data.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — {c.subject}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="tt-room">Phòng (không bắt buộc)</label>
            <input id="tt-room" value={room} onChange={(e) => setRoom(e.target.value)} placeholder="VD: A1" />
          </div>
        </div>
        <div className="form-row">
          <div>
            <label htmlFor="tt-note">Ghi chú (không bắt buộc)</label>
            <input id="tt-note" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <div style={{ flex: '0 0 auto' }}>
            <button className="btn btn-primary" type="button" onClick={addEntry}>
              Thêm tiết
            </button>
          </div>
        </div>
        {message ? <p className="muted">{message}</p> : null}
      </Card>
    </div>
  )
}
