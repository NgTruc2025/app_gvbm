import { useCallback, useEffect, useState } from 'react'
import { seedData } from './seed'
import type {
  AppData,
  Attendance,
  ClassItem,
  Grade,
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
  resetAll: () => void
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
    resetAll: () => setData(seedData()),
  }
}
