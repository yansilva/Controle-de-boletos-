import { useState } from 'react'
import { DragDropContext } from '@hello-pangea/dnd'
import KanbanColumn from './KanbanColumn'
import { COLUNAS_ORDER, STATUS_MAP, atualizarStatus } from '../api/pedidos'

export default function KanbanBoard({ pedidos, onStatusChange, onErro, onMovido, onAtencaoToggle, onEdit, onDelete, onHistorico, onView }) {
  // No celular só uma etapa aparece por vez; no desktop as três ficam lado a lado
  const [etapaAtiva, setEtapaAtiva] = useState(COLUNAS_ORDER[0])

  // Agrupa pedidos por status e mantém ordenação por vencimento
  const colunas = {}
  COLUNAS_ORDER.forEach(status => {
    colunas[status] = pedidos
      .filter(p => p.status === status)
      .sort((a, b) => {
        const dataA = a.data_vencimento_efetiva || a.data_vencimento;
        const dataB = b.data_vencimento_efetiva || b.data_vencimento;
        // Sem data vai para o final; entre eles, quem espera há mais tempo vem primeiro
        if (!dataA && !dataB) return String(a.criado_em || '').localeCompare(String(b.criado_em || ''));
        if (!dataA) return 1;
        if (!dataB) return -1;
        return new Date(dataA) - new Date(dataB);
      })
  })

  async function handleDragEnd(result) {
    const { destination, source, draggableId } = result

    // Se não soltou em uma área válida, não faz nada
    if (!destination) return

    // Dentro da mesma coluna a ordem é automática (por vencimento): não há o que mudar nem o que enviar ao servidor
    if (destination.droppableId === source.droppableId) return

    const novoStatus = destination.droppableId
    const pedidoId = parseInt(draggableId)

    // Atualização otimista - chama callback imediatamente
    onStatusChange(pedidoId, novoStatus, source.droppableId, source.index, destination.droppableId, destination.index)

    try {
      await atualizarStatus(pedidoId, novoStatus)
      // Arrastar para outra etapa também pode ser desfeito pelo aviso
      if (onMovido && novoStatus !== source.droppableId) {
        onMovido({
          etapa: STATUS_MAP[novoStatus]?.label || novoStatus,
          desfazer: () => moverPedido({ id: pedidoId, status: novoStatus }, source.droppableId, true),
        })
      }
    } catch (error) {
      console.error('Erro ao atualizar status:', error)
      // Reverter em caso de erro — recarrega lista
      onStatusChange(pedidoId, source.droppableId)
      if (onErro) onErro()
    }
  }

  // Alternativa ao arrastar: mover pelo menu do card (funciona no celular e por teclado)
  async function moverPedido(pedido, novoStatus, ehDesfazer = false) {
    if (pedido.status === novoStatus) return
    onStatusChange(pedido.id, novoStatus)

    try {
      await atualizarStatus(pedido.id, novoStatus)
      if (onMovido) {
        const etapa = STATUS_MAP[novoStatus]?.label || novoStatus
        // O aviso oferece "Desfazer", que move o boleto de volta; desfazer não oferece desfazer de novo
        onMovido(ehDesfazer ? { etapa } : { etapa, desfazer: () => moverPedido({ ...pedido, status: novoStatus }, pedido.status, true) })
      }
    } catch (error) {
      console.error('Erro ao atualizar status:', error)
      onStatusChange(pedido.id, pedido.status)
      if (onErro) onErro()
    }
  }

  return (
    <DragDropContext onDragEnd={handleDragEnd}>
      <div className="w-full pb-3 px-1">
        {/* Abas por etapa: só no celular */}
        <div role="tablist" aria-label="Etapas do boleto" className="md:hidden sticky top-14 z-30 flex gap-2 mb-3 py-2 bg-[var(--color-background)]">
          {COLUNAS_ORDER.map(statusKey => {
            const ativa = statusKey === etapaAtiva
            return (
              <button
                key={statusKey}
                type="button"
                role="tab"
                id={`aba-${statusKey}`}
                aria-selected={ativa}
                aria-controls={`etapa-${statusKey}`}
                tabIndex={ativa ? 0 : -1}
                onClick={() => setEtapaAtiva(statusKey)}
                onKeyDown={(e) => {
                  const i = COLUNAS_ORDER.indexOf(statusKey)
                  const destino = e.key === 'ArrowRight' ? (i + 1) % COLUNAS_ORDER.length
                    : e.key === 'ArrowLeft' ? (i - 1 + COLUNAS_ORDER.length) % COLUNAS_ORDER.length
                    : e.key === 'Home' ? 0
                    : e.key === 'End' ? COLUNAS_ORDER.length - 1
                    : -1
                  if (destino < 0) return
                  e.preventDefault()
                  setEtapaAtiva(COLUNAS_ORDER[destino])
                  document.getElementById(`aba-${COLUNAS_ORDER[destino]}`)?.focus()
                }}
                className={`flex-1 min-h-11 px-2 py-1.5 rounded-xl text-xs leading-tight font-medium border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] ${
                  ativa
                    ? 'bg-[var(--color-card)] text-white border-[rgba(255,255,255,0.2)]'
                    : 'text-[var(--color-text-secondary)] border-[rgba(255,255,255,0.08)] hover:text-white'
                }`}
              >
                {STATUS_MAP[statusKey].label} <span className="text-[var(--color-text-muted)]">({colunas[statusKey].length})</span>
              </button>
            )
          })}
        </div>

        {/* No desktop o quadro tem altura da tela e cada coluna rola por dentro, sem vazios esticados */}
        <div className="flex flex-col md:flex-row gap-4 md:h-[calc(100vh-18rem)] md:min-h-[420px] w-full">
          {COLUNAS_ORDER.map(statusKey => (
            <div
              key={statusKey}
              id={`etapa-${statusKey}`}
              role="tabpanel"
              aria-labelledby={`aba-${statusKey}`}
              className={`w-full ${statusKey === 'dda_lancado' ? 'md:flex-[0.75]' : 'md:flex-1'} md:min-w-0 md:h-full ${statusKey === etapaAtiva ? '' : 'max-md:hidden'}`}
            >
              <KanbanColumn
                statusKey={statusKey}
                pedidos={colunas[statusKey]}
                onMover={moverPedido}
                onAtencaoToggle={onAtencaoToggle}
                onEdit={onEdit}
                onDelete={onDelete}
                onHistorico={onHistorico}
                onView={onView}
              />
            </div>
          ))}
        </div>
      </div>
    </DragDropContext>
  )
}
