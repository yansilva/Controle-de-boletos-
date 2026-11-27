import { useState, useEffect, useRef } from 'react'
import { useModalFoco } from '../hooks/useModal'
import Anexos from './Anexos'
import { formatarValor, formatarDataCurta, rotuloPedido, calcularValorParcela, STATUS_MAP, buscarHistorico, atualizarStatus } from '../api/pedidos'
import { diasAte, vencimentoDe, textoPrazo, dataVencimento } from '../utils/prazo'
import { X, Edit, Check, ArrowRight, Flag, Loader2 } from 'lucide-react'

// Próximo passo de cada etapa: o que se faz no Inter ou com o fornecedor
const PROXIMO_PASSO = {
  aguardando_dda: 'cobrar o fornecedor e procurar de novo no Inter.',
}

const rotuloEtapa = (etapa) => STATUS_MAP[etapa]?.label || etapa

const avisar = (detalhe) => window.dispatchEvent(new CustomEvent('mostrar-aviso', { detail: detalhe }))

// Data e hora do histórico: "26/11 14:32"
function dataHora(iso) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const p = (v) => String(v).padStart(2, '0')
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`
}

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

// Foco visível de todo controle do Detalhe (DESIGN.md §7)
const FOCO = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-card)]'
const ETIQUETA = 'px-2 py-1 rounded-md text-xs font-medium whitespace-nowrap bg-[rgba(255,255,255,0.06)] text-[var(--color-text-soft)]'
const SECAO = 'text-base font-semibold text-white mt-6 mb-3 first:mt-0'

export default function DetailModal({ pedido, onClose, onEdit, onFotosAlteradas }) {
  const [historico, setHistorico] = useState([])
  const [loadingHistorico, setLoadingHistorico] = useState(true)
  const [marcando, setMarcando] = useState(false)
  const [marcandoNova, setMarcandoNova] = useState(null)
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
    setMarcandoNova(null)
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
  const parcelaInfo = calcularValorParcela(pedido.valor, pedido.parcelamento)

  const numero = rotuloPedido(pedido.pedido_tiny)
  const etapaAtual = pedido.status
  const venc = vencimentoDe(pedido)
  const dias = diasAte(venc)
  const prazo = textoPrazo(dias)
  const semData = dias === null
  const digitosBoleto = pedido.digitos_boleto && !/^[x0]+$/i.test(String(pedido.digitos_boleto)) ? pedido.digitos_boleto : null

  // Troca a etapa pelo PATCH de sempre. Sucesso: fecha, recarrega as listas e avisa com "Desfazer".
  // Erro: o Detalhe continua aberto (ou o aviso leva o erro, se ele já foi fechado).
  async function marcarEtapa(novaEtapa, botao) {
    if (marcandoRef.current) return
    marcandoRef.current = true
    setMarcando(true)
    setMarcandoNova(botao)
    setErroEtapa('')
    try {
      await atualizarStatus(pedido.id, novaEtapa)
    } catch (err) {
      console.error('Erro ao mudar a etapa', err)
      marcandoRef.current = false
      const msg = `Não foi possível mudar a etapa. O boleto continua em ${rotuloEtapa(etapaAtual)}. Tente de novo.`
      if (montadoRef.current) {
        setErroEtapa(msg)
        setMarcando(false)
        setMarcandoNova(null)
      } else {
        avisar({ mensagem: msg, tipo: 'error' })
      }
      return
    }
    marcouRef.current = true
    const { id } = pedido
    const anterior = etapaAtual
    window.dispatchEvent(new CustomEvent('pedido-criado'))
    onClose()
    avisar({
      mensagem: `${numero} marcado como ${rotuloEtapa(novaEtapa)}.`,
      tipo: 'success',
      acao: { rotulo: 'Desfazer', onClick: () => desfazerEtapa(id, numero, anterior, novaEtapa) },
    })
  }

  const carregandoSim = marcando && marcandoNova === 'sim'
  const carregandoNao = marcando && marcandoNova === 'nao'
  const carregandoMarcar = marcando && marcandoNova === 'marcar'

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      style={{ background: 'rgba(0, 0, 0, 0.65)', backdropFilter: 'blur(10px)' }}
      onClick={onClose}>
      <div ref={caixaRef} role="dialog" aria-modal="true" aria-label={`Pedido ${numero}`} className="modal-content w-full max-w-[560px] bg-[var(--color-card)] border border-[var(--color-border)] rounded-2xl shadow-[0_8px_24px_rgba(0,0,0,0.5)] flex flex-col max-h-[90vh]"
        onClick={e => e.stopPropagation()}>

        {/* Cabeçalho: título, etapa e fechar. Vencimento e valor alinhados à esquerda, na mesma linha */}
        <div className="px-5 pt-3 pb-4 sm:px-8 sm:pt-7 sm:pb-6 border-b border-[var(--color-border)] shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
              <h2 className="text-2xl font-bold tracking-tight text-white shrink-0 whitespace-nowrap">Pedido {numero}</h2>
              <span className={ETIQUETA}>{statusInfo.label}</span>
            </div>
            <button type="button" onClick={onClose} aria-label="Fechar"
              className={`shrink-0 min-h-11 min-w-11 rounded-xl flex items-center justify-center text-[var(--color-text-secondary)] hover:text-white hover:bg-[rgba(255,255,255,0.06)] transition-colors ${FOCO}`}>
              <X size={20} aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4 mt-4">
            <div className="text-left">
              <p className="text-xs font-medium text-[var(--color-text-secondary)]">Vencimento</p>
              <p className={`text-sm min-[380px]:text-base sm:text-lg font-semibold ${semData ?'text-[var(--color-text-soft)]' : prazo.cor}`}>{prazo.texto}</p>
              <p className="text-xs text-[var(--color-text-secondary)] tabular-nums whitespace-nowrap">
                {semData ? 'A data chega com o DDA.' : dataVencimento(venc)}
              </p>
            </div>
            <div className="text-left">
              <p className="text-xs font-medium text-[var(--color-text-secondary)]">Valor</p>
              <p className="text-lg font-semibold text-white tabular-nums">{formatarValor(pedido.valor)}</p>
              {parcelaInfo && (
                <p className="text-xs text-[var(--color-text-secondary)] tabular-nums">{parcelaInfo.numero}x de {formatarValor(parcelaInfo.valorDaParcela)}</p>
              )}
            </div>
          </div>
        </div>

        {/* Conteúdo rolável: informações, fotos, atenção, parcelas, observações e histórico */}
        <div className="px-5 py-4 sm:px-8 sm:py-6 overflow-y-auto flex-1">
          <section>
            <h3 className={SECAO}>Informações</h3>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
              <Campo rotulo="Pedido Tiny" valor={pedido.pedido_tiny} />
              <Campo rotulo="NF" valor={pedido.numero_nf} mono />
              <Campo rotulo="Boleto" valor={digitosBoleto ? `•••• ${digitosBoleto}` : '—'} mono />
              <Campo rotulo="Parcelas" valor={pedido.parcelamento ? `${pedido.parcelamento}x` : '1'} />
              <Campo rotulo="Produtor" valor={pedido.produtor || '—'} />
              <Campo rotulo="Cadastrado em" valor={formatarDataCurta(pedido.criado_em)} />
            </dl>
          </section>

          <section>
            <h3 className={SECAO}>Fotos</h3>
            <Anexos pedidoId={pedido.id} onAlterado={onFotosAlteradas} />
          </section>

          {/* Atenção: o texto fixo diz só que o boleto foi marcado; as observações vêm junto, quando houver */}
          {pedido.atencao === 1 && (
            <section>
              <h3 className={SECAO}>Atenção</h3>
              <div className="p-4 rounded-xl bg-[var(--color-info-bg)] border border-[var(--color-info)]/20 flex items-start gap-3">
                <Flag className="text-[var(--color-info)] shrink-0 mt-0.5" size={18} aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white">Marcado com atenção</p>
                  <p className="text-sm text-[var(--color-text-soft)] mt-0.5">Este boleto foi marcado para verificação.</p>
                  {pedido.observacoes && (
                    <p className="text-sm text-[var(--color-text-secondary)] mt-2 whitespace-pre-wrap">{pedido.observacoes}</p>
                  )}
                </div>
              </div>
            </section>
          )}

          {pedido.parcelas && pedido.parcelas.length > 0 && (
            <section>
              <h3 className={SECAO}>Parcelas</h3>
              <ul className="space-y-2">
                {pedido.parcelas.map((parcela, idx) => {
                  const dig = parcela.digitos_boleto && !/^[x0]+$/i.test(String(parcela.digitos_boleto)) ? parcela.digitos_boleto : null
                  return (
                    <li key={idx} className="flex items-center justify-between gap-3 text-sm">
                      <span className="text-[var(--color-text-secondary)] font-medium">{parcela.numero_parcela}ª</span>
                      <span className="font-mono text-[var(--color-text-soft)]">{dig ? `•••• ${dig}` : '—'}</span>
                      <span className="tabular-nums text-white">{dataVencimento(parcela.data_vencimento) ?? 'Sem data'}</span>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}

          {pedido.observacoes && pedido.atencao !== 1 && (
            <section>
              <h3 className={SECAO}>Observações</h3>
              <p className="text-sm text-[var(--color-text-soft)] leading-normal whitespace-pre-wrap">{pedido.observacoes}</p>
            </section>
          )}

          <section>
            <h3 className={SECAO}>Histórico</h3>
            {loadingHistorico ? (
              <div className="flex justify-center py-4">
                <Loader2 size={20} className="animate-spin text-[var(--color-text-secondary)]" aria-hidden="true" />
              </div>
            ) : historico.length === 0 ? (
              <p className="text-sm text-[var(--color-text-secondary)]">Nenhum histórico encontrado.</p>
            ) : (
              <ul className="space-y-2">
                {historico.slice(0, 3).map(item => {
                  const concluido = item.status_novo === 'dda_lancado'
                  return (
                    <li key={item.id} className="flex items-center justify-between gap-3 text-sm">
                      <span className="tabular-nums text-[var(--color-text-secondary)]">{dataHora(item.alterado_em)}</span>
                      <span className={concluido ? 'text-[var(--color-success)] font-medium' : 'text-[var(--color-text-soft)]'}>
                        {rotuloEtapa(item.status_novo)}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Rodapé: a decisão de cada etapa, e a linha discreta (Editar e Fechar) */}
        <div className="px-5 py-4 sm:px-8 sm:py-5 border-t border-[var(--color-border)] shrink-0 space-y-3">
          {/* Anúncio do estado de marcação: os botões mudam o nome visível, e o leitor de tela precisa ouvir "Marcando…" */}
          <p role="status" className="sr-only">{marcando ? 'Marcando…' : ''}</p>
          {erroEtapa && (
            <p role="alert" className="text-sm text-[#FCA5A5] px-3 py-2 rounded-lg bg-[var(--color-danger)]/10 border border-[var(--color-danger)]/20">{erroEtapa}</p>
          )}

          {etapaAtual === 'falta_dda' && (
            <div className="space-y-3">
              <p id="pergunta-etapa" className="text-base font-semibold text-white">Achou no DDA do Inter?</p>
              <div role="group" aria-labelledby="pergunta-etapa" className="grid grid-cols-2 gap-3">
                <button type="button" onClick={() => marcarEtapa('dda_lancado', 'sim')} disabled={marcando} aria-busy={carregandoSim || undefined}
                  aria-label={carregandoSim ? undefined : 'Sim, lançado: marcar como DDA Lançado'}
                  className={`min-h-12 px-3 rounded-lg text-sm font-semibold text-white bg-[var(--color-hover)] border border-[var(--color-border-strong)] hover:bg-[rgba(255,255,255,0.1)] disabled:opacity-60 flex items-center justify-center gap-2 transition-colors ${FOCO}`}>
                  {carregandoSim ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Check size={16} aria-hidden="true" />}
                  {carregandoSim ? 'Marcando…' : 'Sim, lançado'}
                </button>
                <button type="button" onClick={() => marcarEtapa('aguardando_dda', 'nao')} disabled={marcando} aria-busy={carregandoNao || undefined}
                  aria-label={carregandoNao ? undefined : 'Não aparece: marcar como Não aparece no Inter'}
                  className={`min-h-12 px-3 rounded-lg text-sm font-semibold text-white bg-[var(--color-hover)] border border-[var(--color-border-strong)] hover:bg-[rgba(255,255,255,0.1)] disabled:opacity-60 flex items-center justify-center gap-2 transition-colors ${FOCO}`}>
                  {carregandoNao ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <X size={16} aria-hidden="true" />}
                  {carregandoNao ? 'Marcando…' : 'Não aparece'}
                </button>
              </div>
              <p aria-hidden="true" className="text-xs text-[var(--color-text-secondary)]">"Sim" vai para DDA Lançado; "Não" vai para Não aparece no Inter.</p>
            </div>
          )}

          {etapaAtual === 'aguardando_dda' && (
            <div className="space-y-3">
              <p className="text-sm text-[var(--color-text-soft)]">Próximo passo: {PROXIMO_PASSO.aguardando_dda}</p>
              {/* Celular: largura toda; a partir de sm, alinhado à direita */}
              <div className="flex sm:justify-end">
                <button type="button" onClick={() => marcarEtapa('dda_lancado', 'marcar')} disabled={marcando} aria-busy={carregandoMarcar || undefined}
                  className={`w-full sm:w-auto min-h-11 px-5 rounded-lg text-sm font-semibold text-white bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] disabled:opacity-60 flex items-center justify-center gap-2 transition-colors ${FOCO}`}>
                  {carregandoMarcar ? <><Loader2 size={16} className="animate-spin" aria-hidden="true" />Marcando…</> : <>Marcar como {rotuloEtapa('dda_lancado')}<ArrowRight size={16} aria-hidden="true" /></>}
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-3 pt-1">
            {onEdit ? (
              <button type="button" onClick={onEdit} disabled={marcando}
                className={`min-h-11 px-3 rounded-lg text-sm font-medium text-[var(--color-text-secondary)] hover:text-white hover:bg-[rgba(255,255,255,0.04)] disabled:opacity-50 flex items-center gap-2 transition-colors ${FOCO}`}>
                <Edit size={16} aria-hidden="true" />
                Editar
              </button>
            ) : <span />}
            <button type="button" onClick={onClose}
              className={`min-h-11 px-3 rounded-lg text-sm font-medium text-[var(--color-text-secondary)] hover:text-white hover:bg-[rgba(255,255,255,0.04)] transition-colors ${FOCO}`}>
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// Campo da grade de informações: rótulo pequeno e valor; dígitos de boleto e NF em fonte de largura fixa
function Campo({ rotulo, valor, mono }) {
  return (
    <div>
      <dt className="text-xs font-medium text-[var(--color-text-secondary)]">{rotulo}</dt>
      <dd className={`mt-0.5 text-sm font-semibold text-white ${mono ? 'font-mono' : ''}`}>{valor}</dd>
    </div>
  )
}
