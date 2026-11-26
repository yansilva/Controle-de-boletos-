import { useState, useEffect, useRef } from 'react'
import { useModalFoco } from '../hooks/useModal'
import Anexos from './Anexos'
import { formatarValor, formatarDataCurta, formatarData, rotuloPedido, calcularValorParcela, STATUS_MAP, COLUNAS_ORDER, buscarHistorico, atualizarStatus } from '../api/pedidos'
import { diasAte, vencimentoDe, prazoRelativo } from '../utils/prazo'
import {
  X, Edit, FileText, Calendar, Hash, Receipt, Barcode, Layers,
  Clock, CheckCircle2, AlertCircle, DollarSign, Loader2, User, ArrowRight, Flag
} from 'lucide-react'

const statusOptions = {
  // Etapas pendentes ficam neutras, como no quadro: vermelho e âmbar são só para vencido e atenção
  falta_dda: { color: '#D4D4D8', bg: 'rgba(255, 255, 255, 0.08)', icon: AlertCircle },
  aguardando_dda: { color: '#D4D4D8', bg: 'rgba(255, 255, 255, 0.08)', icon: Clock },
  dda_lancado: { color: '#10B981', bg: 'rgba(16, 185, 129, 0.15)', icon: CheckCircle2 },
}

// Próximo passo de cada etapa: o que se faz no Inter ou com o fornecedor
const PROXIMO_PASSO = {
  falta_dda: 'procurar este boleto no DDA do Inter.',
  aguardando_dda: 'cobrar o fornecedor e procurar de novo no Inter.',
}

const rotuloEtapa = (etapa) => STATUS_MAP[etapa]?.label || etapa

const avisar = (detalhe) => window.dispatchEvent(new CustomEvent('mostrar-aviso', { detail: detalhe }))

// Desfazer uma troca de etapa: o Detalhe já fechou, então quem roda isto é o aviso do Layout
async function desfazerEtapa(id, numero, etapaAnterior, etapaNova) {
  try {
    await atualizarStatus(id, etapaAnterior)
    window.dispatchEvent(new CustomEvent('pedido-criado'))
    avisar({ mensagem: `${numero} voltou para ${rotuloEtapa(etapaAnterior)}.`, tipo: 'success' })
  } catch (err) {
    console.error('Erro ao desfazer a etapa', err)
    avisar({ mensagem: `Não foi possível desfazer. O boleto ficou em ${rotuloEtapa(etapaNova)}.`, tipo: 'error' })
  }
}

export default function DetailModal({ pedido, onClose, onEdit, onFotosAlteradas }) {
  const [historico, setHistorico] = useState([])
  const [loadingHistorico, setLoadingHistorico] = useState(true)
  const [marcando, setMarcando] = useState(false)
  const [erroEtapa, setErroEtapa] = useState('')
  const caixaRef = useModalFoco()
  // Refs: trava de clique duplo, se o Detalhe ainda está montado e se a etapa foi marcada
  const marcandoRef = useRef(false)
  const montadoRef = useRef(false)
  const marcouRef = useRef(false)

  // Ao fechar, avisa a tela Hoje se houve marcação (ela cuida do foco da lista)
  useEffect(() => {
    montadoRef.current = true
    return () => {
      montadoRef.current = false
      window.dispatchEvent(new CustomEvent('detalhe-fechado', { detail: { marcou: marcouRef.current } }))
    }
  }, [])

  useEffect(() => {
    if (pedido) {
      setLoadingHistorico(true)
      buscarHistorico(pedido.id)
        .then(data => setHistorico(data))
        .catch(err => console.error('Erro ao carregar histórico', err))
        .finally(() => setLoadingHistorico(false))
    }
  }, [pedido])

  // Outro pedido aberto: a mensagem de erro e o estado de carregamento de antes não valem mais
  useEffect(() => {
    marcandoRef.current = false
    setMarcando(false)
    setErroEtapa('')
  }, [pedido?.id])

  // ESC fecha o modal
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  if (!pedido) return null

  const statusInfo = STATUS_MAP[pedido.status] || STATUS_MAP.falta_dda
  const style = statusOptions[pedido.status] || statusOptions.falta_dda
  const StatusIcon = style.icon
  const parcelaInfo = calcularValorParcela(pedido.valor, pedido.parcelamento)

  const numero = rotuloPedido(pedido.pedido_tiny)
  const etapaAtual = pedido.status
  const indiceEtapa = COLUNAS_ORDER.indexOf(etapaAtual)
  const proxima = indiceEtapa >= 0 ? COLUNAS_ORDER[indiceEtapa + 1] : undefined
  const venc = vencimentoDe(pedido)
  const dias = diasAte(venc)
  const relativo = prazoRelativo(dias)
  const corRelativo = dias === null ? 'text-[var(--color-text-secondary)]'
    : dias < 0 ? 'text-[var(--color-danger)]'
    : dias <= 3 ? 'text-[var(--color-warning)]'
    : 'text-[var(--color-text-secondary)]'

  // Troca a etapa pelo PATCH de sempre. Sucesso: fecha, recarrega as listas e avisa com "Desfazer".
  // Erro: o Detalhe continua aberto, com a mensagem acima do rodapé.
  async function marcarEtapa(novaEtapa) {
    if (marcandoRef.current) return
    marcandoRef.current = true
    setMarcando(true)
    setErroEtapa('')
    try {
      await atualizarStatus(pedido.id, novaEtapa)
    } catch (err) {
      console.error('Erro ao mudar a etapa', err)
      marcandoRef.current = false
      const msg = `Não foi possível mudar a etapa. O boleto continua em ${rotuloEtapa(etapaAtual)}. Tente de novo.`
      // Se o Detalhe foi fechado (ex.: Esc) durante a requisição, o erro vai para o aviso compartilhado
      if (montadoRef.current) {
        setErroEtapa(msg)
        setMarcando(false)
      } else {
        avisar({ mensagem: msg, tipo: 'error' })
      }
      return
    }
    marcouRef.current = true
    const { id } = pedido
    window.dispatchEvent(new CustomEvent('pedido-criado'))
    onClose()
    avisar({
      mensagem: `${numero} marcado como ${rotuloEtapa(novaEtapa)}.`,
      tipo: 'success',
      acao: { rotulo: 'Desfazer', onClick: () => desfazerEtapa(id, numero, etapaAtual, novaEtapa) },
    })
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      style={{ background: 'rgba(0, 0, 0, 0.65)', backdropFilter: 'blur(10px)' }}
      onClick={onClose}>
      <div ref={caixaRef} role="dialog" aria-modal="true" aria-label={`Pedido ${numero}`} className="modal-content w-full max-w-[560px] bg-[var(--color-card)] border border-[rgba(255,255,255,0.08)] rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.6)] flex flex-col max-h-[90vh]"
        onClick={e => e.stopPropagation()}>

        {/* Header - Resumo Rápido */}
        <div className="px-8 pt-8 pb-6 border-b border-[rgba(255,255,255,0.06)] relative shrink-0">
          <button onClick={onClose} aria-label="Fechar"
            className="absolute top-6 right-6 w-11 h-11 rounded-xl flex items-center justify-center text-[var(--color-text-secondary)] hover:text-white hover:bg-[rgba(255,255,255,0.06)] transition-all">
            <X size={20} />
          </button>

          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-[rgba(255,255,255,0.04)] border border-[rgba(255,255,255,0.08)] flex items-center justify-center text-white">
              <FileText size={20} />
            </div>
            <div>
              <p className="text-[13px] font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider">Pedido</p>
              <h2 className="text-xl font-bold text-white tracking-tight">{numero}</h2>
            </div>
            <div className="ml-2 px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-semibold text-xs border"
              style={{ background: style.bg, color: style.color, borderColor: `${style.color}30` }}>
              <StatusIcon size={14} />
              {statusInfo.label}
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[13px] font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider mb-1">Valor do Pedido</p>
              <p className="text-4xl font-extrabold text-white tracking-tight">{formatarValor(pedido.valor)}</p>
            </div>
            <div className="text-right">
              <p className="text-[13px] font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider mb-1 flex justify-end gap-1"><Calendar size={14} aria-hidden="true" /> Vencimento</p>
              <p className="text-lg font-bold text-white">
                {venc ? new Date(venc + 'T12:00:00').toLocaleDateString('pt-BR') : '—'}
              </p>
              <p className={`text-sm mt-0.5 ${corRelativo}`}>{relativo ?? 'sem data'}</p>
            </div>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-8 overflow-y-auto flex-1 space-y-8">

          {/* Informações do Pedido */}
          <section>
            <h3 className="text-xs font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider mb-4 pb-2 border-b border-[rgba(255,255,255,0.04)]">
              Informações do Pedido
            </h3>
            <div className="grid grid-cols-2 gap-y-5 gap-x-6">
              <InfoItem icon={Hash} label="Pedido Tiny" value={pedido.pedido_tiny} />
              <InfoItem icon={Receipt} label="Número da NF" value={pedido.numero_nf} />
              <InfoItem
                icon={Barcode}
                label="Boleto"
                value={pedido.digitos_boleto && !/^[x0]+$/i.test(String(pedido.digitos_boleto)) ? `•••• ${pedido.digitos_boleto}` : '—'}
              />
              <InfoItem
                icon={Layers}
                label="Parcelas"
                value={pedido.parcelamento ? `${pedido.parcelamento}x` : '1'}
              />
              <InfoItem
                icon={User}
                label="Produtor"
                value={pedido.produtor || '—'}
              />
              <InfoItem
                icon={Calendar}
                label="Criado em"
                value={formatarDataCurta(pedido.criado_em)}
              />
              {parcelaInfo && (
                <InfoItem
                  icon={DollarSign}
                  label="Valor por Parcela"
                  value={`${parcelaInfo.numero}x de ${formatarValor(parcelaInfo.valorDaParcela)}`}
                  accent
                />
              )}
            </div>
          </section>

          {/* Fotos da NF e do boleto */}
          <section>
            <h3 className="text-xs font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider mb-4 pb-2 border-b border-[rgba(255,255,255,0.04)]">
              Fotos
            </h3>
            <Anexos pedidoId={pedido.id} onAlterado={onFotosAlteradas} />
          </section>

          {/* Atenção: o texto fixo diz só que o boleto foi marcado; as observações vêm junto, quando houver */}
          {pedido.atencao === 1 && (
            <div className="p-4 rounded-xl bg-[var(--color-info-bg)] border border-[var(--color-info)]/20 flex items-start gap-3">
              <Flag className="text-[var(--color-info)] shrink-0 mt-0.5" size={20} aria-hidden="true" />
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-white">Marcado com atenção</h4>
                <p className="text-xs text-[var(--color-text-soft)] mt-0.5">Este boleto foi marcado para verificação.</p>
                {pedido.observacoes && (
                  <p className="text-sm text-[var(--color-text-secondary)] mt-2 leading-relaxed whitespace-pre-wrap">{pedido.observacoes}</p>
                )}
              </div>
            </div>
          )}

          {/* Parcelas Individuais (Se houver) */}
          {pedido.parcelas && pedido.parcelas.length > 0 && (
            <section>
              <h3 className="text-xs font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider mb-4 pb-2 border-b border-[rgba(255,255,255,0.04)]">
                Detalhamento de Parcelas
              </h3>
              <div className="space-y-2">
                {pedido.parcelas.map((parcela, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 rounded-lg bg-[rgba(255,255,255,0.03)] border border-[rgba(255,255,255,0.05)]">
                    <div className="flex items-center gap-3">
                      <span className="w-6 h-6 rounded bg-[var(--color-accent-glow)] text-[var(--color-accent)] font-bold text-xs flex items-center justify-center">
                        {parcela.numero_parcela}
                      </span>
                      <span className="text-sm text-[var(--color-text-secondary)] font-medium">
                        Boleto: <strong className="text-white">{parcela.digitos_boleto && !/^[x0]+$/i.test(String(parcela.digitos_boleto)) ? `•••• ${parcela.digitos_boleto}` : '—'}</strong>
                      </span>
                    </div>
                    <span className="text-sm text-[var(--color-text-secondary)] font-medium flex items-center gap-1.5">
                      <Calendar size={14} aria-hidden="true" />
                      <strong className="text-white">
                        {parcela.data_vencimento ? new Date(parcela.data_vencimento + 'T12:00:00').toLocaleDateString('pt-BR') : '—'}
                      </strong>
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Observações (com atenção, elas já aparecem no bloco acima) */}
          {pedido.observacoes && pedido.atencao !== 1 && (
            <section>
              <h3 className="text-xs font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider mb-4 pb-2 border-b border-[rgba(255,255,255,0.04)]">
                Observações
              </h3>
              <div className="p-4 rounded-xl bg-[rgba(255,255,255,0.03)] border border-[rgba(255,255,255,0.05)]">
                <p className="text-[15px] text-[var(--color-text-secondary)] leading-relaxed whitespace-pre-wrap">
                  {pedido.observacoes}
                </p>
              </div>
            </section>
          )}

          {/* Histórico Inline */}
          <section>
            <h3 className="text-xs font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider mb-4 pb-2 border-b border-[rgba(255,255,255,0.04)] flex items-center gap-2">
              <Clock size={14} aria-hidden="true" /> Histórico Recente
            </h3>

            {loadingHistorico ? (
              <div className="flex justify-center py-6">
                <Loader2 size={24} className="animate-spin text-[var(--color-accent)]" aria-hidden="true" />
              </div>
            ) : historico.length === 0 ? (
              <p className="text-sm text-[var(--color-text-secondary)] text-center py-4">Nenhum histórico encontrado.</p>
            ) : (
              <div className="space-y-4">
                {historico.slice(0, 3).map((item, idx) => {
                  const styleNovo = statusOptions[item.status_novo] || statusOptions.falta_dda
                  return (
                    <div key={item.id} className="flex gap-4">
                      <div className="flex flex-col items-center">
                        <div className="w-3 h-3 rounded-full mt-1.5" style={{ background: styleNovo.color, boxShadow: `0 0 8px ${styleNovo.color}60` }} />
                        {idx !== historico.slice(0, 3).length - 1 && (
                          <div className="w-px h-full bg-[rgba(255,255,255,0.1)] mt-1.5" />
                        )}
                      </div>
                      <div className="pb-2">
                        <div className="flex items-center gap-2 text-[13px] text-white">
                          <span className="font-semibold" style={{ color: styleNovo.color }}>
                            {STATUS_MAP[item.status_novo]?.label || item.status_novo}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
                          {formatarData(item.alterado_em)}
                        </p>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>

        </div>

        {/* Footer: próximo passo, erro, e as ações (no celular, a principal ocupa a largura toda) */}
        <div className="px-8 py-5 border-t border-[rgba(255,255,255,0.06)] shrink-0 space-y-3">
          {PROXIMO_PASSO[etapaAtual] && (
            <p className="text-sm text-[var(--color-text-soft)]">Próximo passo: {PROXIMO_PASSO[etapaAtual]}</p>
          )}
          {erroEtapa && (
            <p role="alert" className="text-sm text-[#FCA5A5] px-3 py-2 rounded-lg bg-[var(--color-danger)]/10 border border-[var(--color-danger)]/20">{erroEtapa}</p>
          )}
          <div className="flex flex-wrap items-center gap-3 sm:justify-end">
            <button onClick={onClose}
              className="order-4 sm:order-1 flex-1 sm:flex-none min-h-11 px-6 py-2.5 rounded-xl text-[14px] font-semibold text-[var(--color-text-secondary)] hover:text-white hover:bg-[rgba(255,255,255,0.04)] transition-all">
              Fechar
            </button>
            {onEdit && (
              <button onClick={onEdit} disabled={marcando}
                className="order-3 sm:order-2 flex-1 sm:flex-none min-h-11 px-6 py-2.5 rounded-xl text-[14px] font-semibold text-[var(--color-text-soft)] border border-[rgba(255,255,255,0.12)] hover:text-white hover:bg-[rgba(255,255,255,0.04)] disabled:opacity-50 transition-all flex items-center justify-center gap-2">
                <Edit size={16} aria-hidden="true" />
                Editar
              </button>
            )}
            {proxima && (
              <button type="button" onClick={() => marcarEtapa(proxima)} disabled={marcando} aria-busy={marcando || undefined}
                className="order-1 sm:order-3 w-full sm:w-auto min-h-11 px-6 py-2.5 rounded-xl text-[14px] font-bold text-white bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] disabled:opacity-70 transition-all flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-card)]">
                {marcando
                  ? <><Loader2 size={16} className="animate-spin" aria-hidden="true" />Marcando…</>
                  : <>Marcar como {rotuloEtapa(proxima)}<ArrowRight size={16} aria-hidden="true" /></>}
              </button>
            )}
            {etapaAtual === 'falta_dda' && (
              <button type="button" onClick={() => marcarEtapa('dda_lancado')} disabled={marcando}
                className="order-2 sm:order-none w-full sm:w-auto sm:mr-auto min-h-11 px-2 rounded-lg text-sm font-medium text-[var(--color-text-soft)] underline underline-offset-4 hover:text-white disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] transition-colors">
                Já está no Inter: marcar como DDA Lançado
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function InfoItem({ icon: Icon, label, value, accent }) {
  return (
    <div>
      <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--color-text-secondary)] mb-1">
        <Icon size={14} aria-hidden="true" />
        {label}
      </div>
      <div className={`text-[15px] font-semibold ${accent ? 'text-[var(--color-accent)]' : 'text-white'}`}>
        {value}
      </div>
    </div>
  )
}
