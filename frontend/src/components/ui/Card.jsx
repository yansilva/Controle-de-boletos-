import React from 'react'

export function Card({ children, className = '', ...props }) {
  return (
    <div className={`bg-[var(--color-card)] border border-[rgba(255,255,255,0.08)] rounded-2xl ${className}`} {...props}>
      {children}
    </div>
  )
}
