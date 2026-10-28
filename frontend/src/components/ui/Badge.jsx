import React from 'react'
import { CheckCircle2, Clock, AlertCircle } from 'lucide-react'

const statusConfig = {
  green: {
    bg: 'bg-[var(--color-success)]/10',
    text: 'text-[var(--color-success)]',
    border: 'border-[var(--color-success)]/20',
    icon: CheckCircle2
  },
  yellow: {
    bg: 'bg-[var(--color-warning)]/10',
    text: 'text-[var(--color-warning)]',
    border: 'border-[var(--color-warning)]/20',
    icon: Clock
  },
  red: {
    bg: 'bg-[var(--color-danger)]/10',
    text: 'text-[var(--color-danger)]',
    border: 'border-[var(--color-danger)]/20',
    icon: AlertCircle
  },
  default: {
    bg: 'bg-zinc-500/10',
    text: 'text-zinc-400',
    border: 'border-zinc-500/20',
    icon: null
  }
}

export function Badge({ children, variant = 'default', className = '' }) {
  const config = statusConfig[variant] || statusConfig.default
  const Icon = config.icon

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border shadow-sm ${config.bg} ${config.text} ${config.border} ${className}`}>
      {Icon && <Icon size={14} className="opacity-80" />}
      {children}
    </span>
  )
}
