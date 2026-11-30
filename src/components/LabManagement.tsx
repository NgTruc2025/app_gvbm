import { useMemo, useState } from 'react'
import type {
  AppData,
  LabBooking,
  LabEquipment,
  LabEquipmentStatus,
  LabMachineStatus,
  LabRepair,
  LabRepairStatus,
  LabRoom,
} from '../lib/types'
import {
  LAB_EQUIPMENT_LABELS,
  LAB_MACHINE_LABELS,
  LAB_REPAIR_LABELS,
  formatVND,
  todayISO,
  uid,
} from '../lib/types'
import type { Store } from '../lib/store'
import { Badge, Card, EmptyState, Stat } from './ui'

interface Props {
  data: AppData
  store: Store
}

type SubTab = 'tong-quan' | 'may-tinh' | 'sua-chua' | 'lich-su-dung' | 'thiet-bi' | 'kiem-ke'

const SUB_TABS: { id: SubTab; label: string }[] = [
  { id: 'tong-quan', label: 'Tổng quan & Phòng' },
  { id: 'may-tinh', label: 'Máy tính' },
  { id: 'sua-chua', label: 'Sửa chữa' },
  { id: 'lich-su-dung', label: 'Lịch sử dụng' },
  { id: 'thiet-bi', label: 'Thiết bị & Phần mềm' },
  { id: 'kiem-ke', label: 'Kiểm kê' },
]

function machineTone(s: LabMachineStatus): 'green' | 'blue' | 'red' | 'amber' {
  return s === 'tot' ? 'green' : s === 'dang-dung' ? 'blue' : s === 'hong' ? 'red' : 'amber'
}

function repairTone(s: LabRepairStatus): 'amber' | 'blue' | 'green' {
  return s === 'dang-mo' ? 'amber' : s === 'dang-sua' ? 'blue' : 'green'
}

export default function LabManagement({ data, store }: Props) {
  const [sub, setSub] = useState<SubTab>('tong-quan')

  const roomById = useMemo(() => new Map(data.labRooms.map((r) => [r.id, r])), [data.labRooms])
  const machineById = useMemo(() => new Map(data.labMachines.map((m) => [m.id, m])), [data.labMachines])
  const roomName = (id: string) => roomById.get(id)?.name ?? '—'
  const today = todayISO()

  const broken = data.labMachines.filter((m) => m.status === 'hong')
  const repairing = data.labMachines.filter((m) => m.status === 'dang-sua')
  const openRepairs = data.labRepairs.filter((r) => r.status !== 'da-xong')
  const totalRepairCost = data.labRepairs.reduce((s, r) => s + (r.cost || 0), 0)
  const upcomingBookings = [...data.labBookings]
    .filter((b) => b.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || a.period - b.period)

  // --- Form phòng ---
  const [roomNameInput, setRoomNameInput] = useState('')
  const [roomLocation, setRoomLocation] = useState('')
  const [roomCapacity, setRoomCapacity] = useState('')

  function addRoom() {
    if (!roomNameInput.trim()) return
    store.addLabRoom({
      id: uid(),
      name: roomNameInput.trim(),
      location: roomLocation.trim(),
      capacity: Number(roomCapacity) || 0,
      note: '',
    })
    setRoomNameInput('')
    setRoomLocation('')
    setRoomCapacity('')
  }

  // --- Máy tính: lọc + thêm lẻ / hàng loạt ---
  const [filterRoom, setFilterRoom] = useState('all')
  const [filterStatus, setFilterStatus] = useState<'all' | LabMachineStatus>('all')
  const [search, setSearch] = useState('')
  const [machineRoom, setMachineRoom] = useState('')
  const [machineName, setMachineName] = useState('')
  const [machineConfig, setMachineConfig] = useState('')
  const [bulkFrom, setBulkFrom] = useState('1')
  const [bulkCount, setBulkCount] = useState('10')

  const machines = useMemo(() => {
    return data.labMachines.filter((m) => {
      if (filterRoom !== 'all' && m.roomId !== filterRoom) return false
      if (filterStatus !== 'all' && m.status !== filterStatus) return false
      if (search.trim() && !m.name.toLowerCase().includes(search.trim().toLowerCase())) return false
      return true
    })
  }, [data.labMachines, filterRoom, filterStatus, search])

  function addMachine() {
    if (!machineRoom || !machineName.trim()) return
    store.addLabMachines([
      { id: uid(), roomId: machineRoom, name: machineName.trim(), config: machineConfig.trim(), status: 'tot' },
    ])
    setMachineName('')
    setMachineConfig('')
  }

  function addMachinesBulk() {
    if (!machineRoom) return
    const from = Math.max(1, Number(bulkFrom) || 1)
    const count = Math.min(100, Math.max(1, Number(bulkCount) || 1))
    const list = Array.from({ length: count }, (_, i) => {
      const n = from + i
      return {
        id: uid() + `-${i}`,
        roomId: machineRoom,
        name: `Máy ${String(n).padStart(2, '0')}`,
        config: machineConfig.trim(),
        status: 'tot' as const,
      }
    })
    store.addLabMachines(list)
  }

  function reportBroken(machineId: string, label: string) {
    store.addLabRepair({
      id: uid(),
      targetId: machineId,
      targetKind: 'may',
      targetLabel: label,
      reportDate: today,
      reporter: '',
      handler: '',
      cost: 0,
      doneDate: '',
      solution: '',
      status: 'dang-mo',
    })
    setSub('sua-chua')
  }

  // --- Sửa chữa ---
  const [repairTarget, setRepairTarget] = useState('')
  const [repairReporter, setRepairReporter] = useState('')
  const [repairHandler, setRepairHandler] = useState('')
  const [repairCost, setRepairCost] = useState('')
  const [repairSolution, setRepairSolution] = useState('')

  function targetLabelFor(value: string): { kind: 'may' | 'thiet-bi' | 'khac'; id: string; label: string } {
    if (value.startsWith('may:')) {
      const id = value.slice(4)
      const m = machineById.get(id)
      return { kind: 'may', id, label: m ? `${m.name} (${roomName(m.roomId)})` : 'Máy' }
    }
    if (value.startsWith('tb:')) {
      const id = value.slice(3)
      const e = data.labEquipment.find((x) => x.id === id)
      return { kind: 'thiet-bi', id, label: e ? `${e.name} (${roomName(e.roomId)})` : 'Thiết bị' }
    }
    return { kind: 'khac', id: '', label: 'Khác (ghi trong cách xử lý)' }
  }

  function addRepair() {
    if (!repairTarget) return
    const t = targetLabelFor(repairTarget)
    store.addLabRepair({
      id: uid(),
      targetId: t.id,
      targetKind: t.kind,
      targetLabel: t.label,
      reportDate: today,
      reporter: repairReporter.trim(),
      handler: repairHandler.trim(),
      cost: Number(repairCost) || 0,
      doneDate: '',
      solution: repairSolution.trim(),
      status: 'dang-mo',
    })
    setRepairTarget('')
    setRepairReporter('')
    setRepairHandler('')
    setRepairCost('')
    setRepairSolution('')
  }

  // --- Lịch sử dụng ---
  const [bookingRoom, setBookingRoom] = useState('')
  const [bookingDate, setBookingDate] = useState(today)
  const [bookingSession, setBookingSession] = useState<'sang' | 'chieu'>('sang')
  const [bookingPeriod, setBookingPeriod] = useState('0')
  const [bookingClass, setBookingClass] = useState('')
  const [bookingBorrower, setBookingBorrower] = useState('')
  const [bookingError, setBookingError] = useState('')

  function bookingConflict(roomId: string, date: string, session: 'sang' | 'chieu', period: number, ignoreId?: string): boolean {
    return data.labBookings.some(
      (b) =>
        b.id !== ignoreId &&
        b.roomId === roomId &&
        b.date === date &&
        b.session === session &&
        (b.period === 0 || period === 0 || b.period === period),
    )
  }

  function addBooking() {
    setBookingError('')
    if (!bookingRoom || !bookingDate) return
    const period = Number(bookingPeriod)
    if (bookingConflict(bookingRoom, bookingDate, bookingSession, period)) {
      setBookingError('Trùng lịch: phòng này đã có người đặt cùng ngày, buổi và tiết đó.')
      return
    }
    store.addLabBooking({
      id: uid(),
      roomId: bookingRoom,
      date: bookingDate,
      session: bookingSession,
      period,
      className: bookingClass.trim(),
      borrower: bookingBorrower.trim(),
      note: '',
    })
    setBookingClass('')
    setBookingBorrower('')
  }

  // --- Thiết bị & phần mềm ---
  const [eqRoom, setEqRoom] = useState('')
  const [eqName, setEqName] = useState('')
  const [eqKind, setEqKind] = useState<'thiet-bi' | 'phan-mem'>('thiet-bi')
  const [eqQty, setEqQty] = useState('1')
  const [eqYear, setEqYear] = useState('')
  const [eqLicense, setEqLicense] = useState('')
  const [eqStatus, setEqStatus] = useState<LabEquipmentStatus>('tot')

  function addEquipment() {
    if (!eqRoom || !eqName.trim()) return
    store.addLabEquipment({
      id: uid(),
      roomId: eqRoom,
      name: eqName.trim(),
      kind: eqKind,
      quantity: Math.max(1, Number(eqQty) || 1),
      yearBought: eqYear.trim(),
      licenseNote: eqLicense.trim(),
      status: eqStatus,
      note: '',
    })
    setEqName('')
    setEqLicense('')
    setEqYear('')
  }

  const needsAttention = [
    ...data.labMachines
      .filter((m) => m.status === 'hong' || m.status === 'dang-sua')
      .map((m) => ({ label: `${m.name} (${roomName(m.roomId)})`, kind: 'Máy tính', status: LAB_MACHINE_LABELS[m.status] })),
    ...data.labEquipment
      .filter((e) => e.status !== 'tot')
      .map((e) => ({ label: `${e.name} (${roomName(e.roomId)})`, kind: e.kind === 'phan-mem' ? 'Phần mềm' : 'Thiết bị', status: LAB_EQUIPMENT_LABELS[e.status] })),
  ]

  return (
    <div>
      <nav className="tabs" aria-label="Các mục phòng máy">
        {SUB_TABS.map((t) => (
          <button key={t.id} type="button" className={sub === t.id ? 'tab active' : 'tab'} onClick={() => setSub(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>

      {sub === 'tong-quan' && (
        <div>
          <div className="grid grid-4">
            <Stat label="Phòng máy" value={String(data.labRooms.length)} sub="phòng đang quản lý" />
            <Stat label="Máy tính" value={String(data.labMachines.length)} sub={`${broken.length} hỏng · ${repairing.length} đang sửa`} />
            <Stat label="Phiếu sửa đang mở" value={String(openRepairs.length)} sub={`tổng chi phí sửa ${formatVND(totalRepairCost)}`} />
            <Stat label="Lượt dùng phòng sắp tới" value={String(upcomingBookings.length)} sub="từ hôm nay trở đi" />
          </div>

          <Card>
            <h2>Thêm phòng máy</h2>
            <div className="form-row">
              <div>
                <label htmlFor="room-name">Tên phòng</label>
                <input id="room-name" value={roomNameInput} onChange={(e) => setRoomNameInput(e.target.value)} placeholder="VD: Phòng Tin 1" />
              </div>
              <div>
                <label htmlFor="room-location">Vị trí</label>
                <input id="room-location" value={roomLocation} onChange={(e) => setRoomLocation(e.target.value)} placeholder="VD: Tầng 2, dãy B" />
              </div>
              <div>
                <label htmlFor="room-capacity">Sức chứa (máy)</label>
                <input id="room-capacity" type="number" min={0} value={roomCapacity} onChange={(e) => setRoomCapacity(e.target.value)} placeholder="VD: 40" />
              </div>
              <div style={{ flex: '0 0 auto' }}>
                <button className="btn btn-primary" type="button" onClick={addRoom}>Thêm phòng</button>
              </div>
            </div>
          </Card>

          {data.labRooms.length === 0 ? (
            <Card><EmptyState text="Chưa có phòng máy nào. Thêm phòng ở trên, rồi sang mục “Máy tính” để thêm máy." /></Card>
          ) : (
            data.labRooms.map((room: LabRoom) => {
              const ms = data.labMachines.filter((m) => m.roomId === room.id)
              const good = ms.filter((m) => m.status === 'tot' || m.status === 'dang-dung').length
              const bad = ms.filter((m) => m.status === 'hong').length
              const fixing = ms.filter((m) => m.status === 'dang-sua').length
              const cost = data.labRepairs
                .filter((r) => r.targetKind === 'may' && ms.some((m) => m.id === r.targetId))
                .reduce((s, r) => s + (r.cost || 0), 0)
              return (
                <Card key={room.id}>
                  <h3>{room.name}</h3>
                  <p className="muted">
                    {room.location ? `${room.location} · ` : ''}Sức chứa: {room.capacity || '—'} máy · {ms.length} máy đã nhập
                  </p>
                  <div className="row-actions">
                    <Badge tone="green">Tốt/đang dùng: {good}</Badge>
                    <Badge tone="red">Hỏng: {bad}</Badge>
                    <Badge tone="amber">Đang sửa: {fixing}</Badge>
                    <Badge tone="gray">Chi phí sửa: {formatVND(cost)}</Badge>
                    <button
                      className="btn btn-small btn-danger"
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Xóa phòng “${room.name}” cùng toàn bộ máy, lịch đặt và thiết bị trong phòng?`)) store.deleteLabRoom(room.id)
                      }}
                    >
                      Xóa phòng
                    </button>
                  </div>
                </Card>
              )
            })
          )}

          <Card>
            <h2>Lịch dùng phòng sắp tới</h2>
            {upcomingBookings.length === 0 ? (
              <EmptyState text="Chưa có lượt đặt phòng nào từ hôm nay trở đi." />
            ) : (
              <ul className="list">
                {upcomingBookings.slice(0, 10).map((b: LabBooking) => (
                  <li key={b.id}>
                    <span>
                      <strong>{roomName(b.roomId)}</strong> · {b.date} · Buổi {b.session === 'sang' ? 'sáng' : 'chiều'}
                      {b.period ? ` · Tiết ${b.period}` : ' · Cả buổi'}
                      {b.className ? ` · Lớp ${b.className}` : ''}
                    </span>
                    <span className="muted">{b.borrower || '—'}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {sub === 'may-tinh' && (
        <div>
          <Card>
            <h2>Thêm máy tính</h2>
            <div className="form-row">
              <div>
                <label htmlFor="machine-room">Phòng</label>
                <select id="machine-room" value={machineRoom} onChange={(e) => setMachineRoom(e.target.value)}>
                  <option value="">— Chọn phòng —</option>
                  {data.labRooms.map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="machine-name">Tên máy (thêm lẻ)</label>
                <input id="machine-name" value={machineName} onChange={(e) => setMachineName(e.target.value)} placeholder="VD: Máy 01" />
              </div>
              <div>
                <label htmlFor="machine-config">Cấu hình</label>
                <input id="machine-config" value={machineConfig} onChange={(e) => setMachineConfig(e.target.value)} placeholder="VD: i5, RAM 8GB, SSD 256GB" />
              </div>
              <div style={{ flex: '0 0 auto' }}>
                <button className="btn btn-primary" type="button" onClick={addMachine}>Thêm máy</button>
              </div>
            </div>
            <div className="form-row">
              <div>
                <label htmlFor="bulk-from">Thêm hàng loạt — từ số</label>
                <input id="bulk-from" type="number" min={1} value={bulkFrom} onChange={(e) => setBulkFrom(e.target.value)} />
              </div>
              <div>
                <label htmlFor="bulk-count">Số lượng máy</label>
                <input id="bulk-count" type="number" min={1} max={100} value={bulkCount} onChange={(e) => setBulkCount(e.target.value)} />
              </div>
              <div style={{ flex: '0 0 auto' }}>
                <button className="btn" type="button" onClick={addMachinesBulk}>Thêm hàng loạt (Máy 01–…)</button>
              </div>
            </div>
            <p className="muted">Thêm hàng loạt tạo các máy “Máy 01”, “Máy 02”… theo số thứ tự, cùng cấu hình đã nhập ở trên.</p>
          </Card>

          <Card>
            <h3>Sơ đồ máy</h3>
            <div className="form-row">
              <div>
                <label htmlFor="machine-filter-room">Phòng</label>
                <select id="machine-filter-room" value={filterRoom} onChange={(e) => setFilterRoom(e.target.value)}>
                  <option value="all">Tất cả các phòng</option>
                  {data.labRooms.map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="machine-filter-status">Tình trạng</label>
                <select id="machine-filter-status" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value as typeof filterStatus)}>
                  <option value="all">Tất cả</option>
                  <option value="tot">Tốt</option>
                  <option value="dang-dung">Đang dùng</option>
                  <option value="hong">Hỏng</option>
                  <option value="dang-sua">Đang sửa</option>
                </select>
              </div>
              <div>
                <label htmlFor="machine-search">Tìm máy</label>
                <input id="machine-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="VD: Máy 03" />
              </div>
            </div>
            {machines.length === 0 ? (
              <EmptyState text="Chưa có máy nào trong mục lọc này." />
            ) : (
              <div className="machine-grid">
                {machines.map((m) => (
                  <div key={m.id} className={`machine-card machine-${m.status}`}>
                    <strong>{m.name}</strong>
                    <div className="muted">{roomName(m.roomId)}</div>
                    {m.config ? <div className="muted">{m.config}</div> : null}
                    <div style={{ margin: '8px 0' }}>
                      <Badge tone={machineTone(m.status)}>{LAB_MACHINE_LABELS[m.status]}</Badge>
                    </div>
                    <div className="row-actions">
                      <select
                        aria-label={`Đổi tình trạng ${m.name}`}
                        value={m.status}
                        onChange={(e) => store.updateLabMachine({ ...m, status: e.target.value as LabMachineStatus })}
                      >
                        <option value="tot">Tốt</option>
                        <option value="dang-dung">Đang dùng</option>
                        <option value="hong">Hỏng</option>
                        <option value="dang-sua">Đang sửa</option>
                      </select>
                    </div>
                    <div className="row-actions" style={{ marginTop: 8 }}>
                      <button className="btn btn-small" type="button" onClick={() => reportBroken(m.id, `${m.name} (${roomName(m.roomId)})`)}>Báo hỏng</button>
                      <button
                        className="btn btn-small btn-danger"
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Xóa máy “${m.name}”?`)) store.deleteLabMachine(m.id)
                        }}
                      >
                        Xóa
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {sub === 'sua-chua' && (
        <div>
          <Card>
            <h2>Phiếu báo hỏng / sửa chữa</h2>
            <div className="form-row">
              <div>
                <label htmlFor="repair-target">Máy / thiết bị</label>
                <select id="repair-target" value={repairTarget} onChange={(e) => setRepairTarget(e.target.value)}>
                  <option value="">— Chọn máy hoặc thiết bị —</option>
                  {data.labMachines.map((m) => (
                    <option key={m.id} value={`may:${m.id}`}>{m.name} ({roomName(m.roomId)})</option>
                  ))}
                  {data.labEquipment.map((e) => (
                    <option key={e.id} value={`tb:${e.id}`}>{e.name} ({roomName(e.roomId)})</option>
                  ))}
                  <option value="khac">Khác</option>
                </select>
              </div>
              <div>
                <label htmlFor="repair-reporter">Người báo</label>
                <input id="repair-reporter" value={repairReporter} onChange={(e) => setRepairReporter(e.target.value)} placeholder="VD: Thầy Nam" />
              </div>
              <div>
                <label htmlFor="repair-handler">Người sửa</label>
                <input id="repair-handler" value={repairHandler} onChange={(e) => setRepairHandler(e.target.value)} placeholder="VD: Kỹ thuật viên" />
              </div>
              <div>
                <label htmlFor="repair-cost">Chi phí (VNĐ)</label>
                <input id="repair-cost" type="number" min={0} value={repairCost} onChange={(e) => setRepairCost(e.target.value)} placeholder="0" />
              </div>
              <div>
                <label htmlFor="repair-solution">Cách xử lý / mô tả hỏng</label>
                <input id="repair-solution" value={repairSolution} onChange={(e) => setRepairSolution(e.target.value)} placeholder="VD: Không lên nguồn, thay nguồn mới" />
              </div>
              <div style={{ flex: '0 0 auto' }}>
                <button className="btn btn-primary" type="button" onClick={addRepair}>Tạo phiếu</button>
              </div>
            </div>
            <p className="muted">Tạo phiếu cho máy sẽ tự chuyển máy sang “Hỏng”; khi phiếu chuyển sang “Đã xong”, máy tự về “Tốt” nếu không còn phiếu nào đang mở.</p>
          </Card>

          <Card>
            <h3>Danh sách phiếu sửa</h3>
            {data.labRepairs.length === 0 ? (
              <EmptyState text="Chưa có phiếu sửa chữa nào." />
            ) : (
              <ul className="list">
                {[...data.labRepairs].sort((a, b) => b.reportDate.localeCompare(a.reportDate)).map((r: LabRepair) => (
                  <li key={r.id}>
                    <span>
                      <strong>{r.targetLabel}</strong>
                      <div className="muted">
                        Báo ngày {r.reportDate}
                        {r.reporter ? ` · Người báo: ${r.reporter}` : ''}
                        {r.handler ? ` · Người sửa: ${r.handler}` : ''}
                        {r.cost ? ` · Chi phí: ${formatVND(r.cost)}` : ''}
                        {r.solution ? ` · ${r.solution}` : ''}
                        {r.doneDate ? ` · Xong ngày ${r.doneDate}` : ''}
                      </div>
                    </span>
                    <span className="row-actions">
                      <Badge tone={repairTone(r.status)}>{LAB_REPAIR_LABELS[r.status]}</Badge>
                      <select
                        aria-label={`Trạng thái phiếu ${r.targetLabel}`}
                        value={r.status}
                        onChange={(e) => {
                          const status = e.target.value as LabRepairStatus
                          store.updateLabRepair({
                            ...r,
                            status,
                            doneDate: status === 'da-xong' ? (r.doneDate || today) : r.doneDate,
                          })
                        }}
                      >
                        <option value="dang-mo">Đang mở</option>
                        <option value="dang-sua">Đang sửa</option>
                        <option value="da-xong">Đã xong</option>
                      </select>
                      <button
                        className="btn btn-small btn-danger"
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Xóa phiếu sửa “${r.targetLabel}”?`)) store.deleteLabRepair(r.id)
                        }}
                      >
                        Xóa
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {sub === 'lich-su-dung' && (
        <div>
          <Card>
            <h2>Đặt phòng máy</h2>
            <div className="form-row">
              <div>
                <label htmlFor="booking-room">Phòng</label>
                <select id="booking-room" value={bookingRoom} onChange={(e) => setBookingRoom(e.target.value)}>
                  <option value="">— Chọn phòng —</option>
                  {data.labRooms.map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="booking-date">Ngày</label>
                <input id="booking-date" type="date" value={bookingDate} onChange={(e) => setBookingDate(e.target.value)} />
              </div>
              <div>
                <label htmlFor="booking-session">Buổi</label>
                <select id="booking-session" value={bookingSession} onChange={(e) => setBookingSession(e.target.value as typeof bookingSession)}>
                  <option value="sang">Sáng</option>
                  <option value="chieu">Chiều</option>
                </select>
              </div>
              <div>
                <label htmlFor="booking-period">Tiết</label>
                <select id="booking-period" value={bookingPeriod} onChange={(e) => setBookingPeriod(e.target.value)}>
                  <option value="0">Cả buổi</option>
                  {[1, 2, 3, 4, 5].map((p) => (
                    <option key={p} value={String(p)}>Tiết {p}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="booking-class">Lớp</label>
                <input id="booking-class" value={bookingClass} onChange={(e) => setBookingClass(e.target.value)} placeholder="VD: 11X7" />
              </div>
              <div>
                <label htmlFor="booking-borrower">Người mượn</label>
                <input id="booking-borrower" value={bookingBorrower} onChange={(e) => setBookingBorrower(e.target.value)} placeholder="VD: Thầy Nam" />
              </div>
              <div style={{ flex: '0 0 auto' }}>
                <button className="btn btn-primary" type="button" onClick={addBooking}>Đặt phòng</button>
              </div>
            </div>
            {bookingError ? <p style={{ color: '#dc2626', fontWeight: 600 }}>{bookingError}</p> : null}
            <p className="muted">Hệ thống tự chặn trùng lịch cùng phòng, ngày, buổi và tiết (đặt cả buổi sẽ trùng với mọi tiết trong buổi đó).</p>
          </Card>

          <Card>
            <h3>Lịch đã đặt</h3>
            {data.labBookings.length === 0 ? (
              <EmptyState text="Chưa có lượt đặt phòng nào." />
            ) : (
              <ul className="list">
                {[...data.labBookings].sort((a, b) => a.date.localeCompare(b.date) || a.period - b.period).map((b: LabBooking) => (
                  <li key={b.id}>
                    <span>
                      <strong>{roomName(b.roomId)}</strong> · {b.date} · Buổi {b.session === 'sang' ? 'sáng' : 'chiều'}
                      {b.period ? ` · Tiết ${b.period}` : ' · Cả buổi'}
                      {b.className ? ` · Lớp ${b.className}` : ''}
                    </span>
                    <span className="row-actions">
                      <span className="muted">{b.borrower || '—'}</span>
                      <button
                        className="btn btn-small btn-danger"
                        type="button"
                        onClick={() => {
                          if (window.confirm('Xóa lượt đặt phòng này?')) store.deleteLabBooking(b.id)
                        }}
                      >
                        Xóa
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {sub === 'thiet-bi' && (
        <div>
          <Card>
            <h2>Thêm thiết bị / phần mềm</h2>
            <div className="form-row">
              <div>
                <label htmlFor="eq-room">Phòng</label>
                <select id="eq-room" value={eqRoom} onChange={(e) => setEqRoom(e.target.value)}>
                  <option value="">— Chọn phòng —</option>
                  {data.labRooms.map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="eq-name">Tên</label>
                <input id="eq-name" value={eqName} onChange={(e) => setEqName(e.target.value)} placeholder="VD: Máy chiếu, Phần mềm Pascal" />
              </div>
              <div>
                <label htmlFor="eq-kind">Loại</label>
                <select id="eq-kind" value={eqKind} onChange={(e) => setEqKind(e.target.value as typeof eqKind)}>
                  <option value="thiet-bi">Thiết bị</option>
                  <option value="phan-mem">Phần mềm</option>
                </select>
              </div>
              <div>
                <label htmlFor="eq-qty">Số lượng</label>
                <input id="eq-qty" type="number" min={1} value={eqQty} onChange={(e) => setEqQty(e.target.value)} />
              </div>
              <div>
                <label htmlFor="eq-year">Năm mua</label>
                <input id="eq-year" value={eqYear} onChange={(e) => setEqYear(e.target.value)} placeholder="VD: 2023" />
              </div>
              <div>
                <label htmlFor="eq-license">Ghi chú bản quyền</label>
                <input id="eq-license" value={eqLicense} onChange={(e) => setEqLicense(e.target.value)} placeholder="VD: Bản quyền trường, key lưu ở tủ" />
              </div>
              <div>
                <label htmlFor="eq-status">Tình trạng</label>
                <select id="eq-status" value={eqStatus} onChange={(e) => setEqStatus(e.target.value as LabEquipmentStatus)}>
                  <option value="tot">Tốt</option>
                  <option value="hong">Hỏng</option>
                  <option value="dang-sua">Đang sửa</option>
                  <option value="can-xu-ly">Cần xử lý</option>
                </select>
              </div>
              <div style={{ flex: '0 0 auto' }}>
                <button className="btn btn-primary" type="button" onClick={addEquipment}>Thêm</button>
              </div>
            </div>
          </Card>

          <Card>
            <h3>Danh sách thiết bị & phần mềm</h3>
            {data.labEquipment.length === 0 ? (
              <EmptyState text="Chưa có thiết bị hay phần mềm nào." />
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>Tên</th><th>Loại</th><th>Phòng</th><th>Số lượng</th><th>Năm mua</th><th>Bản quyền</th><th>Tình trạng</th><th></th></tr>
                  </thead>
                  <tbody>
                    {data.labEquipment.map((e: LabEquipment) => (
                      <tr key={e.id}>
                        <td><strong>{e.name}</strong></td>
                        <td>{e.kind === 'phan-mem' ? 'Phần mềm' : 'Thiết bị'}</td>
                        <td>{roomName(e.roomId)}</td>
                        <td>{e.quantity}</td>
                        <td>{e.yearBought || '—'}</td>
                        <td>{e.licenseNote || '—'}</td>
                        <td>
                          <select
                            aria-label={`Tình trạng ${e.name}`}
                            value={e.status}
                            onChange={(ev) => store.updateLabEquipment({ ...e, status: ev.target.value as LabEquipmentStatus })}
                          >
                            <option value="tot">Tốt</option>
                            <option value="hong">Hỏng</option>
                            <option value="dang-sua">Đang sửa</option>
                            <option value="can-xu-ly">Cần xử lý</option>
                          </select>
                        </td>
                        <td>
                          <button
                            className="btn btn-small btn-danger"
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Xóa “${e.name}”?`)) store.deleteLabEquipment(e.id)
                            }}
                          >
                            Xóa
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {sub === 'kiem-ke' && (
        <div>
          <Card>
            <h2>Kiểm kê cuối kỳ</h2>
            <p className="muted">Bảng tổng hợp theo phòng để lập biên bản bàn giao cuối kỳ. Máy và thiết bị hỏng / đang sửa / cần xử lý được liệt kê ở dưới.</p>
            {data.labRooms.length === 0 ? (
              <EmptyState text="Chưa có phòng máy nào để kiểm kê." />
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>Phòng</th><th>Vị trí</th><th>Tổng máy</th><th>Tốt</th><th>Hỏng</th><th>Đang sửa</th><th>Thiết bị</th><th>Chi phí sửa</th></tr>
                  </thead>
                  <tbody>
                    {data.labRooms.map((room: LabRoom) => {
                      const ms = data.labMachines.filter((m) => m.roomId === room.id)
                      const eq = data.labEquipment.filter((e) => e.roomId === room.id)
                      const cost = data.labRepairs
                        .filter((r) => r.targetKind === 'may' && ms.some((m) => m.id === r.targetId))
                        .reduce((s, r) => s + (r.cost || 0), 0)
                      return (
                        <tr key={room.id}>
                          <td><strong>{room.name}</strong></td>
                          <td>{room.location || '—'}</td>
                          <td>{ms.length}</td>
                          <td>{ms.filter((m) => m.status === 'tot' || m.status === 'dang-dung').length}</td>
                          <td>{ms.filter((m) => m.status === 'hong').length}</td>
                          <td>{ms.filter((m) => m.status === 'dang-sua').length}</td>
                          <td>{eq.length}</td>
                          <td>{formatVND(cost)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card>
            <h3>Máy / thiết bị cần xử lý</h3>
            {needsAttention.length === 0 ? (
              <EmptyState text="Không có máy hay thiết bị nào cần xử lý." />
            ) : (
              <ul className="list">
                {needsAttention.map((item, i) => (
                  <li key={i}>
                    <span><strong>{item.label}</strong></span>
                    <span className="row-actions">
                      <Badge tone="gray">{item.kind}</Badge>
                      <Badge tone="red">{item.status}</Badge>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </div>
  )
}
