import QRCode from 'qrcode'

/**
 * Render mã QR hoàn toàn offline bằng thư viện `qrcode` (đã đóng gói
 * trong bundle của app). Không gọi API ngoài, không cần mạng.
 */

/** Tạo ảnh QR dạng data URL PNG từ nội dung mã. */
export async function qrDataUrl(text: string, width = 256): Promise<string> {
  return QRCode.toDataURL(text, { width, margin: 1, errorCorrectionLevel: 'M' })
}

/** Tải ảnh QR của một máy xuống thành file PNG. */
export async function downloadQrPng(machineName: string, qrCode: string, payload: string): Promise<void> {
  const url = await qrDataUrl(payload, 512)
  const a = document.createElement('a')
  a.href = url
  a.download = `QR-${qrCode}-${machineName.replace(/\s+/g, '-')}.png`
  document.body.appendChild(a)
  a.click()
  a.remove()
}

export interface QrLabel {
  machineName: string
  roomName: string
  qrCode: string
  dataUrl: string
}

/**
 * Mở cửa sổ in lưới nhãn dán cho các máy trong một phòng.
 * Mỗi nhãn gồm mã QR, tên máy, phòng và mã QR để dán lên máy.
 */
export function printQrLabels(roomName: string, labels: QrLabel[]): void {
  const win = window.open('', '_blank', 'width=900,height=700')
  if (!win) {
    window.alert('Trình duyệt đã chặn cửa sổ in. Hãy cho phép mở cửa sổ bật lên rồi thử lại.')
    return
  }
  const cards = labels
    .map(
      (l) => `<div class="label">
        <img src="${l.dataUrl}" alt="Mã QR ${l.machineName}" />
        <strong>${l.machineName}</strong>
        <span>${roomName}</span>
        <code>${l.qrCode}</code>
      </div>`,
    )
    .join('')
  win.document.write(`<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8" />
    <title>Nhãn mã QR — ${roomName}</title>
    <style>
      * { box-sizing: border-box; }
      body { font-family: system-ui, sans-serif; margin: 16px; color: #0f172a; }
      h1 { font-size: 18px; margin: 0 0 4px; }
      p { color: #64748b; font-size: 13px; margin: 0 0 16px; }
      .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
      .label { border: 1px solid #94a3b8; border-radius: 8px; padding: 10px; text-align: center; break-inside: avoid; }
      .label img { width: 120px; height: 120px; }
      .label strong, .label span, .label code { display: block; }
      .label strong { font-size: 15px; margin-top: 4px; }
      .label span { font-size: 12px; color: #64748b; }
      .label code { font-size: 12px; margin-top: 2px; }
      @media print { body { margin: 0; } }
    </style></head><body>
    <h1>Nhãn mã QR — ${roomName}</h1>
    <p>${labels.length} máy · Quét mã để mở hồ sơ máy và xem lịch sử hoạt động.</p>
    <div class="grid">${cards}</div>
    <script>window.onload = () => window.print();<\/script>
    </body></html>`)
  win.document.close()
}
