import { useEffect, useState } from 'react'
import { qrDataUrl } from '../lib/qr'

interface Props {
  /** Nội dung mã QR (payload, ví dụ "GVBM-QR:MAY-ABC123"). */
  text: string
  size?: number
  alt?: string
}

/** Ảnh mã QR render offline bằng thư viện `qrcode` trong bundle của app. */
export default function QrCodeImage({ text, size = 128, alt = 'Mã QR' }: Props) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    let alive = true
    qrDataUrl(text, Math.max(128, size * 2))
      .then((url) => {
        if (alive) setSrc(url)
      })
      .catch(() => {
        if (alive) setSrc('')
      })
    return () => {
      alive = false
    }
  }, [text, size])

  if (!src) return <div className="qr-placeholder" style={{ width: size, height: size }}>Đang tạo mã QR…</div>
  return <img src={src} alt={alt} width={size} height={size} className="qr-image" />
}
