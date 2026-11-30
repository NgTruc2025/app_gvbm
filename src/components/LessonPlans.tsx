import { useMemo, useState } from 'react'
import type { AppData, LessonPlanAttachment, LessonPlanStatus } from '../lib/types'
import { LESSON_PLAN_LABELS, formatDateTime, uid } from '../lib/types'
import type { Store } from '../lib/store'
import {
  ATTACHMENT_STORAGE_WARN_SIZE,
  MAX_ATTACHMENT_SIZE,
  attachmentKind,
  attachmentTypeLabel,
  formatFileSize,
  readFilesAsAttachments,
} from '../lib/attachments'
import { Badge, Card, EmptyState } from './ui'

interface Props {
  data: AppData
  store: Store
}

const STATUS_TONE: Record<LessonPlanStatus, 'gray' | 'amber' | 'blue' | 'green'> = {
  'chua-soan': 'gray',
  'dang-soan': 'amber',
  'da-soan': 'blue',
  'da-day': 'green',
}

export default function LessonPlans({ data, store }: Props) {
  const [classId, setClassId] = useState(data.classes[0]?.id ?? '')
  const [title, setTitle] = useState('')
  const [date, setDate] = useState('')
  const [content, setContent] = useState('')
  const [filter, setFilter] = useState<'all' | LessonPlanStatus>('all')
  const [viewingId, setViewingId] = useState('')
  const [uploadError, setUploadError] = useState('')

  const plans = useMemo(() => {
    const list = [...data.lessonPlans].sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    return filter === 'all' ? list : list.filter((p) => p.status === filter)
  }, [data.lessonPlans, filter])

  const classById = new Map(data.classes.map((c) => [c.id, c]))
  const attachmentsByPlan = useMemo(() => {
    const map = new Map<string, LessonPlanAttachment[]>()
    for (const a of data.lessonPlanAttachments) {
      const list = map.get(a.lessonPlanId) ?? []
      list.push(a)
      map.set(a.lessonPlanId, list)
    }
    return map
  }, [data.lessonPlanAttachments])

  const totalAttachmentSize = data.lessonPlanAttachments.reduce((sum, a) => sum + a.size, 0)
  const viewing = data.lessonPlanAttachments.find((a) => a.id === viewingId)

  function addPlan() {
    if (!title.trim() || !classId) return
    store.addLessonPlan({
      id: uid(),
      classId,
      title: title.trim(),
      date,
      status: 'chua-soan',
      content: content.trim(),
    })
    setTitle('')
    setDate('')
    setContent('')
  }

  async function handleFiles(planId: string, files: FileList | null) {
    setUploadError('')
    if (!files || files.length === 0) return
    const tooBig = [...files].filter((f) => f.size > MAX_ATTACHMENT_SIZE)
    const okFiles = [...files].filter((f) => f.size <= MAX_ATTACHMENT_SIZE)
    if (tooBig.length > 0) {
      setUploadError(
        `Tệp quá 15 MB, không tải lên được: ${tooBig.map((f) => f.name).join(', ')}.`,
      )
    }
    if (okFiles.length === 0) return
    // Data URL lưu trong localStorage phình thêm ~1/3 so với tệp gốc, mà
    // localStorage thường chỉ chứa được khoảng 5 MB cho cả app.
    const projected = (totalAttachmentSize + okFiles.reduce((s, f) => s + f.size, 0)) * 1.34
    if (projected > 5 * 1024 * 1024) {
      setUploadError(
        'Tổng dung lượng tệp đính kèm sắp vượt giới hạn lưu trữ của trình duyệt (localStorage, khoảng 5 MB). Hãy xóa bớt tệp cũ hoặc dùng tệp nhỏ hơn rồi tải lại.',
      )
      return
    }
    try {
      const attachments = await readFilesAsAttachments(planId, okFiles)
      store.addLessonPlanAttachments(attachments)
    } catch {
      setUploadError('Không đọc được một số tệp, hãy thử lại.')
    }
  }

  return (
    <div>
      <Card>
        <h2>Giáo án</h2>
        <p className="muted">Theo dõi trạng thái: Chưa soạn → Đang soạn → Đã soạn → Đã dạy.</p>
        <div className="form-row">
          <div>
            <label htmlFor="plan-class">Lớp</label>
            <select id="plan-class" value={classId} onChange={(e) => setClassId(e.target.value)}>
              {data.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — {c.subject}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="plan-title">Tên bài / giáo án</label>
            <input id="plan-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="VD: Bài 5 — Mạng máy tính" />
          </div>
          <div>
            <label htmlFor="plan-date">Ngày dạy (không bắt buộc)</label>
            <input id="plan-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>
        <div>
          <label htmlFor="plan-content">Nội dung chính (không bắt buộc)</label>
          <textarea id="plan-content" rows={3} value={content} onChange={(e) => setContent(e.target.value)} placeholder="Mục tiêu, hoạt động chính, bài tập về nhà…" />
        </div>
        <div style={{ marginTop: 12 }}>
          <button className="btn btn-primary" type="button" onClick={addPlan}>
            Thêm giáo án
          </button>
        </div>
      </Card>

      <Card>
        <h3>Danh sách giáo án</h3>
        <p className="muted">
          Mỗi bài dạy đính kèm được nhiều tệp (PDF, Word, PowerPoint, Excel, ảnh… tối đa 15 MB/tệp).
          Tệp lưu trong trình duyệt cùng dữ liệu app (localStorage, thường tối đa khoảng 5 MB cho
          cả app) nên hãy ưu tiên tệp nhỏ.
          {totalAttachmentSize > 0
            ? ` Tổng dung lượng tệp đã đính kèm: ${formatFileSize(totalAttachmentSize)}.`
            : ''}
          {totalAttachmentSize > ATTACHMENT_STORAGE_WARN_SIZE
            ? ' Đã gần đầy bộ nhớ trình duyệt — nên xóa bớt tệp cũ trước khi tải thêm.'
            : ''}
        </p>
        {uploadError ? <p className="upload-error">{uploadError}</p> : null}
        <div className="form-row">
          <div>
            <label htmlFor="plan-filter">Lọc theo trạng thái</label>
            <select id="plan-filter" value={filter} onChange={(e) => setFilter(e.target.value as 'all' | LessonPlanStatus)}>
              <option value="all">Tất cả</option>
              {(Object.keys(LESSON_PLAN_LABELS) as LessonPlanStatus[]).map((s) => (
                <option key={s} value={s}>
                  {LESSON_PLAN_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
        </div>
        {plans.length === 0 ? (
          <EmptyState text="Chưa có giáo án nào. Thêm giáo án ở trên." />
        ) : (
          <ul className="list">
            {plans.map((p) => {
              const cls = classById.get(p.classId)
              const files = attachmentsByPlan.get(p.id) ?? []
              return (
                <li key={p.id} className="plan-item">
                  <div className="plan-main">
                    <strong>{p.title}</strong>
                    <div className="muted">
                      {cls ? `${cls.name} — ${cls.subject}` : ''} {p.date ? `· ${p.date}` : ''}
                    </div>
                    {p.content ? <div className="muted">{p.content}</div> : null}

                    <div className="attachments">
                      <div className="attachments-head">
                        <span>
                          Tệp đính kèm ({files.length}
                          {files.length > 0 ? ` · ${formatFileSize(files.reduce((s, f) => s + f.size, 0))}` : ''})
                        </span>
                        <label className="btn btn-small" htmlFor={`upload-${p.id}`}>
                          Tải tệp lên
                        </label>
                        <input
                          id={`upload-${p.id}`}
                          className="file-input-hidden"
                          type="file"
                          multiple
                          accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,image/*"
                          onChange={(e) => {
                            void handleFiles(p.id, e.target.files)
                            e.target.value = ''
                          }}
                        />
                      </div>
                      {files.length === 0 ? (
                        <p className="muted">Chưa có tệp đính kèm.</p>
                      ) : (
                        <ul className="attachment-list">
                          {files.map((f) => (
                            <li key={f.id}>
                              <div>
                                <strong>{f.name}</strong>
                                <div className="muted">
                                  {attachmentTypeLabel(f.mime, f.name)} · {formatFileSize(f.size)} ·{' '}
                                  {formatDateTime(f.uploadedAt)}
                                </div>
                              </div>
                              <span className="row-actions">
                                <button
                                  className="btn btn-small"
                                  type="button"
                                  onClick={() => setViewingId(viewingId === f.id ? '' : f.id)}
                                >
                                  {viewingId === f.id ? 'Ẩn' : 'Xem'}
                                </button>
                                <a className="btn btn-small" href={f.dataUrl} download={f.name}>
                                  Tải xuống
                                </a>
                                <button
                                  className="btn btn-small btn-danger"
                                  type="button"
                                  onClick={() => {
                                    if (window.confirm(`Xóa tệp đính kèm “${f.name}”?`)) {
                                      store.deleteLessonPlanAttachment(f.id)
                                      if (viewingId === f.id) setViewingId('')
                                    }
                                  }}
                                >
                                  Xóa
                                </button>
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                      {viewing && viewing.lessonPlanId === p.id ? (
                        <div className="file-viewer-wrap">
                          <div className="row-actions file-viewer-head">
                            <strong>{viewing.name}</strong>
                            <button
                              className="btn btn-small"
                              type="button"
                              onClick={() => setViewingId('')}
                            >
                              Đóng
                            </button>
                          </div>
                          {attachmentKind(viewing.mime, viewing.name) === 'pdf' ? (
                            <iframe
                              className="file-viewer"
                              title={viewing.name}
                              src={viewing.dataUrl}
                            />
                          ) : attachmentKind(viewing.mime, viewing.name) === 'image' ? (
                            <img className="file-viewer-image" src={viewing.dataUrl} alt={viewing.name} />
                          ) : (
                            <p className="muted">
                              Định dạng này không xem trực tiếp trong app được. Hãy bấm “Tải xuống” để mở bằng
                              ứng dụng trên máy của bạn.
                            </p>
                          )}
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <span className="row-actions">
                    <select
                      value={p.status}
                      onChange={(e) => store.updateLessonPlan({ ...p, status: e.target.value as LessonPlanStatus })}
                      aria-label="Trạng thái giáo án"
                    >
                      {(Object.keys(LESSON_PLAN_LABELS) as LessonPlanStatus[]).map((s) => (
                        <option key={s} value={s}>
                          {LESSON_PLAN_LABELS[s]}
                        </option>
                      ))}
                    </select>
                    <Badge tone={STATUS_TONE[p.status]}>{LESSON_PLAN_LABELS[p.status]}</Badge>
                    <button
                      className="btn btn-small btn-danger"
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Xóa giáo án “${p.title}” cùng các tệp đính kèm?`)) {
                          store.deleteLessonPlan(p.id)
                          if (viewing && viewing.lessonPlanId === p.id) setViewingId('')
                        }
                      }}
                    >
                      Xóa
                    </button>
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </Card>
    </div>
  )
}
