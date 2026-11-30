export type Session = 'sang' | 'chieu'
export type AttendanceStatus = 'co-mat' | 'vang-co-phep' | 'vang-khong-phep' | 'di-muon'
export type GradeType = 'tx' | 'gk' | 'ck'
export type Semester = 'HK1' | 'HK2'
export type LessonPlanStatus = 'chua-soan' | 'dang-soan' | 'da-soan' | 'da-day'
export type ExamStatus = 'sap-dien-ra' | 'da-kiem-tra' | 'da-cham'
export type HomeworkSubmissionStatus = 'da-nop' | 'nop-muon' | 'chua-dat' | 'chua-nop'
export type Priority = 'thap' | 'trung-binh' | 'cao'
export type LabMachineStatus = 'tot' | 'dang-dung' | 'hong' | 'dang-sua'
export type LabRepairStatus = 'dang-mo' | 'dang-sua' | 'da-xong'
export type LabEquipmentKind = 'thiet-bi' | 'phan-mem'
export type LabEquipmentStatus = 'tot' | 'hong' | 'dang-sua' | 'can-xu-ly'

export interface ClassItem {
  id: string
  name: string
  subject: string
  schoolYear: string
  note: string
}

export interface Student {
  id: string
  classId: string
  name: string
  code: string
  gender: string
  note: string
}

export interface TimetableEntry {
  id: string
  classId: string
  /** 2 = Thứ 2, ..., 7 = Thứ 7, 8 = Chủ nhật */
  weekday: number
  period: number
  session: Session
  room: string
  note: string
}

export interface Grade {
  id: string
  studentId: string
  classId: string
  semester: Semester
  type: GradeType
  score: number
  label: string
}

export interface Attendance {
  id: string
  classId: string
  date: string // YYYY-MM-DD
  studentId: string
  status: AttendanceStatus
}

export interface LessonPlan {
  id: string
  classId: string
  title: string
  date: string // YYYY-MM-DD, có thể rỗng
  status: LessonPlanStatus
  content: string
}

/**
 * Tệp đính kèm của một bài dạy trong Giáo án. Nội dung tệp lưu dạng data URL
 * (base64) cùng dữ liệu app trong localStorage, tối đa 15 MB/tệp.
 */
export interface LessonPlanAttachment {
  id: string
  lessonPlanId: string
  name: string
  mime: string
  size: number // byte
  dataUrl: string
  /** Thời điểm tải lên, ISO datetime. */
  uploadedAt: string
}

/** Bài kiểm tra của một lớp. Nối với cột điểm cùng tên trong Sổ điểm (khớp theo tên bài = tên cột, cùng lớp + học kỳ + loại điểm). */
export interface Exam {
  id: string
  classId: string
  title: string
  semester: Semester
  type: GradeType
  date: string // YYYY-MM-DD, có thể rỗng
  durationMinutes: number // 0 = không ghi thời lượng
  scale: number // thang điểm, mặc định 10
  status: ExamStatus
}

/** Bài tập về nhà giao cho một lớp; có thể gắn với một bài trong Giáo án. */
export interface Homework {
  id: string
  classId: string
  title: string
  content: string
  lessonPlanId: string // rỗng = không gắn giáo án
  dueDate: string // YYYY-MM-DD, có thể rỗng
}

/** Một dòng theo dõi nộp bài của một học sinh cho một bài tập. */
export interface HomeworkSubmission {
  id: string
  homeworkId: string
  studentId: string
  status: HomeworkSubmissionStatus
  score: number | null
  submittedDate: string // YYYY-MM-DD, có thể rỗng
  note: string
}

export interface TaskItem {
  id: string
  title: string
  category: string
  dueDate: string // YYYY-MM-DD, có thể rỗng
  priority: Priority
  done: boolean
}

export interface LabRoom {
  id: string
  name: string
  location: string
  capacity: number
  note: string
}

export interface LabMachine {
  id: string
  roomId: string
  name: string
  config: string
  status: LabMachineStatus
  /** Mã QR duy nhất của máy, ví dụ "MAY-A1B2C3". Rỗng với máy cũ chưa được gán mã. */
  qrCode: string
}

export type LabMachineActivityKind =
  | 'tao-may'
  | 'gan-qr'
  | 'doi-trang-thai'
  | 'bao-hong'
  | 'sua-xong'
  | 'quet-qr'
  | 'kiem-tra'
  | 've-sinh'
  | 'cai-dat'
  | 'su-dung'
  | 'khac'

export interface LabMachineActivity {
  id: string
  machineId: string
  kind: LabMachineActivityKind
  note: string
  /** Thời điểm ghi, ISO datetime. */
  createdAt: string
}

export interface LabRepair {
  id: string
  /** id máy hoặc thiết bị; rỗng khi báo hỏng chung */
  targetId: string
  targetKind: 'may' | 'thiet-bi' | 'khac'
  targetLabel: string
  reportDate: string // YYYY-MM-DD
  reporter: string
  handler: string
  cost: number // VNĐ
  doneDate: string // YYYY-MM-DD, có thể rỗng
  solution: string
  status: LabRepairStatus
}

export interface LabBooking {
  id: string
  roomId: string
  date: string // YYYY-MM-DD
  session: Session
  /** 0 = cả buổi, 1–12 = tiết cụ thể */
  period: number
  className: string
  borrower: string
  note: string
}

export interface LabEquipment {
  id: string
  roomId: string
  name: string
  kind: LabEquipmentKind
  quantity: number
  yearBought: string
  licenseNote: string
  status: LabEquipmentStatus
  note: string
}

export interface AppData {
  classes: ClassItem[]
  students: Student[]
  timetable: TimetableEntry[]
  grades: Grade[]
  attendance: Attendance[]
  lessonPlans: LessonPlan[]
  lessonPlanAttachments: LessonPlanAttachment[]
  exams: Exam[]
  homework: Homework[]
  homeworkSubmissions: HomeworkSubmission[]
  tasks: TaskItem[]
  labRooms: LabRoom[]
  labMachines: LabMachine[]
  labActivities: LabMachineActivity[]
  labRepairs: LabRepair[]
  labBookings: LabBooking[]
  labEquipment: LabEquipment[]
}

export const WEEKDAYS: { value: number; label: string }[] = [
  { value: 2, label: 'Thứ 2' },
  { value: 3, label: 'Thứ 3' },
  { value: 4, label: 'Thứ 4' },
  { value: 5, label: 'Thứ 5' },
  { value: 6, label: 'Thứ 6' },
  { value: 7, label: 'Thứ 7' },
]

export const ATTENDANCE_LABELS: Record<AttendanceStatus, string> = {
  'co-mat': 'Có mặt',
  'vang-co-phep': 'Vắng có phép',
  'vang-khong-phep': 'Vắng không phép',
  'di-muon': 'Đi muộn',
}

export const GRADE_LABELS: Record<GradeType, string> = {
  tx: 'Thường xuyên (×1)',
  gk: 'Giữa kỳ (×2)',
  ck: 'Cuối kỳ (×3)',
}

export const GRADE_WEIGHTS: Record<GradeType, number> = { tx: 1, gk: 2, ck: 3 }

export const LESSON_PLAN_LABELS: Record<LessonPlanStatus, string> = {
  'chua-soan': 'Chưa soạn',
  'dang-soan': 'Đang soạn',
  'da-soan': 'Đã soạn',
  'da-day': 'Đã dạy',
}

export const EXAM_LABELS: Record<ExamStatus, string> = {
  'sap-dien-ra': 'Sắp diễn ra',
  'da-kiem-tra': 'Đã kiểm tra',
  'da-cham': 'Đã chấm',
}

export const HOMEWORK_SUBMISSION_LABELS: Record<HomeworkSubmissionStatus, string> = {
  'da-nop': 'Đã nộp',
  'nop-muon': 'Nộp muộn',
  'chua-dat': 'Chưa đạt',
  'chua-nop': 'Chưa nộp',
}

export const PRIORITY_LABELS: Record<Priority, string> = {
  thap: 'Thấp',
  'trung-binh': 'Trung bình',
  cao: 'Cao',
}

export const LAB_MACHINE_LABELS: Record<LabMachineStatus, string> = {
  tot: 'Tốt',
  'dang-dung': 'Đang dùng',
  hong: 'Hỏng',
  'dang-sua': 'Đang sửa',
}

export const LAB_ACTIVITY_LABELS: Record<LabMachineActivityKind, string> = {
  'tao-may': 'Tạo máy',
  'gan-qr': 'Gán mã QR',
  'doi-trang-thai': 'Đổi trạng thái',
  'bao-hong': 'Báo hỏng',
  'sua-xong': 'Sửa xong',
  'quet-qr': 'Quét mã QR',
  'kiem-tra': 'Kiểm tra',
  've-sinh': 'Vệ sinh',
  'cai-dat': 'Cài đặt',
  'su-dung': 'Sử dụng',
  khac: 'Khác',
}

export const LAB_REPAIR_LABELS: Record<LabRepairStatus, string> = {
  'dang-mo': 'Đang mở',
  'dang-sua': 'Đang sửa',
  'da-xong': 'Đã xong',
}

export const LAB_EQUIPMENT_LABELS: Record<LabEquipmentStatus, string> = {
  tot: 'Tốt',
  hong: 'Hỏng',
  'dang-sua': 'Đang sửa',
  'can-xu-ly': 'Cần xử lý',
}

export function formatVND(n: number): string {
  return `${n.toLocaleString('vi-VN')} đ`
}

export function uid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`
}

/** Mã QR duy nhất cho một máy, dạng "MAY-XXXXXX", không trùng với các mã đã có. */
export function makeQrCode(existing: string[]): string {
  const taken = new Set(existing)
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  for (let attempt = 0; attempt < 100; attempt++) {
    let code = 'MAY-'
    for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)]
    if (!taken.has(code)) return code
  }
  return `MAY-${Date.now().toString(36).toUpperCase()}`
}

/** Nội dung mã QR in trên nhãn: quét ra mã này để tra cứu máy trong app. */
export function qrPayload(qrCode: string): string {
  return `GVBM-QR:${qrCode}`
}

/** Trích mã QR từ nội dung quét được (chấp nhận cả "GVBM-QR:MAY-XXXXXX" lẫn mã trần). */
export function parseQrPayload(text: string): string | null {
  const t = text.trim().toUpperCase()
  const m = t.match(/MAY-[A-Z0-9]{4,}/)
  return m ? m[0] : null
}

/** Định dạng ISO datetime sang "dd/mm/yyyy hh:mm". */
export function formatDateTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const dd = String(d.getDate()).padStart(2, '0')
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const hh = String(d.getHours()).padStart(2, '0')
  const min = String(d.getMinutes()).padStart(2, '0')
  return `${dd}/${mm}/${d.getFullYear()} ${hh}:${min}`
}

export function todayISO(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Thứ trong tuần theo quy ước của app: 2 = Thứ 2, ..., 8 = Chủ nhật. */
export function todayWeekday(): number {
  const jsDay = new Date().getDay() // 0 = Chủ nhật
  return jsDay === 0 ? 8 : jsDay + 1
}

/** Điểm trung bình có trọng số; trả về null khi chưa có điểm. */
export function averageScore(grades: Grade[]): number | null {
  if (grades.length === 0) return null
  let sum = 0
  let weight = 0
  for (const g of grades) {
    const w = GRADE_WEIGHTS[g.type]
    sum += g.score * w
    weight += w
  }
  return weight === 0 ? null : sum / weight
}

export function rankFromAverage(avg: number | null): string {
  if (avg === null) return '—'
  if (avg >= 8) return 'Giỏi'
  if (avg >= 6.5) return 'Khá'
  if (avg >= 5) return 'Trung bình'
  return 'Yếu'
}
