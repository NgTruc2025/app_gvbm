import { useState } from 'react'
import type { LabMachine, LabMachineActivityKind } from '../lib/types'
import {
  LAB_ACTIVITY_LABELS,
  LAB_MACHINE_LABELS,
  formatDateTime,
  formatVND,
  qrPayload,
  uid,
} from '../lib/types'
import type { AppData } from '../lib/types'
import type { Store } from '../lib/store'
import { downloadQrPng, printQrLabels, qrDataUrl } from '../lib/qr'
import QrCodeImage from './QrCodeImage'
import { Badge, Card } from './ui'

interface Props {
  machine: LabMachine
  roomName: string
  data: AppData
  store: Store
  onClose: () => void
}

const MANUAL_KINDS: { value: LabMachineActivityKind; label: string }[] = [
  { value: 'kiem-tra', label: 'Kiểm tra' },
  { value: 've-sinh', label: 'Vệ sinh' },
  { value: 'cai-dat', label: 'Cài đặt' },
  { value: 'su-dung', label: 'Sử dụng' },
  { value: 'khac', label: 'Khác' },
]

function activityTone(kind: LabMachineActivityKind): 'green' | 'amber' | 'red' | 'blue' | 'gray' {
  if (kind === 'bao-hong') return 'red'
  if (kind === 'sua-xong' || kind === 'gan-qr') return 'green'
  if (kind === 'doi-trang-thai' || kind === 'quet-qr') return 'blue'
  if (kind === 'kiem-tra' || kind === 'cai-dat') return 'amber'
  return 'gray'
}

export default function MachineProfile({ machine, roomName, data, store, onClose }: Props) {
  const [manualKind, setManualKind] = useState<LabMachineActivityKind>('kiem-tra')
  const [manualNote, setManualNote] = useState('')

  const activities = data.labActivities
    .filter((a) => a.machineId === machine.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const repairs = data.labRepairs
    .filter((r) => r.targetKind === 'may' && r.targetId === machine.id)
    .sort((a, b) => b.reportDate.localeCompare(a.reportDate))
  const totalRepairCost = repairs.reduce((s, r) => s + (r.cost || 0), 0)
  const payload = machine.qrCode ? qrPayload(machine.qrCode) : ''

  async function printSingleLabel() {
    if (!machine.qrCode) return
    const dataUrl = await qrDataUrl(payload, 512)
    printQrLabels(roomName, [{ machineName: machine.name, roomName, qrCode: machine.qrCode, dataUrl }])
  }

  function addManualActivity() {
    store.addLabActivity({
      id: uid(),
      machineId: machine.id,
      kind: manualKind,
      note: manualNote.trim() || LAB_ACTIVITY_LABELS[manualKind],
      createdAt: new Date().toISOString(),
    })
    setManualNote('')
  }

  return (
    <Card>
      <div className="row-actions" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ margin: 0 }}>Hồ sơ máy — {machine.name}</h2>
        <button className="btn" type="button" onClick={onClose}>Đóng hồ sơ</button>
      </div>

      <div className="grid grid-2" style={{ marginTop: 12 }}>
        <div className="qr-profile">
          {machine.qrCode ? (
            <>
              <QrCodeImage text={payload} size={220} alt={`Mã QR của ${machine.name}`} />
              <p><strong>Mã QR: {machine.qrCode}</strong></p>
              <p className="muted">Quét mã này để mở đúng hồ sơ máy này.</p>
              <div className="row-actions">
                <button
                  className="btn btn-primary"
                  type="button"
                  onClick={() => downloadQrPng(machine.name, machine.qrCode, payload)}
                >
                  Tải ảnh QR (PNG)
                </button>
                <button className="btn" type="button" onClick={printSingleLabel}>In nhãn máy này</button>
              </div>
            </>
          ) : (
            <>
              <p><strong>Máy này chưa có mã QR.</strong></p>
              <button
                className="btn btn-primary"
                type="button"
                onClick={() => store.assignQrCodes(machine.roomId)}
              >
                Gán mã QR cho máy này
              </button>
            </>
          )}
        </div>

        <div>
          <p><strong>Phòng:</strong> {roomName}</p>
          <p><strong>Cấu hình:</strong> {machine.config || '—'}</p>
          <p>
            <strong>Tình trạng:</strong> <Badge tone={machine.status === 'hong' ? 'red' : machine.status === 'dang-sua' ? 'amber' : machine.status === 'dang-dung' ? 'blue' : 'green'}>{LAB_MACHINE_LABELS[machine.status]}</Badge>
          </p>
          <p><strong>Tổng chi phí sửa chữa:</strong> {formatVND(totalRepairCost)} ({repairs.length} phiếu)</p>
          <p><strong>Lượt quét QR đã ghi:</strong> {activities.filter((a) => a.kind === 'quet-qr').length} lần</p>
          <div className="row-actions">
            <label htmlFor="profile-status" style={{ alignSelf: 'center' }}>Đổi trạng thái:</label>
            <select
              id="profile-status"
              value={machine.status}
              onChange={(e) => store.updateLabMachine({ ...machine, status: e.target.value as LabMachine['status'] })}
              style={{ width: 'auto' }}
            >
              <option value="tot">Tốt</option>
              <option value="dang-dung">Đang dùng</option>
              <option value="hong">Hỏng</option>
              <option value="dang-sua">Đang sửa</option>
            </select>
          </div>
          <p className="muted">Đổi trạng thái ở đây sẽ tự ghi vào dòng thời gian bên dưới.</p>
        </div>
      </div>

      <h3 style={{ marginTop: 16 }}>Ghi hoạt động mới</h3>
      <div className="form-row">
        <div>
          <label htmlFor="manual-kind">Loại hoạt động</label>
          <select id="manual-kind" value={manualKind} onChange={(e) => setManualKind(e.target.value as LabMachineActivityKind)}>
            {MANUAL_KINDS.map((k) => (
              <option key={k.value} value={k.value}>{k.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="manual-note">Ghi chú</label>
          <input id="manual-note" value={manualNote} onChange={(e) => setManualNote(e.target.value)} placeholder="VD: Vệ sinh quạt, cài Office 2021, kiểm tra mạng" />
        </div>
        <div style={{ flex: '0 0 auto' }}>
          <button className="btn btn-primary" type="button" onClick={addManualActivity}>Ghi hoạt động</button>
        </div>
      </div>

      <h3>Dòng thời gian hoạt động</h3>
      {activities.length === 0 ? (
        <p className="empty">Chưa có hoạt động nào được ghi cho máy này.</p>
      ) : (
        <ul className="timeline">
          {activities.map((a) => (
            <li key={a.id}>
              <span className="muted" style={{ flex: 'none', width: 150 }}>{formatDateTime(a.createdAt)}</span>
              <div style={{ flex: 1 }}>
                <Badge tone={activityTone(a.kind)}>{LAB_ACTIVITY_LABELS[a.kind]}</Badge>
                <div>{a.note}</div>
              </div>
              <button
                className="btn btn-small btn-danger"
                type="button"
                onClick={() => {
                  if (window.confirm('Xóa dòng nhật ký này?')) store.deleteLabActivity(a.id)
                }}
              >
                Xóa
              </button>
            </li>
          ))}
        </ul>
      )}

      <h3 style={{ marginTop: 16 }}>Lịch sử sửa chữa</h3>
      {repairs.length === 0 ? (
        <p className="empty">Máy này chưa có phiếu sửa chữa nào.</p>
      ) : (
        <ul className="list">
          {repairs.map((r) => (
            <li key={r.id}>
              <span>
                <strong>Báo ngày {r.reportDate}</strong>
                <div className="muted">
                  {r.reporter ? `Người báo: ${r.reporter} · ` : ''}
                  {r.handler ? `Người sửa: ${r.handler} · ` : ''}
                  Chi phí: {formatVND(r.cost || 0)}
                  {r.solution ? ` · ${r.solution}` : ''}
                  {r.doneDate ? ` · Xong ngày ${r.doneDate}` : ''}
                </div>
              </span>
              <Badge tone={r.status === 'da-xong' ? 'green' : r.status === 'dang-sua' ? 'blue' : 'amber'}>
                {r.status === 'da-xong' ? 'Đã xong' : r.status === 'dang-sua' ? 'Đang sửa' : 'Đang mở'}
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
