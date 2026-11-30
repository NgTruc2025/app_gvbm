import type { LessonPlanAttachment } from './types'
import { uid } from './types'

/** Dung lượng tối đa cho một tệp đính kèm: 15 MB. */
export const MAX_ATTACHMENT_SIZE = 15 * 1024 * 1024

/**
 * Ngưỡng cảnh báo dung lượng: tệp lưu trong localStorage (thường chỉ chứa
 * được khoảng 5 MB cho cả app). Khi tổng dung lượng tệp đính kèm vượt ngưỡng
 * này thì cảnh báo người dùng, tránh lỗi lưu không được.
 */
export const ATTACHMENT_STORAGE_WARN_SIZE = 3 * 1024 * 1024

export type AttachmentKind = 'pdf' | 'image' | 'other'

export function attachmentKind(mime: string, name: string): AttachmentKind {
  if (mime === 'application/pdf' || name.toLowerCase().endsWith('.pdf')) return 'pdf'
  if (mime.startsWith('image/')) return 'image'
  return 'other'
}

/** Nhãn loại tệp ngắn gọn để hiển thị, ví dụ "PDF", "Ảnh", "Word", "Excel". */
export function attachmentTypeLabel(mime: string, name: string): string {
  const ext = name.split('.').pop()?.toLowerCase() ?? ''
  if (attachmentKind(mime, name) === 'pdf') return 'PDF'
  if (attachmentKind(mime, name) === 'image') return 'Ảnh'
  if (['doc', 'docx'].includes(ext)) return 'Word'
  if (['ppt', 'pptx'].includes(ext)) return 'PowerPoint'
  if (['xls', 'xlsx', 'csv'].includes(ext)) return 'Excel'
  if (ext) return ext.toUpperCase()
  return mime || 'Tệp'
}

/** Định dạng dung lượng sang "123 KB" / "2,4 MB". */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`
}

/** Đọc các tệp đã chọn thành data URL để lưu cùng dữ liệu app. */
export function readFilesAsAttachments(
  lessonPlanId: string,
  files: File[],
): Promise<LessonPlanAttachment[]> {
  return Promise.all(
    files.map(
      (file) =>
        new Promise<LessonPlanAttachment>((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () =>
            resolve({
              id: uid(),
              lessonPlanId,
              name: file.name,
              mime: file.type || 'application/octet-stream',
              size: file.size,
              dataUrl: String(reader.result ?? ''),
              uploadedAt: new Date().toISOString(),
            })
          reader.onerror = () => reject(new Error(`Không đọc được tệp ${file.name}`))
          reader.readAsDataURL(file)
        }),
    ),
  )
}
