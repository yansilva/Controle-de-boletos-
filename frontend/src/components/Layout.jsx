import { NavLink, useLocation } from 'react-router'
import { useState, useEffect } from 'react'
import {
  CalendarCheck, Kanban, Plus, Search, Archive, ChartColumn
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
  { path: '/relatorios', label: 'Relatórios', icon: ChartColumn },
  { path: '/arquivados', label: 'Arquivados', icon: Archive },
]

export default function Layout({ children, onPedidoCriado }) {
  const location = useLocation()
  const [showModal, setShowModal] = useState(false)
  const [showSearch, setShowSearch] = useState(false)
  const [selectedPedido, setSelectedPedido] = useState(null)
  const [editingPedido, setEditingPedido] = useState(null)
  // Botão flutuante (celular): some ao rolar para baixo e volta ao subir, no topo ou no fim da página
  const [fabVisivel, setFabVisivel] = useState(true)
  const [fabFocado, setFabFocado] = useState(false)
  const modalAberto = showModal || showSearch || !!selectedPedido || !!editingPedido
  // Nunca se esconde com o foco nele nem com um modal aberto
  const fabEscondido = !fabVisivel && !fabFocado && !modalAberto

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)')
    let ancora = window.scrollY
    let ultimo = window.scrollY
    let sentido = 0
    let quadro = 0
    // Foco em algo que o botão cobriria (faixa de baixo): ele não volta por cima
    function focoNaFaixaDoFab() {
      const el = document.activeElement
      if (!el || el === document.body || el.closest?.('[data-fab]')) return false
      const r = el.getBoundingClientRect()
      return r.bottom > window.innerHeight - 96 && r.top < window.innerHeight
    }
    function atualizar() {
      quadro = 0
      const y = window.scrollY
      const noFim = window.innerHeight + y >= document.documentElement.scrollHeight - 24
      if (!mq.matches || y < 8 || noFim) {
        ancora = y; ultimo = y; sentido = 0
        setFabVisivel(!focoNaFaixaDoFab())
        return
      }
      const direcao = Math.sign(y - ultimo)
      // Mudou de direção: o ponto de virada vira a nova referência
      if (direcao !== 0 && direcao !== sentido) { sentido = direcao; ancora = ultimo }
      ultimo = y
      if (sentido === 1 && y - ancora > 8) setFabVisivel(false)
      else if (sentido === -1 && ancora - y >= 8) setFabVisivel(!focoNaFaixaDoFab())
    }
    function aoRolar() { if (!quadro) quadro = requestAnimationFrame(atualizar) }
    window.addEventListener('scroll', aoRolar, { passive: true })
    window.addEventListener('resize', aoRolar)
    return () => {
      window.removeEventListener('scroll', aoRolar)
      window.removeEventListener('resize', aoRolar)
      cancelAnimationFrame(quadro)
    }
  }, [])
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
      {/* Primeira parada do Tab: pula o cabeçalho e leva ao conteúdo */}
      <a href="#conteudo"
        onClick={(e) => { e.preventDefault(); document.getElementById('conteudo')?.focus() }}
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:min-h-11 focus:px-4 focus:inline-flex focus:items-center focus:rounded-lg focus:bg-[var(--color-card)] focus:text-white focus:text-sm focus:font-semibold focus:ring-2 focus:ring-[var(--color-focus)]">
        Pular para o conteúdo
      </a>
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-[rgba(255,255,255,0.08)] bg-[rgba(9,9,11,0.85)] backdrop-blur-xl">
        <div className="max-w-[1440px] mx-auto px-4 md:px-10 h-14 flex items-center justify-between gap-2">

          {/* Logo + Nav */}
          <div className="flex items-center gap-3 md:gap-6">
            <NavLink to="/" aria-label="Controle DDA, ir para Hoje" className="flex items-center gap-2.5 group rounded-md min-h-11 min-w-11 justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)]">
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
                    className={`relative px-3.5 min-h-11 min-w-11 justify-center rounded-md text-sm font-medium transition-all flex items-center gap-1.5 ${
                      isActive 
                        ? 'text-white bg-[rgba(255,255,255,0.06)]' 
                        : 'text-[var(--color-text-secondary)] hover:text-white hover:bg-[rgba(255,255,255,0.04)]'
                    }`}
                  >
                    <Icon size={15} className={isActive ? 'text-white' : ''} aria-hidden="true" />
                    <span className="hidden md:inline">{label}</span>
                    {/* Item ativo no celular: traço de 2 px embaixo do ícone (não é borda lateral) */}
                    {isActive && <span className="md:hidden absolute bottom-1 left-1/2 -translate-x-1/2 h-0.5 w-4 rounded-full bg-[var(--color-text-soft)]" aria-hidden="true" />}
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
              className="hidden xl:flex items-center gap-2.5 px-3 min-h-11 rounded-lg text-xs font-medium bg-[rgba(255,255,255,0.04)] border border-[rgba(255,255,255,0.08)] text-[var(--color-text-secondary)] hover:text-white hover:border-[rgba(255,255,255,0.18)] hover:bg-[rgba(255,255,255,0.07)] transition-all cursor-pointer shadow-inner"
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
              className="xl:hidden min-h-11 min-w-11 flex items-center justify-center rounded-md text-[var(--color-text-secondary)] hover:text-white hover:bg-[rgba(255,255,255,0.06)] border border-[rgba(255,255,255,0.08)] transition-all cursor-pointer"
              title="Ir para um pedido ou ação"
              aria-label="Ir para um pedido ou ação"
            >
              <Search size={14} />
            </button>

            {/* Novo pedido: no header a partir de md; abaixo disso, o botão flutuante */}
            <button
              onClick={() => setShowModal(true)}
              aria-label="Novo pedido"
              className="hidden md:flex min-h-11 items-center gap-1.5 px-3.5 rounded-lg text-sm font-medium bg-[var(--color-accent)] text-white hover:bg-[var(--color-accent-hover)] transition-colors"
            >
              <Plus size={16} strokeWidth={2.5} aria-hidden="true" />
              <span>Novo pedido</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content: pb-24 abre espaço para o botão flutuante no celular */}
      <main id="conteudo" tabIndex={-1} className="flex-1 max-w-[1440px] w-full mx-auto px-4 md:px-10 pt-3 pb-24 md:py-8 focus:outline-none">
        {children}
      </main>

      {/* Novo pedido flutuante (abaixo de md, em todas as telas) */}
      <button
        type="button"
        onClick={() => setShowModal(true)}
        aria-label="Novo pedido"
        data-fab
        onFocus={() => setFabFocado(true)}
        onBlur={() => setFabFocado(false)}
        inert={fabEscondido}
        className={`md:hidden fixed right-4 bottom-6 z-40 w-14 h-14 min-h-11 min-w-11 rounded-full flex items-center justify-center bg-[var(--color-accent)] text-white shadow-[0_8px_24px_rgba(0,0,0,0.5)] border border-[rgba(255,255,255,0.12)] hover:bg-[var(--color-accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-background)] transition-[transform,opacity] duration-150 motion-reduce:transition-none ${
          fabEscondido ? 'translate-y-[calc(100%+1.5rem)] opacity-0' : ''
        }`}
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
