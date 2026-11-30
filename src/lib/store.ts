import { useCallback, useEffect, useState } from 'react'
import { seedData } from './seed'
import type {
  AppData,
  Attendance,
  ClassItem,
  Grade,
  LabBooking,
  LabEquipment,
  LabMachine,
  LabRepair,
  LabRoom,
  LessonPlan,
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
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      labRooms: Array.isArray(parsed.labRooms) ? parsed.labRooms : [],
      labMachines: Array.isArray(parsed.labMachines) ? parsed.labMachines : [],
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
  saveAttendance: (classId: string, date: string, rows: Attendance[]) => void
  addLessonPlan: (p: LessonPlan) => void
  updateLessonPlan: (p: LessonPlan) => void
  deleteLessonPlan: (id: string) => void
  addTask: (t: TaskItem) => void
  updateTask: (t: TaskItem) => void
  deleteTask: (id: string) => void
  addLabRoom: (r: LabRoom) => void
  updateLabRoom: (r: LabRoom) => void
  deleteLabRoom: (id: string) => void
  addLabMachines: (list: LabMachine[]) => void
  updateLabMachine: (m: LabMachine) => void
  deleteLabMachine: (id: string) => void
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
      patch((d) => ({
        ...d,
        classes: d.classes.filter((x) => x.id !== id),
        students: d.students.filter((x) => x.classId !== id),
        timetable: d.timetable.filter((x) => x.classId !== id),
        grades: d.grades.filter((x) => x.classId !== id),
        attendance: d.attendance.filter((x) => x.classId !== id),
        lessonPlans: d.lessonPlans.filter((x) => x.classId !== id),
      })),
    addStudents: (list) => patch((d) => ({ ...d, students: [...d.students, ...list] })),
    updateStudent: (s) =>
      patch((d) => ({ ...d, students: d.students.map((x) => (x.id === s.id ? s : x)) })),
    deleteStudent: (id) =>
      patch((d) => ({
        ...d,
        students: d.students.filter((x) => x.id !== id),
        grades: d.grades.filter((x) => x.studentId !== id),
        attendance: d.attendance.filter((x) => x.studentId !== id),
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
      patch((d) => ({ ...d, lessonPlans: d.lessonPlans.filter((x) => x.id !== id) })),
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
          labBookings: d.labBookings.filter((x) => x.roomId !== id),
          labEquipment: d.labEquipment.filter((x) => x.roomId !== id),
          labRepairs: d.labRepairs.filter(
            (x) => !((x.targetKind === 'may' && machineIds.has(x.targetId)) || (x.targetKind === 'thiet-bi' && equipmentIds.has(x.targetId))),
          ),
        }
      }),
    addLabMachines: (list) => patch((d) => ({ ...d, labMachines: [...d.labMachines, ...list] })),
    updateLabMachine: (m) =>
      patch((d) => ({ ...d, labMachines: d.labMachines.map((x) => (x.id === m.id ? m : x)) })),
    deleteLabMachine: (id) =>
      patch((d) => ({
        ...d,
        labMachines: d.labMachines.filter((x) => x.id !== id),
        labRepairs: d.labRepairs.filter((x) => !(x.targetKind === 'may' && x.targetId === id)),
      })),
    addLabRepair: (r) =>
      patch((d) => {
        const next = { ...d, labRepairs: [...d.labRepairs, r] }
        return r.targetKind === 'may' && r.targetId ? syncMachineStatus(next, r.targetId) : next
      }),
    updateLabRepair: (r) =>
      patch((d) => {
        const next = { ...d, labRepairs: d.labRepairs.map((x) => (x.id === r.id ? r : x)) }
        return r.targetKind === 'may' && r.targetId ? syncMachineStatus(next, r.targetId) : next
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
