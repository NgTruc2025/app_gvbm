import type { AppData, ClassItem, TimetableEntry } from './types'

/**
 * Dữ liệu mẫu có sẵn — đúng thời khóa biểu người dùng đã gửi.
 * 9 lớp môn TIN, 18 tiết buổi sáng, Thứ 7 trống.
 * Học sinh, điểm, giáo án, công việc bắt đầu trống.
 */
const CLASS_NAMES = ['11X7', '11T6', '11X3', '12T7', '12T9', '12T10', '11T8', '12T8', '11X5']

// [thứ (2 = Thứ 2), tiết, tên lớp]
const SEED_LESSONS: [number, number, string][] = [
  [2, 1, '11X7'],
  [2, 2, '12T10'],
  [2, 3, '12T8'],
  [3, 1, '11T6'],
  [3, 2, '11X7'],
  [3, 3, '12T7'],
  [4, 1, '11X3'],
  [4, 2, '11T8'],
  [4, 3, '11T8'],
  [4, 4, '11X5'],
  [4, 5, '11T6'],
  [5, 1, '12T7'],
  [5, 3, '12T8'],
  [5, 4, '11X3'],
  [5, 5, '11X5'],
  [6, 1, '12T9'],
  [6, 2, '12T9'],
  [6, 3, '12T10'],
]

export function seedData(): AppData {
  const classes: ClassItem[] = CLASS_NAMES.map((name) => ({
    id: `lop-${name.toLowerCase()}`,
    name,
    subject: 'TIN',
    schoolYear: '',
    note: '',
  }))
  const classIdByName = new Map(classes.map((c) => [c.name, c.id]))

  const timetable: TimetableEntry[] = SEED_LESSONS.map(([weekday, period, className], i) => ({
    id: `tkb-${i + 1}`,
    classId: classIdByName.get(className) ?? '',
    weekday,
    period,
    session: 'sang',
    room: '',
    note: '',
  }))

  return {
    classes,
    students: [],
    timetable,
    grades: [],
    attendance: [],
    lessonPlans: [],
    lessonPlanAttachments: [],
    exams: [],
    homework: [],
    homeworkSubmissions: [],
    tasks: [],
    // Phòng máy bắt đầu trống: giáo viên tự tạo phòng và máy của mình.
    labRooms: [],
    labMachines: [],
    labActivities: [],
    labRepairs: [],
    labBookings: [],
    labEquipment: [],
  }
}
