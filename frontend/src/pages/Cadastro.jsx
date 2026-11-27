import { useState, useEffect, useCallback, useRef } from 'react'
import { NavLink } from 'react-router'
import { listarPedidos, formatarValor, rotuloPedido, STATUS_MAP, COLUNAS_ORDER } from '../api/pedidos'
import { diasAte, vencimentoDe, textoPrazo, dataVencimento, dataPorExtenso, textoCadastrado } from '../utils/prazo'
import { Card } from '../components/ui/Card'
import { AlertTriangle, CalendarClock, CalendarRange, Hourglass, Loader2, AlertCircle, RefreshCw, ChevronRight, CheckCircle2, Kanban, Inbox, Flag, Plus, History, Info } from 'lucide-react'

const INTERVALO_RECARGA_MS = 60000
const TEMPO_LIMITE_MS = 15000
const DIAS_PROXIMOS = 7
const CHAVE_ETAPA = 'hoje.etapa'
const CHAVE_FILTRO_ANTIGO = 'hoje.filtro'

// Prazos: cada cartão filtra os boletos em aberto pelo vencimento
const PRAZOS = {
  // Um rótulo curto por prazo, igual em cartão, linha de zerados, título e nome acessível (DESIGN.md §8)
  vencidos: { rotulo: 'Vencidos', icone: AlertTriangle, tecla: '1', filtro: (d) => d !== null && d < 0 },
  hoje: { rotulo: 'Vencem hoje', icone: CalendarClock, tecla: '2', filtro: (d) => d === 0 },
  semana: { rotulo: 'Em 7 dias', icone: CalendarRange, tecla: '3', filtro: (d) => d !== null && d >= 1 && d <= DIAS_PROXIMOS },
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
  semData: 'Nenhum boleto sem data',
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
// A etapa guardada só cede quando esconderia exatamente o que vence (e não é gravada de novo).
// `etapaIgnorada` diz qual etapa guardada foi deixada de lado, para a tela avisar
function decidirAbertura(abertos, etapa) {
  const urgente = ['vencidos', 'hoje'].find(id => abertos.some(p => casaPrazo(p, id)))
  if (urgente) {
    const algumNaEtapa = abertos.some(p => casaPrazo(p, urgente) && (!etapa || p.status === etapa))
    return { prazo: urgente, etapa: algumNaEtapa ? etapa : null, etapaIgnorada: etapa && !algumNaEtapa ? etapa : null }
  }
  const base = etapa ? abertos.filter(p => p.status === etapa) : abertos
  return { prazo: base.some(p => casaPrazo(p, 'semana')) ? 'semana' : null, etapa, etapaIgnorada: null }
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
  // Falha de atualização: o ícone vira neutro; o aviso de desatualizado fica na faixa, não aqui
  return { ...base, Icone: History, cor: 'text-[var(--color-text-secondary)]' }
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
  // Em dia: diz o próximo vencimento, ou quantos ainda estão sem data
  const proximo = ordenar(emAberto).find(p => { const d = diasAte(vencimentoDe(p)); return d !== null && d >= 1 })
  const semData = contagem.semData.qtd
  let resto
  if (proximo) {
    const d = diasAte(vencimentoDe(proximo))
    const frase = textoPrazo(d).texto
    resto = <>próximo: <strong className="text-white font-semibold">{rotuloPedido(proximo.pedido_tiny)}</strong> {frase.charAt(0).toLowerCase() + frase.slice(1)} ({dataVencimento(vencimentoDe(proximo))})</>
  } else {
    resto = <>{semData} sem data</>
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
  // Prazo com boletos ou escolhido vira cartão; os zerados ficam na linha de zerados (sempre visível)
  // Etapa guardada que a abertura deixou de lado (só para a linha de aviso)
  const [etapaIgnorada, setEtapaIgnorada] = useState(null)
  const [maisDireita, setMaisDireita] = useState(false)
  // Há algo em aberto (a linha de cartões e os chips só aparecem assim)
  const emAberto = pedidos.filter(p => p.status !== 'dda_lancado')
  const padraoPendente = useRef(true)
  const focarPrazoRef = useRef(null)
  const ultimaCarga = useRef(0)
  const tituloListaRef = useRef(null)
  const focarListaRef = useRef(false)
  const linhaAbertaRef = useRef(null)
  const chipRefs = useRef([])
  const chipAtivoRef = useRef(null)
  const chipsRef = useRef(null)

  // Altera o prazo ou a etapa na tela. Qualquer mudança apaga a linha de etapa ignorada
  const mudar = useCallback((alteracao) => {
    padraoPendente.current = false
    setEtapaIgnorada(null)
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
        const decisao = decidirAbertura(abertos, etapaGuardada)
        setFiltro({ prazo: decisao.prazo, etapa: decisao.etapa })
        setEtapaIgnorada(decisao.etapaIgnorada)
      }
      setAtualizadoEm(new Date())
      setErro(false)
    } catch (err) {
      console.error('Erro ao carregar pedidos:', err)
      if (minha === ultimaCarga.current) setErro(true)
    } finally {
      if (minha === ultimaCarga.current) setCarregando(false)
    }
  }, [etapaGuardada])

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

  // Teclas 1 a 4 ligam ou desligam o prazo (como o clique); 0 volta para "Todos em aberto" (tira prazo e etapa).
  // Ignoradas em campos, com modificador, com tecla segurada ou com diálogo aberto
  useEffect(() => {
    function aoTeclar(e) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
      if (e.repeat) return
      const alvo = e.target
      if (alvo instanceof HTMLElement && (['INPUT', 'TEXTAREA', 'SELECT'].includes(alvo.tagName) || alvo.isContentEditable)) return
      if (document.querySelector('[aria-modal="true"]')) return
      if (e.key === '0') { escolherEtapa(null); mudar({ prazo: null }); return }
      const id = TECLA_PRAZO[e.key]
      if (!id) return
      mudar(f => ({ prazo: f.prazo === id ? null : id }))
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [mudar, escolherEtapa])

  // Quando o botão que mudou o filtro some (Ver todos, Mostrar todas as etapas), o foco vai para o título da lista
  useEffect(() => {
    if (!focarListaRef.current) return
    focarListaRef.current = false
    tituloListaRef.current?.focus()
  }, [filtro.prazo, filtro.etapa])

  // Prazo zerado escolhido pela linha vira cartão em outro elemento: o foco vai para esse cartão (senão cairia no body)
  useEffect(() => {
    const id = focarPrazoRef.current
    if (!id) return
    focarPrazoRef.current = null
    document.querySelector(`[data-prazo="${id}"]`)?.focus()
  }, [filtro.prazo])

  // O chip ativo entra na área visível. Só o grupo rola (não a página); roda também quando os chips aparecem
  useEffect(() => {
    const grupo = chipsRef.current
    const chip = chipAtivoRef.current
    if (!grupo || !chip || grupo.scrollWidth <= grupo.clientWidth) return
    grupo.scrollTo({ left: Math.max(0, chip.offsetLeft - 16) })
  }, [filtro.etapa, emAberto.length])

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

  // Reavalia quando o grupo muda de largura (ResizeObserver) e quando o conteúdo muda
  useEffect(() => {
    medirChips()
    const el = chipsRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const observador = new ResizeObserver(medirChips)
    observador.observe(el)
    return () => observador.disconnect()
  }, [medirChips, emAberto.length, pedidos, filtro.prazo, filtro.etapa])

  function atualizarAgora() {
    setAtualizando(true)
    carregar().finally(() => setAtualizando(false))
  }

  // O Detalhe (com a decisão) é aberto pelo Layout, fora de qualquer bloco da página
  function abrirPedido(pedido, linha) {
    linhaAbertaRef.current = linha
    window.dispatchEvent(new CustomEvent('ver-detalhe-pedido', { detail: pedido }))
  }

  const lancados = pedidos.length - emAberto.length
  const cadastradosSemana = pedidos.filter(p => p.criado_em && String(p.criado_em).slice(0, 10) >= dataLocal(-6)).length

  // Veredito: contagem global (todos os boletos em aberto, sem filtro)
  const contagemGlobal = Object.fromEntries(PRAZO_IDS.map(id => [id, somar(emAberto.filter(p => casaPrazo(p, id)))]))

  // Cartões e linha de zerados: contam dentro da etapa escolhida (com "Todas", todos em aberto)
  const baseEtapa = filtro.etapa ? emAberto.filter(p => p.status === filtro.etapa) : emAberto
  const contagemCartoes = Object.fromEntries(PRAZO_IDS.map(id => [id, somar(baseEtapa.filter(p => casaPrazo(p, id)))]))
  // Um prazo vira cartão se tem boletos ou se é o escolhido; os outros ficam na linha de zerados
  const cartoesIds = PRAZO_IDS.filter(id => contagemCartoes[id].qtd > 0 || filtro.prazo === id)
  const zerosIds = PRAZO_IDS.filter(id => !cartoesIds.includes(id))
  // Tudo zero e nada escolhido: nenhum cartão; a linha mostra os quatro
  const todosZerados = cartoesIds.length === 0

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

  // "Todos em aberto" de fato: tira o prazo e a etapa (o botão some quando a lista já mostra tudo)
  const verTodosEmAberto = () => { focarListaRef.current = true; escolherEtapa(null); mudar({ prazo: null }) }
  // Prazo zerado escolhido pela linha: o cartão novo recebe o foco (ver o efeito que lê focarPrazoRef)
  const escolherPrazoZerado = (id) => { focarPrazoRef.current = id; mudar(f => ({ prazo: f.prazo === id ? null : id })) }
  const mostrarTodasEtapas = () => { focarListaRef.current = true; escolherEtapa(null) }
  const mostrarVerTodos = (filtro.prazo || filtro.etapa) && lista.length > 0 && emAberto.length > lista.length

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
        <Loader2 size={28} className="animate-spin text-[var(--color-text-secondary)]" aria-hidden="true" />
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
        <button type="button" onClick={atualizarAgora} className="mt-2 min-h-11 px-4 rounded-lg text-sm font-semibold text-white bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-background)]">
          Tentar de novo
        </button>
      </div>
    )
  }

  const { Icone: IconeVeredito } = veredito
  const horaAtualizacao = atualizadoEm ? atualizadoEm.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : null

  return (
    <div className="mx-auto max-w-[54rem] space-y-3 md:space-y-6 lg:space-y-8">
      {/* Cabeçalho: o título e a hora. Com erro, a hora vira "Última atualização" */}
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-white">Hoje</h1>
        {horaAtualizacao && (
          <div className="flex items-center gap-1 text-xs text-[var(--color-text-secondary)]">
            {erro ? `Última atualização às ${horaAtualizacao}` : `Atualizado às ${horaAtualizacao}`}
            <button type="button" onClick={atualizarAgora} aria-label="Atualizar agora" title="Atualizar agora"
              className="min-h-11 min-w-11 rounded-md flex items-center justify-center text-[var(--color-text-secondary)] hover:text-white hover:bg-[var(--color-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] transition-colors">
              <RefreshCw size={14} className={atualizando ? 'animate-spin' : ''} aria-hidden="true" />
            </button>
          </div>
        )}
      </header>

      {erro && (
        <div role="status" className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-1 items-start sm:flex sm:items-center sm:gap-3 px-4 py-2 rounded-xl border border-[var(--color-danger)]/40 bg-[var(--color-card)] text-sm text-[var(--color-text-soft)]">
          <AlertCircle size={16} className="text-[var(--color-danger)] shrink-0 mt-1 sm:mt-0" aria-hidden="true" />
          <span>Não foi possível atualizar. Os números podem estar desatualizados.</span>
          <button type="button" onClick={atualizarAgora} className="col-start-2 sm:col-auto justify-self-start sm:ml-auto min-h-11 px-0 sm:px-2 font-medium text-white underline underline-offset-[3px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] rounded">Tentar de novo</button>
        </div>
      )}

      {/* Veredito: o que vence. Não é região viva, para não repetir a cada recarga */}
      <div className="space-y-1">
        <p className="flex items-start gap-2.5 text-lg md:text-xl font-semibold leading-snug text-[var(--color-text-soft)]">
          <IconeVeredito size={22} className={`shrink-0 mt-[3px] md:mt-1 ${veredito.cor}`} aria-hidden="true" />
          <span className="min-w-0">{veredito.texto}</span>
        </p>
        {veredito.apoio && <p className="md:pl-[34px] text-sm leading-normal text-[var(--color-text-secondary)]">{veredito.apoio}</p>}
      </div>

      {/* Prazo: os prazos com boletos viram cartão; os zerados vão para a linha de zerados */}
      {emAberto.length > 0 && (
        <section aria-labelledby="titulo-prazo" className="space-y-2">
          <h2 id="titulo-prazo" className="sr-only">{filtro.etapa ? `Prazos em ${nomeEtapa}` : 'Prazo'}</h2>
          {/* Celular: o escopo da etapa vem antes da grade ("Em Falta o DDA:"), em 12 px */}
          {filtro.etapa && <p className="sm:hidden text-xs leading-4 font-medium text-[var(--color-text-secondary)]">Em {nomeEtapa}:</p>}
          {/* Celular: cartões e zerados numa grade 2 × 2 (teto de 96 px). Tudo zero: uma linha só */}
          {!todosZerados && (
            <div id="cartoes-prazo" className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 sm:gap-3">
              {cartoesIds.map(id => (
                <CartaoPrazo key={id} id={id} dados={contagemCartoes[id]} ativo={filtro.prazo === id}
                  onClick={() => mudar(f => ({ prazo: f.prazo === id ? null : id }))} />
              ))}
              {zerosIds.map(id => (
                <ZeroPrazo key={id} id={id} variante="grade" onClick={() => escolherPrazoZerado(id)} />
              ))}
            </div>
          )}
          {todosZerados && (
            <div className="flex flex-wrap items-center gap-x-1 sm:hidden">
              {zerosIds.map(id => (
                <ZeroPrazo key={id} id={id} variante="grade" onClick={() => escolherPrazoZerado(id)} />
              ))}
            </div>
          )}
          {/* Linha de zerados (a partir de sm): "Em Falta o DDA:" quando há etapa, e os zerados como texto */}
          {zerosIds.length > 0 && (
            <div className="hidden sm:flex flex-wrap items-center gap-x-1 text-sm text-[var(--color-text-muted)]">
              {filtro.etapa && <span className="mr-1 text-xs font-medium text-[var(--color-text-secondary)]">Em {nomeEtapa}:</span>}
              {zerosIds.map((id, i) => (
                <span key={id} className="inline-flex items-center">
                  {i > 0 && <span aria-hidden="true" className="px-0.5">·</span>}
                  <ZeroPrazo id={id} variante="linha" onClick={() => escolherPrazoZerado(id)} />
                </span>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Lista do prazo e da etapa escolhidos, na ordem de trabalho */}
      <section aria-labelledby="titulo-lista" className="space-y-2 md:space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="titulo-lista" ref={tituloListaRef} tabIndex={-1}
            className="min-w-0 text-base leading-tight font-semibold text-white tracking-tight outline-none focus:ring-2 focus:ring-[var(--color-focus)] focus:ring-offset-2 focus:ring-offset-[var(--color-background)] rounded-md">
            {tituloLista} <span className="text-[var(--color-text-muted)] font-normal">({lista.length})</span>
          </h2>
          {mostrarVerTodos && (
            <button type="button" aria-label={`Ver todos em aberto (${emAberto.length})`} aria-keyshortcuts="0"
              onClick={verTodosEmAberto}
              className="shrink-0 min-h-11 px-3 inline-flex items-center gap-2 rounded-lg text-sm text-[var(--color-text-soft)] border border-[rgba(255,255,255,0.12)] hover:text-white hover:bg-[rgba(255,255,255,0.04)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] transition-colors">
              <span className="sm:hidden" aria-hidden="true">Ver todos ({emAberto.length})</span>
              <span className="hidden sm:inline">Ver todos em aberto ({emAberto.length})</span>
              <kbd aria-hidden="true" className="hidden lg:inline px-1.5 py-0.5 text-xs font-mono bg-[rgba(255,255,255,0.06)] border border-[rgba(255,255,255,0.1)] rounded text-[var(--color-text-secondary)]">0</kbd>
            </button>
          )}
        </div>

        {/* Etapa: escolha única, com setas ←/→ (uma parada de Tab só). No celular, rola na horizontal e o "Etapa:" é o primeiro item */}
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
            <span aria-hidden="true" className="shrink-0 text-xs font-medium text-[var(--color-text-secondary)] pr-1">Etapa:</span>
            {opcoesEtapa.map((op, i) => {
              const ativo = filtro.etapa === op.id
              return (
                <button key={op.id ?? 'todas'} type="button" role="radio" aria-checked={ativo} tabIndex={ativo ? 0 : -1}
                  ref={el => { chipRefs.current[i] = el; if (ativo) chipAtivoRef.current = el }}
                  onClick={() => escolherEtapa(op.id)}
                  className={`shrink-0 snap-start whitespace-nowrap min-h-11 px-3 rounded-full text-sm border-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] ${
                    ativo
                      ? 'bg-[var(--color-selected)] border-[var(--color-text-soft)] text-white forced-colors:outline forced-colors:outline-2 forced-colors:outline-offset-2'
                      : `border-[rgba(255,255,255,0.08)] hover:border-[var(--color-border-strong)] ${op.qtd === 0 ? 'text-[var(--color-text-muted)]' : 'text-[var(--color-text-soft)]'}`
                  }`}>
                  {op.rotulo} <span className="tabular-nums font-semibold">{op.qtd}</span>
                </button>
              )
            })}
          </div>
        )}

        {/* Linha de etapa ignorada: a abertura não usou a etapa guardada, e a tela diz por quê */}
        {etapaIgnorada && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--color-text-secondary)]">
            <Info size={14} className="shrink-0" aria-hidden="true" />
            <span>
              Mostrando todas as etapas: {filtro.prazo === 'hoje' ? 'nenhum boleto que vence hoje' : 'nenhum vencido'} está em {STATUS_MAP[etapaIgnorada].label}.
            </span>
            <button type="button" onClick={() => escolherEtapa(etapaIgnorada)}
              className="min-h-11 px-1 font-medium text-[var(--color-text-soft)] underline underline-offset-[3px] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] rounded">
              Ver só {STATUS_MAP[etapaIgnorada].label}
            </button>
          </div>
        )}

        <p role="status" className="sr-only">{plural(lista.length, 'boleto', 'boletos')} em {tituloLista}</p>

        <Card className="overflow-hidden">
          {lista.length === 0 ? (
            <Vazio pedidos={pedidos} emAberto={emAberto} filtro={filtro} qtdVerTodos={emAberto.length}
              verTodos={verTodosEmAberto} mostrarEtapas={mostrarTodasEtapas} />
          ) : (
            <ul className="divide-y divide-[rgba(255,255,255,0.06)]">
              {lista.map(p => <LinhaPendente key={p.id} pedido={p} onAbrir={abrirPedido} />)}
            </ul>
          )}
        </Card>

        {/* Abrir o Quadro: navegação secundária, com texto, abaixo da lista */}
        <NavLink to="/quadro"
          className="self-start min-h-11 px-3 rounded-lg inline-flex items-center gap-1.5 text-sm text-[var(--color-text-soft)] border border-[rgba(255,255,255,0.12)] hover:text-white hover:bg-[rgba(255,255,255,0.04)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] transition-colors">
          <Kanban size={14} aria-hidden="true" />
          Abrir o Quadro
        </NavLink>
      </section>

      {/* Progresso: o que já foi lançado, sem disputar atenção com o que falta */}
      {pedidos.length > 0 && (
        <section aria-label="Progresso" className="space-y-2">
          <p className="text-sm text-[var(--color-text-soft)]">
            <strong className="font-semibold text-white">Progresso: {lancados} de {pedidos.length} boletos do Quadro lançados no DDA</strong> · {cadastradosSemana} {cadastradosSemana === 1 ? 'cadastrado' : 'cadastrados'} nos últimos 7 dias
          </p>
          <div role="progressbar" aria-valuemin={0} aria-valuemax={pedidos.length} aria-valuenow={lancados} aria-label="Lançados no DDA"
            className="h-1 rounded-full bg-[var(--color-hover)] overflow-hidden">
            <div className="h-full rounded-full bg-[var(--color-success)]" style={{ width: `${pctLancado}%` }} />
          </div>
          <p className="text-xs text-[var(--color-text-secondary)]">Os lançados ficam no Quadro até 2 dias depois do último vencimento e depois vão para Arquivados.</p>
        </section>
      )}
    </div>
  )
}

// Cartão de prazo com boletos (ou o escolhido). Abaixo de sm é uma linha compacta; a partir de sm, o cartão completo
function CartaoPrazo({ id, dados, ativo, onClick }) {
  const { rotulo, icone: Icone, tecla } = PRAZOS[id]
  const zero = dados.qtd === 0
  // Cor só onde há urgência: vencido em vermelho, vence hoje em âmbar
  const urgencia = zero ? '' : id === 'vencidos' ? 'text-[var(--color-danger)]' : id === 'hoje' ? 'text-[var(--color-warning)]' : ''
  const valor = zero ? '' : formatarValor(dados.valor)
  // Nome completo, também no celular, onde o valor não aparece
  const nome = `${rotulo}, ${plural(dados.qtd, 'boleto', 'boletos')}${valor ? `, ${valor}` : ''}`
  return (
    <button type="button" data-prazo={id} aria-pressed={ativo} aria-keyshortcuts={tecla} aria-label={nome} title={`Atalho: tecla ${tecla}`} onClick={onClick}
      className={`relative flex items-center justify-between sm:block sm:min-w-[9.5rem] min-h-11 px-2 min-[380px]:px-3 py-2 sm:px-3 sm:py-2 rounded-xl border-2 text-left transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-background)] ${
        ativo
          ? 'bg-[var(--color-selected)] border-[var(--color-text-soft)] forced-colors:outline forced-colors:outline-2 forced-colors:outline-offset-2'
          : 'bg-[var(--color-surface)] border-[rgba(255,255,255,0.08)] hover:border-[var(--color-border-strong)]'
      }`}>
      {/* Um só rótulo em todos os tamanhos (o mesmo do zerado e do nome acessível) */}
      <span className={`flex min-w-0 items-center gap-1.5 min-[380px]:gap-2 sm:justify-between whitespace-nowrap text-xs min-[380px]:text-sm sm:text-xs font-medium ${zero ? 'text-[var(--color-text-muted)]' : 'text-[var(--color-text-secondary)]'}`}>
        <span className="min-w-0 sm:order-first">{rotulo}</span>
        <Icone size={14} className={`shrink-0 order-first sm:order-last ${urgencia || 'text-[var(--color-text-muted)]'}`} aria-hidden="true" />
      </span>
      <span className={`shrink-0 ml-2 sm:ml-0 text-lg sm:text-xl leading-tight font-bold tracking-tight tabular-nums ${zero ? 'text-[var(--color-text-muted)]' : urgencia || 'text-white'}`}>{dados.qtd}</span>
      {/* Valor a partir de sm; a dica de tecla fica na mesma linha, à direita, a partir de lg */}
      <span className="hidden sm:flex min-h-4 items-center justify-between text-xs text-[var(--color-text-secondary)] tabular-nums">
        <span>{valor}</span>
        <kbd aria-hidden="true" className="hidden lg:inline px-1.5 py-0.5 text-xs font-mono bg-[rgba(255,255,255,0.06)] border border-[rgba(255,255,255,0.1)] rounded text-[var(--color-text-secondary)]">{tecla}</kbd>
      </span>
    </button>
  )
}

// Prazo sem boletos (zerado): texto, sem borda nem fundo. "grade" é o item do celular (44 px); "linha" é o item do desktop
function ZeroPrazo({ id, variante, onClick }) {
  const { rotulo, tecla } = PRAZOS[id]
  const conteudo = (
    <>
      <span>{rotulo}</span>
      <span className="tabular-nums font-semibold">0</span>
      {variante === 'linha' && <kbd aria-hidden="true" className="hidden lg:inline px-1.5 py-0.5 text-xs font-mono bg-[rgba(255,255,255,0.06)] border border-[rgba(255,255,255,0.1)] rounded text-[var(--color-text-secondary)]">{tecla}</kbd>}
    </>
  )
  const base = 'min-h-11 px-2 rounded-lg text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text-soft)] hover:bg-[rgba(255,255,255,0.04)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] transition-colors'
  if (variante === 'grade') {
    return (
      <button type="button" aria-pressed={false} aria-keyshortcuts={tecla} aria-label={`${rotulo}, 0 boletos`} onClick={onClick}
        className={`sm:hidden flex items-center justify-between px-2 min-[380px]:px-3 ${base}`}>
        {conteudo}
      </button>
    )
  }
  return (
    <button type="button" aria-pressed={false} aria-keyshortcuts={tecla} aria-label={`${rotulo}, 0 boletos`} onClick={onClick}
      className={`inline-flex items-center gap-1 ${base}`}>
      {conteudo}
    </button>
  )
}

// Estado vazio da lista: o texto e o botão mudam conforme o motivo
function Vazio({ pedidos, emAberto, filtro, qtdVerTodos, verTodos, mostrarEtapas }) {
  const botaoNovo = (secundario) => (
    <button type="button" onClick={() => window.dispatchEvent(new CustomEvent('abrir-novo-pedido'))}
      className={`mt-4 min-h-11 px-4 rounded-xl inline-flex items-center gap-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] transition-colors ${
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
        className="mt-4 min-h-11 px-4 rounded-xl text-sm font-semibold text-[var(--color-text-soft)] border border-[rgba(255,255,255,0.12)] hover:text-white hover:bg-[rgba(255,255,255,0.04)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] transition-colors">
        {acao.rotulo}
      </button>
    </div>
  )
}

// Linha da lista: prazo primeiro; "Sem data" com "cadastrado há N dias"; atenção como ícone e texto, sem borda lateral
function LinhaPendente({ pedido, onAbrir }) {
  const venc = vencimentoDe(pedido)
  const dias = diasAte(venc)
  const prazo = textoPrazo(dias)
  const semData = dias === null
  const data = dataVencimento(venc)
  const etapa = STATUS_MAP[pedido.status]?.label || pedido.status
  const atencao = pedido.atencao === 1
  const produtor = pedido.produtor?.trim()
  const nome = [
    semData ? `Sem data, ${textoCadastrado(pedido.criado_em)}` : `${prazo.texto}, ${dataPorExtenso(venc)}`,
    `pedido ${pedido.pedido_tiny}`,
    produtor,
    formatarValor(pedido.valor || 0),
    etapa,
    pedido.numero_nf ? `NF ${pedido.numero_nf}` : null,
    atencao ? 'com atenção' : null,
  ].filter(Boolean).join(', ')

  return (
    <li>
      <button type="button" aria-label={nome} onClick={(e) => onAbrir(pedido, e.currentTarget)}
        className="w-full min-h-11 px-4 md:px-5 py-3 flex items-center gap-3 text-left hover:bg-[rgba(255,255,255,0.03)] focus-visible:outline-none focus-visible:bg-[rgba(255,255,255,0.05)] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-focus)] transition-colors group">
        <span className="flex-1 min-w-0">
          {semData ? (
            <span className="block text-sm font-normal text-[var(--color-text-secondary)]">
              Sem data <span className="text-[var(--color-text-muted)]">· {textoCadastrado(pedido.criado_em)}</span>
            </span>
          ) : (
            <span className={`block text-sm font-semibold ${prazo.cor}`}>
              {prazo.texto}
              {data && <span className="font-normal text-[var(--color-text-secondary)]"> ({data})</span>}
            </span>
          )}
          <span className="flex flex-wrap items-baseline gap-x-2 mt-0.5">
            <span className="text-sm font-semibold text-white">{rotuloPedido(pedido.pedido_tiny)}</span>
            {produtor && <span className="text-sm text-[var(--color-text-soft)] truncate">{produtor}</span>}
            {atencao && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-info)]">
                <Flag size={12} aria-hidden="true" />
                com atenção
              </span>
            )}
          </span>
          <span className="block text-xs text-[var(--color-text-muted)] mt-0.5">{etapa}{pedido.numero_nf ? <> · NF <span className="font-mono">{pedido.numero_nf}</span></> : ''}</span>
        </span>
        <span className="shrink-0 text-sm font-bold text-white tabular-nums">{formatarValor(pedido.valor || 0)}</span>
        <ChevronRight size={16} className="shrink-0 text-[var(--color-text-muted)] group-hover:text-white transition-colors" aria-hidden="true" />
      </button>
    </li>
  )
}
