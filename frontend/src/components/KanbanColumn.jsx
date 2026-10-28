import { useState } from 'react'
import { Droppable, Draggable } from '@hello-pangea/dnd'
import PedidoCard from './PedidoCard'
import { STATUS_MAP, formatarValor } from '../api/pedidos'
import { AlertCircle, Clock, CheckCircle2, Inbox } from 'lucide-react'
import { Badge } from './ui/Badge'

const colorConfig = {
  // Etapas pendentes ficam neutras: vermelho e âmbar ficam reservados para vencido e atenção nos cards
  red: {
    border: 'border-[rgba(255,255,255,0.08)]',
    headerBg: 'bg-[rgba(255,255,255,0.02)]',
    text: 'text-[var(--color-text-soft)]',
    icon: AlertCircle,
    dropBg: 'bg-[rgba(255,255,255,0.03)]',
  },
  yellow: {
    border: 'border-[rgba(255,255,255,0.08)]',
    headerBg: 'bg-[rgba(255,255,255,0.02)]',
    text: 'text-[var(--color-text-soft)]',
    icon: Clock,
    dropBg: 'bg-[rgba(255,255,255,0.03)]',
  },
  green: {
    border: 'border-[rgba(255,255,255,0.08)]',
    headerBg: 'bg-[rgba(255,255,255,0.02)]',
    text: 'text-[var(--color-success)]',
    icon: CheckCircle2,
    dropBg: 'bg-[rgba(255,255,255,0.03)]',
  },
}

export default function KanbanColumn({ statusKey, pedidos, onMover, onAtencaoToggle, onEdit, onDelete, onHistorico, onView }) {
  const statusInfo = STATUS_MAP[statusKey] || { color: 'green', label: 'Desconhecido' }
  const colors = colorConfig[statusInfo.color] || colorConfig.green
  const Icon = colors.icon

  // A coluna concluída é arquivo: mostra só os primeiros pedidos até o usuário pedir todos
  const LIMITE_CONCLUIDOS = 10
  const recolhivel = statusKey === 'dda_lancado' && pedidos.length > LIMITE_CONCLUIDOS
  const [expandido, setExpandido] = useState(false)
  const visiveis = recolhivel && !expandido ? pedidos.slice(0, LIMITE_CONCLUIDOS) : pedidos
  const totalColuna = pedidos.reduce((soma, p) => soma + (p.valor || 0), 0)

  return (
    <div className={`flex flex-col w-full rounded-2xl h-full border ${colors.border} bg-[var(--color-surface)] shadow-sm max-md:border-0 max-md:bg-transparent max-md:shadow-none max-md:rounded-none transition-colors`}>
      {/* Column Header */}
      <div className={`max-md:hidden px-5 py-4 border-b ${colors.border} ${colors.headerBg}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Icon size={18} className={colors.text} />
            <div>
              <h2 className="text-sm font-semibold text-white tracking-tight">{statusInfo.label}</h2>
              {/* A coluna concluída é arquivo: só a contagem (no selo); o valor em R$ fica para as etapas pendentes */}
              {statusKey !== 'dda_lancado' && <p className="text-xs text-[var(--color-text-muted)]">{formatarValor(totalColuna)}</p>}
            </div>
          </div>
          <Badge className={`px-2 py-0.5 rounded-md text-xs font-bold bg-[var(--color-card)] ${colors.text} border border-[rgba(255,255,255,0.08)]`}>
            {pedidos.length}
          </Badge>
        </div>
      </div>

      {/* Droppable Area */}
      <Droppable droppableId={statusKey}>
        {(provided, snapshot) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className={`flex-1 min-h-0 p-4 max-md:p-0 md:overflow-y-auto overflow-x-visible transition-colors duration-200 ${snapshot.isDraggingOver ? colors.dropBg : 'bg-transparent'}`}
            style={{ minHeight: '300px' }}
          >
            <div>
              {visiveis.map((pedido, index) => (
                <Draggable key={pedido.id} draggableId={String(pedido.id)} index={index}>
                  {(provided, snapshot) => (
                    <PedidoCard
                      pedido={pedido}
                      provided={provided}
                      isDragging={snapshot.isDragging}
                      compact={statusKey === 'dda_lancado'}
                      onMover={onMover}
                      onAtencaoToggle={onAtencaoToggle}
                      onEdit={onEdit}
                      onDelete={onDelete}
                      onHistorico={onHistorico}
                      onView={onView}
                    />
                  )}
                </Draggable>
              ))}
              {provided.placeholder}
            </div>

            {recolhivel && (
              <button
                type="button"
                onClick={() => setExpandido(v => !v)}
                aria-expanded={expandido}
                className="mt-4 w-full min-h-11 rounded-lg border border-[rgba(255,255,255,0.08)] text-sm font-medium text-[var(--color-text-secondary)] hover:text-white hover:bg-[var(--color-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] transition-colors"
              >
                {expandido ? 'Mostrar menos' : `Ver todos (${pedidos.length})`}
              </button>
            )}
            
            {pedidos.length === 0 && (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <Inbox size={32} className="mb-3 text-[var(--color-text-secondary)] opacity-60" />
                <p className="text-xs font-medium text-[var(--color-text-secondary)]">Nenhum pedido</p>
              </div>
            )}
          </div>
        )}
      </Droppable>
    </div>
  )
}
