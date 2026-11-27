import React, { forwardRef } from 'react'

export const Input = forwardRef(function Input({ icon: Icon, className = '', style, ...props }, ref) {
  return (
    <div className="relative group">
      {Icon && (
        <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary)] group-focus-within:text-[var(--color-text-secondary)] transition-colors duration-200 pointer-events-none">
          <Icon size={16} />
        </div>
      )}
      <input
        ref={ref}
        {...props}
        className={`w-full bg-[var(--color-surface)] border border-[rgba(255,255,255,0.08)] rounded-xl h-11 text-sm text-white placeholder-[var(--color-text-secondary)] transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[var(--color-focus)]/40 focus:border-[var(--color-text-soft)] hover:border-[rgba(255,255,255,0.15)] ${className}`}
        style={{ paddingLeft: Icon ? '2.5rem' : '0.875rem', paddingRight: '0.875rem', ...(style || {}) }}
      />
    </div>
  )
})
