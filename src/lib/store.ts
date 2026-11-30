import { useCallback, useEffect, useState } from 'react'
import { seedData } from './seed'
import { LAB_MACHINE_LABELS, makeQrCode, uid } from './types'
import type {
  AppData,
  LabBooking,
  LabEquipment,
  LabMachine,
  LabMachineActivity,
  LabMachineActivityKind,
  LabRepair,
  LabRoom,
  Attendance,
  ClassItem,
  Exam,
  Grade,
  Homework,
  HomeworkSubmission,
  LessonPlan,
  LessonPlanAttachment,
  Student,
  TaskItem,
  TimetableEntry,
} from './types'

const STORAGE_KEY = 'ql-giao-vien-bo-mon-v1'

function load(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return seedData()
    const parsed = JSON.parse(raw) as Partial<AppData>
    const seed = seedData()
    return {
      classes: Array.isArray(parsed.classes) ? parsed.classes : seed.classes,
      students: Array.isArray(parsed.students) ? parsed.students : [],
      timetable: Array.isArray(parsed.timetable) ? parsed.timetable : seed.timetable,
      grades: Array.isArray(parsed.grades) ? parsed.grades : [],
      attendance: Array.isArray(parsed.attendance) ? parsed.attendance : [],
      lessonPlans: Array.isArray(parsed.lessonPlans) ? parsed.lessonPlans : [],
      lessonPlanAttachments: Array.isArray(parsed.lessonPlanAttachments)
        ? parsed.lessonPlanAttachments
        : [],
      exams: Array.isArray(parsed.exams) ? parsed.exams : [],
      homework: Array.isArray(parsed.homework) ? parsed.homework : [],
      homeworkSubmissions: Array.isArray(parsed.homeworkSubmissions)
        ? parsed.homeworkSubmissions
        : [],
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      labRooms: Array.isArray(parsed.labRooms) ? parsed.labRooms : [],
      // Migration: máy lưu trước khi có mã QR thì bổ sung trường qrCode rỗng.
      labMachines: Array.isArray(parsed.labMachines)
        ? parsed.labMachines.map((m: Partial<LabMachine>) => ({
            ...m,
            qrCode: typeof m.qrCode === 'string' ? m.qrCode : '',
          })) as LabMachine[]
        : [],
      labActivities: Array.isArray(parsed.labActivities) ? parsed.labActivities : [],
      labRepairs: Array.isArray(parsed.labRepairs) ? parsed.labRepairs : [],
      labBookings: Array.isArray(parsed.labBookings) ? parsed.labBookings : [],
      labEquipment: Array.isArray(parsed.labEquipment) ? parsed.labEquipment : [],
    }
  } catch {
    return seedData()
  }
}

export interface Store {
  data: AppData
  addClass: (c: ClassItem) => void
  updateClass: (c: ClassItem) => void
  deleteClass: (id: string) => void
  addStudents: (s: Student[]) => void
  updateStudent: (s: Student) => void
  deleteStudent: (id: string) => void
  addTimetableEntry: (e: TimetableEntry) => void
  updateTimetableEntry: (e: TimetableEntry) => void
  deleteTimetableEntry: (id: string) => void
  addGrade: (g: Grade) => void
  updateGrade: (g: Grade) => void
  deleteGrade: (id: string) => void
  /**
   * Nhập điểm hàng loạt: mỗi mục khớp với điểm đã có cùng học sinh + lớp +
   * học kỳ + loại + tên cột (so tên cột không phân biệt hoa thường) thì cập
   * nhật điểm, chưa có thì thêm mới.
   */
  upsertGrades: (
    list: { studentId: string; classId: string; semester: import('./types').Semester; type: import('./types').GradeType; score: number; label: string }[],
  ) => void
  /**
   * Lưu một cột điểm cho cả lớp: điểm có giá trị thì thêm/cập nhật, ô trống
   * thì xóa điểm cũ của cột đó (dùng khi nạp cột cũ lên sửa).
   */
  saveGradeColumn: (
    classId: string,
    semester: import('./types').Semester,
    type: import('./types').GradeType,
    label: string,
    entries: { studentId: string; score: number | null }[],
  ) => void
  saveAttendance: (classId: string, date: string, rows: Attendance[]) => void
  addLessonPlan: (p: LessonPlan) => void
  updateLessonPlan: (p: LessonPlan) => void
  deleteLessonPlan: (id: string) => void
  /** Đính kèm tệp vào một bài dạy (tối đa 15 MB/tệp). */
  addLessonPlanAttachments: (list: LessonPlanAttachment[]) => void
  deleteLessonPlanAttachment: (id: string) => void
  addExam: (e: Exam) => void
  updateExam: (e: Exam) => void
  deleteExam: (id: string) => void
  addHomework: (h: Homework) => void
  updateHomework: (h: Homework) => void
  deleteHomework: (id: string) => void
  /** Lưu toàn bộ bảng nộp bài của một bài tập (mỗi học sinh một dòng). */
  saveHomeworkSubmissions: (homeworkId: string, rows: HomeworkSubmission[]) => void
  addTask: (t: TaskItem) => void
  updateTask: (t: TaskItem) => void
  deleteTask: (id: string) => void
  addLabRoom: (r: LabRoom) => void
  updateLabRoom: (r: LabRoom) => void
  deleteLabRoom: (id: string) => void
  addLabMachines: (list: LabMachine[]) => void
  updateLabMachine: (m: LabMachine) => void
  deleteLabMachine: (id: string) => void
  /** Gán mã QR duy nhất cho mọi máy chưa có mã (không ghi đè mã đã có). */
  assignQrCodes: (roomId?: string) => void
  addLabActivity: (a: LabMachineActivity) => void
  deleteLabActivity: (id: string) => void
  /** Ghi một lần quét mã QR vào nhật ký của máy. */
  logQrScan: (machineId: string) => void
  addLabRepair: (r: LabRepair) => void
  updateLabRepair: (r: LabRepair) => void
  deleteLabRepair: (id: string) => void
  addLabBooking: (b: LabBooking) => void
  updateLabBooking: (b: LabBooking) => void
  deleteLabBooking: (id: string) => void
  addLabEquipment: (e: LabEquipment) => void
  updateLabEquipment: (e: LabEquipment) => void
  deleteLabEquipment: (id: string) => void
  resetAll: () => void
}

function logActivity(
  d: AppData,
  machineId: string,
  kind: LabMachineActivityKind,
  note: string,
): AppData {
  const entry: LabMachineActivity = {
    id: uid(),
    machineId,
    kind,
    note,
    createdAt: new Date().toISOString(),
  }
  return { ...d, labActivities: [...d.labActivities, entry] }
}

/** Gán mã QR duy nhất cho các máy chưa có mã; trả về dữ liệu đã cập nhật. */
function assignMissingQr(d: AppData, roomId?: string): AppData {
  const taken = new Set(d.labMachines.map((m) => m.qrCode).filter(Boolean))
  let next = d
  for (const m of d.labMachines) {
    if (m.qrCode || (roomId && m.roomId !== roomId)) continue
    const code = makeQrCode([...taken])
    taken.add(code)
    next = {
      ...next,
      labMachines: next.labMachines.map((x) => (x.id === m.id ? { ...x, qrCode: code } : x)),
    }
    next = logActivity(next, m.id, 'gan-qr', `Đã gán mã QR ${code}`)
  }
  return next
}

/** Đồng bộ tình trạng máy theo phiếu sửa đang mở của máy đó. */
function syncMachineStatus(d: AppData, machineId: string): AppData {
  const open = d.labRepairs.filter(
    (r) => r.targetKind === 'may' && r.targetId === machineId && r.status !== 'da-xong',
  )
  const machines = d.labMachines.map((m) => {
    if (m.id !== machineId) return m
    if (open.some((r) => r.status === 'dang-sua')) return { ...m, status: 'dang-sua' as const }
    if (open.length > 0) return { ...m, status: 'hong' as const }
    return { ...m, status: 'tot' as const }
  })
  return { ...d, labMachines: machines }
}

export function useStore(): Store {
  const [data, setData] = useState<AppData>(load)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    } catch {
      // localStorage đầy hoặc không khả dụng: dữ liệu chỉ giữ trong phiên.
    }
  }, [data])

  const patch = useCallback((fn: (d: AppData) => AppData) => {
    setData((prev) => fn(prev))
  }, [])

  return {
    data,
    addClass: (c) => patch((d) => ({ ...d, classes: [...d.classes, c] })),
    updateClass: (c) =>
      patch((d) => ({ ...d, classes: d.classes.map((x) => (x.id === c.id ? c : x)) })),
    deleteClass: (id) =>
      patch((d) => {
        const homeworkIds = new Set(d.homework.filter((h) => h.classId === id).map((h) => h.id))
        const planIds = new Set(d.lessonPlans.filter((p) => p.classId === id).map((p) => p.id))
        return {
          ...d,
          classes: d.classes.filter((x) => x.id !== id),
          students: d.students.filter((x) => x.classId !== id),
          timetable: d.timetable.filter((x) => x.classId !== id),
          grades: d.grades.filter((x) => x.classId !== id),
          attendance: d.attendance.filter((x) => x.classId !== id),
          lessonPlans: d.lessonPlans.filter((x) => x.classId !== id),
          lessonPlanAttachments: d.lessonPlanAttachments.filter(
            (x) => !planIds.has(x.lessonPlanId),
          ),
          exams: d.exams.filter((x) => x.classId !== id),
          homework: d.homework.filter((x) => x.classId !== id),
          homeworkSubmissions: d.homeworkSubmissions.filter((x) => !homeworkIds.has(x.homeworkId)),
        }
      }),
    addStudents: (list) => patch((d) => ({ ...d, students: [...d.students, ...list] })),
    updateStudent: (s) =>
      patch((d) => ({ ...d, students: d.students.map((x) => (x.id === s.id ? s : x)) })),
    deleteStudent: (id) =>
      patch((d) => ({
        ...d,
        students: d.students.filter((x) => x.id !== id),
        grades: d.grades.filter((x) => x.studentId !== id),
        attendance: d.attendance.filter((x) => x.studentId !== id),
        homeworkSubmissions: d.homeworkSubmissions.filter((x) => x.studentId !== id),
      })),
    addTimetableEntry: (e) => patch((d) => ({ ...d, timetable: [...d.timetable, e] })),
    updateTimetableEntry: (e) =>
      patch((d) => ({ ...d, timetable: d.timetable.map((x) => (x.id === e.id ? e : x)) })),
    deleteTimetableEntry: (id) =>
      patch((d) => ({ ...d, timetable: d.timetable.filter((x) => x.id !== id) })),
    addGrade: (g) => patch((d) => ({ ...d, grades: [...d.grades, g] })),
    updateGrade: (g) =>
      patch((d) => ({ ...d, grades: d.grades.map((x) => (x.id === g.id ? g : x)) })),
    deleteGrade: (id) => patch((d) => ({ ...d, grades: d.grades.filter((x) => x.id !== id) })),
    upsertGrades: (list) =>
      patch((d) => {
        let grades = [...d.grades]
        for (const item of list) {
          const label = item.label.trim()
          const idx = grades.findIndex(
            (g) =>
              g.studentId === item.studentId &&
              g.classId === item.classId &&
              g.semester === item.semester &&
              g.type === item.type &&
              g.label.trim().toLowerCase() === label.toLowerCase(),
          )
          if (idx >= 0) grades[idx] = { ...grades[idx], score: item.score, label }
          else grades.push({ id: uid(), ...item, label })
        }
        return { ...d, grades }
      }),
    saveGradeColumn: (classId, semester, type, label, entries) =>
      patch((d) => {
        const cleanLabel = label.trim()
        const byStudent = new Map(entries.map((e) => [e.studentId, e.score]))
        let grades = d.grades.filter(
          (g) =>
            !(
              g.classId === classId &&
              g.semester === semester &&
              g.type === type &&
              g.label.trim().toLowerCase() === cleanLabel.toLowerCase()
            ),
        )
        for (const [studentId, score] of byStudent) {
          if (score === null) continue
          grades.push({ id: uid(), studentId, classId, semester, type, score, label: cleanLabel })
        }
        return { ...d, grades }
      }),
    saveAttendance: (classId, date, rows) =>
      patch((d) => ({
        ...d,
        attendance: [
          ...d.attendance.filter((x) => !(x.classId === classId && x.date === date)),
          ...rows,
        ],
      })),
    addLessonPlan: (p) => patch((d) => ({ ...d, lessonPlans: [...d.lessonPlans, p] })),
    updateLessonPlan: (p) =>
      patch((d) => ({ ...d, lessonPlans: d.lessonPlans.map((x) => (x.id === p.id ? p : x)) })),
    deleteLessonPlan: (id) =>
      patch((d) => ({
        ...d,
        lessonPlans: d.lessonPlans.filter((x) => x.id !== id),
        // Xóa bài dạy cũng xóa luôn các tệp đính kèm của bài đó.
        lessonPlanAttachments: d.lessonPlanAttachments.filter((x) => x.lessonPlanId !== id),
        homework: d.homework.map((h) => (h.lessonPlanId === id ? { ...h, lessonPlanId: '' } : h)),
      })),
    addLessonPlanAttachments: (list) =>
      patch((d) => ({ ...d, lessonPlanAttachments: [...d.lessonPlanAttachments, ...list] })),
    deleteLessonPlanAttachment: (id) =>
      patch((d) => ({
        ...d,
        lessonPlanAttachments: d.lessonPlanAttachments.filter((x) => x.id !== id),
      })),
    addExam: (e) => patch((d) => ({ ...d, exams: [...d.exams, e] })),
    updateExam: (e) =>
      patch((d) => ({ ...d, exams: d.exams.map((x) => (x.id === e.id ? e : x)) })),
    deleteExam: (id) => patch((d) => ({ ...d, exams: d.exams.filter((x) => x.id !== id) })),
    addHomework: (h) => patch((d) => ({ ...d, homework: [...d.homework, h] })),
    updateHomework: (h) =>
      patch((d) => ({ ...d, homework: d.homework.map((x) => (x.id === h.id ? h : x)) })),
    deleteHomework: (id) =>
      patch((d) => ({
        ...d,
        homework: d.homework.filter((x) => x.id !== id),
        homeworkSubmissions: d.homeworkSubmissions.filter((x) => x.homeworkId !== id),
      })),
    saveHomeworkSubmissions: (homeworkId, rows) =>
      patch((d) => ({
        ...d,
        homeworkSubmissions: [
          ...d.homeworkSubmissions.filter((x) => x.homeworkId !== homeworkId),
          ...rows,
        ],
      })),
    addTask: (t) => patch((d) => ({ ...d, tasks: [...d.tasks, t] })),
    updateTask: (t) =>
      patch((d) => ({ ...d, tasks: d.tasks.map((x) => (x.id === t.id ? t : x)) })),
    deleteTask: (id) => patch((d) => ({ ...d, tasks: d.tasks.filter((x) => x.id !== id) })),
    addLabRoom: (r) => patch((d) => ({ ...d, labRooms: [...d.labRooms, r] })),
    updateLabRoom: (r) =>
      patch((d) => ({ ...d, labRooms: d.labRooms.map((x) => (x.id === r.id ? r : x)) })),
    deleteLabRoom: (id) =>
      patch((d) => {
        const machineIds = new Set(d.labMachines.filter((m) => m.roomId === id).map((m) => m.id))
        const equipmentIds = new Set(d.labEquipment.filter((e) => e.roomId === id).map((e) => e.id))
        return {
          ...d,
          labRooms: d.labRooms.filter((x) => x.id !== id),
          labMachines: d.labMachines.filter((x) => x.roomId !== id),
          labActivities: d.labActivities.filter((x) => !machineIds.has(x.machineId)),
          labBookings: d.labBookings.filter((x) => x.roomId !== id),
          labEquipment: d.labEquipment.filter((x) => x.roomId !== id),
          labRepairs: d.labRepairs.filter(
            (x) => !((x.targetKind === 'may' && machineIds.has(x.targetId)) || (x.targetKind === 'thiet-bi' && equipmentIds.has(x.targetId))),
          ),
        }
      }),
    addLabMachines: (list) =>
      patch((d) => {
        // Máy mới tự có mã QR duy nhất; ghi nhật ký tạo máy + gán mã QR.
        const taken = new Set(d.labMachines.map((m) => m.qrCode).filter(Boolean))
        const withQr = list.map((m) => {
          if (m.qrCode) return m
          const code = makeQrCode([...taken])
          taken.add(code)
          return { ...m, qrCode: code }
        })
        let next: AppData = { ...d, labMachines: [...d.labMachines, ...withQr] }
        for (const m of withQr) {
          next = logActivity(next, m.id, 'tao-may', `Đã tạo máy ${m.name}`)
          if (m.qrCode) next = logActivity(next, m.id, 'gan-qr', `Đã gán mã QR ${m.qrCode}`)
        }
        return next
      }),
    updateLabMachine: (m) =>
      patch((d) => {
        const prev = d.labMachines.find((x) => x.id === m.id)
        let next: AppData = { ...d, labMachines: d.labMachines.map((x) => (x.id === m.id ? m : x)) }
        if (prev && prev.status !== m.status) {
          next = logActivity(
            next,
            m.id,
            'doi-trang-thai',
            `Đổi trạng thái: ${LAB_MACHINE_LABELS[prev.status]} → ${LAB_MACHINE_LABELS[m.status]}`,
          )
        }
        if (prev && !prev.qrCode && m.qrCode) {
          next = logActivity(next, m.id, 'gan-qr', `Đã gán mã QR ${m.qrCode}`)
        }
        return next
      }),
    assignQrCodes: (roomId) => patch((d) => assignMissingQr(d, roomId)),
    addLabActivity: (a) => patch((d) => ({ ...d, labActivities: [...d.labActivities, a] })),
    deleteLabActivity: (id) =>
      patch((d) => ({ ...d, labActivities: d.labActivities.filter((x) => x.id !== id) })),
    logQrScan: (machineId) =>
      patch((d) => {
        const m = d.labMachines.find((x) => x.id === machineId)
        return logActivity(d, machineId, 'quet-qr', m ? `Đã quét mã QR của ${m.name}` : 'Đã quét mã QR')
      }),
    deleteLabMachine: (id) =>
      patch((d) => ({
        ...d,
        labMachines: d.labMachines.filter((x) => x.id !== id),
        labActivities: d.labActivities.filter((x) => x.machineId !== id),
        labRepairs: d.labRepairs.filter((x) => !(x.targetKind === 'may' && x.targetId === id)),
      })),
    addLabRepair: (r) =>
      patch((d) => {
        let next = { ...d, labRepairs: [...d.labRepairs, r] }
        if (r.targetKind === 'may' && r.targetId) {
          next = syncMachineStatus(next, r.targetId)
          next = logActivity(next, r.targetId, 'bao-hong', `Báo hỏng: ${r.targetLabel}${r.solution ? ` — ${r.solution}` : ''}`)
        }
        return next
      }),
    updateLabRepair: (r) =>
      patch((d) => {
        const prev = d.labRepairs.find((x) => x.id === r.id)
        let next = { ...d, labRepairs: d.labRepairs.map((x) => (x.id === r.id ? r : x)) }
        if (r.targetKind === 'may' && r.targetId) {
          next = syncMachineStatus(next, r.targetId)
          if (prev && prev.status !== 'da-xong' && r.status === 'da-xong') {
            next = logActivity(
              next,
              r.targetId,
              'sua-xong',
              `Đã sửa xong: ${r.targetLabel}${r.cost ? ` · Chi phí ${r.cost.toLocaleString('vi-VN')} đ` : ''}${r.solution ? ` · ${r.solution}` : ''}`,
            )
          }
        }
        return next
      }),
    deleteLabRepair: (id) =>
      patch((d) => {
        const removed = d.labRepairs.find((x) => x.id === id)
        const next = { ...d, labRepairs: d.labRepairs.filter((x) => x.id !== id) }
        return removed && removed.targetKind === 'may' && removed.targetId
          ? syncMachineStatus(next, removed.targetId)
          : next
      }),
    addLabBooking: (b) => patch((d) => ({ ...d, labBookings: [...d.labBookings, b] })),
    updateLabBooking: (b) =>
      patch((d) => ({ ...d, labBookings: d.labBookings.map((x) => (x.id === b.id ? b : x)) })),
    deleteLabBooking: (id) =>
      patch((d) => ({ ...d, labBookings: d.labBookings.filter((x) => x.id !== id) })),
    addLabEquipment: (e) => patch((d) => ({ ...d, labEquipment: [...d.labEquipment, e] })),
    updateLabEquipment: (e) =>
      patch((d) => ({ ...d, labEquipment: d.labEquipment.map((x) => (x.id === e.id ? e : x)) })),
    deleteLabEquipment: (id) =>
      patch((d) => ({
        ...d,
        labEquipment: d.labEquipment.filter((x) => x.id !== id),
        labRepairs: d.labRepairs.filter((x) => !(x.targetKind === 'thiet-bi' && x.targetId === id)),
      })),
    resetAll: () => setData(seedData()),
  }
}
