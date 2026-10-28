import { useState, useEffect } from 'react'
import { ChevronDown, SlidersHorizontal } from 'lucide-react'

export default function FilterBar({ onFilter, onClear, valores }) {
  const [filters, setFilters] = useState({
    data_inicio: '',
    data_fim: '',
    valor_min: '',
    valor_max: '',
  })
  const [expanded, setExpanded] = useState(false)

  // Mantém os campos sincronizados quando a página remove um filtro pelos chips
  useEffect(() => {
    if (!valores) return
    setFilters({
      data_inicio: valores.data_inicio || '',
      data_fim: valores.data_fim || '',
      valor_min: valores.valor_min || '',
      valor_max: valores.valor_max || '',
    })
  }, [valores?.data_inicio, valores?.data_fim, valores?.valor_min, valores?.valor_max])

  function handleChange(e) {
    const { name, value } = e.target
    setFilters(prev => ({ ...prev, [name]: value }))
    setErroFiltro('')
    setCamposInvalidos([])
  }

  const [erroFiltro, setErroFiltro] = useState('')
  const [camposInvalidos, setCamposInvalidos] = useState([])

  function handleApply() {
    if (filters.data_inicio && filters.data_fim && filters.data_inicio > filters.data_fim) { setErroFiltro('A data de início vem depois da data de fim.'); setCamposInvalidos(['data_inicio', 'data_fim']); return }
    if (filters.valor_min !== '' && filters.valor_max !== '' && Number(filters.valor_min) > Number(filters.valor_max)) { setErroFiltro('O valor mínimo é maior que o máximo.'); setCamposInvalidos(['valor_min', 'valor_max']); return }
    setErroFiltro('')
    setCamposInvalidos([])
    onFilter(filters)
  }

  function handleClear() {
    const empty = { data_inicio: '', data_fim: '', valor_min: '', valor_max: '' }
    setFilters(empty)
    setErroFiltro('')
    setCamposInvalidos([])
    onClear()
  }

  // O selo "Ativos" reflete o que já foi aplicado, não o rascunho dos campos
  const hasFilters = ['data_inicio', 'data_fim', 'valor_min', 'valor_max'].some(k => valores?.[k])

  const inputClasses = `w-full px-3 py-2 min-h-11 md:min-h-9 rounded-lg text-base md:text-xs text-white placeholder:text-[var(--color-text-secondary)]
    border border-[var(--color-border)] focus:border-[var(--color-accent)] focus:ring-1 focus:ring-[var(--color-accent)]/20 focus:outline-none
    transition-all duration-200`

  return (
    <div className="overflow-hidden transition-all duration-300 border border-[var(--color-border)] rounded-xl shadow-sm"
      style={{ background: 'var(--color-input)' }}>
      {/* Toggle */}
      <button
        id="btn-toggle-filters"
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
        aria-controls="painel-filtros"
        className="h-11 px-4 w-full flex items-center justify-between gap-3 text-sm font-medium text-[var(--color-text-soft)] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-accent)] rounded-xl transition-colors"
      >
        <span className="flex items-center gap-2">
          <SlidersHorizontal size={15} />
          Filtros
          {hasFilters && (
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-[var(--color-accent-glow)] text-[var(--color-accent-hover)]">
              Ativos
            </span>
          )}
        </span>
        <ChevronDown size={15} className="transition-transform duration-200" style={{
          transform: expanded ? 'rotate(180deg)' : 'rotate(0)',
        }} />
      </button>

      {/* Filter body */}
      {expanded && (
        <form id="painel-filtros" noValidate onSubmit={(e) => { e.preventDefault(); handleApply() }} className="px-5 pb-4 pt-1 border-t border-[var(--color-border)] space-y-4"
          style={{ animation: 'scaleIn 0.2s ease-out' }}>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="space-y-1">
              <label htmlFor="filter-data-inicio" className="text-xs font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider">Data Início</label>
              <input
                id="filter-data-inicio"
                type="date"
                name="data_inicio"
                value={filters.data_inicio}
                onChange={handleChange}
                className={inputClasses} aria-invalid={camposInvalidos.includes('data_inicio')} aria-describedby={camposInvalidos.includes('data_inicio') ? 'erro-filtro' : undefined}
                style={{ background: 'var(--color-input)', colorScheme: 'dark' }}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="filter-data-fim" className="text-xs font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider">Data Fim</label>
              <input
                id="filter-data-fim"
                type="date"
                name="data_fim"
                value={filters.data_fim}
                onChange={handleChange}
                className={inputClasses} aria-invalid={camposInvalidos.includes('data_fim')} aria-describedby={camposInvalidos.includes('data_fim') ? 'erro-filtro' : undefined}
                style={{ background: 'var(--color-input)', colorScheme: 'dark' }}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="filter-valor-min" className="text-xs font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider">Valor Mín</label>
              <input
                id="filter-valor-min"
                type="number"
                inputMode="decimal"
                name="valor_min"
                value={filters.valor_min}
                onChange={handleChange}
                placeholder="0,00"
                className={inputClasses} aria-invalid={camposInvalidos.includes('valor_min')} aria-describedby={camposInvalidos.includes('valor_min') ? 'erro-filtro' : undefined}
                style={{ background: 'var(--color-input)' }}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="filter-valor-max" className="text-xs font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider">Valor Máx</label>
              <input
                id="filter-valor-max"
                type="number"
                inputMode="decimal"
                name="valor_max"
                value={filters.valor_max}
                onChange={handleChange}
                placeholder="0,00"
                className={inputClasses} aria-invalid={camposInvalidos.includes('valor_max')} aria-describedby={camposInvalidos.includes('valor_max') ? 'erro-filtro' : undefined}
                style={{ background: 'var(--color-input)' }}
              />
            </div>
          </div>
          {erroFiltro && <p id="erro-filtro" role="alert" className="text-sm text-[var(--color-danger)]">{erroFiltro}</p>}
          <div className="flex gap-2 justify-end">
            <button
              id="btn-clear-filters"
              type="button"
              onClick={handleClear}
              className="px-4 py-2 min-h-11 md:min-h-9 rounded-lg text-sm md:text-xs font-medium text-[var(--color-text-soft)] border border-[var(--color-border)] hover:border-[rgba(255,255,255,0.15)] hover:text-white transition-all"
            >
              Limpar
            </button>
            <button
              id="btn-apply-filters"
              type="submit"
              className="px-4 py-2 min-h-11 md:min-h-9 rounded-lg text-sm md:text-xs font-bold text-white bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] transition-colors"
            >
              Aplicar Filtros
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
