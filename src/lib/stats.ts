import type { ExportView } from './grades'
import type {
  AppData,
  Attendance,
  Exam,
  Grade,
  Homework,
  HomeworkSubmission,
  Semester,
  Student,
} from './types'
import { averageScore, rankFromAverage } from './types'

/**
 * Mọi số liệu trong file này đều tính từ dữ liệu đã nhập (điểm, chuyên cần,
 * bài kiểm tra, bài tập). Không bịa thêm số liệu.
 */

/** ĐTB của một học sinh trong một học kỳ (trọng số TX×1 / GK×2 / CK×3). */
export function studentSemesterAvg(studentId: string, grades: Grade[], semester: Semester): number | null {
  return averageScore(grades.filter((g) => g.studentId === studentId && g.semester === semester))
}

/** ĐTB cả năm = (HK1 + 2×HK2) / 3; null khi thiếu một trong hai học kỳ. */
export function studentYearAvg(studentId: string, grades: Grade[]): number | null {
  const avg1 = studentSemesterAvg(studentId, grades, 'HK1')
  const avg2 = studentSemesterAvg(studentId, grades, 'HK2')
  if (avg1 === null || avg2 === null) return null
  return (avg1 + 2 * avg2) / 3
}

/** ĐTB của một học sinh theo chế độ xem HK1 / HK2 / cả năm. */
export function studentAvgForView(
  studentId: string,
  grades: Grade[],
  view: ExportView,
): number | null {
  if (view === 'CA_NAM') return studentYearAvg(studentId, grades)
  return studentSemesterAvg(studentId, grades, view)
}

export interface ClassStatsRow {
  student: Student
  avg: number | null
  rank: string
  absent: number
}

export interface ClassStats {
  rows: ClassStatsRow[]
  withScore: number
  classAvg: number | null
  maxAvg: number | null
  minAvg: number | null
  passCount: number
  passRate: number | null
  rankCounts: { label: string; count: number }[]
  scoreBuckets: { label: string; count: number }[]
  attendanceRate: number | null
  absentTotal: number
  examCount: number
  homeworkCount: number
  homeworkSubmitted: number
  homeworkExpected: number
  homeworkRate: number | null
  topStudents: { student: Student; avg: number }[]
  atRisk: { student: Student; avg: number | null; reason: string }[]
}

export function computeClassStats(
  students: Student[],
  grades: Grade[],
  attendance: Attendance[],
  exams: Exam[],
  homework: Homework[],
  submissions: HomeworkSubmission[],
  view: ExportView,
): ClassStats {
  const rows: ClassStatsRow[] = students.map((student) => {
    const absent = attendance.filter(
      (a) =>
        a.studentId === student.id &&
        (a.status === 'vang-co-phep' || a.status === 'vang-khong-phep'),
    ).length
    const avg = studentAvgForView(student.id, grades, view)
    return { student, avg, rank: rankFromAverage(avg), absent }
  })

  const avgs = rows.filter((r) => r.avg !== null).map((r) => r.avg as number)
  const classAvg = avgs.length > 0 ? avgs.reduce((a, b) => a + b, 0) / avgs.length : null
  const passCount = avgs.filter((a) => a >= 5).length

  const rankCounts = [
    { label: 'Giỏi', count: rows.filter((r) => r.rank === 'Giỏi').length },
    { label: 'Khá', count: rows.filter((r) => r.rank === 'Khá').length },
    { label: 'Trung bình', count: rows.filter((r) => r.rank === 'Trung bình').length },
    { label: 'Yếu', count: rows.filter((r) => r.rank === 'Yếu').length },
    { label: 'Chưa có điểm', count: rows.filter((r) => r.avg === null).length },
  ]
  const scoreBuckets = [
    { label: 'Dưới 5', count: avgs.filter((a) => a < 5).length },
    { label: '5 – dưới 6,5', count: avgs.filter((a) => a >= 5 && a < 6.5).length },
    { label: '6,5 – dưới 8', count: avgs.filter((a) => a >= 6.5 && a < 8).length },
    { label: '8 – 10', count: avgs.filter((a) => a >= 8).length },
  ]

  const studentIds = new Set(students.map((s) => s.id))
  const attRows = attendance.filter((a) => studentIds.has(a.studentId))
  const present = attRows.filter((a) => a.status === 'co-mat').length
  const attendanceRate = attRows.length > 0 ? (present / attRows.length) * 100 : null
  const absentTotal = rows.reduce((sum, r) => sum + r.absent, 0)

  const examCount =
    view === 'CA_NAM' ? exams.length : exams.filter((e) => e.semester === view).length

  const homeworkIds = new Set(homework.map((h) => h.id))
  const homeworkExpected = homework.length * students.length
  const homeworkSubmitted = submissions.filter(
    (s) => homeworkIds.has(s.homeworkId) && (s.status === 'da-nop' || s.status === 'nop-muon'),
  ).length
  const homeworkRate =
    homeworkExpected > 0 ? (homeworkSubmitted / homeworkExpected) * 100 : null

  const topStudents = rows
    .filter((r) => r.avg !== null)
    .sort((a, b) => (b.avg as number) - (a.avg as number))
    .slice(0, 3)
    .map((r) => ({ student: r.student, avg: r.avg as number }))

  const atRisk = rows
    .filter((r) => (r.avg !== null && r.avg < 5) || (r.avg === null && r.absent >= 3))
    .map((r) => ({
      student: r.student,
      avg: r.avg,
      reason:
        r.avg !== null
          ? `ĐTB ${r.avg.toFixed(2)} — dưới 5`
          : `Chưa có điểm và vắng ${r.absent} buổi`,
    }))

  return {
    rows,
    withScore: avgs.length,
    classAvg,
    maxAvg: avgs.length > 0 ? Math.max(...avgs) : null,
    minAvg: avgs.length > 0 ? Math.min(...avgs) : null,
    passCount,
    passRate: avgs.length > 0 ? (passCount / avgs.length) * 100 : null,
    rankCounts,
    scoreBuckets,
    attendanceRate,
    absentTotal,
    examCount,
    homeworkCount: homework.length,
    homeworkSubmitted,
    homeworkExpected,
    homeworkRate,
    topStudents,
    atRisk,
  }
}

// ---------------------------------------------------------------------------
// Báo cáo tổng kết cuối kỳ theo từng học sinh
// ---------------------------------------------------------------------------

export interface ReportRow {
  student: Student
  avg1: number | null
  avg2: number | null
  avgYear: number | null
  rank: string
  absent: number
  homeworkSubmitted: number
  homeworkTotal: number
  homeworkRate: number | null
  comment: string
}

function fmt(n: number | null): string {
  return n === null ? '—' : n.toFixed(2)
}

/** Nhận xét tổng hợp sinh từ số liệu thật của học sinh (không bịa). */
export function generateComment(input: {
  avgYear: number | null
  avg1: number | null
  avg2: number | null
  rank: string
  absent: number
  homeworkSubmitted: number
  homeworkTotal: number
  homeworkRate: number | null
}): string {
  const parts: string[] = []
  if (input.avgYear !== null) {
    parts.push(`ĐTB cả năm ${fmt(input.avgYear)} — xếp loại ${input.rank}.`)
    if (input.avgYear >= 8) parts.push('Học lực giỏi, cần duy trì phong độ.')
    else if (input.avgYear >= 6.5) parts.push('Học lực khá, cần củng cố thêm để vươn lên giỏi.')
    else if (input.avgYear >= 5) parts.push('Học lực trung bình, cần cố gắng thêm ở các bài kiểm tra.')
    else parts.push('Học lực yếu, cần được quan tâm và phụ đạo thêm.')
    if (input.avg1 !== null && input.avg2 !== null && input.avg2 > input.avg1 + 0.5) {
      parts.push('Học kỳ 2 tiến bộ rõ so với học kỳ 1.')
    } else if (input.avg1 !== null && input.avg2 !== null && input.avg2 < input.avg1 - 0.5) {
      parts.push('Học kỳ 2 giảm so với học kỳ 1, cần nhắc nhở.')
    }
  } else if (input.avg1 !== null || input.avg2 !== null) {
    const shown = input.avg2 !== null ? `ĐTB HK2 ${fmt(input.avg2)}` : `ĐTB HK1 ${fmt(input.avg1)}`
    parts.push(`${shown} — xếp loại ${input.rank}. Chưa đủ điểm cả hai học kỳ nên chưa tính được ĐTB cả năm.`)
  } else {
    parts.push('Chưa có điểm trong kỳ nên chưa xếp loại được.')
  }
  if (input.absent === 0) parts.push('Chuyên cần tốt, không vắng buổi nào.')
  else parts.push(`Vắng ${input.absent} buổi trong kỳ, cần theo dõi chuyên cần.`)
  if (input.homeworkTotal === 0) {
    parts.push('Chưa có bài tập nào được giao trong lớp.')
  } else if (input.homeworkRate !== null && input.homeworkRate >= 80) {
    parts.push(`Nộp bài tập đầy đủ (${input.homeworkSubmitted}/${input.homeworkTotal} bài).`)
  } else if (input.homeworkSubmitted > 0) {
    parts.push(
      `Mới nộp ${input.homeworkSubmitted}/${input.homeworkTotal} bài tập, cần nhắc nộp bài đầy đủ.`,
    )
  } else {
    parts.push(`Chưa nộp bài tập nào (${input.homeworkSubmitted}/${input.homeworkTotal} bài).`)
  }
  return parts.join(' ')
}

export function buildReportRows(data: AppData, classId: string): ReportRow[] {
  const students = data.students.filter((s) => s.classId === classId)
  const homework = data.homework.filter((h) => h.classId === classId)
  const homeworkIds = new Set(homework.map((h) => h.id))
  return students.map((student) => {
    const avg1 = studentSemesterAvg(student.id, data.grades, 'HK1')
    const avg2 = studentSemesterAvg(student.id, data.grades, 'HK2')
    const avgYear = studentYearAvg(student.id, data.grades)
    const absent = data.attendance.filter(
      (a) =>
        a.studentId === student.id &&
        (a.status === 'vang-co-phep' || a.status === 'vang-khong-phep'),
    ).length
    const homeworkSubmitted = data.homeworkSubmissions.filter(
      (s) =>
        homeworkIds.has(s.homeworkId) &&
        s.studentId === student.id &&
        (s.status === 'da-nop' || s.status === 'nop-muon'),
    ).length
    const homeworkTotal = homework.length
    const homeworkRate =
      homeworkTotal > 0 ? (homeworkSubmitted / homeworkTotal) * 100 : null
    return {
      student,
      avg1,
      avg2,
      avgYear,
      rank: rankFromAverage(avgYear),
      absent,
      homeworkSubmitted,
      homeworkTotal,
      homeworkRate,
      comment: generateComment({
        avgYear,
        avg1,
        avg2,
        rank: rankFromAverage(avgYear),
        absent,
        homeworkSubmitted,
        homeworkTotal,
        homeworkRate,
      }),
    }
  })
}

/** Bảng xuất báo cáo cuối kỳ: STT, họ tên, ĐTB HK1/HK2/cả năm, xếp loại, vắng, bài tập, nhận xét. */
export function reportExportTable(
  rows: ReportRow[],
  className: string,
): { title: string; headers: string[]; rows: string[][] } {
  const headers = [
    'STT',
    'Họ tên',
    'Mã HS',
    'ĐTB HK1',
    'ĐTB HK2',
    'ĐTB cả năm',
    'Xếp loại',
    'Số buổi vắng',
    'Bài tập đã nộp',
    'Nhận xét',
  ]
  const tableRows = rows.map((r, i) => [
    String(i + 1),
    r.student.name,
    r.student.code,
    r.avg1 === null ? '' : r.avg1.toFixed(2),
    r.avg2 === null ? '' : r.avg2.toFixed(2),
    r.avgYear === null ? '' : r.avgYear.toFixed(2),
    r.rank === '—' ? '' : r.rank,
    String(r.absent),
    `${r.homeworkSubmitted}/${r.homeworkTotal}`,
    r.comment,
  ])
  return { title: `Báo cáo tổng kết cuối kỳ — Lớp ${className}`, headers, rows: tableRows }
}
