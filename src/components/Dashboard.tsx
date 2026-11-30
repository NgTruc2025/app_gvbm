import type { AppData, ClassItem } from '../lib/types'
import { WEEKDAYS, todayISO, todayWeekday } from '../lib/types'
import { Badge, Card, EmptyState, Stat } from './ui'

interface Props {
  data: AppData
  classById: Map<string, ClassItem>
  onGoTimetable: () => void
  onGoTasks: () => void
  onGoLab: () => void
}

export default function Dashboard({ data, classById, onGoTimetable, onGoTasks, onGoLab }: Props) {
  const weekday = todayWeekday()
  const weekdayLabel = weekday === 8 ? 'Chủ nhật' : WEEKDAYS.find((w) => w.value === weekday)?.label ?? ''
  const todaysLessons = data.timetable
    .filter((e) => e.weekday === weekday)
    .sort((a, b) => a.period - b.period)

  const today = todayISO()
  const brokenMachines = data.labMachines.filter((m) => m.status === 'hong').length
  const machinesWithQr = data.labMachines.filter((m) => m.qrCode).length
  const machinesWithoutQr = data.labMachines.length - machinesWithQr
  const openLabRepairs = data.labRepairs.filter((r) => r.status !== 'da-xong').length
  const roomById = new Map(data.labRooms.map((r) => [r.id, r]))
  const todaysLabBookings = data.labBookings.filter((b) => b.date === today)
  const openTasks = data.tasks.filter((t) => !t.done)
  const overdue = openTasks.filter((t) => t.dueDate && t.dueDate < today)
  const dueSoon = openTasks.filter((t) => {
    if (!t.dueDate || t.dueDate < today) return false
    const diff = (new Date(t.dueDate).getTime() - new Date(today).getTime()) / 86400000
    return diff <= 3
  })

  return (
    <div>
      <div className="grid grid-4">
        <Stat label="Lớp đang dạy" value={String(data.classes.length)} sub="môn TIN" />
        <Stat label="Học sinh" value={String(data.students.length)} sub="đã nhập vào app" />
        <Stat label="Tiết / tuần" value={String(data.timetable.length)} sub="buổi sáng, Thứ 2 – Thứ 6" />
        <Stat label="Việc chưa xong" value={String(openTasks.length)} sub={`${overdue.length} việc quá hạn`} />
      </div>

      <Card>
        <h2>Lịch dạy hôm nay — {weekdayLabel}</h2>
        <p className="muted">Ngày {new Date().toLocaleDateString('vi-VN')}</p>
        {todaysLessons.length === 0 ? (
          <EmptyState text="Hôm nay không có tiết dạy. Nhấn “Lịch dạy” để xem cả tuần." />
        ) : (
          <ul className="timeline">
            {todaysLessons.map((e) => {
              const cls = classById.get(e.classId)
              return (
                <li key={e.id}>
                  <span className="period-chip">Tiết {e.period}</span>
                  <div>
                    <strong>
                      {cls ? cls.name : '—'} — {cls ? cls.subject : ''}
                    </strong>
                    <div className="muted">
                      Buổi {e.session === 'sang' ? 'sáng' : 'chiều'}
                      {e.room ? ` · Phòng ${e.room}` : ''}
                      {e.note ? ` · ${e.note}` : ''}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
        <div style={{ marginTop: 12 }}>
          <button className="btn" type="button" onClick={onGoTimetable}>
            Xem lịch cả tuần →
          </button>
        </div>
      </Card>

      <Card>
        <h2>Phòng máy hôm nay</h2>
        {data.labRooms.length === 0 ? (
          <EmptyState text="Chưa có phòng máy nào. Sang mục “Phòng máy” để tạo phòng và máy." />
        ) : (
          <ul className="list">
            <li>
              <span>Máy hỏng</span>
              <Badge tone={brokenMachines > 0 ? 'red' : 'green'}>{brokenMachines} máy</Badge>
            </li>
            <li>
              <span>Máy đã có mã QR</span>
              <Badge tone={machinesWithoutQr > 0 ? 'amber' : 'green'}>{machinesWithQr}/{data.labMachines.length} máy</Badge>
            </li>
            <li>
              <span>Phiếu sửa đang mở</span>
              <Badge tone={openLabRepairs > 0 ? 'amber' : 'green'}>{openLabRepairs} phiếu</Badge>
            </li>
            <li>
              <span>Lượt dùng phòng hôm nay</span>
              <Badge tone="blue">{todaysLabBookings.length} lượt</Badge>
            </li>
            {todaysLabBookings.map((b) => (
              <li key={b.id}>
                <span>
                  {roomById.get(b.roomId)?.name ?? '—'} · Buổi {b.session === 'sang' ? 'sáng' : 'chiều'}
                  {b.period ? ` · Tiết ${b.period}` : ' · Cả buổi'}
                  {b.className ? ` · Lớp ${b.className}` : ''}
                </span>
                <span className="muted">{b.borrower || '—'}</span>
              </li>
            ))}
          </ul>
        )}
        <div style={{ marginTop: 12 }}>
          <button className="btn" type="button" onClick={onGoLab}>
            Mở mục Phòng máy →
          </button>
        </div>
      </Card>

      <Card>
        <h2>Việc sắp đến hạn và quá hạn</h2>
        {overdue.length === 0 && dueSoon.length === 0 ? (
          <EmptyState text="Không có việc sắp đến hạn. Thêm việc ở mục “Công việc”." />
        ) : (
          <ul className="list">
            {[...overdue, ...dueSoon].map((t) => (
              <li key={t.id}>
                <span className={t.done ? 'task-done' : ''}>{t.title}</span>
                <span className="row-actions">
                  {t.dueDate && t.dueDate < today ? (
                    <Badge tone="red">Quá hạn · {t.dueDate}</Badge>
                  ) : (
                    <Badge tone="amber">Hạn {t.dueDate}</Badge>
                  )}
                  <Badge tone="gray">{t.category}</Badge>
                </span>
              </li>
            ))}
          </ul>
        )}
        <div style={{ marginTop: 12 }}>
          <button className="btn" type="button" onClick={onGoTasks}>
            Mở mục Công việc →
          </button>
        </div>
      </Card>
    </div>
  )
}
