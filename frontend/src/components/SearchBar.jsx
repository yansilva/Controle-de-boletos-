import { Search, X } from 'lucide-react'

// Busca única do quadro: sempre visível e controlada pela página
export default function SearchBar({ value = '', onChange }) {
  return (
    <div className="relative w-full lg:max-w-md">
      <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary)] pointer-events-none" />
      <input
        id="search-bar"
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Buscar por pedido, NF ou boleto..."
        aria-label="Buscar pedidos"
        autoComplete="off"
        className="w-full pl-11 pr-11 h-11 rounded-xl text-sm text-white placeholder:text-[var(--color-text-secondary)]
          border border-[var(--color-border)] focus:border-[var(--color-text-soft)] focus:ring-2 focus:ring-[var(--color-focus)]/20 focus:outline-none
          transition-all duration-200 shadow-sm"
        style={{ background: 'var(--color-input)' }}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Limpar busca"
          title="Limpar busca"
          className="absolute right-1 top-1/2 -translate-y-1/2 min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-full flex items-center justify-center text-[var(--color-text-secondary)] hover:text-white hover:bg-[var(--color-hover)] transition-colors"
        >
          <X size={14} />
        </button>
      )}
    </div>
  )
}
