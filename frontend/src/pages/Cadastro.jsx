import { useState, useEffect, useCallback, useRef } from 'react'
import { NavLink } from 'react-router'
import { listarPedidos, formatarValor, formatarDataVencimento, rotuloPedido, STATUS_MAP } from '../api/pedidos'
import { Card } from '../components/ui/Card'
import { AlertTriangle, CalendarClock, CalendarRange, Clock, Loader2, AlertCircle, RefreshCw, ChevronRight, CheckCircle2, Kanban } from 'lucide-react'

const INTERVALO_RECARGA_MS = 60000
const TEMPO_LIMITE_MS = 15000
const DIAS_PROXIMOS = 7
const MS_DIA = 86400000

// Rejeita se a promessa não responder a tempo: a tela cai no estado de erro em vez de carregar para sempre
function comTempoLimite(promessa, ms) {
  let timer
  const limite = new Promise((_, rejeita) => {
    timer = setTimeout(() => rejeita(new Error('Tempo limite excedido')), ms)
  })
  return Promise.race([promessa, limite]).finally(() => clearTimeout(timer))
}

// Data local AAAA-MM-DD de hoje mais N dias, comparável como texto com o vencimento
function dataLocal(dias = 0) {
  const d = new Date()
  d.setDate(d.getDate() + dias)
  const p = (v) => String(v).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

// Dias entre hoje e o vencimento (negativo = vencido); null quando não há data
function diasAte(venc) {
  if (!venc) return null
  const [a, m, d] = String(venc).slice(0, 10).split('-').map(Number)
  const alvo = new Date(a, m - 1, d)
  // Data impossível (ex.: 2026-02-30) vira outro dia no Date: não aceita, para não cair em nenhum recorte
  if (alvo.getFullYear() !== a || alvo.getMonth() !== m - 1 || alvo.getDate() !== d) return null
  const hoje = new Date()
  hoje.setHours(0, 0, 0, 0)
  const dias = Math.round((alvo - hoje) / MS_DIA)
  return Number.isFinite(dias) ? dias : null
}

// Dias desde o cadastro, para boletos ainda sem vencimento (criado_em é gravado em hora local)
function diasDesde(criadoEm) {
  if (!criadoEm) return 0
  const t = new Date(String(criadoEm).replace(' ', 'T')).getTime()
  const dias = Math.floor((Date.now() - t) / MS_DIA)
  return Number.isFinite(dias) ? Math.max(0, dias) : 0
}

const vencimentoDe = (p) => p.data_vencimento_efetiva || p.data_vencimento || null

// Os recortes do "Para fazer": cada um é um filtro sobre os boletos em aberto
const RECORTES = [
  { id: 'vencidos', grupo: 'prazo', rotulo: 'Vencidos', icone: AlertTriangle, filtro: (p) => { const d = diasAte(vencimentoDe(p)); return d !== null && d < 0 } },
  { id: 'hoje', grupo: 'prazo', rotulo: 'Vencem hoje', icone: CalendarClock, filtro: (p) => diasAte(vencimentoDe(p)) === 0 },
  { id: 'semana', grupo: 'prazo', rotulo: `Próximos ${DIAS_PROXIMOS} dias`, icone: CalendarRange, filtro: (p) => { const d = diasAte(vencimentoDe(p)); return d !== null && d >= 1 && d <= DIAS_PROXIMOS } },
  { id: 'falta_dda', grupo: 'etapa', rotulo: STATUS_MAP.falta_dda.label, icone: Clock, filtro: (p) => p.status === 'falta_dda' },
  { id: 'aguardando_dda', grupo: 'etapa', rotulo: STATUS_MAP.aguardando_dda.label, icone: Clock, filtro: (p) => p.status === 'aguardando_dda' },
  { id: 'todos', grupo: 'todos', rotulo: 'Todos em aberto', icone: Clock, filtro: () => true },
]

// Recorte automático da primeira carga: o mais urgente que tiver algo, senão todos
function recorteUrgente(lista) {
  const abertos = lista.filter(p => p.status !== 'dda_lancado')
  const achado = ['vencidos', 'hoje', 'semana'].find(id => abertos.some(RECORTES.find(r => r.id === id).filtro))
  return achado || 'todos'
}

// Ordem de trabalho: com data primeiro (o que vence antes), depois sem data (quem espera há mais tempo)
function ordenar(lista) {
  return [...lista].sort((a, b) => {
    const da = vencimentoDe(a)
    const db = vencimentoDe(b)
    if (da && db) return da.localeCompare(db)
    if (da) return -1
    if (db) return 1
    return String(a.criado_em || '').localeCompare(String(b.criado_em || ''))
  })
}

export default function Cadastro() {
  const [pedidos, setPedidos] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState(false)
  const [atualizadoEm, setAtualizadoEm] = useState(null)
  const [atualizando, setAtualizando] = useState(false)
  const [recorteEscolhido, setRecorteEscolhido] = useState(null)
  const [recorteFixo, setRecorteFixo] = useState(null)
  const ultimaCarga = useRef(0)
  const tituloListaRef = useRef(null)
  const focarListaRef = useRef(false)

  const carregar = useCallback(async () => {
    const minha = ++ultimaCarga.current
    try {
      const data = await comTempoLimite(listarPedidos(), TEMPO_LIMITE_MS)
      if (minha !== ultimaCarga.current) return
      setPedidos(data)
      // O recorte automático é decidido uma vez, na primeira carga: as recargas não mudam o filtro
      setRecorteFixo(atual => atual ?? recorteUrgente(data))
      setAtualizadoEm(new Date())
      setErro(false)
    } catch (err) {
      console.error('Erro ao carregar pedidos:', err)
      if (minha === ultimaCarga.current) setErro(true)
    } finally {
      if (minha === ultimaCarga.current) setCarregando(false)
    }
  }, [])

  // Carrega ao abrir, depois de cadastrar ou editar (evento global), a cada 60 s e ao voltar para a aba
  useEffect(() => {
    carregar()
    const recarregar = () => carregar()
    const aoVoltar = () => { if (document.visibilityState === 'visible') carregar() }
    window.addEventListener('pedido-criado', recarregar)
    document.addEventListener('visibilitychange', aoVoltar)
    const intervalo = setInterval(aoVoltar, INTERVALO_RECARGA_MS)
    return () => {
      window.removeEventListener('pedido-criado', recarregar)
      document.removeEventListener('visibilitychange', aoVoltar)
      clearInterval(intervalo)
    }
  }, [carregar])

  function atualizarAgora() {
    setAtualizando(true)
    carregar().finally(() => setAtualizando(false))
  }

  // O Detalhe (com Editar) é aberto pelo Layout, fora de qualquer bloco animado da página
  function abrirPedido(pedido) {
    window.dispatchEvent(new CustomEvent('ver-detalhe-pedido', { detail: pedido }))
  }

  const emAberto = pedidos.filter(p => p.status !== 'dda_lancado')
  const lancados = pedidos.length - emAberto.length
  const valorEmAberto = emAberto.reduce((soma, p) => soma + (p.valor || 0), 0)
  const cadastradosSemana = pedidos.filter(p => p.criado_em && String(p.criado_em).slice(0, 10) >= dataLocal(-6)).length

  const contagem = Object.fromEntries(RECORTES.map(r => {
    const itens = emAberto.filter(r.filtro)
    return [r.id, { qtd: itens.length, valor: itens.reduce((s, p) => s + (p.valor || 0), 0) }]
  }))

  // Escolha do usuário; sem ela, o recorte fixado na primeira carga
  const recorteAtual = recorteEscolhido ?? recorteFixo ?? 'todos'
  const recorte = RECORTES.find(r => r.id === recorteAtual)
  const lista = ordenar(emAberto.filter(recorte.filtro))

  // Depois de "Ver todos em aberto" o botão some: o foco vai para o título da lista
  useEffect(() => {
    if (!focarListaRef.current) return
    focarListaRef.current = false
    tituloListaRef.current?.focus()
  }, [recorteAtual])

  if (carregando && pedidos.length === 0) {
    return (
      <div role="status" className="flex flex-col items-center justify-center gap-3 py-24 text-sm text-[var(--color-text-secondary)]">
        <Loader2 size={28} className="animate-spin text-[var(--color-accent)]" aria-hidden="true" />
        Carregando os boletos…
      </div>
    )
  }

  if (erro && pedidos.length === 0) {
    return (
      <div role="alert" className="flex flex-col items-center justify-center text-center gap-3 py-24">
        <AlertCircle size={32} className="text-[var(--color-danger)]" aria-hidden="true" />
        <p className="text-base font-semibold text-white">Não foi possível carregar os boletos</p>
        <p className="text-sm text-[var(--color-text-secondary)]">Os números desta tela dependem disso. Verifique se o servidor está no ar.</p>
        <button type="button" onClick={atualizarAgora} className="mt-2 min-h-11 px-4 rounded-lg text-sm font-semibold text-white bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-background)]">
          Tentar de novo
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* Cabeçalho: o que está em aberto e quando foi atualizado */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 animate-fade-in-up stagger-1">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Hoje</h1>
          <p className="text-sm text-[var(--color-text-secondary)] mt-1">
            {pedidos.length === 0
              ? 'Nenhum boleto cadastrado ainda.'
              : emAberto.length === 0
              ? 'Nenhum boleto em aberto. Tudo lançado no DDA.'
              : <>Em aberto: <strong className="text-white font-semibold">{formatarValor(valorEmAberto)}</strong> em {emAberto.length} {emAberto.length === 1 ? 'boleto' : 'boletos'} sem DDA lançado.</>}
          </p>
        </div>
        {atualizadoEm && (
          <div className="flex items-center gap-1 text-xs text-[var(--color-text-secondary)]">
            Atualizado às {atualizadoEm.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
            <button type="button" onClick={atualizarAgora} aria-label="Atualizar agora" title="Atualizar agora"
              className="min-h-11 min-w-11 rounded-md flex items-center justify-center text-[var(--color-text-secondary)] hover:text-white hover:bg-[var(--color-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] transition-colors">
              <RefreshCw size={14} className={atualizando ? 'animate-spin' : ''} aria-hidden="true" />
            </button>
          </div>
        )}
      </header>

      {erro && (
        <div role="status" className="flex flex-wrap items-center gap-3 px-4 py-2 rounded-xl border border-[var(--color-danger)]/40 bg-[var(--color-card)] text-sm text-[var(--color-text-soft)]">
          <AlertCircle size={16} className="text-[var(--color-danger)] shrink-0" aria-hidden="true" />
          <span>Não foi possível atualizar. Mostrando os dados de {atualizadoEm ? atualizadoEm.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : 'antes'}.</span>
          <button type="button" onClick={atualizarAgora} className="min-h-11 px-2 font-medium text-white underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] rounded">Tentar de novo</button>
        </div>
      )}

      {/* Para fazer: recortes clicáveis que filtram a lista logo abaixo */}
      <section aria-labelledby="titulo-para-fazer" className="space-y-4 animate-fade-in-up stagger-2">
        <h2 id="titulo-para-fazer" className="text-base font-semibold text-white tracking-tight">Para fazer</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[3fr_2fr] gap-3">
          <GrupoRecortes titulo="Por prazo" ids={['vencidos', 'hoje', 'semana']} contagem={contagem} atual={recorteAtual} onEscolher={setRecorteEscolhido} colunas="grid-cols-3" />
          <GrupoRecortes titulo="Por etapa" ids={['falta_dda', 'aguardando_dda']} contagem={contagem} atual={recorteAtual} onEscolher={setRecorteEscolhido} colunas="grid-cols-2" />
        </div>
      </section>

      {/* Lista do recorte escolhido, na ordem de trabalho */}
      <section aria-labelledby="titulo-lista" className="space-y-3 animate-fade-in-up stagger-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="titulo-lista" ref={tituloListaRef} tabIndex={-1} className="text-base font-semibold text-white tracking-tight focus:outline-none">
            {recorte.rotulo} <span className="text-[var(--color-text-muted)] font-normal">({lista.length})</span>
          </h2>
          <div className="flex items-center gap-2">
            {recorteAtual !== 'todos' && emAberto.length > 0 && (
              <button type="button" onClick={() => { focarListaRef.current = true; setRecorteEscolhido('todos') }}
                className="min-h-11 px-3 rounded-lg text-sm text-[var(--color-text-soft)] border border-[rgba(255,255,255,0.08)] hover:text-white hover:bg-[var(--color-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] transition-colors">
                Ver todos em aberto ({emAberto.length})
              </button>
            )}
            <NavLink to="/quadro"
              className="min-h-11 px-3 rounded-lg inline-flex items-center gap-1.5 text-sm text-[var(--color-text-soft)] border border-[rgba(255,255,255,0.08)] hover:text-white hover:bg-[var(--color-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] transition-colors">
              <Kanban size={14} aria-hidden="true" />
              Abrir o Quadro
            </NavLink>
          </div>
        </div>

        <p role="status" className="sr-only">{lista.length} {lista.length === 1 ? 'boleto' : 'boletos'} em {recorte.rotulo}</p>

        <Card className="overflow-hidden">
          {lista.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
              <CheckCircle2 size={24} className="text-[var(--color-success)] mb-2" aria-hidden="true" />
              <p className="text-white font-medium">{pedidos.length === 0 ? 'Nenhum boleto cadastrado ainda.' : recorteAtual === 'todos' ? 'Nenhum boleto em aberto' : `Nada em "${recorte.rotulo}"`}</p>
              {pedidos.length > 0 && (
                <p className="text-[var(--color-text-secondary)] text-sm mt-1">
                  {recorteAtual === 'todos' ? 'Tudo está lançado no DDA.' : 'Escolha outro recorte acima ou veja todos em aberto.'}
                </p>
              )}
            </div>
          ) : (
            <ul className="divide-y divide-[rgba(255,255,255,0.06)]">
              {lista.map(p => <LinhaPendente key={p.id} pedido={p} onAbrir={abrirPedido} />)}
            </ul>
          )}
        </Card>
      </section>

      {/* Resumo: o que já foi feito, sem disputar atenção com o que falta */}
      <section aria-labelledby="titulo-resumo" className="space-y-3 animate-fade-in-up stagger-4">
        <h2 id="titulo-resumo" className="text-sm font-semibold text-[var(--color-text-secondary)]">Resumo do quadro</h2>
        <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Resumo rotulo="Lançados no DDA" valor={lancados} apoio="saem do quadro dois dias depois do último vencimento" />
          <Resumo rotulo="Cadastrados nos últimos 7 dias" valor={cadastradosSemana} />
          <Resumo rotulo="Boletos no quadro" valor={pedidos.length} apoio="sem contar os arquivados" />
        </dl>
      </section>
    </div>
  )
}

function GrupoRecortes({ titulo, ids, contagem, atual, onEscolher, colunas }) {
  return (
    <div role="group" aria-label={titulo} className="space-y-2">
      <p className="text-xs font-medium text-[var(--color-text-secondary)]">{titulo}</p>
      <div className={`grid ${colunas} gap-2`}>
        {ids.map(id => {
          const r = RECORTES.find(x => x.id === id)
          const { qtd, valor } = contagem[id] || { qtd: 0, valor: 0 }
          const ativo = atual === id
          // Cor só onde há urgência de verdade: vencido em vermelho, vence hoje em âmbar
          const urgente = qtd > 0 && (id === 'vencidos' ? 'text-[var(--color-danger)]' : id === 'hoje' ? 'text-[var(--color-warning)]' : '')
          const Icone = r.icone
          return (
            <button key={id} type="button" aria-pressed={ativo} onClick={() => onEscolher(id)}
              className={`min-h-11 p-3 rounded-xl border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] ${
                ativo
                  ? 'bg-[var(--color-card)] border-[var(--color-accent)]'
                  : 'bg-[var(--color-surface)] border-[rgba(255,255,255,0.08)] hover:border-[rgba(255,255,255,0.18)]'
              }`}>
              <span className="flex items-center justify-between gap-2 text-xs font-medium text-[var(--color-text-secondary)]">
                {r.rotulo}
                <Icone size={14} className={urgente || 'text-[var(--color-text-muted)]'} aria-hidden="true" />
              </span>
              <span className={`block mt-1 text-xl font-bold tracking-tight tabular-nums ${urgente || 'text-white'}`}>{qtd}<span className="sr-only">{qtd === 1 ? ' boleto' : ' boletos'}</span></span>
              <span className="block text-xs text-[var(--color-text-secondary)] tabular-nums">{qtd > 0 ? formatarValor(valor) : 'nada aqui'}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function LinhaPendente({ pedido, onAbrir }) {
  const venc = vencimentoDe(pedido)
  const dias = diasAte(venc)
  const etapa = STATUS_MAP[pedido.status]?.label || pedido.status

  let prazo
  let corPrazo = 'text-[var(--color-text-soft)]'
  if (dias === null) {
    const espera = diasDesde(pedido.criado_em)
    prazo = `Aguardando vencimento${espera >= 1 ? ` · há ${espera}d` : ''}`
    corPrazo = 'text-[var(--color-text-secondary)]'
  } else if (dias < 0) {
    prazo = `Venceu ${formatarDataVencimento(venc)} (há ${-dias}d)`
    corPrazo = 'text-[var(--color-danger)]'
  } else if (dias === 0) {
    prazo = 'Vence hoje'
    corPrazo = 'text-[var(--color-warning)]'
  } else {
    prazo = `Vence ${formatarDataVencimento(venc)} (em ${dias}d)`
    if (dias <= 3) corPrazo = 'text-[var(--color-warning)]'
  }

  return (
    <li>
      <button type="button" onClick={() => onAbrir(pedido)}
        className="w-full min-h-11 px-4 md:px-5 py-3 flex items-center gap-3 text-left hover:bg-[rgba(255,255,255,0.03)] focus-visible:outline-none focus-visible:bg-[rgba(255,255,255,0.05)] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-accent)] transition-colors group">
        <span className="flex-1 min-w-0">
          <span className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-sm font-semibold text-white">{rotuloPedido(pedido.pedido_tiny)}</span>
            {pedido.produtor && <span className="text-sm text-[var(--color-text-soft)] truncate">{pedido.produtor}</span>}
            {pedido.atencao === 1 && <span className="text-xs font-semibold text-[var(--color-danger)]">· atenção</span>}
          </span>
          <span className={`block text-xs mt-0.5 ${corPrazo}`}>{prazo}</span>
          <span className="block text-xs text-[var(--color-text-muted)] mt-0.5">{etapa}{pedido.numero_nf ? ` · NF ${pedido.numero_nf}` : ''}</span>
        </span>
        <span className="shrink-0 text-sm font-bold text-white tabular-nums">{formatarValor(pedido.valor || 0)}</span>
        <ChevronRight size={16} className="shrink-0 text-[var(--color-text-muted)] group-hover:text-white transition-colors" aria-hidden="true" />
      </button>
    </li>
  )
}

function Resumo({ rotulo, valor, apoio }) {
  return (
    <div className="px-4 py-3 rounded-xl bg-[var(--color-surface)] border border-[rgba(255,255,255,0.06)]">
      <dt className="text-xs font-medium text-[var(--color-text-secondary)]">{rotulo}</dt>
      <dd className="text-lg font-bold text-white tabular-nums">{valor}</dd>
      {apoio && <dd className="text-xs text-[var(--color-text-muted)]">{apoio}</dd>}
    </div>
  )
}
