import { useState, useEffect, useCallback, useRef } from 'react'
import { NavLink } from 'react-router'
import { listarPedidos, formatarValor, formatarDataVencimento, rotuloPedido, STATUS_MAP, COLUNAS_ORDER } from '../api/pedidos'
import { diasAte, vencimentoDe } from '../utils/prazo'
import { Card } from '../components/ui/Card'
import { AlertTriangle, CalendarClock, CalendarRange, Loader2, AlertCircle, RefreshCw, ChevronRight, CheckCircle2, Kanban, Inbox, Flag, Plus } from 'lucide-react'

const INTERVALO_RECARGA_MS = 60000
const TEMPO_LIMITE_MS = 15000
const DIAS_PROXIMOS = 7
const CHAVE_FILTRO = 'hoje.filtro'

// Prazos: cada cartão filtra os boletos em aberto pelo vencimento
const PRAZOS = {
  vencidos: { rotulo: 'Vencidos', icone: AlertTriangle, tecla: '1', filtro: (d) => d !== null && d < 0 },
  hoje: { rotulo: 'Vencem hoje', icone: CalendarClock, tecla: '2', filtro: (d) => d === 0 },
  semana: { rotulo: `Próximos ${DIAS_PROXIMOS} dias`, icone: CalendarRange, tecla: '3', filtro: (d) => d !== null && d >= 1 && d <= DIAS_PROXIMOS },
}
const PRAZO_IDS = Object.keys(PRAZOS)
// Etapas que ainda pedem trabalho (DDA Lançado sai do quadro)
const ETAPA_IDS = COLUNAS_ORDER.filter(e => e !== 'dda_lancado')

// Títulos usados quando a lista de um prazo está vazia
const TITULO_PRAZO_VAZIO = {
  vencidos: 'Nenhum boleto vencido',
  hoje: 'Nenhum boleto vence hoje',
  semana: `Nada vence nos próximos ${DIAS_PROXIMOS} dias`,
}
const TEXTO_PRAZO_EM = {
  vencidos: (e) => `Nenhum boleto vencido em "${e}"`,
  hoje: (e) => `Nenhum boleto vence hoje em "${e}"`,
  semana: (e) => `Nenhum boleto vence nos próximos ${DIAS_PROXIMOS} dias em "${e}"`,
}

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

// Um boleto passa no prazo escolhido (sem prazo, todos passam)
const casaPrazo = (p, prazo) => !prazo || PRAZOS[prazo].filtro(diasAte(vencimentoDe(p)))

// Prazo mais urgente que tenha algo em aberto; null se nada vence nos próximos dias
function prazoUrgente(lista) {
  const abertos = lista.filter(p => p.status !== 'dda_lancado')
  return PRAZO_IDS.find(id => abertos.some(p => casaPrazo(p, id))) || null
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

// Filtro guardado no navegador; valor inválido ou sem acesso ao armazenamento vira null (usa o padrão)
function lerFiltroGuardado() {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE_FILTRO))
    const prazoOk = v?.prazo === null || PRAZO_IDS.includes(v?.prazo)
    const etapaOk = v?.etapa === null || ETAPA_IDS.includes(v?.etapa)
    if (v && typeof v === 'object' && prazoOk && etapaOk) return { prazo: v.prazo, etapa: v.etapa }
  } catch {
    // sem acesso ao armazenamento: segue com o padrão
  }
  return null
}

function guardarFiltro(filtro) {
  try {
    localStorage.setItem(CHAVE_FILTRO, JSON.stringify(filtro))
  } catch {
    // sem acesso ao armazenamento: o filtro vale só nesta visita
  }
}

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`

// Data curta do próximo vencimento; o ano só aparece quando não é o atual
function dataCurta(venc) {
  const [a, m, d] = String(venc).slice(0, 10).split('-')
  const ano = Number(a) === new Date().getFullYear() ? '' : `/${a}`
  return `${d}/${m}${ano}`
}

// Veredito: a frase que diz o que vence, antes de qualquer lista
function montarVeredito({ pedidos, emAberto, contagemPrazo }) {
  if (pedidos.length === 0) {
    return { Icone: Inbox, cor: 'text-[var(--color-text-secondary)]', texto: 'Nenhum boleto cadastrado ainda.', apoio: 'Cadastre o primeiro pedido para acompanhar vencimento e DDA.' }
  }
  const valorEmAberto = emAberto.reduce((s, p) => s + (p.valor || 0), 0)
  const apoio = (
    <>
      Em aberto: <strong className="text-white font-semibold">{formatarValor(valorEmAberto)}</strong> em {plural(emAberto.length, 'boleto', 'boletos')}
      {emAberto.some(p => p.atencao === 1) && (
        <> · <Flag size={12} className="inline -mt-0.5 text-[var(--color-info)]" aria-hidden="true" /> {emAberto.filter(p => p.atencao === 1).length} com atenção</>
      )}
    </>
  )
  if (emAberto.length === 0) {
    const quantos = pedidos.length === 1 ? 'O único boleto está' : `Todos os ${pedidos.length} boletos estão`
    return { Icone: CheckCircle2, cor: 'text-[var(--color-success)]', texto: `Nada em aberto · ${quantos} com o DDA lançado.`, apoio: null }
  }
  const v = contagemPrazo.vencidos
  const h = contagemPrazo.hoje
  const valorDe = (c) => formatarValor(c.valor)
  if (v.qtd > 0 || h.qtd > 0) {
    const partes = []
    if (v.qtd > 0) partes.push(<strong key="v" className="text-white font-semibold">{plural(v.qtd, 'vencido', 'vencidos')} · {valorDe(v)}</strong>)
    if (h.qtd > 0) partes.push(<strong key="h" className="text-white font-semibold">{plural(h.qtd, 'vence hoje', 'vencem hoje')} · {valorDe(h)}</strong>)
    return {
      Icone: v.qtd > 0 ? AlertTriangle : CalendarClock,
      cor: v.qtd > 0 ? 'text-[var(--color-danger)]' : 'text-[var(--color-warning)]',
      texto: <>{partes.reduce((acc, parte, i) => (i === 0 ? [parte] : [...acc, ' e ', parte]), [])}</>,
      apoio,
    }
  }
  // Em dia: diz o próximo vencimento, ou quantos ainda não têm data
  const proximo = ordenar(emAberto).find(p => { const d = diasAte(vencimentoDe(p)); return d !== null && d >= 1 })
  const semData = emAberto.filter(p => diasAte(vencimentoDe(p)) === null).length
  let resto
  if (proximo) {
    const d = diasAte(vencimentoDe(proximo))
    resto = <>próximo: <strong className="text-white font-semibold">{rotuloPedido(proximo.pedido_tiny)}</strong> em {dataCurta(vencimentoDe(proximo))} ({d === 1 ? 'amanhã' : `em ${d} dias`})</>
  } else {
    resto = `${plural(semData, 'boleto', 'boletos')} ainda sem data de vencimento`
  }
  return {
    Icone: CheckCircle2,
    cor: 'text-[var(--color-success)]',
    texto: <>Nada vencido nem vencendo hoje · {resto}</>,
    apoio,
  }
}

export default function Cadastro() {
  const [pedidos, setPedidos] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState(false)
  const [atualizadoEm, setAtualizadoEm] = useState(null)
  const [atualizando, setAtualizando] = useState(false)
  // Filtro atual: prazo (um dos cartões) e etapa (um dos chips); padrão é o prazo mais urgente
  const [guardadoAoAbrir] = useState(() => lerFiltroGuardado())
  const [filtro, setFiltro] = useState(guardadoAoAbrir || { prazo: null, etapa: null })
  const padraoPendente = useRef(guardadoAoAbrir === null)
  const ultimaCarga = useRef(0)
  const tituloListaRef = useRef(null)
  const focarListaRef = useRef(false)
  const linhaAbertaRef = useRef(null)
  const chipRefs = useRef([])
  const alteradoRef = useRef(false)

  // Altera o filtro. Só a escolha do usuário é guardada, não o prazo padrão da primeira carga
  const mudar = useCallback((alteracao) => {
    alteradoRef.current = true
    setFiltro(f => ({ ...f, ...(typeof alteracao === 'function' ? alteracao(f) : alteracao) }))
  }, [])

  useEffect(() => {
    if (!alteradoRef.current) return
    alteradoRef.current = false
    guardarFiltro(filtro)
  }, [filtro])

  const carregar = useCallback(async () => {
    const minha = ++ultimaCarga.current
    try {
      const data = await comTempoLimite(listarPedidos(), TEMPO_LIMITE_MS)
      if (minha !== ultimaCarga.current) return
      setPedidos(data)
      // O prazo padrão é decidido uma vez, na primeira carga, se não houver filtro guardado
      if (padraoPendente.current) {
        padraoPendente.current = false
        const urgente = prazoUrgente(data)
        if (urgente) setFiltro(f => ({ ...f, prazo: urgente }))
      }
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

  // Atalhos 1, 2 e 3 escolhem o prazo (repetir não desmarca). Ignorados em campos, com modificador ou com diálogo aberto
  useEffect(() => {
    function aoTeclar(e) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
      const prazo = { '1': 'vencidos', '2': 'hoje', '3': 'semana' }[e.key]
      if (!prazo) return
      const alvo = e.target
      if (alvo instanceof HTMLElement && (['INPUT', 'TEXTAREA', 'SELECT'].includes(alvo.tagName) || alvo.isContentEditable)) return
      if (document.querySelector('[aria-modal="true"]')) return
      mudar({ prazo })
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [mudar])

  // Quando o botão que mudou o filtro some (Ver todos, Mostrar todas as etapas), o foco vai para o título da lista
  useEffect(() => {
    if (!focarListaRef.current) return
    focarListaRef.current = false
    tituloListaRef.current?.focus()
  }, [filtro.prazo, filtro.etapa])

  // Depois do Detalhe, se a linha que o abriu saiu da lista, o foco vai para o título.
  // Com o Detalhe ainda aberto, a recarga de 60 s não consome a referência.
  useEffect(() => {
    const linha = linhaAbertaRef.current
    if (!linha || document.querySelector('[aria-modal="true"]')) return
    linhaAbertaRef.current = null
    const foco = document.activeElement
    if (!linha.isConnected && (foco === document.body || foco === linha)) tituloListaRef.current?.focus()
  }, [pedidos])

  // Detalhe fechado sem marcar: a linha que o abriu não é mais referência de foco
  useEffect(() => {
    function aoFechar(e) {
      if (e.detail?.marcou || document.querySelector('[aria-modal="true"]')) return
      linhaAbertaRef.current = null
    }
    window.addEventListener('detalhe-fechado', aoFechar)
    return () => window.removeEventListener('detalhe-fechado', aoFechar)
  }, [])

  function atualizarAgora() {
    setAtualizando(true)
    carregar().finally(() => setAtualizando(false))
  }

  // O Detalhe (com Editar) é aberto pelo Layout, fora de qualquer bloco animado da página
  function abrirPedido(pedido, linha) {
    linhaAbertaRef.current = linha
    window.dispatchEvent(new CustomEvent('ver-detalhe-pedido', { detail: pedido }))
  }

  const emAberto = pedidos.filter(p => p.status !== 'dda_lancado')
  const lancados = pedidos.length - emAberto.length
  const cadastradosSemana = pedidos.filter(p => p.criado_em && String(p.criado_em).slice(0, 10) >= dataLocal(-6)).length

  // Cartões: contam os boletos em aberto em cada prazo, sem o filtro de etapa
  const contagemPrazo = Object.fromEntries(PRAZO_IDS.map(id => {
    const itens = emAberto.filter(p => casaPrazo(p, id))
    return [id, { qtd: itens.length, valor: itens.reduce((s, p) => s + (p.valor || 0), 0) }]
  }))

  // Chips de etapa: contam dentro do prazo escolhido
  const noPrazo = emAberto.filter(p => casaPrazo(p, filtro.prazo))
  const opcoesEtapa = [
    { id: null, rotulo: 'Todas', qtd: noPrazo.length },
    ...ETAPA_IDS.map(id => ({ id, rotulo: STATUS_MAP[id].label, qtd: noPrazo.filter(p => p.status === id).length })),
  ]

  const filtrados = noPrazo.filter(p => !filtro.etapa || p.status === filtro.etapa)
  // Boletos com atenção vão para o topo; dentro de cada grupo vale a ordem de trabalho
  const lista = [
    ...ordenar(filtrados.filter(p => p.atencao === 1)),
    ...ordenar(filtrados.filter(p => p.atencao !== 1)),
  ]

  // Quantos ficam se "Ver todos em aberto" tirar o prazo (a etapa continua valendo)
  const qtdVerTodos = emAberto.filter(p => !filtro.etapa || p.status === filtro.etapa).length
  const verTodosEmAberto = () => { focarListaRef.current = true; mudar({ prazo: null }) }
  const mostrarTodasEtapas = () => { focarListaRef.current = true; mudar({ etapa: null }) }

  const nomeEtapa = filtro.etapa ? STATUS_MAP[filtro.etapa].label : null
  const nomePrazo = filtro.prazo ? PRAZOS[filtro.prazo].rotulo : null
  const tituloLista = nomePrazo && nomeEtapa ? `${nomePrazo} · ${nomeEtapa}`
    : nomePrazo ? nomePrazo
    : nomeEtapa ? `Todos em aberto · ${nomeEtapa}`
    : 'Todos em aberto'

  const veredito = montarVeredito({ pedidos, emAberto, contagemPrazo })
  const pctLancado = pedidos.length ? Math.round((lancados / pedidos.length) * 100) : 0

  // Navegação por setas entre os chips de etapa (grupo de radio)
  function navegarEtapas(e) {
    const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!passo) return
    e.preventDefault()
    const atual = opcoesEtapa.findIndex(o => o.id === filtro.etapa)
    const proximo = (Math.max(atual, 0) + passo + opcoesEtapa.length) % opcoesEtapa.length
    mudar({ etapa: opcoesEtapa[proximo].id })
    chipRefs.current[proximo]?.focus()
  }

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

  const { Icone: IconeVeredito } = veredito
  const horaAtualizacao = atualizadoEm ? atualizadoEm.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : null

  return (
    <div className="space-y-4 md:space-y-8">
      {/* Cabeçalho: o título e a hora da última atualização */}
      <header className="flex items-center justify-between gap-3 animate-fade-in-up">
        <h1 className="text-2xl font-bold tracking-tight text-white">Hoje</h1>
        {horaAtualizacao && (
          <div className="flex items-center gap-1 text-xs text-[var(--color-text-secondary)]">
            Atualizado às {horaAtualizacao}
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
          <span>Não foi possível atualizar. Mostrando os dados de {horaAtualizacao || 'antes'}.</span>
          <button type="button" onClick={atualizarAgora} className="min-h-11 px-2 font-medium text-white underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] rounded">Tentar de novo</button>
        </div>
      )}

      {/* Veredito: o que vence, em duas linhas (não é região viva, para não repetir a cada recarga) */}
      <div className="space-y-1">
        <p className="flex items-start gap-2.5 text-lg md:text-xl font-semibold leading-snug text-[var(--color-text-soft)]">
          <IconeVeredito size={22} className={`shrink-0 mt-0.5 md:mt-1 ${veredito.cor}`} aria-hidden="true" />
          <span className="min-w-0">{veredito.texto}</span>
        </p>
        {veredito.apoio && <p className="pl-[34px] text-sm text-[var(--color-text-secondary)]">{veredito.apoio}</p>}
      </div>

      {/* Prazo: três cartões que filtram a lista pelo vencimento */}
      <section aria-labelledby="titulo-prazo" className="animate-fade-in-up stagger-2">
        <h2 id="titulo-prazo" className="sr-only">Prazo</h2>
        <div className="grid grid-cols-3 gap-2 md:gap-3">
          {PRAZO_IDS.map(id => (
            <CartaoPrazo key={id} id={id} dados={contagemPrazo[id]} ativo={filtro.prazo === id}
              onClick={() => mudar(f => ({ prazo: f.prazo === id ? null : id }))} />
          ))}
        </div>
      </section>

      {/* Lista do prazo e da etapa escolhidos, na ordem de trabalho */}
      <section aria-labelledby="titulo-lista" className="space-y-3 animate-fade-in-up stagger-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="titulo-lista" ref={tituloListaRef} tabIndex={-1}
            className="text-base font-semibold text-white tracking-tight outline-none focus:ring-2 focus:ring-[var(--color-accent-hover)] focus:ring-offset-2 focus:ring-offset-[var(--color-background)] rounded-md">
            {tituloLista} <span className="text-[var(--color-text-muted)] font-normal">({lista.length})</span>
          </h2>
          <div className="flex items-center gap-2">
            {/* Com a lista vazia, o estado vazio traz o próprio "Ver todos": não repetir o botão aqui */}
            {filtro.prazo && lista.length > 0 && (
              <button type="button" aria-label={`Ver todos em aberto (${qtdVerTodos})`}
                onClick={verTodosEmAberto}
                className="min-h-11 px-3 rounded-lg text-sm text-[var(--color-text-soft)] border border-[rgba(255,255,255,0.08)] hover:text-white hover:bg-[var(--color-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] transition-colors">
                <span className="sm:hidden" aria-hidden="true">Ver todos ({qtdVerTodos})</span>
                <span className="hidden sm:inline">Ver todos em aberto ({qtdVerTodos})</span>
              </button>
            )}
            <NavLink to="/quadro" aria-label="Abrir o Quadro"
              className="min-h-11 min-w-11 px-3 rounded-lg inline-flex items-center justify-center gap-1.5 text-sm text-[var(--color-text-soft)] border border-[rgba(255,255,255,0.08)] hover:text-white hover:bg-[var(--color-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] transition-colors">
              <Kanban size={14} aria-hidden="true" />
              <span className="hidden sm:inline">Abrir o Quadro</span>
            </NavLink>
          </div>
        </div>

        {/* Etapa: escolha única, com setas ←/→ (uma parada de Tab só) */}
        <div role="radiogroup" aria-label="Etapa" onKeyDown={navegarEtapas} className="flex flex-wrap items-center gap-2">
          <span aria-hidden="true" className="text-xs text-[var(--color-text-secondary)] mr-1">Etapa:</span>
          {opcoesEtapa.map((op, i) => {
            const ativo = filtro.etapa === op.id
            return (
              <button key={op.id ?? 'todas'} ref={el => { chipRefs.current[i] = el }} type="button" role="radio" aria-checked={ativo} tabIndex={ativo ? 0 : -1}
                onClick={() => mudar({ etapa: op.id })}
                className={`min-h-11 px-3 rounded-full text-sm border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] ${
                  ativo
                    ? 'bg-[var(--color-accent-glow)] border-[var(--color-accent-hover)] text-white forced-colors:outline forced-colors:outline-2 forced-colors:outline-offset-2'
                    : `border-[rgba(255,255,255,0.08)] hover:border-[rgba(255,255,255,0.18)] ${op.qtd === 0 ? 'text-[var(--color-text-muted)]' : 'text-[var(--color-text-soft)]'}`
                }`}>
                {op.rotulo} <span className="tabular-nums font-semibold">{op.qtd}</span>
              </button>
            )
          })}
        </div>

        <p role="status" className="sr-only">{plural(lista.length, 'boleto', 'boletos')} em {tituloLista}</p>

        <Card className="overflow-hidden">
          {lista.length === 0 ? (
            <Vazio pedidos={pedidos} emAberto={emAberto} filtro={filtro} qtdVerTodos={qtdVerTodos}
              verTodos={verTodosEmAberto} mostrarEtapas={mostrarTodasEtapas} />
          ) : (
            <ul className="divide-y divide-[rgba(255,255,255,0.06)]">
              {lista.map(p => <LinhaPendente key={p.id} pedido={p} onAbrir={abrirPedido} />)}
            </ul>
          )}
        </Card>
      </section>

      {/* Progresso: o que já foi lançado, sem disputar atenção com o que falta */}
      {pedidos.length > 0 && (
        <section aria-label="Progresso" className="space-y-2 animate-fade-in-up stagger-4">
          <p className="text-sm text-[var(--color-text-soft)]">
            <strong className="font-semibold text-white">Progresso:</strong> {lancados} de {pedidos.length} lançados no DDA · {cadastradosSemana} {cadastradosSemana === 1 ? 'cadastrado' : 'cadastrados'} nos últimos 7 dias
          </p>
          <div role="progressbar" aria-valuemin={0} aria-valuemax={pedidos.length} aria-valuenow={lancados} aria-label="Lançados no DDA"
            className="h-1 rounded-full bg-[var(--color-hover)] overflow-hidden">
            <div className="h-full rounded-full bg-[var(--color-success)]" style={{ width: `${pctLancado}%` }} />
          </div>
          <p className="text-xs text-[var(--color-text-muted)]">Os lançados saem do quadro dois dias depois do último vencimento. Arquivados não entram na conta.</p>
        </section>
      )}
    </div>
  )
}

// Cartão de prazo: um filtro que pode ser ligado e desligado; com zero, fica esmaecido mas clicável
function CartaoPrazo({ id, dados, ativo, onClick }) {
  const { rotulo, icone: Icone, tecla } = PRAZOS[id]
  const zero = dados.qtd === 0
  // Cor só onde há urgência: vencido em vermelho, vence hoje em âmbar
  const urgencia = zero ? '' : id === 'vencidos' ? 'text-[var(--color-danger)]' : id === 'hoje' ? 'text-[var(--color-warning)]' : ''
  return (
    <button type="button" aria-pressed={ativo} aria-keyshortcuts={tecla} onClick={onClick}
      className={`relative min-h-11 p-2.5 md:p-4 rounded-xl border-2 text-left transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-background)] ${
        ativo
          ? 'bg-[var(--color-card)] border-[var(--color-accent-hover)] forced-colors:outline forced-colors:outline-2 forced-colors:outline-offset-2'
          : zero
          ? 'bg-[var(--color-surface)] border-[rgba(255,255,255,0.06)] hover:border-[rgba(255,255,255,0.12)]'
          : 'bg-[var(--color-surface)] border-[rgba(255,255,255,0.08)] hover:border-[rgba(255,255,255,0.18)]'
      }`}>
      <span className={`flex items-center justify-between gap-2 text-xs font-medium ${zero ? 'text-[var(--color-text-muted)]' : 'text-[var(--color-text-secondary)]'}`}>
        {rotulo}
        <Icone size={14} className={urgencia || 'text-[var(--color-text-muted)]'} aria-hidden="true" />
      </span>
      <span className={`block mt-1 text-xl font-bold tracking-tight tabular-nums ${zero ? 'text-[var(--color-text-muted)]' : urgencia || 'text-white'}`}>
        {dados.qtd}<span className="sr-only">{dados.qtd === 1 ? ' boleto' : ' boletos'}</span>
      </span>
      {/* Valor só a partir de sm: no celular o veredito já traz o valor dos vencidos */}
      <span className="hidden sm:block min-h-4 mt-0.5 text-xs text-[var(--color-text-secondary)] tabular-nums">{zero ? '' : formatarValor(dados.valor)}</span>
      <kbd aria-hidden="true" className="hidden lg:inline absolute top-2.5 right-3 px-1.5 py-0.5 text-xs font-mono bg-[rgba(255,255,255,0.06)] border border-[rgba(255,255,255,0.1)] rounded text-[var(--color-text-secondary)]">{tecla}</kbd>
    </button>
  )
}

// Estado vazio da lista: o texto e o botão mudam conforme o motivo
function Vazio({ pedidos, emAberto, filtro, qtdVerTodos, verTodos, mostrarEtapas }) {
  const botaoNovo = (secundario) => (
    <button type="button" onClick={() => window.dispatchEvent(new CustomEvent('abrir-novo-pedido'))}
      className={`mt-4 min-h-11 px-4 rounded-xl inline-flex items-center gap-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] transition-colors ${
        secundario
          ? 'text-[var(--color-text-soft)] border border-[rgba(255,255,255,0.12)] hover:text-white hover:bg-[rgba(255,255,255,0.04)]'
          : 'text-white bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)]'
      }`}>
      <Plus size={16} aria-hidden="true" />
      Novo pedido
    </button>
  )

  if (pedidos.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
        <p className="text-[var(--color-text-soft)] text-sm">Cadastre o primeiro pedido para acompanhar vencimento e DDA.</p>
        {botaoNovo(false)}
      </div>
    )
  }

  if (emAberto.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
        <CheckCircle2 size={24} className="text-[var(--color-success)] mb-2" aria-hidden="true" />
        <p className="text-white font-medium">Nenhum boleto em aberto</p>
        <p className="text-[var(--color-text-secondary)] text-sm mt-1">Todos estão com o DDA lançado.</p>
        {botaoNovo(true)}
      </div>
    )
  }

  const etapaNome = filtro.etapa ? STATUS_MAP[filtro.etapa].label : null
  let titulo
  let texto = null
  let acao
  if (filtro.prazo && etapaNome) {
    titulo = TEXTO_PRAZO_EM[filtro.prazo](etapaNome)
    texto = 'Troque a etapa ou veja todos em aberto.'
    acao = { rotulo: `Ver todos em aberto (${qtdVerTodos})`, onClick: verTodos }
  } else if (filtro.prazo) {
    titulo = TITULO_PRAZO_VAZIO[filtro.prazo]
    texto = 'Os demais em aberto continuam na lista completa.'
    acao = { rotulo: `Ver todos em aberto (${qtdVerTodos})`, onClick: verTodos }
  } else {
    titulo = `Nenhum boleto em aberto em "${etapaNome}"`
    acao = { rotulo: 'Mostrar todas as etapas', onClick: mostrarEtapas }
  }
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      <p className="text-white font-medium">{titulo}</p>
      {texto && <p className="text-[var(--color-text-secondary)] text-sm mt-1">{texto}</p>}
      <button type="button" onClick={acao.onClick}
        className="mt-4 min-h-11 px-4 rounded-xl text-sm font-semibold text-[var(--color-text-soft)] border border-[rgba(255,255,255,0.12)] hover:text-white hover:bg-[rgba(255,255,255,0.04)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] transition-colors">
        {acao.rotulo}
      </button>
    </div>
  )
}

function LinhaPendente({ pedido, onAbrir }) {
  const venc = vencimentoDe(pedido)
  const dias = diasAte(venc)
  const etapa = STATUS_MAP[pedido.status]?.label || pedido.status
  const atencao = pedido.atencao === 1

  let prazo
  let corPrazo = 'text-[var(--color-text-soft)]'
  if (dias === null) {
    prazo = 'Aguardando o DDA para saber o vencimento'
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
      <button type="button" onClick={(e) => onAbrir(pedido, e.currentTarget)}
        className={`w-full min-h-11 px-4 md:px-5 py-3 flex items-center gap-3 text-left border-l-2 hover:bg-[rgba(255,255,255,0.03)] focus-visible:outline-none focus-visible:bg-[rgba(255,255,255,0.05)] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-accent)] transition-colors group ${
          atencao ? 'border-[var(--color-info)]' : 'border-transparent'
        }`}>
        <span className="flex-1 min-w-0">
          <span className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-sm font-semibold text-white">{rotuloPedido(pedido.pedido_tiny)}</span>
            {pedido.produtor && <span className="text-sm text-[var(--color-text-soft)] truncate">{pedido.produtor}</span>}
            {atencao && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-info)]">
                <Flag size={12} aria-hidden="true" />
                com atenção
              </span>
            )}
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
