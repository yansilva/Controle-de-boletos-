import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { formatarValor, COLUNAS_ORDER, STATUS_MAP } from '../api/pedidos'
import { History, Edit2, Trash2, Calendar, Clock, AlertTriangle, Flag, GripVertical, MoreHorizontal, ArrowRight, Paperclip } from 'lucide-react'

export default function PedidoCard({ pedido, provided, isDragging, compact = false, onMover, onAtencaoToggle, onEdit, onDelete, onHistorico, onView }) {
  const [menuAberto, setMenuAberto] = useState(false)
  const [posMenu, setPosMenu] = useState(null)
  const menuRef = useRef(null)
  const botaoMenuRef = useRef(null)

  // Menu "mais ações": fecha com clique fora ou Esc e leva o foco ao primeiro item ao abrir
  useEffect(() => {
    if (!menuAberto) return
    const clicouFora = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target) && !botaoMenuRef.current.contains(e.target)) setMenuAberto(false)
    }
    const teclou = (e) => {
      if (e.key === 'Escape') { setMenuAberto(false); botaoMenuRef.current?.focus() }
    }
    document.addEventListener('mousedown', clicouFora)
    document.addEventListener('keydown', teclou)
    // O menu vive fora da coluna (portal, posição fixa): nenhuma lista rolável o corta
    const margem = 8
    const btn = botaoMenuRef.current.getBoundingClientRect()
    const largura = menuRef.current.offsetWidth
    const altura = menuRef.current.offsetHeight
    const left = Math.min(Math.max(btn.right - largura, margem), window.innerWidth - largura - margem)
    let top = btn.bottom + 4
    if (top + altura > window.innerHeight - margem) top = btn.top - altura - 4
    top = Math.max(margem, Math.min(top, window.innerHeight - altura - margem))
    setPosMenu({ top, left })
    const fechar = () => setMenuAberto(false)
    window.addEventListener('scroll', fechar, true)
    window.addEventListener('resize', fechar)
    return () => {
      window.removeEventListener('scroll', fechar, true)
      window.removeEventListener('resize', fechar)
      document.removeEventListener('mousedown', clicouFora)
      document.removeEventListener('keydown', teclou)
      setPosMenu(null)
    }
  }, [menuAberto])

  // O foco só entra no menu depois de posicionado (antes ele está invisível e não aceita foco)
  useEffect(() => {
    if (posMenu) menuRef.current?.querySelector('[role=menuitem]')?.focus({ preventScroll: true })
  }, [posMenu])

  function navegarNoMenu(e) {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return
    e.preventDefault()
    const itens = [...menuRef.current.querySelectorAll('[role=menuitem]')]
    const atual = itens.indexOf(document.activeElement)
    const proximo = e.key === 'Home' ? 0
      : e.key === 'End' ? itens.length - 1
      : e.key === 'ArrowDown' ? (atual + 1) % itens.length
      : (atual - 1 + itens.length) % itens.length
    itens[proximo].focus()
  }

  function handleCardClick(e) {
    if (e.target.closest('button')) return
    if (onView) onView(pedido)
  }

  // Cor do vencimento baseada na urgência
  const getVencimentoColor = (dataEfetiva, status) => {
    // Boleto já lançado no DDA não pede ação: nunca usa cor de urgência
    if (!dataEfetiva || status === 'dda_lancado') return 'text-[var(--color-text-secondary)]'
    const hoje = new Date()
    hoje.setHours(0, 0, 0, 0)
    const dataVenc = new Date(dataEfetiva + 'T00:00:00')
    const diffDias = Math.round((dataVenc - hoje) / (1000 * 60 * 60 * 24))

    if (diffDias < 0) return status === 'dda_lancado' ? 'text-[var(--color-text-secondary)]' : 'text-[var(--color-danger)]'
    if (diffDias <= 3) return 'text-[var(--color-warning)]'
    return 'text-[var(--color-text-secondary)]'
  }

  const getVencimentoText = (dataEfetiva, status) => {
    if (!dataEfetiva) return ''
    const hoje = new Date()
    hoje.setHours(0, 0, 0, 0)
    const dataVenc = new Date(dataEfetiva + 'T00:00:00')
    const diffDias = Math.round((dataVenc - hoje) / (1000 * 60 * 60 * 24))

    const formattedDate = new Date(dataEfetiva + 'T00:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })

    if (status === 'dda_lancado') return formattedDate
    if (diffDias < 0) return `${formattedDate} (vencido)`
    if (diffDias === 0) return 'Hoje'
    if (diffDias === 1) return 'Amanhã'
    if (diffDias <= 3) return `${formattedDate} (${diffDias}d)`
    return `${formattedDate} (em ${diffDias}d)`
  }

  const dataVencimento = pedido.data_vencimento_efetiva || pedido.data_vencimento
  const vencimentoColor = getVencimentoColor(dataVencimento, pedido.status)
  const vencimentoTexto = getVencimentoText(dataVencimento, pedido.status) || 'Sem vencimento'
  // Fundo do bloco de vencimento acompanha a urgência: vencido, próximo ou neutro
  const urgenciaBg = vencimentoColor.includes('danger')
    ? 'bg-[var(--color-danger)]/10'
    : vencimentoColor.includes('warning')
      ? 'bg-[var(--color-warning)]/10'
      : 'bg-[rgba(255,255,255,0.04)]'

  // Próxima etapa do fluxo, para o botão "Avançar" visível no card
  const proximaEtapa = pedido.status !== 'dda_lancado' ? COLUNAS_ORDER[COLUNAS_ORDER.indexOf(pedido.status) + 1] : null

  // Dias desde o cadastro, para boletos que ainda esperam a data de vencimento
  const diasDeEspera = pedido.criado_em
    ? Math.max(0, Math.floor((Date.now() - new Date(String(pedido.criado_em).replace(' ', 'T')).getTime()) / 86400000))
    : 0

  // "#" só faz sentido para número de pedido; nomes livres ("Gelox") aparecem sem o prefixo
  const rotuloPedido = /^\d+$/.test(String(pedido.pedido_tiny)) ? `#${pedido.pedido_tiny}` : pedido.pedido_tiny
  // Dígitos "xxxx" ou "0000" são preenchimento, não dado: o boleto só aparece quando existe de verdade
  const temBoleto = !!pedido.digitos_boleto && !/^[x0]+$/i.test(String(pedido.digitos_boleto))
  // Contagem de fotos vem da listagem (fotos_nf + fotos_boleto); o ícone só aparece quando há alguma
  const totalFotos = (pedido.fotos_nf || 0) + (pedido.fotos_boleto || 0)

  const itemMenu = 'w-full min-h-11 md:min-h-9 px-3 flex items-center gap-2.5 text-sm text-left text-[var(--color-text-soft)] hover:bg-[var(--color-hover)] hover:text-white focus-visible:outline-none focus-visible:bg-[var(--color-hover)] transition-colors'

  const menuMaisAcoes = (
    <div className="relative">
      <button
        ref={botaoMenuRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={menuAberto}
        aria-label={`Mais ações do pedido ${rotuloPedido}`}
        title="Mais ações"
        onClick={(e) => { e.stopPropagation(); setMenuAberto(v => !v) }}
        className="min-h-11 min-w-11 md:min-h-8 md:min-w-8 p-2.5 md:p-1.5 rounded-md flex items-center justify-center text-[var(--color-text-secondary)] hover:bg-[var(--color-hover)] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] transition-colors"
      >
        <MoreHorizontal size={14} />
      </button>
      {menuAberto && createPortal(
        <div
          ref={menuRef}
          role="menu"
          aria-label={`Ações do pedido ${rotuloPedido}`}
          onKeyDown={navegarNoMenu}
          onClick={(e) => e.stopPropagation()}
          style={{ position: 'fixed', top: posMenu?.top ?? 0, left: posMenu?.left ?? 0, visibility: posMenu ? 'visible' : 'hidden' }}
          className="z-[200] w-72 max-w-[calc(100vw-1rem)] py-1 rounded-lg bg-[var(--color-card)] border border-[rgba(255,255,255,0.12)] shadow-[0_8px_30px_rgba(0,0,0,0.5)]"
        >
          <button type="button" role="menuitem" className={itemMenu} onClick={() => { botaoMenuRef.current?.focus(); setMenuAberto(false); onHistorico(pedido) }}>
            <History size={14} /> Histórico
          </button>
          <button type="button" role="menuitem" className={itemMenu} onClick={() => { botaoMenuRef.current?.focus(); setMenuAberto(false); onEdit(pedido) }}>
            <Edit2 size={14} /> Editar
          </button>
          {onMover && (
            <>
              <div role="separator" className="my-1 border-t border-[rgba(255,255,255,0.08)]" />
              {COLUNAS_ORDER.filter(etapa => etapa !== pedido.status).map(etapa => (
                <button key={etapa} type="button" role="menuitem" className={itemMenu} onClick={() => { setMenuAberto(false); onMover(pedido, etapa) }}>
                  <ArrowRight size={14} /> Mover para {STATUS_MAP[etapa].label}
                </button>
              ))}
            </>
          )}
          <div role="separator" className="my-1.5 border-t border-[rgba(255,255,255,0.08)]" />
          <button type="button" role="menuitem" className={`${itemMenu} !text-[var(--color-danger)] hover:!bg-[var(--color-danger)]/10`} onClick={() => { botaoMenuRef.current?.focus(); setMenuAberto(false); onDelete(pedido) }}>
            <Trash2 size={14} /> Excluir
          </button>
        </div>,
        document.body
      )}
    </div>
  )

  const acoes = (
    <div className="flex items-center gap-1 md:gap-2 shrink-0">
      <button
        aria-label={pedido.atencao ? "Remover atenção" : "Sinalizar atenção"}
        aria-pressed={!!pedido.atencao}
        onClick={(e) => { e.stopPropagation(); onAtencaoToggle(pedido.id, pedido.atencao) }}
        className={`min-h-11 min-w-11 md:min-h-8 md:min-w-8 p-2.5 md:p-1.5 rounded-md flex items-center justify-center transition-colors ${pedido.atencao ? 'bg-[var(--color-danger)]/10 text-[var(--color-danger)] hover:bg-[var(--color-danger)]/20' : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-hover)] hover:text-white md:opacity-70 md:group-hover:opacity-100 md:group-focus-within:opacity-100 md:focus-visible:opacity-100'}`}
        title={pedido.atencao ? "Remover atenção" : "Sinalizar atenção"}
      >
        {/* Sinalizado: triângulo vermelho; não sinalizado: bandeira discreta, que ganha força ao passar o mouse ou focar no desktop */}
        {pedido.atencao ? <AlertTriangle size={14} /> : <Flag size={14} />}
      </button>
      {menuMaisAcoes}
    </div>
  )

  // Alça de arrastar: só ela recebe o handle da biblioteca de drag and drop
  const alca = (
    <div
      {...provided.dragHandleProps}
      aria-label={`Arrastar pedido ${rotuloPedido}`}
      title="Arrastar"
      className="shrink-0 min-h-11 min-w-11 md:min-w-8 md:min-h-8 flex items-center justify-center rounded-md text-[var(--color-text-muted)] hover:text-white cursor-grab active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
    >
      <GripVertical size={16} />
    </div>
  )

  return (
    <div
      ref={provided.innerRef}
      {...provided.draggableProps}
      style={{
        ...provided.draggableProps.style,
      }}
      className="mb-3"
    >
      <div
        onClick={handleCardClick}
        className={`group relative ${pedido.atencao ? 'bg-[var(--color-danger)]/5' : 'bg-[var(--color-card)]'} rounded-xl cursor-pointer border transition-all duration-200
          ${menuAberto ? 'z-40' : ''}
          ${compact ? 'p-3.5' : 'p-3.5 md:p-3'}
          ${isDragging
            ? 'border-[var(--color-accent)] shadow-[0_16px_40px_rgba(0,0,0,0.6)] scale-[1.02] active:cursor-grabbing z-50'
            : pedido.atencao
              ? 'border-[var(--color-danger)]/40 hover:border-[var(--color-danger)]/60'
              : 'border-[rgba(255,255,255,0.08)] hover:border-[rgba(255,255,255,0.2)]'
          }`}
      >
        {compact ? (
          <>
            {/* Linha 1: pedido e ações */}
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <div className="flex items-center gap-1 min-w-0">
                {alca}
                <button type="button" onClick={() => onView && onView(pedido)} className="text-sm font-bold text-white text-left rounded max-md:min-h-11 max-md:min-w-11 max-md:flex max-md:items-center group-hover:text-[var(--color-accent-hover)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]">{rotuloPedido}</button>
                {pedido.atencao === 1 && <AlertTriangle size={13} className="text-[var(--color-danger)] shrink-0" />}
              </div>
              {acoes}
            </div>
            {/* Linha 2: valor, produtor e vencimento */}
            <div className="flex items-end justify-between gap-2 mt-1">
              <div className="min-w-0">
                <p className="text-lg font-bold text-white tracking-tight">{formatarValor(pedido.valor)}</p>
                {pedido.produtor && <p className="text-xs text-[var(--color-text-soft)] truncate">{pedido.produtor}</p>}
              </div>
              <span className={`text-xs font-bold shrink-0 ${vencimentoColor}`}>{vencimentoTexto}</span>
            </div>
          </>
        ) : (
          <>
            {/* Top row: Pedido Tiny + Actions */}
            <div className="flex flex-wrap items-start justify-between gap-y-1 mb-1">
              <div className="flex items-center gap-1.5">
                {alca}
                <button type="button" onClick={() => onView && onView(pedido)} className="text-sm font-bold text-white text-left rounded max-md:min-h-11 max-md:min-w-11 max-md:flex max-md:items-center group-hover:text-[var(--color-accent-hover)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]">{rotuloPedido}</button>
              </div>
              {acoes}
            </div>

            {/* Vencimento (o dado que decide a ação) e valor na mesma linha */}
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
              {dataVencimento ? (
                <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg max-w-full ${urgenciaBg}`}>
                  <Calendar size={14} className={`shrink-0 ${vencimentoColor}`} />
                  <span className={`text-sm font-semibold ${vencimentoColor}`}>
                    {pedido.proxima_parcela ? `Parcela ${pedido.proxima_parcela} · ` : ''}{vencimentoTexto}
                  </span>
                </div>
              ) : (
                // Sem data é esperado nesta etapa: sem pílula de alerta, mas com o tempo de espera, que é o que orienta a ordem de trabalho
                <p className={`flex items-center gap-1.5 text-sm ${diasDeEspera >= 30 && pedido.status !== 'dda_lancado' ? 'text-white font-semibold' : 'text-[var(--color-text-soft)]'}`} title="Aguardando vencimento: a data ainda não chegou. Esperas de 30 dias ou mais ficam em destaque.">
                  <Clock size={14} className="shrink-0" />
                  Aguardando{diasDeEspera >= 1 ? ` · há ${diasDeEspera}d` : ''}{diasDeEspera >= 30 && pedido.status !== 'dda_lancado' ? ' · espera longa' : ''}
                </p>
              )}
              <p className="text-lg font-bold text-white tracking-tight">{formatarValor(pedido.valor)}</p>
            </div>

            {/* Produtor */}
            {pedido.produtor && <p className="text-sm text-[var(--color-text-soft)] mt-1 truncate">{pedido.produtor}</p>}

            {/* Metadados */}
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 mt-2">
              <div className="flex items-center gap-2 min-w-0">
                <p className="text-xs text-[var(--color-text-muted)]">
                  NF {pedido.numero_nf}
                  {temBoleto && <> <span aria-hidden="true">·</span> Boleto <span className="font-mono">...{pedido.digitos_boleto}</span></>}
                </p>
                {totalFotos > 0 && (
                  <span role="img" aria-label={`${totalFotos} foto(s) anexada(s)`} title={`${totalFotos} foto(s) anexada(s)`}
                    className="inline-flex items-center gap-1 text-xs text-[var(--color-text-muted)] shrink-0">
                    <Paperclip size={12} aria-hidden="true" />
                    {totalFotos}
                  </span>
                )}
              </div>
              {onMover && proximaEtapa && (
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); onMover(pedido, proximaEtapa) }}
                  aria-label={`Mover para ${STATUS_MAP[proximaEtapa].label}`}
                  title={`Mover para ${STATUS_MAP[proximaEtapa].label}`}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 min-h-11 md:min-h-8 ml-auto rounded-md text-xs font-medium text-[var(--color-text-soft)] border border-[rgba(255,255,255,0.12)] hover:text-white hover:border-[rgba(255,255,255,0.25)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] transition-colors"
                >
                  {STATUS_MAP[proximaEtapa].label} <ArrowRight size={12} aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Observações Mini */}
            {pedido.observacoes && (
              <div className="mt-4 pt-3 border-t border-[rgba(255,255,255,0.04)]">
                <p className="text-xs text-[var(--color-text-secondary)] line-clamp-1">
                  <span className="font-semibold mr-1">Obs:</span>
                  {pedido.observacoes}
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
