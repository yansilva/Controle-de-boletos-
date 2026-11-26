import { useState, useEffect, useCallback, useRef } from 'react'
import { NavLink } from 'react-router'
import { listarPedidos, formatarValor, rotuloPedido, STATUS_MAP, COLUNAS_ORDER } from '../api/pedidos'
import { diasAte, vencimentoDe, textoPrazo, dataVencimento, dataPorExtenso } from '../utils/prazo'
import { Card } from '../components/ui/Card'
import { AlertTriangle, CalendarClock, CalendarRange, Hourglass, Loader2, AlertCircle, RefreshCw, ChevronRight, ChevronDown, CheckCircle2, Kanban, Inbox, Flag, Plus, History } from 'lucide-react'

const INTERVALO_RECARGA_MS = 60000
const TEMPO_LIMITE_MS = 15000
const DIAS_PROXIMOS = 7
const CHAVE_ETAPA = 'hoje.etapa'
const CHAVE_FILTRO_ANTIGO = 'hoje.filtro'

// Prazos: cada cartão filtra os boletos em aberto pelo vencimento
const PRAZOS = {
  vencidos: { rotulo: 'Vencidos', icone: AlertTriangle, tecla: '1', filtro: (d) => d !== null && d < 0 },
  hoje: { rotulo: 'Vencem hoje', icone: CalendarClock, tecla: '2', filtro: (d) => d === 0 },
  semana: { rotulo: `Próximos ${DIAS_PROXIMOS} dias`, icone: CalendarRange, tecla: '3', filtro: (d) => d !== null && d >= 1 && d <= DIAS_PROXIMOS },
  semData: { rotulo: 'Sem data', icone: Hourglass, tecla: '4', filtro: (d) => d === null },
}
const PRAZO_IDS = Object.keys(PRAZOS)
const TECLA_PRAZO = Object.fromEntries(PRAZO_IDS.map(id => [PRAZOS[id].tecla, id]))
// Etapas que ainda pedem trabalho (DDA Lançado sai do quadro)
const ETAPA_IDS = COLUNAS_ORDER.filter(e => e !== 'dda_lancado')

// Títulos usados quando a lista de um prazo está vazia
const TITULO_PRAZO_VAZIO = {
  vencidos: 'Nenhum boleto vencido',
  hoje: 'Nenhum boleto vence hoje',
  semana: `Nada vence nos próximos ${DIAS_PROXIMOS} dias`,
  semData: 'Nenhum boleto sem data de vencimento',
}
const TEXTO_PRAZO_EM = {
  vencidos: (e) => `Nenhum boleto vencido em "${e}"`,
  hoje: (e) => `Nenhum boleto vence hoje em "${e}"`,
  semana: (e) => `Nenhum boleto vence nos próximos ${DIAS_PROXIMOS} dias em "${e}"`,
  semData: (e) => `Nenhum boleto sem data em "${e}"`,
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

// Soma de quantidade e valor de uma lista de boletos
const somar = (lista) => ({ qtd: lista.length, valor: lista.reduce((s, p) => s + (p.valor || 0), 0) })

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

// Abertura: decide o prazo uma vez por montagem. O que vence até hoje nunca fica escondido.
// A etapa guardada só cede quando esconderia exatamente o que vence (e não é gravada de novo)
function decidirAbertura(abertos, etapa) {
  const urgente = ['vencidos', 'hoje'].find(id => abertos.some(p => casaPrazo(p, id)))
  if (urgente) {
    const algumNaEtapa = abertos.some(p => casaPrazo(p, urgente) && (!etapa || p.status === etapa))
    return { prazo: urgente, etapa: algumNaEtapa ? etapa : null }
  }
  const base = etapa ? abertos.filter(p => p.status === etapa) : abertos
  return { prazo: base.some(p => casaPrazo(p, 'semana')) ? 'semana' : null, etapa }
}

// Etapa guardada em hoje.etapa. O hoje.filtro antigo é migrado (só a etapa) e removido sempre.
// Sem armazenamento acessível, segue sem etapa
function lerEtapaGuardada() {
  try {
    let guardada = localStorage.getItem(CHAVE_ETAPA)
    if (guardada === null) {
      try {
        const antiga = JSON.parse(localStorage.getItem(CHAVE_FILTRO_ANTIGO))?.etapa
        if (ETAPA_IDS.includes(antiga)) guardada = antiga
      } catch {
        // valor antigo ilegível: ignora
      }
      if (guardada !== null) localStorage.setItem(CHAVE_ETAPA, guardada)
    }
    localStorage.removeItem(CHAVE_FILTRO_ANTIGO)
    if (guardada !== null && !ETAPA_IDS.includes(guardada)) {
      localStorage.removeItem(CHAVE_ETAPA)
      return null
    }
    return guardada
  } catch {
    return null
  }
}

// Só a escolha da etapa é gravada; "Todas" remove a chave
function guardarEtapa(etapa) {
  try {
    if (etapa === null) localStorage.removeItem(CHAVE_ETAPA)
    else localStorage.setItem(CHAVE_ETAPA, etapa)
  } catch {
    // sem armazenamento: a escolha vale só nesta visita
  }
}

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`

// Veredito: a frase que diz o que vence, antes de qualquer lista. Global: não depende dos filtros
function montarVeredito({ pedidos, emAberto, contagem, erro }) {
  const base = montarVereditoBase({ pedidos, emAberto, contagem })
  if (!erro) return base
  // Falha de atualização: o ícone vira neutro e a frase avisa que os dados podem estar desatualizados
  return {
    ...base,
    Icone: History,
    cor: 'text-[var(--color-text-secondary)]',
    texto: <>{base.texto}<span className="font-normal text-[var(--color-text-secondary)]"> · pode estar desatualizado</span></>,
  }
}

function montarVereditoBase({ pedidos, emAberto, contagem }) {
  if (pedidos.length === 0) {
    return { Icone: Inbox, cor: 'text-[var(--color-text-secondary)]', texto: 'Nenhum boleto cadastrado ainda.', apoio: 'Cadastre o primeiro pedido para acompanhar vencimento e DDA.' }
  }
  const valorEmAberto = emAberto.reduce((s, p) => s + (p.valor || 0), 0)
  const qtdAtencao = emAberto.filter(p => p.atencao === 1).length
  const apoio = (
    <>
      Em aberto: <strong className="text-white font-semibold">{formatarValor(valorEmAberto)}</strong> em {plural(emAberto.length, 'boleto', 'boletos')}
      {qtdAtencao > 0 && (
        <> · <Flag size={12} className="inline -mt-0.5 text-[var(--color-info)]" aria-hidden="true" /> {qtdAtencao} com atenção</>
      )}
    </>
  )
  if (emAberto.length === 0) {
    const quantos = pedidos.length === 1 ? 'O único boleto está' : `Todos os ${pedidos.length} boletos estão`
    return { Icone: CheckCircle2, cor: 'text-[var(--color-success)]', texto: `Nada em aberto · ${quantos} com o DDA lançado.`, apoio: null }
  }
  const v = contagem.vencidos
  const h = contagem.hoje
  if (v.qtd > 0 || h.qtd > 0) {
    const partes = []
    if (v.qtd > 0) partes.push(<strong key="v" className="text-white font-semibold">{plural(v.qtd, 'vencido', 'vencidos')} · {formatarValor(v.valor)}</strong>)
    if (h.qtd > 0) partes.push(<strong key="h" className="text-white font-semibold">{plural(h.qtd, 'vence hoje', 'vencem hoje')} · {formatarValor(h.valor)}</strong>)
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
    const frase = textoPrazo(d).texto
    resto = <>próximo: <strong className="text-white font-semibold">{rotuloPedido(proximo.pedido_tiny)}</strong> {frase.charAt(0).toLowerCase() + frase.slice(1)} ({dataVencimento(vencimentoDe(proximo))})</>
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
  // Etapa lida uma vez ao montar (já migrada); o prazo é decidido na primeira carga desta montagem
  const [etapaGuardada] = useState(() => lerEtapaGuardada())
  const [filtro, setFiltro] = useState({ prazo: null, etapa: etapaGuardada })
  // Cartões zerados recolhidos; expandir vale só nesta visita e não muda o filtro
  const [expandido, setExpandido] = useState(false)
  const [maisDireita, setMaisDireita] = useState(false)
  // Há algo em aberto (a linha de cartões e os chips só aparecem assim)
  const temAbertos = pedidos.some(p => p.status !== 'dda_lancado')
  const padraoPendente = useRef(true)
  const ultimaCarga = useRef(0)
  const tituloListaRef = useRef(null)
  const focarListaRef = useRef(false)
  const focarCartaoRef = useRef(false)
  const primeiroCartaoRef = useRef(null)
  const linhaAbertaRef = useRef(null)
  const chipRefs = useRef([])
  const chipAtivoRef = useRef(null)
  const chipsRef = useRef(null)

  // Altera o prazo ou a etapa na tela. Nada disso é gravado (só a escolha da etapa é, em guardarEtapa)
  const mudar = useCallback((alteracao) => {
    // Primeira escolha do usuário: a decisão de abertura não pode sobrescrevê-la
    padraoPendente.current = false
    setFiltro(f => ({ ...f, ...(typeof alteracao === 'function' ? alteracao(f) : alteracao) }))
  }, [])

  // Escolha de etapa feita pelo usuário: vai para a tela e para o navegador
  const escolherEtapa = useCallback((id) => {
    guardarEtapa(id)
    mudar({ etapa: id })
  }, [mudar])

  const carregar = useCallback(async () => {
    const minha = ++ultimaCarga.current
    try {
      const data = await comTempoLimite(listarPedidos(), TEMPO_LIMITE_MS)
      if (minha !== ultimaCarga.current) return
      setPedidos(data)
      if (padraoPendente.current) {
        padraoPendente.current = false
        const abertos = data.filter(p => p.status !== 'dda_lancado')
        setFiltro(f => ({ ...f, ...decidirAbertura(abertos, f.etapa) }))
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

  // Teclas 1 a 4 ligam ou desligam o prazo (como o clique); 0 volta para todos. Ignoradas em campos, com modificador ou com diálogo aberto
  useEffect(() => {
    function aoTeclar(e) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
      // Tecla segurada não repete a escolha
      if (e.repeat) return
      const alvo = e.target
      if (alvo instanceof HTMLElement && (['INPUT', 'TEXTAREA', 'SELECT'].includes(alvo.tagName) || alvo.isContentEditable)) return
      if (document.querySelector('[aria-modal="true"]')) return
      if (e.key === '0') { mudar({ prazo: null }); return }
      const id = TECLA_PRAZO[e.key]
      if (!id) return
      setExpandido(true)
      mudar(f => ({ prazo: f.prazo === id ? null : id }))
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

  // Ao expandir os cartões pelo botão recolhido, o foco vai para o primeiro cartão
  useEffect(() => {
    if (!expandido || !focarCartaoRef.current) return
    focarCartaoRef.current = false
    primeiroCartaoRef.current?.focus()
  }, [expandido])

  // O chip ativo entra na área visível. Só o grupo rola (não a página); roda também quando os chips aparecem
  useEffect(() => {
    const grupo = chipsRef.current
    const chip = chipAtivoRef.current
    if (!grupo || !chip || grupo.scrollWidth <= grupo.clientWidth) return
    grupo.scrollTo({ left: Math.max(0, chip.offsetLeft - 16) })
  }, [filtro.etapa, temAbertos])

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

  // Indicador da borda direita dos chips: some quando não há mais nada para rolar
  const medirChips = useCallback(() => {
    const el = chipsRef.current
    if (!el) return
    setMaisDireita(el.scrollWidth - el.clientWidth - el.scrollLeft > 2)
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

  // Reavalia quando o grupo muda de largura (ResizeObserver) e quando o conteúdo muda (filtros e contagens)
  useEffect(() => {
    medirChips()
    const el = chipsRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const observador = new ResizeObserver(medirChips)
    observador.observe(el)
    return () => observador.disconnect()
  }, [medirChips, temAbertos, pedidos, filtro.prazo, filtro.etapa])

  const emAberto = pedidos.filter(p => p.status !== 'dda_lancado')
  const lancados = pedidos.length - emAberto.length
  const cadastradosSemana = pedidos.filter(p => p.criado_em && String(p.criado_em).slice(0, 10) >= dataLocal(-6)).length

  // Veredito: contagem global (todos os boletos em aberto, sem filtro)
  const contagemGlobal = Object.fromEntries(PRAZO_IDS.map(id => [id, somar(emAberto.filter(p => casaPrazo(p, id)))]))

  // Cartões: contam dentro da etapa escolhida (com "Todas", todos em aberto)
  const baseEtapa = filtro.etapa ? emAberto.filter(p => p.status === filtro.etapa) : emAberto
  const contagemCartoes = Object.fromEntries(PRAZO_IDS.map(id => [id, somar(baseEtapa.filter(p => casaPrazo(p, id)))]))
  // Recolhe só pela contagem global: trocar de etapa não faz os cartões sumirem e voltarem
  const cartoesRecolhidos = temAbertos && !filtro.prazo && !expandido && PRAZO_IDS.every(id => contagemGlobal[id].qtd === 0)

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
  const qtdVerTodos = baseEtapa.length
  const verTodosEmAberto = () => { focarListaRef.current = true; mudar({ prazo: null }) }
  const mostrarTodasEtapas = () => { focarListaRef.current = true; escolherEtapa(null) }

  const nomeEtapa = filtro.etapa ? STATUS_MAP[filtro.etapa].label : null
  const nomePrazo = filtro.prazo ? PRAZOS[filtro.prazo].rotulo : null
  const tituloLista = nomePrazo && nomeEtapa ? `${nomePrazo} · ${nomeEtapa}`
    : nomePrazo ? nomePrazo
    : nomeEtapa ? `Todos em aberto · ${nomeEtapa}`
    : 'Todos em aberto'

  const veredito = montarVeredito({ pedidos, emAberto, contagem: contagemGlobal, erro })
  const pctLancado = pedidos.length ? Math.round((lancados / pedidos.length) * 100) : 0

  // Navegação por setas entre os chips de etapa (grupo de radio)
  function navegarEtapas(e) {
    const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!passo) return
    e.preventDefault()
    const atual = opcoesEtapa.findIndex(o => o.id === filtro.etapa)
    const proximo = (Math.max(atual, 0) + passo + opcoesEtapa.length) % opcoesEtapa.length
    escolherEtapa(opcoesEtapa[proximo].id)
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
    <div className="space-y-2.5 md:space-y-3.5 lg:space-y-8">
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
        <div role="status" className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-1 items-start sm:flex sm:items-center sm:gap-3 px-4 py-2 rounded-xl border border-[var(--color-danger)]/40 bg-[var(--color-card)] text-sm text-[var(--color-text-soft)]">
          <AlertCircle size={16} className="text-[var(--color-danger)] shrink-0 mt-1 sm:mt-0" aria-hidden="true" />
          <span>Não foi possível atualizar. Mostrando os dados de {horaAtualizacao || 'antes'}.</span>
          <button type="button" onClick={atualizarAgora} className="col-start-2 sm:col-auto justify-self-start sm:ml-auto min-h-11 px-0 sm:px-2 font-medium text-white underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] rounded">Tentar de novo</button>
        </div>
      )}

      {/* Veredito: o que vence, em duas linhas (não é região viva, para não repetir a cada recarga) */}
      <div className="space-y-0.5">
        <p className="flex items-start gap-2.5 text-lg md:text-xl font-semibold leading-tight text-[var(--color-text-soft)]">
          <IconeVeredito size={22} className={`shrink-0 mt-0.5 md:mt-1 ${veredito.cor}`} aria-hidden="true" />
          <span className="min-w-0">{veredito.texto}</span>
        </p>
        {veredito.apoio && <p className="md:pl-[34px] text-sm leading-tight text-[var(--color-text-secondary)]">{veredito.apoio}</p>}
      </div>

      {/* Prazo: quatro cartões que filtram a lista pelo vencimento; recolhidos quando tudo é zero */}
      {emAberto.length > 0 && (
        <section aria-labelledby="titulo-prazo" className="space-y-2 animate-fade-in-up stagger-2">
          <h2 id="titulo-prazo" className="sr-only">{filtro.etapa ? `Prazos em ${nomeEtapa}` : 'Prazo'}</h2>
          {cartoesRecolhidos ? (
            <button type="button" aria-expanded="false"
              onClick={() => { focarCartaoRef.current = true; setExpandido(true) }}
              className="w-full min-h-11 px-4 py-2 rounded-xl border border-[rgba(255,255,255,0.06)] bg-[var(--color-surface)] hover:border-[rgba(255,255,255,0.12)] flex items-start gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] transition-colors">
              <CheckCircle2 size={16} className="shrink-0 mt-0.5 text-[var(--color-text-muted)]" aria-hidden="true" />
              {/* Texto e "Mostrar prazos" fluem juntos: no celular, cabem em duas linhas */}
              <span className="min-w-0 text-sm text-[var(--color-text-secondary)]">
                Nada vencido, vencendo nos próximos 7 dias ou sem data.{' '}
                <span className="whitespace-nowrap font-medium text-[var(--color-text-soft)]">Mostrar prazos <ChevronDown size={14} className="inline -mt-0.5" aria-hidden="true" /></span>
              </span>
            </button>
          ) : (
            <>
              {/* Sem linha de legenda: a etapa já está no título da lista ("Próximos 7 dias · Falta o DDA") e no chip ativo.
                  O "Prazos em …" fica no nome da seção, para leitor de tela */}
              <div id="cartoes-prazo" className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
                {PRAZO_IDS.map((id, i) => (
                  <CartaoPrazo key={id} id={id} dados={contagemCartoes[id]} ativo={filtro.prazo === id}
                    refPrimeiro={i === 0 ? primeiroCartaoRef : undefined}
                    onClick={() => mudar(f => ({ prazo: f.prazo === id ? null : id }))} />
                ))}
              </div>
            </>
          )}
        </section>
      )}

      {/* Lista do prazo e da etapa escolhidos, na ordem de trabalho */}
      <section aria-labelledby="titulo-lista" className="space-y-1 md:space-y-3 animate-fade-in-up stagger-3">
        {/* Título e "Ver todos" na mesma linha: o título pode quebrar, o botão não vira linha extra */}
        <div className="flex items-center justify-between gap-2">
          <h2 id="titulo-lista" ref={tituloListaRef} tabIndex={-1}
            className="min-w-0 text-base leading-tight font-semibold text-white tracking-tight outline-none focus:ring-2 focus:ring-[var(--color-accent-hover)] focus:ring-offset-2 focus:ring-offset-[var(--color-background)] rounded-md">
            {tituloLista} <span className="text-[var(--color-text-muted)] font-normal">({lista.length})</span>
          </h2>
          {/* Com a lista vazia, o estado vazio traz o próprio "Ver todos": não repetir o botão aqui */}
          {filtro.prazo && lista.length > 0 && (
            <button type="button" aria-label={`Ver todos em aberto (${qtdVerTodos})`} aria-keyshortcuts="0"
              onClick={verTodosEmAberto}
              className="shrink-0 min-h-11 px-3 inline-flex items-center gap-2 rounded-lg text-sm text-[var(--color-text-soft)] border border-[rgba(255,255,255,0.08)] hover:text-white hover:bg-[var(--color-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] transition-colors">
              <span className="sm:hidden" aria-hidden="true">Ver todos ({qtdVerTodos})</span>
              <span className="hidden sm:inline">Ver todos em aberto ({qtdVerTodos})</span>
              <kbd aria-hidden="true" className="hidden lg:inline px-1.5 py-0.5 text-xs font-mono bg-[rgba(255,255,255,0.06)] border border-[rgba(255,255,255,0.1)] rounded text-[var(--color-text-secondary)]">0</kbd>
            </button>
          )}
        </div>

        {/* Etapa: escolha única, com setas ←/→ (uma parada de Tab só). No celular, rola na horizontal */}
        {emAberto.length > 0 && (
          <div
            ref={chipsRef}
            onScroll={medirChips}
            role="radiogroup"
            aria-label="Etapa"
            onKeyDown={navegarEtapas}
            className={`relative flex flex-nowrap sm:flex-wrap items-center gap-2 overflow-x-auto sm:overflow-visible -mx-4 px-4 sm:mx-0 sm:px-0 scroll-px-4 snap-x sm:snap-none [scrollbar-width:none] ${
              maisDireita ? '[mask-image:linear-gradient(to_right,#000_85%,transparent)] sm:[mask-image:none]' : ''
            }`}>
            <span aria-hidden="true" className="hidden sm:inline text-xs text-[var(--color-text-secondary)] mr-1">Etapa:</span>
            {opcoesEtapa.map((op, i) => {
              const ativo = filtro.etapa === op.id
              return (
                <button key={op.id ?? 'todas'} type="button" role="radio" aria-checked={ativo} tabIndex={ativo ? 0 : -1}
                  ref={el => { chipRefs.current[i] = el; if (ativo) chipAtivoRef.current = el }}
                  onClick={() => escolherEtapa(op.id)}
                  className={`shrink-0 snap-start whitespace-nowrap min-h-11 px-3 rounded-full text-sm border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] ${
                    ativo
                      ? 'bg-[var(--color-accent-glow)] border-[var(--color-accent-hover)] text-white forced-colors:outline forced-colors:outline-2 forced-colors:outline-offset-2'
                      : `border-[rgba(255,255,255,0.08)] hover:border-[rgba(255,255,255,0.18)] ${op.qtd === 0 ? 'text-[var(--color-text-muted)]' : 'text-[var(--color-text-soft)]'}`
                  }`}>
                  {op.rotulo} <span className="tabular-nums font-semibold">{op.qtd}</span>
                </button>
              )
            })}
          </div>
        )}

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

        {/* Abrir o Quadro: navegação secundária, com texto, abaixo da lista */}
        <NavLink to="/quadro"
          className="self-start min-h-11 px-3 rounded-lg inline-flex items-center gap-1.5 text-sm text-[var(--color-text-soft)] border border-[rgba(255,255,255,0.08)] hover:text-white hover:bg-[var(--color-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] transition-colors">
          <Kanban size={14} aria-hidden="true" />
          Abrir o Quadro
        </NavLink>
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

// Cartão de prazo: um filtro que liga e desliga. Abaixo de sm é uma linha compacta; a partir de sm, o cartão completo
function CartaoPrazo({ id, dados, ativo, onClick, refPrimeiro }) {
  const { rotulo, icone: Icone, tecla } = PRAZOS[id]
  // Rótulo curto só do celular: "Próximos 7 dias" vira "Em 7 dias" abaixo de sm
  const rotuloCurto = id === 'semana' ? 'Em 7 dias' : rotulo
  const zero = dados.qtd === 0
  // Cor só onde há urgência: vencido em vermelho, vence hoje em âmbar
  const urgencia = zero ? '' : id === 'vencidos' ? 'text-[var(--color-danger)]' : id === 'hoje' ? 'text-[var(--color-warning)]' : ''
  const valor = zero ? '' : formatarValor(dados.valor)
  // Nome completo, também no celular, onde o valor não aparece
  const nome = `${rotulo}, ${plural(dados.qtd, 'boleto', 'boletos')}${valor ? `, ${valor}` : ''}`
  return (
    <button ref={refPrimeiro} type="button" aria-pressed={ativo} aria-keyshortcuts={tecla} aria-label={nome} title={`Atalho: tecla ${tecla}`} onClick={onClick}
      className={`relative flex items-center justify-between sm:block min-h-11 px-2 min-[380px]:px-3 py-2 sm:p-3 rounded-xl border-2 text-left transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-background)] ${
        ativo
          ? 'bg-[var(--color-card)] border-[var(--color-accent-hover)] forced-colors:outline forced-colors:outline-2 forced-colors:outline-offset-2'
          : zero
          ? 'bg-[var(--color-surface)] border-[rgba(255,255,255,0.06)] hover:border-[rgba(255,255,255,0.12)]'
          : 'bg-[var(--color-surface)] border-[rgba(255,255,255,0.08)] hover:border-[rgba(255,255,255,0.18)]'
      }`}>
      {/* Abaixo de 380 px o rótulo vai a 12 px: "Próximos 7 dias" + ícone cabem no cartão de 140 px */}
      <span className={`flex min-w-0 items-center gap-1.5 min-[380px]:gap-2 sm:justify-between whitespace-nowrap text-xs min-[380px]:text-sm sm:text-xs font-medium ${zero ? 'text-[var(--color-text-muted)]' : 'text-[var(--color-text-secondary)]'}`}>
        {/* Em 320 px o rótulo trunca; o nome completo fica no aria-label do cartão */}
        {/* Abaixo de sm, um rótulo curto cabe no cartão (sem reticências); o aria-label leva o nome completo */}
        <span className="min-w-0 sm:order-first">
          <span className="sm:hidden">{rotuloCurto}</span>
          <span className="hidden sm:inline">{rotulo}</span>
        </span>
        <Icone size={14} className={`shrink-0 order-first sm:order-last ${urgencia || 'text-[var(--color-text-muted)]'}`} aria-hidden="true" />
      </span>
      <span className={`shrink-0 ml-2 sm:ml-0 text-lg sm:text-xl leading-tight sm:mt-1 font-bold tracking-tight tabular-nums ${zero ? 'text-[var(--color-text-muted)]' : urgencia || 'text-white'}`}>{dados.qtd}</span>
      {/* Valor a partir de sm; a dica de tecla fica na mesma linha, à direita, a partir de lg */}
      <span className="hidden sm:flex min-h-4 mt-0.5 items-center justify-between text-xs text-[var(--color-text-secondary)] tabular-nums">
        <span>{valor}</span>
        <kbd aria-hidden="true" className="hidden lg:inline px-1.5 py-0.5 text-xs font-mono bg-[rgba(255,255,255,0.06)] border border-[rgba(255,255,255,0.1)] rounded text-[var(--color-text-secondary)]">{tecla}</kbd>
      </span>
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
      <button type="button" onClick={acao.onClick} aria-keyshortcuts={acao.rotulo.startsWith('Ver todos') ? '0' : undefined}
        className="mt-4 min-h-11 px-4 rounded-xl text-sm font-semibold text-[var(--color-text-soft)] border border-[rgba(255,255,255,0.12)] hover:text-white hover:bg-[rgba(255,255,255,0.04)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] transition-colors">
        {acao.rotulo}
      </button>
    </div>
  )
}

// Linha da lista: prazo (com a data), identificação, etapa e valor. O nome acessível traz tudo, em ordem
function LinhaPendente({ pedido, onAbrir }) {
  const venc = vencimentoDe(pedido)
  const prazo = textoPrazo(diasAte(venc))
  const data = dataVencimento(venc)
  const etapa = STATUS_MAP[pedido.status]?.label || pedido.status
  const atencao = pedido.atencao === 1
  const nome = [
    prazo.texto,
    dataPorExtenso(venc),
    `pedido ${pedido.pedido_tiny}`,
    pedido.produtor?.trim(),
    formatarValor(pedido.valor || 0),
    etapa,
    pedido.numero_nf ? `NF ${pedido.numero_nf}` : null,
    atencao ? 'com atenção' : null,
  ].filter(Boolean).join(', ')

  return (
    <li>
      <button type="button" aria-label={nome} onClick={(e) => onAbrir(pedido, e.currentTarget)}
        className={`w-full min-h-11 px-4 md:px-5 py-3 flex items-center gap-3 text-left border-l-2 hover:bg-[rgba(255,255,255,0.03)] focus-visible:outline-none focus-visible:bg-[rgba(255,255,255,0.05)] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-accent)] transition-colors group ${
          atencao ? 'border-[var(--color-info)]' : 'border-transparent'
        }`}>
        <span className="flex-1 min-w-0">
          <span className={`block text-sm font-semibold ${prazo.cor}`}>
            {prazo.texto}
            {data && <span className="font-normal text-[var(--color-text-secondary)]"> ({data})</span>}
          </span>
          <span className="flex flex-wrap items-baseline gap-x-2 mt-0.5">
            <span className="text-sm font-semibold text-white">{rotuloPedido(pedido.pedido_tiny)}</span>
            {pedido.produtor && <span className="text-sm text-[var(--color-text-soft)] truncate">{pedido.produtor}</span>}
            {atencao && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-info)]">
                <Flag size={12} aria-hidden="true" />
                com atenção
              </span>
            )}
          </span>
          <span className="block text-xs text-[var(--color-text-muted)] mt-0.5">{etapa}{pedido.numero_nf ? ` · NF ${pedido.numero_nf}` : ''}</span>
        </span>
        <span className="shrink-0 text-sm font-bold text-white tabular-nums">{formatarValor(pedido.valor || 0)}</span>
        <ChevronRight size={16} className="shrink-0 text-[var(--color-text-muted)] group-hover:text-white transition-colors" aria-hidden="true" />
      </button>
    </li>
  )
}
