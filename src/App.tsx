import { useMemo, useState } from 'react'
import { useStore } from './lib/store'
import Dashboard from './components/Dashboard'
import Timetable from './components/Timetable'
import Classes from './components/Classes'
import Gradebook from './components/Gradebook'
import Exams from './components/Exams'
import Statistics from './components/Statistics'
import LessonPlans from './components/LessonPlans'
import Tasks from './components/Tasks'
import LabManagement from './components/LabManagement'

type Tab = 'tong-quan' | 'lich-day' | 'lop-hoc' | 'so-diem' | 'kiem-tra' | 'thong-ke' | 'giao-an' | 'cong-viec' | 'phong-may'

const TABS: { id: Tab; label: string }[] = [
  { id: 'tong-quan', label: 'Tổng quan' },
  { id: 'lich-day', label: 'Lịch dạy' },
  { id: 'lop-hoc', label: 'Lớp học' },
  { id: 'so-diem', label: 'Sổ điểm' },
  { id: 'kiem-tra', label: 'Kiểm tra' },
  { id: 'thong-ke', label: 'Thống kê' },
  { id: 'giao-an', label: 'Giáo án' },
  { id: 'cong-viec', label: 'Công việc' },
  { id: 'phong-may', label: 'Phòng máy' },
]

export default function App() {
  const store = useStore()
  const { data } = store
  const [tab, setTab] = useState<Tab>('tong-quan')

  const classById = useMemo(() => new Map(data.classes.map((c) => [c.id, c])), [data.classes])

  return (
    <div className="app">
      <header className="header">
        <div>
          <h1>Quản lý công việc giáo viên bộ môn</h1>
          <p>Môn TIN · 9 lớp · 18 tiết / tuần · Dữ liệu lưu trên trình duyệt của bạn (localStorage).</p>
        </div>
        <button
          className="btn"
          type="button"
          onClick={() => {
            if (window.confirm('Đặt lại toàn bộ dữ liệu về thời khóa biểu mẫu ban đầu? Học sinh, điểm, giáo án, bài kiểm tra, bài tập, công việc và phòng máy đã nhập sẽ bị xóa.')) {
              store.resetAll()
            }
          }}
        >
          Đặt lại dữ liệu mẫu
        </button>
      </header>

      <nav className="tabs" aria-label="Các mục quản lý">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={tab === t.id ? 'tab active' : 'tab'}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <main>
        {tab === 'tong-quan' && (
          <Dashboard data={data} classById={classById} onGoTimetable={() => setTab('lich-day')} onGoTasks={() => setTab('cong-viec')} onGoLab={() => setTab('phong-may')} onGoExams={() => setTab('kiem-tra')} onGoStats={() => setTab('thong-ke')} />
        )}
        {tab === 'lich-day' && <Timetable data={data} store={store} classById={classById} />}
        {tab === 'lop-hoc' && <Classes data={data} store={store} />}
        {tab === 'so-diem' && <Gradebook data={data} store={store} />}
        {tab === 'kiem-tra' && <Exams data={data} store={store} />}
        {tab === 'thong-ke' && <Statistics data={data} />}
        {tab === 'giao-an' && <LessonPlans data={data} store={store} />}
        {tab === 'cong-viec' && <Tasks data={data} store={store} />}
        {tab === 'phong-may' && <LabManagement data={data} store={store} />}
      </main>

      <footer className="footer">
        App chạy hoàn toàn ở phía client, không cần backend hay biến môi trường. Dữ liệu chỉ lưu trên thiết bị
        này — đổi trình duyệt hoặc xóa dữ liệu web sẽ mất dữ liệu đã nhập.
      </footer>
    </div>
  )
}
