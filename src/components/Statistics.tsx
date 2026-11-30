import { useMemo, useState } from 'react'
import type { AppData } from '../lib/types'
import { buildTsv, buildXls, downloadFile, tableToCsvVi } from '../lib/grades'
import type { ExportView } from '../lib/grades'
import { buildReportRows, computeClassStats, reportExportTable } from '../lib/stats'
import { Badge, Card, EmptyState, Stat } from './ui'

interface Props {
  data: AppData
}

function BarChart({ title, items }: { title: string; items: { label: string; count: number }[] }) {
  const max = Math.max(...items.map((i) => i.count), 1)
  const total = items.reduce((sum, i) => sum + i.count, 0)
  return (
    <div>
      <h3>{title}</h3>
      {total === 0 ? (
        <EmptyState text="Chưa có số liệu để vẽ biểu đồ." />
      ) : (
        <div className="bar-chart">
          {items.map((item) => (
            <div className="bar-row" key={item.label}>
              <span className="bar-label">{item.label}</span>
              <div className="bar-track">
                <div
                  className="bar-fill"
                  style={{ width: `${max > 0 ? (item.count / max) * 100 : 0}%` }}
                />
              </div>
              <span className="bar-value">{item.count}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default function Statistics({ data }: Props) {
  const [classId, setClassId] = useState(data.classes[0]?.id ?? '')
  const [view, setView] = useState<ExportView>('HK1')
  const [copied, setCopied] = useState(false)

  const classById = useMemo(() => new Map(data.classes.map((c) => [c.id, c])), [data.classes])
  const cls = classById.get(classId)
  const students = useMemo(
    () => data.students.filter((s) => s.classId === classId),
    [data.students, classId],
  )
  const stats = useMemo(
    () =>
      computeClassStats(
        students,
        data.grades.filter((g) => g.classId === classId),
        data.attendance.filter((a) => a.classId === classId),
        data.exams.filter((e) => e.classId === classId),
        data.homework.filter((h) => h.classId === classId),
        data.homeworkSubmissions,
        view,
      ),
    [students, data.grades, data.attendance, data.exams, data.homework, data.homeworkSubmissions, classId, view],
  )
  const reportRows = useMemo(() => buildReportRows(data, classId), [data, classId])

  const viewLabel = view === 'CA_NAM' ? 'Cả năm' : view === 'HK1' ? 'Học kỳ 1' : 'Học kỳ 2'

  function exportCsv() {
    const table = reportExportTable(reportRows, cls?.name ?? '')
    downloadFile(
      `bao-cao-cuoi-ky-${cls?.name ?? 'lop'}.csv`,
      tableToCsvVi(table.headers, table.rows),
      'text/csv;charset=utf-8',
    )
  }

  function exportXls() {
    const table = reportExportTable(reportRows, cls?.name ?? '')
    downloadFile(
      `bao-cao-cuoi-ky-${cls?.name ?? 'lop'}.xls`,
      buildXls(table.title, table.headers, table.rows),
      'application/vnd.ms-excel',
    )
  }

  async function copyTsv() {
    const table = reportExportTable(reportRows, cls?.name ?? '')
    try {
      await navigator.clipboard.writeText(buildTsv(table.headers, table.rows))
      setCopied(true)
      setTimeout(() => setCopied(false), 3000)
    } catch {
      // Trình duyệt chặn clipboard: người dùng vẫn xuất được bằng CSV/Excel ở trên.
      window.alert('Không sao chép được tự động — hãy xuất file CSV hoặc Excel thay thế.')
    }
  }

  return (
    <div>
      <Card>
        <h2>Thống kê & Báo cáo cuối kỳ</h2>
        <p className="muted">
          Mọi số liệu đều tính từ điểm, chuyên cần, bài kiểm tra và bài tập đã nhập — không bịa thêm.
        </p>
        <div className="form-row">
          <div>
            <label htmlFor="stats-class">Lớp</label>
            <select id="stats-class" value={classId} onChange={(e) => setClassId(e.target.value)}>
              {data.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — {c.subject}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="stats-view">Kỳ thống kê</label>
            <select id="stats-view" value={view} onChange={(e) => setView(e.target.value as ExportView)}>
              <option value="HK1">Học kỳ 1</option>
              <option value="HK2">Học kỳ 2</option>
              <option value="CA_NAM">Cả năm</option>
            </select>
          </div>
        </div>
      </Card>

      {students.length === 0 ? (
        <Card>
          <EmptyState text="Lớp chưa có học sinh nào. Thêm học sinh ở mục “Lớp học” rồi nhập điểm để xem thống kê." />
        </Card>
      ) : (
        <>
          <div className="grid grid-4">
            <Stat
              label={`ĐTB lớp — ${viewLabel}`}
              value={stats.classAvg === null ? '—' : stats.classAvg.toFixed(2)}
              sub={`${stats.withScore}/${students.length} học sinh có điểm`}
            />
            <Stat
              label="Cao nhất / Thấp nhất"
              value={
                stats.maxAvg === null
                  ? '—'
                  : `${stats.maxAvg.toFixed(2)} / ${stats.minAvg !== null ? stats.minAvg.toFixed(2) : '—'}`
              }
              sub={`ĐTB ${viewLabel}`}
            />
            <Stat
              label="Tỉ lệ đạt (ĐTB ≥ 5)"
              value={stats.passRate === null ? '—' : `${stats.passRate.toFixed(0)}%`}
              sub={`${stats.passCount}/${stats.withScore} học sinh có điểm`}
            />
            <Stat
              label="Chuyên cần"
              value={stats.attendanceRate === null ? '—' : `${stats.attendanceRate.toFixed(0)}%`}
              sub={`${stats.absentTotal} lượt vắng trong lớp`}
            />
            <Stat
              label="Bài kiểm tra"
              value={String(stats.examCount)}
              sub={view === 'CA_NAM' ? 'cả năm' : viewLabel}
            />
            <Stat
              label="Tỉ lệ nộp bài tập"
              value={stats.homeworkRate === null ? '—' : `${stats.homeworkRate.toFixed(0)}%`}
              sub={`${stats.homeworkSubmitted}/${stats.homeworkExpected} lượt nộp`}
            />
          </div>

          <Card>
            <div className="grid grid-2">
              <BarChart title={`Xếp loại học lực — ${viewLabel}`} items={stats.rankCounts} />
              <BarChart title={`Phổ điểm ĐTB — ${viewLabel}`} items={stats.scoreBuckets} />
            </div>
          </Card>

          <div className="grid grid-2">
            <Card>
              <h3>Học sinh dẫn đầu</h3>
              {stats.topStudents.length === 0 ? (
                <EmptyState text="Chưa có điểm để xếp hạng." />
              ) : (
                <ul className="list">
                  {stats.topStudents.map((t, i) => (
                    <li key={t.student.id}>
                      <span>
                        {i + 1}. {t.student.name}
                        {t.student.code ? <span className="muted"> · {t.student.code}</span> : null}
                      </span>
                      <Badge tone="green">ĐTB {t.avg.toFixed(2)}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card>
              <h3>Học sinh cần quan tâm</h3>
              {stats.atRisk.length === 0 ? (
                <EmptyState text="Không có học sinh nào dưới 5 hoặc vắng nhiều theo số liệu hiện tại." />
              ) : (
                <ul className="list">
                  {stats.atRisk.map((r) => (
                    <li key={r.student.id}>
                      <span>
                        {r.student.name}
                        {r.student.code ? <span className="muted"> · {r.student.code}</span> : null}
                      </span>
                      <Badge tone="red">{r.reason}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}

      <Card>
        <h3>Báo cáo tổng kết cuối kỳ — {cls?.name ?? ''}</h3>
        <p className="muted">
          Nhận xét được sinh tự động từ ĐTB, chuyên cần và tỉ lệ nộp bài tập của từng học sinh.
        </p>
        <div className="row-actions" style={{ marginBottom: 12 }}>
          <button className="btn" type="button" onClick={exportCsv} disabled={reportRows.length === 0}>
            Xuất CSV
          </button>
          <button className="btn" type="button" onClick={exportXls} disabled={reportRows.length === 0}>
            Xuất Excel (.xls)
          </button>
          <button className="btn" type="button" onClick={copyTsv} disabled={reportRows.length === 0}>
            {copied ? 'Đã sao chép ✓' : 'Sao chép để dán vào Sheets'}
          </button>
        </div>
        {reportRows.length === 0 ? (
          <EmptyState text="Chưa có học sinh nào trong lớp để lập báo cáo." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Học sinh</th>
                  <th>ĐTB HK1</th>
                  <th>ĐTB HK2</th>
                  <th>ĐTB cả năm</th>
                  <th>Xếp loại</th>
                  <th>Vắng</th>
                  <th>Bài tập</th>
                  <th>Nhận xét</th>
                </tr>
              </thead>
              <tbody>
                {reportRows.map((r) => (
                  <tr key={r.student.id}>
                    <td>
                      {r.student.name}
                      {r.student.code ? <div className="muted">{r.student.code}</div> : null}
                    </td>
                    <td>{r.avg1 === null ? '—' : r.avg1.toFixed(2)}</td>
                    <td>{r.avg2 === null ? '—' : r.avg2.toFixed(2)}</td>
                    <td>{r.avgYear === null ? '—' : r.avgYear.toFixed(2)}</td>
                    <td>{r.rank}</td>
                    <td>{r.absent} buổi</td>
                    <td>
                      {r.homeworkSubmitted}/{r.homeworkTotal}
                    </td>
                    <td>{r.comment}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <p className="muted">
        CSV dùng định dạng Excel tiếng Việt (BOM UTF-8, phân cách bằng dấu chấm phẩy, điểm dùng dấu phẩy).
        Nút sao chép tạo bảng TSV để dán thẳng vào Google Sheets.
      </p>
    </div>
  )
}
