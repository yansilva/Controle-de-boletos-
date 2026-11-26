import { useState, useEffect, useRef, useMemo } from 'react'
import { useNavigate } from 'react-router'
import { 
  Search, Plus, LayoutDashboard, Kanban, 
  FileText, ArrowRight, CornerDownLeft, Loader2, CheckCircle2,
  AlertCircle, AlertTriangle, X
} from 'lucide-react'
import { listarPedidos, formatarValor, formatarDataVencimento, rotuloPedido, STATUS_MAP } from '../../api/pedidos'

export function Skiper92({ 
  isOpen: controlledIsOpen, 
  onClose: controlledOnClose, 
  onSelectPedido,
  onNovoPedido,
  onOpen
}) {
  const [internalOpen, setInternalOpen] = useState(false)
  const isControlled = controlledIsOpen !== undefined
  const isOpen = isControlled ? controlledIsOpen : internalOpen

  const [query, setQuery] = useState('')
  const [pedidos, setPedidos] = useState([])
  const [loading, setLoading] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef(null)
  const listRef = useRef(null)
  const navigate = useNavigate()

  const closePalette = () => {
    if (isControlled && controlledOnClose) {
      controlledOnClose()
    } else {
      setInternalOpen(false)
    }
    setQuery('')
    setSelectedIndex(0)
  }

  const openPalette = () => {
    if (isControlled) {
      if (onOpen) onOpen()
    } else {
      setInternalOpen(true)
    }
  }

  // Atalhos de teclado globais: 'F' ou 'Ctrl+K' / 'Cmd+K' abre, 'Esc' fecha
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Ignora se estiver digitando em campos de formulário existentes
      const tag = document.activeElement?.tagName?.toLowerCase()
      const isInputFocused = tag === 'input' || tag === 'textarea' || document.activeElement?.isContentEditable

      if ((e.key === 'f' || e.key === 'F') && !isInputFocused && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault()
        openPalette()
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (isOpen) {
          closePalette()
        } else {
          openPalette()
        }
      } else if (e.key === 'Escape' && isOpen) {
        e.preventDefault()
        closePalette()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, isControlled])

  // Foco automático no input ao abrir
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        inputRef.current?.focus()
      }, 50)
      // Carrega pedidos recentes
      buscarDados('')
    }
  }, [isOpen])

  // Busca pedidos da API com debounce
  const buscarDados = async (termo) => {
    setLoading(true)
    try {
      const data = await listarPedidos({ busca: termo })
      setPedidos(Array.isArray(data) ? data.slice(0, 8) : [])
    } catch (err) {
      console.error('Erro ao buscar pedidos no Command Palette:', err)
      setPedidos([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!isOpen) return
    const timer = setTimeout(() => {
      buscarDados(query)
    }, 200)
    return () => clearTimeout(timer)
  }, [query, isOpen])

  // Lista de ações rápidas
  const quickActions = useMemo(() => {
    const actions = [
      {
        id: 'action-novo',
        category: 'Ações Rápidas',
        label: 'Cadastrar Novo Pedido',
        icon: Plus,
        onSelect: () => {
          closePalette()
          if (onNovoPedido) {
            onNovoPedido()
          } else {
            window.dispatchEvent(new CustomEvent('abrir-novo-pedido'))
          }
        }
      },
      {
        id: 'action-dashboard',
        category: 'Navegação',
        label: 'Ir para Dashboard de Pedidos',
        icon: LayoutDashboard,
        onSelect: () => {
          closePalette()
          navigate('/')
        }
      },
      {
        id: 'action-kanban',
        category: 'Navegação',
        label: 'Ir para Quadro Kanban',
        icon: Kanban,
        onSelect: () => {
          closePalette()
          navigate('/quadro')
        }
      }
    ]

    if (!query.trim()) return actions

    return actions.filter(action => 
      action.label.toLowerCase().includes(query.toLowerCase())
    )
  }, [query, navigate, onNovoPedido])

  // Lista combinada de itens navegáveis
  const items = useMemo(() => {
    const combined = []
    
    // Adiciona ações
    quickActions.forEach(action => {
      combined.push({
        type: 'action',
        ...action
      })
    })

    // Adiciona pedidos encontrados
    pedidos.forEach(p => {
      combined.push({
        type: 'pedido',
        id: `pedido-${p.id}`,
        data: p,
        category: 'Boletos & Pedidos',
        onSelect: () => {
          closePalette()
          if (onSelectPedido) {
            onSelectPedido(p)
          } else {
            window.dispatchEvent(new CustomEvent('ver-detalhe-pedido', { detail: p }))
          }
        }
      })
    })

    return combined
  }, [quickActions, pedidos, onSelectPedido])

  // Ajusta o índice selecionado se exceder o número de itens
  useEffect(() => {
    if (selectedIndex >= items.length) {
      setSelectedIndex(Math.max(0, items.length - 1))
    }
  }, [items.length, selectedIndex])

  // Navegação por teclado dentro do menu (Up / Down / Enter)
  const handleKeyDownList = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelectedIndex(prev => (prev < items.length - 1 ? prev + 1 : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelectedIndex(prev => (prev > 0 ? prev - 1 : Math.max(0, items.length - 1)))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (items[selectedIndex]) {
        items[selectedIndex].onSelect()
      }
    }
  }

  // Rola o item ativo para o campo visual
  useEffect(() => {
    if (!listRef.current) return
    const activeEl = listRef.current.querySelector(`[data-index="${selectedIndex}"]`)
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' })
    }
  }, [selectedIndex])

  const getStatusIcon = (status) => {
    switch (status) {
      case 'dda_lancado':
        return <CheckCircle2 size={13} className="text-[var(--color-success)]" />
      case 'aguardando_dda':
        return <AlertTriangle size={13} className="text-[var(--color-warning)]" />
      case 'falta_dda':
      default:
        return <AlertCircle size={13} className="text-[var(--color-danger)]" />
    }
  }

  if (!isOpen) return null

  return (
    <div 
      className="fixed inset-0 z-[9999] flex items-start justify-center pt-[10vh] md:pt-[14vh] px-4 transition-all duration-200"
      style={{ 
        background: 'rgba(0, 0, 0, 0.75)', 
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)'
      }}
      onClick={closePalette}
    >
      {/* Caixa do Command Search Estilo Vercel */}
      <div
        role="dialog" aria-modal="true" aria-label="Ir para"
        className="w-full max-w-[620px] bg-[#0c0c0e] border border-[rgba(255,255,255,0.12)] rounded-2xl shadow-[0_25px_70px_rgba(0,0,0,0.8)] overflow-hidden flex flex-col transition-all transform animate-in fade-in-0 zoom-in-95 duration-150"
        onClick={e => e.stopPropagation()}
        onKeyDown={handleKeyDownList}
      >
        {/* Barra de Busca Superior */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[rgba(255,255,255,0.08)] bg-[#111115]">
          <Search size={18} className="text-[var(--color-text-secondary)] shrink-0 opacity-70" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={e => {
              setQuery(e.target.value)
              setSelectedIndex(0)
            }}
            placeholder="Ir para um pedido ou ação..."
            className="w-full bg-transparent text-white text-sm outline-none placeholder:text-[var(--color-text-muted)] placeholder:text-sm font-medium"
          />
          {loading && (
            <Loader2 size={16} className="animate-spin text-[var(--color-accent)] shrink-0" />
          )}
          {query && !loading && (
            <button 
              onClick={() => { setQuery(''); setSelectedIndex(0); inputRef.current?.focus() }}
              className="text-[var(--color-text-muted)] hover:text-white transition-colors p-1"
            >
              <X size={14} />
            </button>
          )}
          <kbd className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 text-xs font-mono font-medium text-[var(--color-text-secondary)] bg-[rgba(255,255,255,0.06)] border border-[rgba(255,255,255,0.1)] rounded">
            ESC
          </kbd>
        </div>

        {/* Lista de Resultados e Ações */}
        <div 
          ref={listRef}
          className="max-h-[380px] overflow-y-auto p-2 scroll-smooth"
        >
          {items.length === 0 && !loading ? (
            <div className="py-12 text-center">
              <Search size={28} className="mx-auto text-[var(--color-text-muted)] opacity-40 mb-2" />
              <p className="text-sm text-[var(--color-text-secondary)] font-medium">Nenhum resultado encontrado</p>
              <p className="text-xs text-[var(--color-text-muted)] mt-1">Tente pesquisar por número do pedido, produtor ou cedente</p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Grupo: Ações Rápidas */}
              {quickActions.length > 0 && (
                <div>
                  <div className="px-3 py-1.5 text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider">
                    Ações & Navegação
                  </div>
                  <div className="space-y-1">
                    {items.map((item, idx) => {
                      if (item.type !== 'action') return null
                      const isSelected = selectedIndex === idx
                      const Icon = item.icon

                      return (
                        <div
                          key={item.id}
                          data-index={idx}
                          onClick={item.onSelect}
                          onMouseEnter={() => setSelectedIndex(idx)}
                          className={`flex items-center justify-between px-3 py-2.5 rounded-xl cursor-pointer transition-all ${
                            isSelected 
                              ? 'bg-[rgba(124,58,237,0.18)] text-white border border-[rgba(124,58,237,0.35)] shadow-[0_2px_12px_rgba(124,58,237,0.15)]' 
                              : 'text-[var(--color-text-soft)] hover:bg-[rgba(255,255,255,0.04)] border border-transparent'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <div className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
                              isSelected 
                                ? 'bg-[var(--color-accent)] text-white' 
                                : 'bg-[rgba(255,255,255,0.05)] text-[var(--color-text-secondary)]'
                            }`}>
                              <Icon size={14} />
                            </div>
                            <span className="text-xs md:text-sm font-medium">{item.label}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {item.shortcut && (
                              <kbd className="px-1.5 py-0.5 text-xs font-mono text-[var(--color-text-muted)] bg-[rgba(255,255,255,0.04)] border border-[rgba(255,255,255,0.06)] rounded">
                                {item.shortcut}
                              </kbd>
                            )}
                            <CornerDownLeft size={13} className={`opacity-0 transition-opacity ${isSelected ? 'opacity-80 text-[var(--color-accent)]' : ''}`} />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Grupo: Pedidos & Boletos */}
              {pedidos.length > 0 && (
                <div>
                  <div className="px-3 py-1.5 text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider flex items-center justify-between">
                    <span>Boletos & Pedidos DDA</span>
                    <span className="text-xs text-[var(--color-text-muted)]">{pedidos.length} resultado(s)</span>
                  </div>
                  <div className="space-y-1">
                    {items.map((item, idx) => {
                      if (item.type !== 'pedido') return null
                      const isSelected = selectedIndex === idx
                      const p = item.data
                      const statusConfig = STATUS_MAP[p.status] || STATUS_MAP.falta_dda

                      return (
                        <div
                          key={item.id}
                          data-index={idx}
                          onClick={item.onSelect}
                          onMouseEnter={() => setSelectedIndex(idx)}
                          className={`flex items-center justify-between px-3 py-2.5 rounded-xl cursor-pointer transition-all ${
                            isSelected 
                              ? 'bg-[rgba(124,58,237,0.18)] text-white border border-[rgba(124,58,237,0.35)] shadow-[0_2px_12px_rgba(124,58,237,0.15)]' 
                              : 'text-[var(--color-text-soft)] hover:bg-[rgba(255,255,255,0.04)] border border-transparent'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0 pr-2">
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                              isSelected 
                                ? 'bg-[rgba(124,58,237,0.3)] text-white' 
                                : 'bg-[rgba(255,255,255,0.04)] text-[var(--color-text-secondary)]'
                            }`}>
                              <FileText size={15} />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-semibold text-xs text-white">
                                  {rotuloPedido(p.pedido_tiny)}
                                </span>
                                <span className="text-xs text-[var(--color-text-secondary)] truncate font-medium">
                                  {p.produtor}
                                </span>
                                {p.cedente && (
                                  <span className="text-xs text-[var(--color-text-muted)] truncate">
                                    • {p.cedente}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 text-xs text-[var(--color-text-muted)] mt-0.5">
                                <span>Venc: {formatarDataVencimento(p.data_vencimento_efetiva || p.data_vencimento)}</span>
                                <span>•</span>
                                <span className="font-mono text-[#E4E4E7] font-medium">
                                  {formatarValor(p.valor)}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium"
                              style={{
                                // Etapas pendentes neutras e só "lançado" em verde, como no quadro (STATUS_MAP.color é uma palavra CSS crua)
                                background: p.status === 'dda_lancado' ? 'var(--color-success-bg)' : 'rgba(255,255,255,0.08)',
                                color: p.status === 'dda_lancado' ? 'var(--color-success)' : 'var(--color-text-soft)'
                              }}
                            >
                              {getStatusIcon(p.status)}
                              <span>{statusConfig.label}</span>
                            </div>
                            <ArrowRight size={13} className={`opacity-0 transition-opacity ${isSelected ? 'opacity-80 text-[var(--color-accent)]' : ''}`} />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Rodapé com Dicas de Atalhos Estilo Vercel */}
        <div className="px-4 py-2.5 bg-[var(--color-background)] border-t border-[rgba(255,255,255,0.06)] flex items-center justify-between text-xs text-[var(--color-text-muted)]">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="px-1 py-0.5 text-xs font-mono bg-[rgba(255,255,255,0.06)] border border-[rgba(255,255,255,0.08)] rounded text-[var(--color-text-secondary)]">↑</kbd>
              <kbd className="px-1 py-0.5 text-xs font-mono bg-[rgba(255,255,255,0.06)] border border-[rgba(255,255,255,0.08)] rounded text-[var(--color-text-secondary)]">↓</kbd>
              <span className="ml-0.5">Navegar</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1 py-0.5 text-xs font-mono bg-[rgba(255,255,255,0.06)] border border-[rgba(255,255,255,0.08)] rounded text-[var(--color-text-secondary)]">↵</kbd>
              <span className="ml-0.5">Abrir</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1 py-0.5 text-xs font-mono bg-[rgba(255,255,255,0.06)] border border-[rgba(255,255,255,0.08)] rounded text-[var(--color-text-secondary)]">esc</kbd>
              <span className="ml-0.5">Fechar</span>
            </span>
          </div>

          <div className="flex items-center gap-1 text-xs text-[var(--color-text-muted)]">
            <span>Atalho:</span>
            <kbd className="px-1 py-0.5 font-mono bg-[rgba(255,255,255,0.04)] rounded text-[var(--color-text-muted)]">F</kbd>
            <span>ou</span>
            <kbd className="px-1 py-0.5 font-mono bg-[rgba(255,255,255,0.04)] rounded text-[var(--color-text-muted)]">{typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'}</kbd>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Skiper92
