import { NavLink, useLocation } from 'react-router'
import { useState, useEffect } from 'react'
import {
  CalendarCheck, Kanban, Plus, Search, Archive
} from 'lucide-react'
import CadastroPedido from './CadastroPedido'
import { Skiper92 } from './v1/skiper92'
import DetailModal from './DetailModal'
import EditModal from './EditModal'
import Aviso from './Aviso'

// ⌘ só faz sentido no Mac; nos demais sistemas o atalho é Ctrl+K
const ATALHO_BUSCA = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'

const navItems = [
  { path: '/', label: 'Hoje', icon: CalendarCheck },
  { path: '/quadro', label: 'Quadro', icon: Kanban },
  { path: '/arquivados', label: 'Arquivados', icon: Archive },
]

export default function Layout({ children, onPedidoCriado }) {
  const location = useLocation()
  const [showModal, setShowModal] = useState(false)
  const [showSearch, setShowSearch] = useState(false)
  const [selectedPedido, setSelectedPedido] = useState(null)
  const [editingPedido, setEditingPedido] = useState(null)
  // Listeners para atalhos e navegação do Command Search (Skiper92)
  useEffect(() => {
    const handleAbrirNovo = () => setShowModal(true)
    const handleVerDetalhe = (e) => setSelectedPedido(e.detail)

    window.addEventListener('abrir-novo-pedido', handleAbrirNovo)
    window.addEventListener('ver-detalhe-pedido', handleVerDetalhe)

    return () => {
      window.removeEventListener('abrir-novo-pedido', handleAbrirNovo)
      window.removeEventListener('ver-detalhe-pedido', handleVerDetalhe)
    }
  }, [])

  // Dispara evento global quando um pedido é criado
  function handlePedidoCriado() {
    window.dispatchEvent(new CustomEvent('pedido-criado'))
  }
return (
    <div className="min-h-screen flex flex-col bg-[var(--color-background)]">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-[rgba(255,255,255,0.08)] bg-[rgba(9,9,11,0.85)] backdrop-blur-xl">
        <div className="max-w-[1440px] mx-auto px-4 md:px-10 h-14 flex items-center justify-between gap-2">

          {/* Logo + Nav */}
          <div className="flex items-center gap-3 md:gap-6">
            <NavLink to="/" aria-label="Controle DDA, ir para Hoje" className="flex items-center gap-2.5 group rounded-md max-md:min-h-11 max-md:min-w-11 max-md:justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]">
              <div className="w-7 h-7 rounded-lg flex items-center justify-center text-white font-bold text-xs bg-[var(--color-accent)]">
                D
              </div>
              <span className="text-sm font-semibold tracking-tight text-white hidden lg:block">Controle DDA</span>
            </NavLink>

            <nav className="flex items-center gap-0.5">
              {navItems.map(({ path, label, icon: Icon }) => {
                const isActive = location.pathname === path
                return (
                  <NavLink
                    key={path}
                    to={path}
                    aria-label={label}
                    title={label}
                    className={`relative px-3.5 py-1.5 max-md:min-h-11 max-md:min-w-11 max-md:justify-center rounded-md text-sm font-medium transition-all flex items-center gap-1.5 ${
                      isActive 
                        ? 'text-white bg-[rgba(255,255,255,0.06)]' 
                        : 'text-[var(--color-text-secondary)] hover:text-white hover:bg-[rgba(255,255,255,0.04)]'
                    }`}
                  >
                    <Icon size={15} className={isActive ? 'text-[var(--color-accent)]' : ''} />
                    <span className="hidden md:inline">{label}</span>
                  </NavLink>
                )
              })}
            </nav>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2.5">
            {/* Vercel-style Command Search Trigger (Skiper92) */}
            <button
              onClick={() => setShowSearch(true)}
              className="hidden xl:flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[rgba(255,255,255,0.04)] border border-[rgba(255,255,255,0.08)] text-[var(--color-text-secondary)] hover:text-white hover:border-[rgba(255,255,255,0.18)] hover:bg-[rgba(255,255,255,0.07)] transition-all cursor-pointer shadow-inner"
              title="Ir para um pedido, ação ou página (Atalho: F ou Ctrl+K)"
            >
              <Search size={13} className="opacity-70" />
              <span>Ir para...</span>
              <div className="flex items-center gap-1 ml-1.5">
                <kbd className="px-1.5 py-0.5 text-xs font-mono bg-[rgba(255,255,255,0.06)] border border-[rgba(255,255,255,0.1)] rounded text-[var(--color-text-secondary)]">
                  {ATALHO_BUSCA}
                </kbd>
                <span className="text-xs text-[var(--color-text-muted)]">/</span>
                <kbd className="px-1.5 py-0.5 text-xs font-mono bg-[rgba(255,255,255,0.06)] border border-[rgba(255,255,255,0.1)] rounded text-[var(--color-text-secondary)]">
                  F
                </kbd>
              </div>
            </button>

            {/* Mobile Search Icon */}
            <button
              onClick={() => setShowSearch(true)}
              className="xl:hidden min-h-11 min-w-11 md:min-h-8 flex items-center justify-center rounded-md text-[var(--color-text-secondary)] hover:text-white hover:bg-[rgba(255,255,255,0.06)] border border-[rgba(255,255,255,0.08)] transition-all cursor-pointer"
              title="Ir para um pedido ou ação"
              aria-label="Ir para um pedido ou ação"
            >
              <Search size={14} />
            </button>

            {/* Novo pedido: no header a partir de md; abaixo disso, o botão flutuante */}
            <button
              onClick={() => setShowModal(true)}
              aria-label="Novo pedido"
              className="hidden md:flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-medium bg-[var(--color-accent)] text-white hover:bg-[var(--color-accent-hover)] transition-colors"
            >
              <Plus size={16} strokeWidth={2.5} aria-hidden="true" />
              <span>Novo pedido</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content: pb-24 abre espaço para o botão flutuante no celular */}
      <main id="conteudo" tabIndex={-1} className="flex-1 max-w-[1440px] w-full mx-auto px-4 md:px-10 pt-4 pb-24 md:py-8 focus:outline-none">
        {children}
      </main>

      {/* Novo pedido flutuante (abaixo de md, em todas as telas) */}
      <button
        type="button"
        onClick={() => setShowModal(true)}
        aria-label="Novo pedido"
        className="md:hidden fixed right-4 bottom-6 z-40 w-14 h-14 min-h-11 min-w-11 rounded-full flex items-center justify-center bg-[var(--color-accent)] text-white shadow-[0_8px_24px_rgba(124,58,237,0.35)] hover:bg-[var(--color-accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent-hover)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-background)] transition-colors"
      >
        <Plus size={22} strokeWidth={2.5} aria-hidden="true" />
      </button>

      {/* Aviso compartilhado (Desfazer, erros e confirmações de Hoje, Quadro e Detalhe) */}
      <Aviso />

      {/* Vercel Command Search (Skiper92) */}
      <Skiper92 
        isOpen={showSearch}
        onOpen={() => setShowSearch(true)}
        onClose={() => setShowSearch(false)}
        onNovoPedido={() => setShowModal(true)}
        onSelectPedido={(pedido) => setSelectedPedido(pedido)}
      />

      {/* Modal de Detalhes do Pedido Selecionado na Busca */}
      {selectedPedido && (
        <DetailModal 
          pedido={selectedPedido}
          onClose={() => setSelectedPedido(null)}
          onEdit={() => {
            setEditingPedido(selectedPedido)
            setSelectedPedido(null)
          }}
        />
      )}

      {/* Modal de Edição */}
      {editingPedido && (
        <EditModal 
          pedido={editingPedido}
          onClose={() => setEditingPedido(null)}
          onSaved={() => {
            setEditingPedido(null)
            handlePedidoCriado()
          }}
        />
      )}

      {/* Modal de Cadastro (global, acessível de qualquer página) */}
      <CadastroPedido 
        isOpen={showModal} 
        onClose={() => setShowModal(false)} 
        onPedidoCriado={handlePedidoCriado} 
      />
    </div>
  )
}
