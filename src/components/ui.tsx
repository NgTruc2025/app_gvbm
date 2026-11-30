import type { ReactNode } from 'react'

export function Card({ children }: { children: ReactNode }) {
  return <div className="card">{children}</div>
}

export function EmptyState({ text }: { text: string }) {
  return <p className="empty">{text}</p>
}

export function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="stat">
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
      {sub ? <div className="stat-sub">{sub}</div> : null}
    </div>
  )
}

export function Badge({ tone, children }: { tone: 'green' | 'amber' | 'red' | 'blue' | 'gray'; children: ReactNode }) {
  return <span className={`badge badge-${tone}`}>{children}</span>
}
