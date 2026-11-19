import { useState, useEffect, useCallback, useRef } from 'react'
import KanbanBoard from '../components/KanbanBoard'
import SearchBar from '../components/SearchBar'
import FilterBar from '../components/FilterBar'
import EditModal from '../components/EditModal'
import DetailModal from '../components/DetailModal'
import HistoricoModal from '../components/HistoricoModal'
import { listarPedidos, excluirPedido, atualizarAtencao, formatarValor } from '../api/pedidos'
import { useModalFoco } from '../hooks/useModal'
import { Trash2, AlertCircle, CheckCircle2, Loader2, XCircle, X, RefreshCw } from 'lucide-react'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'

export default function Quadro() {
  const [pedidos, setPedidos] = useState([])
  const [loading, setLoading] = useState(true)
  const [filtros, setFiltros] = useState({})
  const [editPedido, setEditPedido] = useState(null)
  const [viewPedido, setViewPedido] = useState(null)
  const [historicoPedido, setHistoricoPedido] = useState(null)
  const [deleteConfirm, setDeleteConfirm] = useState(null)
  const [toast, setToast] = useState(null)
  const caixaExclusaoRef = useModalFoco(!!deleteConfirm)
  const [erroCarga, setErroCarga] = useState(false)
  const [buscaTexto, setBuscaTexto] = useState('')
  // Lista completa (sem filtros), usada só no resumo do topo enquanto há filtro ativo
  const [resumoCompleto, setResumoCompleto] = useState(null)
  const buscaTimeout = useRef(null)
  const toastTimers = useRef([])
  const [atualizadoEm, setAtualizadoEm] = useState(null)
  const [atualizando, setAtualizando] = useState(false)

  // Só a resposta da requisição mais recente vale: digitar rápido na busca não deixa resultado antigo sobrescrever o novo
  const ultimaCarga = useRef(0)

  const loadPedidos = useCallback(async (extraFiltros = {}) => {
    const minhaCarga = ++ultimaCarga.current
    try {
      const merged = { ...filtros, ...extraFiltros }
      const data = await listarPedidos(merged)
      if (minhaCarga !== ultimaCarga.current) return
      setPedidos(data)
      setAtualizadoEm(new Date())
      setErroCarga(false)
      // Com filtro ativo, o resumo continua sobre todos os boletos para "Vencidos" não mentir
      const filtrado = Object.values(merged).some(v => v !== '' && v != null)
      if (filtrado) {
        try {
          setResumoCompleto(await listarPedidos({}))
        } catch (e) {
          console.error('Erro ao carregar o resumo completo:', e)
        }
      } else {
        setResumoCompleto(null)
      }
    } catch (err) {
      console.error('Erro ao carregar pedidos:', err)
      setErroCarga(true)
    } finally {
      setLoading(false)
    }
  }, [filtros])

  useEffect(() => {
    loadPedidos()
    // Escutar evento global de novo pedido criado pelo modal no header
    const handler = () => loadPedidos()
    window.addEventListener('pedido-criado', handler)
    return () => window.removeEventListener('pedido-criado', handler)
  }, [loadPedidos])

  // Mantém o quadro atual: recarrega a cada 60 s e ao voltar para a aba, sem interromper modais abertos
  useEffect(() => {
    if (!deleteConfirm) return
    const fechar = (e) => { if (e.key === 'Escape') setDeleteConfirm(null) }
    window.addEventListener('keydown', fechar)
    return () => window.removeEventListener('keydown', fechar)
  }, [deleteConfirm])

  const modalAberto = !!(editPedido || viewPedido || historicoPedido || deleteConfirm)
  useEffect(() => {
    const atualizar = () => {
      if (document.visibilityState === 'visible' && !modalAberto) loadPedidos()
    }
    const intervalo = setInterval(atualizar, 60000)
    document.addEventListener('visibilitychange', atualizar)
    return () => {
      clearInterval(intervalo)
      document.removeEventListener('visibilitychange', atualizar)
    }
  }, [loadPedidos, modalAberto])

  function handleStatusChange(pedidoId, novoStatus, sourceId, sourceIndex, destId, destIndex) {
    setPedidos(prev => {
      const newPedidos = [...prev]
      const itemIndex = newPedidos.findIndex(p => p.id === pedidoId)
      if (itemIndex === -1) return prev

      const item = { ...newPedidos[itemIndex], status: novoStatus }
      newPedidos.splice(itemIndex, 1)

      if (destIndex !== undefined) {
        const destGroup = newPedidos.filter(p => p.status === novoStatus)
        if (destIndex >= destGroup.length) {
          newPedidos.push(item)
        } else {
          const targetItem = destGroup[destIndex]
          const targetGlobalIndex = newPedidos.findIndex(p => p.id === targetItem.id)
          newPedidos.splice(targetGlobalIndex, 0, item)
        }
      } else {
        newPedidos.push(item)
      }

      return newPedidos
    })
  }

  async function handleAtencaoToggle(pedidoId, currentValue) {
    const novoValor = currentValue ? 0 : 1;
    setPedidos(prev => prev.map(p => p.id === pedidoId ? { ...p, atencao: novoValor } : p));
    try {
      await atualizarAtencao(pedidoId, novoValor === 1);
    } catch (error) {
      console.error('Erro ao atualizar atenção:', error);
      showToast('Não foi possível alterar a atenção. O boleto continua como estava.', 'error');
      setPedidos(prev => prev.map(p => p.id === pedidoId ? { ...p, atencao: currentValue } : p));
    }
  }

  // O campo reage na hora; a consulta ao servidor espera 300 ms depois da última tecla
  function handleSearch(texto) {
    setBuscaTexto(texto)
    clearTimeout(buscaTimeout.current)
    buscaTimeout.current = setTimeout(() => {
      setFiltros(prev => ({ ...prev, busca: texto }))
      loadPedidos({ busca: texto })
    }, texto ? 300 : 0)
  }

  function removerFiltro(chave) {
    if (chave === 'busca') {
      clearTimeout(buscaTimeout.current)
      setBuscaTexto('')
    }
    setFiltros(prev => ({ ...prev, [chave]: '' }))
    loadPedidos({ [chave]: '' })
  }

  function handleFilter(newFilters) {
    setFiltros(prev => ({ ...prev, ...newFilters }))
    loadPedidos(newFilters)
  }

  function handleClearFilters() {
    clearTimeout(buscaTimeout.current)
    setBuscaTexto('')
    setFiltros({})
    loadPedidos({ data_inicio: '', data_fim: '', valor_min: '', valor_max: '', busca: '' })
  }

  // O "Limpar" do painel mexe só nos quatro campos; a busca por texto tem o próprio botão de limpar
  function handleLimparCampos() {
    const vazios = { data_inicio: '', data_fim: '', valor_min: '', valor_max: '' }
    setFiltros(prev => ({ ...prev, ...vazios }))
    loadPedidos(vazios)
  }

  async function handleDelete(pedido) {
    setDeleteConfirm(pedido)
  }

  async function confirmDelete() {
    if (!deleteConfirm) return
    try {
      await excluirPedido(deleteConfirm.id)
      setPedidos(prev => prev.filter(p => p.id !== deleteConfirm.id))
      showToast('Pedido excluído com sucesso', 'success')
    } catch (err) {
      showToast('Não foi possível excluir. O pedido continua no quadro; tente de novo.', 'error')
    } finally {
      setDeleteConfirm(null)
    }
  }

  // `acao` ({ rotulo, onClick }) mostra um botão no aviso, como o "Desfazer" depois de mover um boleto
  function showToast(message, type, acao) {
    toastTimers.current.forEach(clearTimeout)
    const duracao = acao ? 15000 : type === 'error' ? 8000 : 2500
    setToast({ message, type, acao })
    toastTimers.current = [
      setTimeout(() => setToast(prev => prev ? { ...prev, exiting: true } : null), duracao),
      setTimeout(() => setToast(null), duracao + 300),
    ]
  }

  const totalPedidos = pedidos.length

  // Chips dos filtros aplicados (a busca e os quatro filtros do painel)
  const dataBr = (iso) => iso.split('-').reverse().join('/')
  const chips = [
    filtros.busca && { chave: 'busca', rotulo: `Busca: ${filtros.busca}` },
    filtros.data_inicio && { chave: 'data_inicio', rotulo: `Vence a partir de ${dataBr(filtros.data_inicio)}` },
    filtros.data_fim && { chave: 'data_fim', rotulo: `Vence até ${dataBr(filtros.data_fim)}` },
    filtros.valor_min && { chave: 'valor_min', rotulo: `Valor mín. ${formatarValor(Number(filtros.valor_min))}` },
    filtros.valor_max && { chave: 'valor_max', rotulo: `Valor máx. ${formatarValor(Number(filtros.valor_max))}` },
  ].filter(Boolean)

  // Em aberto = tudo que ainda não foi lançado no DDA; vencidos = em aberto com data anterior a hoje
  const hojeIso = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` })()
  const baseResumo = chips.length > 0 && resumoCompleto ? resumoCompleto : pedidos
  const emAberto = baseResumo.filter(p => p.status !== 'dda_lancado')
  const valorEmAberto = emAberto.reduce((sum, p) => sum + (p.valor || 0), 0)
  const vencidos = emAberto.filter(p => {
    const venc = p.data_vencimento_efetiva || p.data_vencimento
    return venc && venc < hojeIso
  }).length

  return (
    <>
    <div className="space-y-3 md:space-y-6 animate-fade-in-up h-full flex flex-col">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 animate-fade-in-up stagger-1">
        <div>
          <h1 title="Arraste pela alça (⋮⋮) para mudar a etapa de um boleto" className="max-md:sr-only text-xl font-bold tracking-tight text-white">Quadro Kanban</h1>
          <p className="max-md:hidden text-xs text-[var(--color-text-muted)] mt-0.5">
            Arraste pela alça (⋮⋮) para mudar a etapa de um boleto.
          </p>
        </div>

        <div className="flex flex-wrap items-stretch gap-3" aria-label="Resumo do quadro" role="group">
          <div className="px-4 py-2 max-md:px-3 max-md:flex-1 rounded-xl bg-[var(--color-card)] border border-[rgba(255,255,255,0.08)]">
            <p className="text-xs font-medium text-[var(--color-text-secondary)]">Em aberto{chips.length > 0 ? ' (todos os boletos)' : ''}</p>
            <p className="text-xl font-bold text-white tracking-tight">{formatarValor(valorEmAberto)}</p>
            <p className="max-md:hidden text-xs text-[var(--color-text-muted)]">{emAberto.length} {emAberto.length === 1 ? 'boleto' : 'boletos'} sem DDA</p>
          </div>
          <div className={`px-4 py-2 max-md:px-3 max-md:flex-1 rounded-xl border ${vencidos > 0 ? 'bg-[var(--color-danger)]/10 border-[var(--color-danger)]/30' : 'bg-[var(--color-card)] border-[rgba(255,255,255,0.08)]'}`}>
            <p className="text-xs font-medium text-[var(--color-text-secondary)]">Vencidos{chips.length > 0 ? ' (todos)' : ''}</p>
            <p className={`text-xl font-bold tracking-tight ${vencidos > 0 ? 'text-[var(--color-danger)]' : 'text-white'}`}>{vencidos}</p>
            
          </div>
          {atualizadoEm && (
            <div className="self-end flex items-center gap-1 text-xs text-[var(--color-text-secondary)]">
              Atualizado às {atualizadoEm.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
              <button
                type="button"
                onClick={() => { setAtualizando(true); loadPedidos().finally(() => setAtualizando(false)) }}
                aria-label="Atualizar agora"
                title="Atualizar agora"
                className="min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md flex items-center justify-center text-[var(--color-text-secondary)] hover:text-white hover:bg-[var(--color-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] transition-colors"
              >
                <RefreshCw size={14} className={atualizando ? 'animate-spin' : ''} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Search + Filters */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:items-start gap-2 md:gap-4 animate-fade-in-up stagger-2">
        <SearchBar value={buscaTexto} onChange={handleSearch} />
        <FilterBar onFilter={handleFilter} onClear={handleLimparCampos} valores={filtros} />
      </div>

      {/* Filtros ativos: cada um pode ser removido sem abrir o painel */}
      {chips.length > 0 && (
        <div role="status" className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-[var(--color-text-secondary)]">
            Mostrando {totalPedidos} {totalPedidos === 1 ? 'boleto' : 'boletos'} com filtro:
          </span>
          {chips.map(({ chave, rotulo }) => (
            <button
              key={chave}
              type="button"
              onClick={() => removerFiltro(chave)}
              aria-label={`Remover filtro ${rotulo}`}
              className="inline-flex items-center gap-1.5 min-h-11 md:min-h-8 px-3 rounded-full text-xs font-medium text-white bg-[var(--color-card)] border border-[rgba(255,255,255,0.12)] hover:border-[rgba(255,255,255,0.25)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] transition-colors"
            >
              {rotulo}
              <X size={12} aria-hidden="true" />
            </button>
          ))}
          <button type="button" onClick={handleClearFilters} className="min-h-11 md:min-h-8 px-2 text-sm text-[var(--color-text-secondary)] underline hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] rounded">
            Limpar tudo
          </button>
        </div>
      )}

      {/* Kanban Board Container */}
      <div className="flex-1 min-h-[500px] animate-fade-in-up stagger-3">
        {loading ? (
          <div className="flex items-center justify-center h-full min-h-[400px]">
            <Loader2 size={32} className="animate-spin text-[var(--color-accent)]" />
          </div>
        ) : erroCarga && pedidos.length === 0 ? (
          <div role="alert" className="flex flex-col items-center justify-center text-center gap-3 py-16 min-h-[300px]">
            <AlertCircle size={32} className="text-[var(--color-danger)]" />
            <p className="text-base font-semibold text-white">Não foi possível carregar os pedidos</p>
            <p className="text-sm text-[var(--color-text-secondary)]">Os totais acima podem não refletir seus boletos. Verifique se o servidor está no ar.</p>
            <Button onClick={() => { setLoading(true); loadPedidos() }}>Tentar de novo</Button>
          </div>
        ) : chips.length > 0 && pedidos.length === 0 ? (
          <div role="status" className="flex flex-col items-center justify-center text-center gap-3 py-16 min-h-[300px] rounded-2xl border border-[rgba(255,255,255,0.08)] bg-[var(--color-surface)]">
            <p className="text-base font-semibold text-white">Nenhum boleto com esses filtros</p>
            <p className="text-sm text-[var(--color-text-secondary)]">Os totais do topo continuam considerando todos os boletos.</p>
            <Button variant="secondary" onClick={handleClearFilters}>Limpar filtros</Button>
          </div>
        ) : (
          <>
          {erroCarga && (
            <div role="alert" className="flex flex-wrap items-center gap-3 mb-3 px-4 py-2 rounded-xl border border-[var(--color-danger)]/40 bg-[var(--color-card)] text-sm text-[var(--color-text-soft)]">
              <AlertCircle size={16} className="text-[var(--color-danger)] shrink-0" />
              <span>Não foi possível atualizar. Mostrando os dados de {atualizadoEm ? atualizadoEm.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : 'antes'}.</span>
              <button type="button" onClick={() => { setAtualizando(true); loadPedidos().finally(() => setAtualizando(false)) }} className="min-h-11 md:min-h-8 px-2 font-medium text-white underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] rounded">Tentar de novo</button>
            </div>
          )}
          <KanbanBoard
            pedidos={pedidos}
            onMovido={({ etapa, desfazer }) => desfazer
              ? showToast(`Movido para ${etapa}`, 'success', { rotulo: 'Desfazer', onClick: desfazer })
              : showToast(`Voltou para ${etapa}`, 'success')}
            onErro={() => showToast('Não foi possível mover o pedido. Ele voltou para a coluna anterior.', 'error')}
            onStatusChange={handleStatusChange}
            onAtencaoToggle={handleAtencaoToggle}
            onEdit={setEditPedido}
            onDelete={handleDelete}
            onHistorico={setHistoricoPedido}
            onView={setViewPedido}
          />
          </>
        )}
      </div>
    </div>

    {/* Modals — rendered outside the main layout to avoid spacing/overflow issues */}
    {viewPedido && (
      <DetailModal
        pedido={viewPedido}
        onClose={() => setViewPedido(null)}
        onFotosAlteradas={() => loadPedidos()}
        onEdit={() => {
          setEditPedido(viewPedido)
          setViewPedido(null)
        }}
      />
    )}

    {editPedido && (
      <EditModal
        pedido={editPedido}
        onClose={() => setEditPedido(null)}
        onSaved={() => loadPedidos()}
        onFotosAlteradas={() => loadPedidos()}
      />
    )}

    {historicoPedido && (
      <HistoricoModal
        pedido={historicoPedido}
        onClose={() => setHistoricoPedido(null)}
      />
    )}

    {deleteConfirm && (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in-up"
        onClick={() => setDeleteConfirm(null)}>
        <Card ref={caixaExclusaoRef} role="alertdialog" aria-modal="true" aria-label="Confirmar exclusão" className="w-full max-w-sm p-6 text-center border-[var(--color-danger)]/30" onClick={e => e.stopPropagation()}>
          <div className="w-16 h-16 mx-auto rounded-full flex items-center justify-center mb-4 bg-[var(--color-danger)]/10 text-[var(--color-danger)]">
            <Trash2 size={28} />
          </div>
          <h3 className="text-lg font-bold text-white mb-2">Excluir Pedido?</h3>
          <p className="text-sm text-[var(--color-text-secondary)] mb-6">
            Tem certeza que deseja excluir o pedido <strong className="text-white">{/^\d+$/.test(String(deleteConfirm.pedido_tiny)) ? `#${deleteConfirm.pedido_tiny}` : deleteConfirm.pedido_tiny}</strong>{deleteConfirm.produtor ? ` (${deleteConfirm.produtor}, ${formatarValor(deleteConfirm.valor)})` : ` (${formatarValor(deleteConfirm.valor)})`}? Esta ação não pode ser desfeita.
          </p>
          <div className="flex gap-3">
            <Button variant="secondary" autoFocus className="flex-1" onClick={() => setDeleteConfirm(null)}>
              Cancelar
            </Button>
            <Button className="flex-1 bg-[var(--color-danger)] hover:brightness-110 shadow-lg" onClick={confirmDelete}>
              Excluir
            </Button>
          </div>
        </Card>
      </div>
    )}

    {/* Regiões ao vivo persistentes: anunciam o toast para leitores de tela */}
    <div role="status" aria-live="polite" className="sr-only">
      {toast?.type === 'success' ? toast.message : ''}
    </div>
    <div role="alert" aria-live="assertive" className="sr-only">
      {toast && toast.type !== 'success' ? toast.message : ''}
    </div>

    {/* Toast Animado */}
    {toast && (
      <div aria-hidden={toast.acao ? undefined : 'true'} className={`fixed bottom-8 right-8 z-50 px-6 py-4 rounded-xl text-sm font-medium shadow-2xl flex items-center gap-3 border ${
        toast.type === 'success' 
          ? 'bg-[var(--color-card)] text-[var(--color-success)] border-[var(--color-success)]/40' 
          : 'bg-[var(--color-card)] text-[var(--color-danger)] border-[var(--color-danger)]/40'
      } ${toast.exiting ? 'animate-fade-out-down' : 'animate-fade-in-up'}`}>
        {toast.type === 'success' ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
        {toast.message}
        {toast.acao && (
          <button
            type="button"
            onClick={() => { const fazer = toast.acao.onClick; setToast(null); fazer() }}
            className="ml-2 min-h-11 md:min-h-8 px-3 rounded-lg text-sm font-semibold text-white bg-[rgba(255,255,255,0.12)] hover:bg-[rgba(255,255,255,0.2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white transition-colors"
          >
            {toast.acao.rotulo}
          </button>
        )}
      </div>
    )}
    </>
  )
}
