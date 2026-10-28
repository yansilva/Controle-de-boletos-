import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { Archive, Search, Trash2, RotateCcw, Loader2, AlertCircle, CheckCircle2, X } from 'lucide-react'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { useModalFoco } from '../hooks/useModal'
import {
  listarArquivados, excluirArquivados, restaurarPedido,
  formatarValor, formatarDataVencimento, rotuloPedido,
} from '../api/pedidos'

function formatarBytes(bytes) {
  const n = Number(bytes) || 0
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${Math.round(n / 1024).toLocaleString('pt-BR')} KB`
  return `${(n / (1024 * 1024)).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} MB`
}

// Data local AAAA-MM-DD de "hoje menos N dias", comparável como texto com data_final
function limiteDias(dias) {
  const d = new Date()
  d.setDate(d.getDate() - dias)
  const p = (v) => String(v).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

function plural(n, um, varios) {
  return n === 1 ? um : varios
}

const BTN_LINHA = 'inline-flex items-center justify-center gap-1.5 px-3 min-h-11 md:min-h-8 rounded-lg text-sm font-medium border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] disabled:opacity-50 disabled:cursor-not-allowed'
const BTN_ATALHO = 'inline-flex items-center justify-center px-3 min-h-11 md:min-h-8 rounded-lg text-sm font-medium border border-[rgba(255,255,255,0.08)] text-[var(--color-text-soft)] hover:text-white hover:border-[rgba(255,255,255,0.2)] hover:bg-[var(--color-hover)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] disabled:opacity-50 disabled:cursor-not-allowed'

export default function Arquivados() {
  const [busca, setBusca] = useState('')
  const [buscaAplicada, setBuscaAplicada] = useState('')
  const [itens, setItens] = useState([])
  const [total, setTotal] = useState(0)
  const [bytesBanco, setBytesBanco] = useState(0)
  const [bytesFotos, setBytesFotos] = useState(0)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [selecionados, setSelecionados] = useState(() => new Set())
  const [confirmacao, setConfirmacao] = useState(null) // { ids, todos }
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState('')
  const [erroAcao, setErroAcao] = useState(null) // { mensagem, tentar }
  const pedidoRef = useRef(0)
  const caixaRef = useModalFoco(!!confirmacao)

  // Busca no backend com debounce de 300 ms
  useEffect(() => {
    const t = setTimeout(() => setBuscaAplicada(busca.trim()), 300)
    return () => clearTimeout(t)
  }, [busca])

  const carregar = useCallback(async () => {
    const minha = ++pedidoRef.current
    setCarregando(true)
    setErro('')
    try {
      const dados = await listarArquivados(buscaAplicada)
      if (minha !== pedidoRef.current) return
      const lista = dados.itens || []
      setItens(lista)
      setTotal(dados.total ?? lista.length)
      setBytesBanco(dados.bytes_banco ?? 0)
      setBytesFotos(dados.bytes_fotos ?? 0)
      const ids = new Set(lista.map(i => i.id))
      setSelecionados(prev => new Set([...prev].filter(id => ids.has(id))))
    } catch (e) {
      if (minha !== pedidoRef.current) return
      setErro(e.message || 'Não foi possível carregar os arquivados.')
    } finally {
      if (minha === pedidoRef.current) setCarregando(false)
    }
  }, [buscaAplicada])

  useEffect(() => { carregar() }, [carregar])

  // Esc fecha a confirmação (exceto durante a exclusão)
  useEffect(() => {
    if (!confirmacao) return
    const fechar = (e) => { if (e.key === 'Escape' && !ocupado) setConfirmacao(null) }
    window.addEventListener('keydown', fechar)
    return () => window.removeEventListener('keydown', fechar)
  }, [confirmacao, ocupado])

  const todosMarcados = itens.length > 0 && itens.every(i => selecionados.has(i.id))
  const algunsMarcados = selecionados.size > 0 && !todosMarcados
  const selecionarTodosRef = useRef(null)
  useEffect(() => {
    if (selecionarTodosRef.current) selecionarTodosRef.current.indeterminate = algunsMarcados
  }, [algunsMarcados])

  const alternar = (id) => setSelecionados(prev => {
    const novo = new Set(prev)
    if (novo.has(id)) novo.delete(id); else novo.add(id)
    return novo
  })

  const alternarTodos = () => setSelecionados(todosMarcados ? new Set() : new Set(itens.map(i => i.id)))

  const selecionarAntigos = (dias) => {
    const limite = limiteDias(dias)
    setSelecionados(new Set(itens.filter(i => i.data_final && String(i.data_final).slice(0, 10) < limite).map(i => i.id)))
  }

  const contagemAntigos = useMemo(() => ({
    d30: itens.filter(i => i.data_final && String(i.data_final).slice(0, 10) < limiteDias(30)).length,
    d90: itens.filter(i => i.data_final && String(i.data_final).slice(0, 10) < limiteDias(90)).length,
  }), [itens])

  const pedirExclusao = (ids) => {
    if (ids.length === 0) return
    setErroAcao(null)
    setConfirmacao({ ids, todos: false })
  }

  // "Todos" vale para todos os arquivados, mesmo com uma busca ativa
  const pedirExclusaoTodos = async () => {
    setErroAcao(null)
    if (!buscaAplicada) {
      pedirExclusao(itens.map(i => i.id))
      return
    }
    try {
      const dados = await listarArquivados('')
      const ids = (dados.itens || []).map(i => i.id)
      if (ids.length > 0) setConfirmacao({ ids, todos: true })
    } catch (e) {
      setErroAcao({ mensagem: e.message || 'Não foi possível listar todos os arquivados.', tentar: pedirExclusaoTodos })
    }
  }

  const confirmarExclusao = async () => {
    if (!confirmacao || ocupado) return
    const { ids } = confirmacao
    setOcupado(true)
    try {
      const r = await excluirArquivados(ids)
      const n = r.excluidos ?? ids.length
      setConfirmacao(null)
      setBytesBanco(r.bytes_banco ?? bytesBanco)
      setAviso(`${n} ${plural(n, 'pedido excluído', 'pedidos excluídos')}. Banco: ${formatarBytes(r.bytes_banco)}`)
      setSelecionados(new Set())
      carregar()
    } catch (e) {
      setConfirmacao(null)
      setErroAcao({ mensagem: e.message || 'Não foi possível excluir.', tentar: () => { setErroAcao(null); setConfirmacao({ ids, todos: false }) } })
    } finally {
      setOcupado(false)
    }
  }

  const restaurar = async (item) => {
    setErroAcao(null)
    try {
      await restaurarPedido(item.id)
      setAviso(`Pedido ${rotuloPedido(item.pedido_tiny)} restaurado para DDA Lançado. Fica no quadro por 7 dias antes de ser arquivado de novo.`)
      carregar()
    } catch (e) {
      setErroAcao({ mensagem: e.message || 'Não foi possível restaurar.', tentar: () => restaurar(item) })
    }
  }

  const qtd = confirmacao?.ids.length || 0
  const temSelecao = selecionados.size > 0
  const semDados = carregando && itens.length === 0

  return (
    <div className={`${temSelecao ? 'pb-28 md:pb-24' : ''}`}>
      <div className="mb-6 animate-fade-in-up">
        <h1 className="text-2xl font-bold text-white tracking-tight">Arquivados</h1>
        <p className="mt-1 text-sm text-[var(--color-text-secondary)] max-w-2xl">
          Boletos já pagos que saíram do quadro. Excluir libera espaço no computador.
        </p>
      </div>

      <div className="flex flex-col md:flex-row md:items-center gap-3 mb-4">
        <div className="flex-1 md:max-w-md">
          <label htmlFor="busca-arquivados" className="sr-only">Buscar nos arquivados</label>
          <Input
            id="busca-arquivados"
            type="search"
            icon={Search}
            value={busca}
            onChange={e => setBusca(e.target.value)}
            placeholder="Buscar por pedido, produtor ou NF"
            autoComplete="off"
          />
        </div>
        <p className="text-sm text-[var(--color-text-secondary)] md:ml-auto" data-testid="resumo">
          {semDados ? '' : (<><strong className="text-white font-semibold">{total}</strong> {plural(total, 'arquivado', 'arquivados')}
          <span aria-hidden="true"> · </span>
          <span className="max-md:block">Banco: {formatarBytes(bytesBanco)}{bytesFotos > 0 ? ` · Fotos: ${formatarBytes(bytesFotos)}` : ''}</span></>)}
        </p>
      </div>

      {/* Avisos: regiões ao vivo ficam sempre montadas para serem anunciadas */}
      <div role="status" aria-live="polite">
        {aviso && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[var(--color-success)]/30 bg-[var(--color-success-bg)] px-4 py-3 text-sm text-[var(--color-success)]">
            <CheckCircle2 size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span className="flex-1">{aviso}</span>
            <button type="button" onClick={() => setAviso('')} aria-label="Fechar aviso" className="-m-2 p-2 min-h-11 min-w-11 md:min-h-8 md:min-w-8 flex items-center justify-center rounded-md hover:bg-[rgba(255,255,255,0.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]">
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
      <div role="alert">
        {erroAcao && (
          <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] px-4 py-3 text-sm text-[var(--color-danger)]">
            <AlertCircle size={18} className="shrink-0" aria-hidden="true" />
            <span className="flex-1 min-w-[12rem]">{erroAcao.mensagem}</span>
            <button type="button" onClick={erroAcao.tentar} className={`${BTN_LINHA} border-[var(--color-danger)]/40 text-[var(--color-danger)] hover:bg-[var(--color-danger)]/10`}>
              Tentar de novo
            </button>
          </div>
        )}
      </div>

      {erro ? (
        <Card className="p-8 text-center" role="alert">
          <AlertCircle size={32} className="mx-auto mb-3 text-[var(--color-danger)]" aria-hidden="true" />
          <p className="text-sm text-white mb-1">Não foi possível carregar os arquivados.</p>
          <p className="text-sm text-[var(--color-text-secondary)] mb-4">{erro}</p>
          <Button variant="secondary" onClick={carregar}>Tentar de novo</Button>
        </Card>
      ) : carregando && itens.length === 0 ? (
        <div className="flex items-center justify-center py-16" role="status" aria-label="Carregando arquivados">
          <Loader2 size={32} className="animate-spin text-[var(--color-accent)]" />
        </div>
      ) : itens.length === 0 ? (
        <Card className="p-10 text-center">
          <Archive size={32} className="mx-auto mb-3 text-[var(--color-text-secondary)]" aria-hidden="true" />
          <p className="text-base font-medium text-white">Nenhum pedido arquivado</p>
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
            {buscaAplicada ? 'Nada encontrado para esta busca.' : 'Os boletos pagos aparecem aqui depois de saírem do quadro.'}
          </p>
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <label className="inline-flex items-center gap-2 min-h-11 md:min-h-8 pr-3 text-sm text-[var(--color-text-soft)] cursor-pointer">
              <span className="flex items-center justify-center size-11 md:size-8 -ml-2.5 md:-ml-1.5">
                <input
                  ref={selecionarTodosRef}
                  type="checkbox"
                  checked={todosMarcados}
                  onChange={alternarTodos}
                  className="size-5 md:size-4 cursor-pointer accent-[var(--color-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
                />
              </span>
              Selecionar todos
            </label>
            <button type="button" className={BTN_ATALHO} onClick={() => selecionarAntigos(30)} disabled={contagemAntigos.d30 === 0}>
              Selecionar com mais de 30 dias
            </button>
            <button type="button" className={BTN_ATALHO} onClick={() => selecionarAntigos(90)} disabled={contagemAntigos.d90 === 0}>
              Selecionar com mais de 90 dias
            </button>
            <button
              type="button"
              onClick={pedirExclusaoTodos}
              className={`${BTN_LINHA} md:ml-auto border-[var(--color-danger)]/40 text-[var(--color-danger)] hover:bg-[var(--color-danger)]/10`}
            >
              <Trash2 size={14} aria-hidden="true" />
              Excluir todos os arquivados
            </button>
          </div>

          <Card className={`overflow-hidden ${carregando ? 'opacity-70' : ''}`} aria-busy={carregando}>
            <div aria-hidden="true" className="hidden md:grid grid-cols-[2rem_6rem_minmax(0,1.5fr)_6rem_7rem_9rem_14rem] gap-3 items-center px-4 py-2.5 border-b border-[rgba(255,255,255,0.08)] text-xs font-medium uppercase tracking-wide text-[var(--color-text-secondary)]">
              <span />
              <span>Pedido</span>
              <span>Produtor</span>
              <span>NF</span>
              <span className="text-right">Valor</span>
              <span>Prazo</span>
              <span />
            </div>
            <ul className="divide-y divide-[rgba(255,255,255,0.06)]">
              {itens.map(item => {
                const rotulo = rotuloPedido(item.pedido_tiny)
                const marcado = selecionados.has(item.id)
                return (
                  <li
                    key={item.id}
                    className={`grid grid-cols-[auto_minmax(0,1fr)] md:grid-cols-[2rem_6rem_minmax(0,1.5fr)_6rem_7rem_9rem_14rem] gap-x-3 gap-y-1 items-center px-4 py-3 ${marcado ? 'bg-[var(--color-accent-glow)]' : ''}`}
                  >
                    <label className="flex items-center justify-center size-11 md:size-8 -ml-3 md:ml-0 cursor-pointer max-md:row-span-6 max-md:self-start">
                      <input
                        type="checkbox"
                        checked={marcado}
                        onChange={() => alternar(item.id)}
                        aria-label={`Selecionar pedido ${rotulo}`}
                        className="size-5 md:size-4 cursor-pointer accent-[var(--color-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
                      />
                    </label>
                    <span className="text-sm font-semibold text-white max-md:col-start-2">{rotulo}</span>
                    <span className="text-sm text-[var(--color-text-soft)] break-words md:truncate max-md:col-start-2">{item.produtor || 'Sem produtor'}</span>
                    <span className="text-sm text-[var(--color-text-secondary)] max-md:col-start-2">{item.numero_nf ? `NF ${item.numero_nf}` : <span className="md:invisible">Sem NF</span>}</span>
                    <span className="text-sm font-medium text-white md:text-right tabular-nums max-md:col-start-2">{formatarValor(item.valor)}</span>
                    <span className="text-sm text-[var(--color-text-secondary)] tabular-nums max-md:col-start-2">
                      {item.data_final ? `Prazo: ${formatarDataVencimento(item.data_final)}` : 'Sem prazo'}
                    </span>
                    <div className="flex flex-wrap gap-2 md:justify-end max-md:col-start-2 max-md:mt-2">
                      <button type="button" onClick={() => restaurar(item)} aria-label={`Restaurar pedido ${rotulo}`} title="Volta para DDA Lançado e fica no quadro por 7 dias" className={`${BTN_LINHA} border-[rgba(255,255,255,0.12)] text-white hover:bg-[var(--color-hover)]`}>
                        <RotateCcw size={14} aria-hidden="true" />
                        Restaurar
                      </button>
                      <button type="button" onClick={() => pedirExclusao([item.id])} aria-label={`Excluir pedido ${rotulo}`} className={`${BTN_LINHA} border-[var(--color-danger)]/40 text-[var(--color-danger)] hover:bg-[var(--color-danger)]/10`}>
                        <Trash2 size={14} aria-hidden="true" />
                        Excluir
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          </Card>
        </>
      )}

      {/* Barra de ação com seleção */}
      {temSelecao && !confirmacao && (
        <div className="fixed bottom-0 inset-x-0 z-40 border-t border-[rgba(255,255,255,0.1)] bg-[var(--color-card)] shadow-[0_-8px_24px_rgba(0,0,0,0.4)]">
          <div className="max-w-[1440px] mx-auto px-4 md:px-10 py-3 flex flex-wrap items-center gap-3">
            <span className="text-sm text-white mr-auto">
              {selecionados.size} {plural(selecionados.size, 'selecionado', 'selecionados')}
            </span>
            <button type="button" className={BTN_ATALHO} onClick={() => setSelecionados(new Set())}>
              Limpar seleção
            </button>
            <button
              type="button"
              onClick={() => pedirExclusao([...selecionados])}
              className={`${BTN_LINHA} bg-[var(--color-danger)] border-transparent text-white hover:brightness-110`}
            >
              <Trash2 size={14} aria-hidden="true" />
              Excluir {selecionados.size} {plural(selecionados.size, 'selecionado', 'selecionados')}
            </button>
          </div>
        </div>
      )}

      {confirmacao && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in-up"
          onClick={() => { if (!ocupado) setConfirmacao(null) }}
        >
          <Card
            ref={caixaRef}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="titulo-exclusao"
            aria-describedby="texto-exclusao"
            className="w-full max-w-sm p-6 text-center border-[var(--color-danger)]/30"
            onClick={e => e.stopPropagation()}
          >
            <div className="w-16 h-16 mx-auto rounded-full flex items-center justify-center mb-4 bg-[var(--color-danger)]/10 text-[var(--color-danger)]">
              <Trash2 size={28} aria-hidden="true" />
            </div>
            <h2 id="titulo-exclusao" className="text-lg font-bold text-white mb-2">
              Excluir {qtd} {plural(qtd, 'pedido arquivado', 'pedidos arquivados')}?
            </h2>
            <p id="texto-exclusao" className="text-sm text-[var(--color-text-secondary)] mb-6">
              {confirmacao.todos ? 'Isso apaga todos os arquivados, não só os que aparecem na busca. ' : ''}
              <strong className="text-white">Não pode ser desfeito.</strong> {plural(qtd, 'O pedido some', 'Os pedidos somem')} de vez, com as fotos da NF e do boleto, e o espaço no disco é liberado.
            </p>
            <div className="flex gap-3">
              <Button variant="secondary" autoFocus className="flex-1" onClick={() => setConfirmacao(null)} disabled={ocupado}>
                Cancelar
              </Button>
              <Button className="flex-1 bg-[var(--color-danger)] hover:brightness-110 shadow-lg disabled:opacity-60" onClick={confirmarExclusao} disabled={ocupado}>
                {ocupado ? <Loader2 size={16} className="animate-spin" aria-label="Excluindo" /> : 'Excluir'}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}
