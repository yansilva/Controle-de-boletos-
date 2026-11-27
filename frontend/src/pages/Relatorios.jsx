import { Component, Fragment, useCallback, useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { AlertCircle, Check } from 'lucide-react'
import Colunas from '../components/graficos/Colunas'
import LinhasDeBarra from '../components/graficos/LinhasDeBarra'
import { STATUS_MAP, buscarPedido } from '../api/pedidos'
import { reais, reaisCurto, boletos, pedidos, inteiro, diaMes, mesCurto, mesLongo, intervaloDias } from '../utils/formato'

// Página Relatórios (spec 2026-11-27 e DESIGN.md §8). Dados vindos de GET /api/relatorios (só leitura).

const PERIODOS = [
  { chave: '3m', rotulo: '3 meses' },
  { chave: '6m', rotulo: '6 meses' },
  { chave: '12m', rotulo: '12 meses' },
]
const CHAVE_PERIODO = 'relatorios.periodo'
const CINCO_MINUTOS = 5 * 60 * 1000

// Cores de série: só tokens de texto e de marca de gráfico (DESIGN.md §8)
const CLASSE_BASE = 'fill-[var(--color-chart-base)] forced-colors:fill-[CanvasText]'
const CLASSE_LANCADO = 'fill-[var(--color-success)] forced-colors:fill-[Highlight]'
const CLASSE_UNICA = 'fill-[var(--color-chart)] forced-colors:fill-[CanvasText]'

function periodoSalvo() {
  try {
    const v = localStorage.getItem(CHAVE_PERIODO)
    return PERIODOS.some(p => p.chave === v) ? v : '3m'
  } catch {
    return '3m'
  }
}

function salvarPeriodo(v) {
  try { localStorage.setItem(CHAVE_PERIODO, v) } catch { /* preferência só; sem armazenamento, segue sem guardar */ }
}

const CHAVE_VALOR_POR = 'relatorios.valorPor'

function valorPorSalvo() {
  try {
    const v = localStorage.getItem(CHAVE_VALOR_POR)
    return v === 'vencimento' ? 'vencimento' : 'cadastro'
  } catch {
    return 'cadastro'
  }
}

function salvarValorPor(v) {
  try { localStorage.setItem(CHAVE_VALOR_POR, v) } catch { /* só preferência */ }
}

function useMedia(consulta) {
  const [ok, setOk] = useState(() => typeof window !== 'undefined' && window.matchMedia(consulta).matches)
  useEffect(() => {
    const mq = window.matchMedia(consulta)
    const atualizar = () => setOk(mq.matches)
    atualizar()
    mq.addEventListener('change', atualizar)
    return () => mq.removeEventListener('change', atualizar)
  }, [consulta])
  return ok
}

async function buscarRelatorios(periodo) {
  const res = await fetch(`/api/relatorios?periodo=${periodo}`)
  if (!res.ok) throw new Error('Erro ao carregar relatórios')
  return res.json()
}

const soma = (lista, campo) => lista.reduce((t, x) => t + (Number(x[campo]) || 0), 0)
const dia = (n) => `${n} ${n === 1 ? 'dia' : 'dias'}`

// ---------- Página ----------

// Um erro de desenho num gráfico não pode apagar a tela inteira (a spec de acessibilidade pede isso)
class ErroDeTela extends Component {
  constructor(props) {
    super(props)
    this.state = { falhou: false, tentativa: 0 }
  }

  static getDerivedStateFromError() {
    return { falhou: true }
  }

  componentDidCatch(erro) {
    console.error('Erro ao mostrar os relatórios:', erro)
  }

  render() {
    if (this.state.falhou) {
      return (
        <div role="alert" className="mx-auto max-w-[54rem] flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-danger)]/40 bg-[var(--color-card)] px-4 py-3 text-sm text-[var(--color-text-soft)]">
          <span className="inline-flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0 text-[var(--color-danger)]" aria-hidden="true" />
            Não foi possível mostrar os relatórios.
          </span>
          <button type="button" onClick={() => this.setState(s => ({ falhou: false, tentativa: s.tentativa + 1 }))}
            className="min-h-11 px-4 rounded-lg text-sm font-semibold text-[var(--color-text-soft)] border border-[rgba(255,255,255,0.12)] hover:text-white hover:bg-[rgba(255,255,255,0.04)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)]">
            Tentar de novo
          </button>
        </div>
      )
    }
    return <Fragment key={this.state.tentativa}>{this.props.children}</Fragment>
  }
}

export default function Relatorios() {
  return (
    <ErroDeTela>
      <PaginaRelatorios />
    </ErroDeTela>
  )
}

function PaginaRelatorios() {
  const [periodo, setPeriodo] = useState(periodoSalvo)
  const [dados, setDados] = useState(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState(false)
  const [aviso, setAviso] = useState('Carregando relatórios…')
  const periodoRef = useRef(periodo)
  const ultimaBuscaRef = useRef(0)
  const idBuscaRef = useRef(0)
  const temDadosRef = useRef(false)
  const periodoDadosRef = useRef(null) // período dos dados que estão na tela
  const pularBuscaRef = useRef(false)
  const [falhou, setFalhou] = useState(null) // { chave, rotulo } do período que não carregou
  const erroRef = useRef(false)
  const tituloRef = useRef(null)
  const focoParadoRef = useRef(null)
  const titulo = 'Relatórios · Controle DDA'

  const carregar = useCallback(async (p) => {
    const id = ++idBuscaRef.current
    const rotulo = PERIODOS.find(x => x.chave === p)?.rotulo ?? p
    setCarregando(true)
    setAviso(temDadosRef.current ? `Atualizando para ${rotulo}…` : 'Carregando relatórios…')
    try {
      const d = await buscarRelatorios(p)
      if (id !== idBuscaRef.current) return
      const veioDeErro = erroRef.current
      temDadosRef.current = true
      periodoDadosRef.current = p
      setFalhou(null)
      erroRef.current = false
      setDados(d)
      setErro(false)
      ultimaBuscaRef.current = Date.now()
      setAviso(`Relatórios de ${rotulo} carregados`)
      // O botão "Tentar de novo" some quando a recarga dá certo: o foco vai para o título
      if (veioDeErro && document.activeElement?.closest('[role="alert"]')) tituloRef.current?.focus()
    } catch {
      if (id !== idBuscaRef.current) return
      erroRef.current = true
      setErro(true)
      // O chip volta ao período dos dados que continuam na tela, e a faixa diz qual período falhou
      const pd = periodoDadosRef.current
      if (pd && pd !== p) {
        setFalhou({ chave: p, rotulo: rotulo })
        pularBuscaRef.current = true
        salvarPeriodo(pd)
        setPeriodo(pd)
      }
      setAviso('') // no erro, só a faixa (role="alert") fala
    } finally {
      if (id === idBuscaRef.current) setCarregando(false)
    }
  }, [])

  useEffect(() => { periodoRef.current = periodo }, [periodo])
  useEffect(() => {
    if (pularBuscaRef.current) { pularBuscaRef.current = false; return }
    carregar(periodo)
  }, [periodo, carregar])

  // Atualiza ao voltar para a aba (se a última busca tiver mais de 5 min) e após mudar um pedido
  useEffect(() => {
    const aoVoltar = () => {
      if (document.visibilityState === 'visible' && Date.now() - ultimaBuscaRef.current > CINCO_MINUTOS) {
        carregar(periodoRef.current)
      }
    }
    const aoMudar = () => carregar(periodoRef.current)
    document.addEventListener('visibilitychange', aoVoltar)
    window.addEventListener('pedido-criado', aoMudar)
    window.addEventListener('detalhe-fechado', aoMudar)
    return () => {
      document.removeEventListener('visibilitychange', aoVoltar)
      window.removeEventListener('pedido-criado', aoMudar)
      window.removeEventListener('detalhe-fechado', aoMudar)
    }
  }, [carregar])

  // Depois de abrir um parado no Detalhe e a recarga: volta o foco para o botão de origem ou, se ele sumiu
  // (o pedido deixou de estar parado), para o título "Parados em…"
  useEffect(() => {
    const id = focoParadoRef.current
    if (id == null || !dados || document.querySelector('[aria-modal="true"]')) return
    focoParadoRef.current = null
    const botao = document.querySelector(`[data-parado="${id}"]`)
    ;(botao || document.getElementById('titulo-parados'))?.focus()
  }, [dados])

  useEffect(() => {
    const anterior = document.title
    document.title = titulo
    return () => { document.title = anterior }
  }, [])

  const escolher = (p) => {
    if (p === periodo) return
    salvarPeriodo(p)
    setPeriodo(p)
  }

  // Abre o Detalhe com o pedido completo (o Detalhe precisa do pedido inteiro)
  const abrirPedido = async (id) => {
    try {
      const pedido = await buscarPedido(id)
      focoParadoRef.current = id
      window.dispatchEvent(new CustomEvent('ver-detalhe-pedido', { detail: pedido }))
    } catch {
      window.dispatchEvent(new CustomEvent('mostrar-aviso', { detail: { mensagem: 'Não foi possível abrir o pedido.', tipo: 'erro' } }))
    }
  }

  const ocupado = carregando && !!dados
  const anoAtual = dados ? Number(dados.hoje.slice(0, 4)) : undefined
  const horario = dados ? dados.gerado_em.slice(11, 16) : null

  return (
    <div className="mx-auto max-w-[54rem] space-y-3 md:space-y-6 lg:space-y-8">
      <div role="status" aria-live="polite" className="sr-only">{aviso}</div>

      <header className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
        <h1 ref={tituloRef} tabIndex={-1} className="text-2xl md:text-[1.5rem] font-semibold leading-tight tracking-tight text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] rounded-md">Relatórios</h1>
        {horario && <p className="text-xs text-[var(--color-text-muted)] tabular-nums">Atualizado às {horario}</p>}
      </header>

      <Periodo valor={periodo} aoEscolher={escolher} />

      {erro && (
        <FaixaErro comDados={!!dados} falhou={falhou} rotuloDados={PERIODOS.find(x => x.chave === periodo)?.rotulo}
          aoTentar={() => (falhou ? escolher(falhou.chave) : carregar(periodoRef.current))} />
      )}

      {!dados && carregando && <EsqueletoCartoes />}

      {dados && (
        <div className="space-y-3 md:space-y-6">
          <CartaoVencimentos v={dados.vencimentos} />
          <CartaoFluxo f={dados.fluxo} anoAtual={anoAtual} ocupado={ocupado} />
          <CartaoTempo t={dados.tempo_lancamento} ocupado={ocupado} aoAbrirParado={abrirPedido} />
          <CartaoValor v={dados.valor_mensal} vv={dados.valor_mensal_vencimento} p={dados.produtores} hoje={dados.hoje} anoAtual={anoAtual} ocupado={ocupado} />
        </div>
      )}
    </div>
  )
}

// ---------- Peças comuns ----------

function Periodo({ valor, aoEscolher }) {
  const refs = useRef([])
  const idRotulo = useId()
  const aoTeclar = (e, i) => {
    let j = null
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % PERIODOS.length
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i - 1 + PERIODOS.length) % PERIODOS.length
    if (j === null) return
    e.preventDefault()
    aoEscolher(PERIODOS[j].chave)
    refs.current[j]?.focus()
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span id={idRotulo} className="text-xs font-medium text-[var(--color-text-secondary)]">Período</span>
      <div role="radiogroup" aria-labelledby={idRotulo} className="flex flex-wrap gap-2">
        {PERIODOS.map((p, i) => {
          const ativo = p.chave === valor
          return (
            <button key={p.chave} ref={el => { refs.current[i] = el }} type="button" role="radio"
              aria-checked={ativo} tabIndex={ativo ? 0 : -1}
              onClick={() => aoEscolher(p.chave)} onKeyDown={(e) => aoTeclar(e, i)}
              className={`min-h-11 px-3.5 rounded-lg text-sm font-medium border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] ${
                ativo
                  ? 'bg-[var(--color-selected)] border-[var(--color-text-soft)] text-white forced-colors:outline forced-colors:outline-2'
                  : 'border-[rgba(255,255,255,0.12)] text-[var(--color-text-soft)] hover:text-white hover:bg-[rgba(255,255,255,0.04)]'
              }`}>
              {p.rotulo}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function Cartao({ id, titulo, children, ocupado = false, minAltura }) {
  return (
    <section aria-labelledby={id} aria-busy={ocupado || undefined}
      className={`rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-4 md:p-6 ${ocupado ? 'opacity-60' : ''}`}
      style={minAltura ? { minHeight: minAltura } : undefined}>
      <h2 id={id} className="text-base font-semibold text-white">{titulo}</h2>
      <div className="mt-3 space-y-4">{children}</div>
    </section>
  )
}

function Frase({ children }) {
  return <p className="text-sm leading-normal text-[var(--color-text-soft)]">{children}</p>
}

function Nota({ children }) {
  return <p className="text-xs leading-normal text-[var(--color-text-muted)]">{children}</p>
}

function BotaoTabela({ aberta, aoAlternar, controla }) {
  return (
    <button type="button" aria-expanded={aberta} aria-controls={aberta ? controla : undefined} onClick={aoAlternar}
      className="self-start min-h-11 px-3 rounded-lg inline-flex items-center text-sm text-[var(--color-text-soft)] border border-[rgba(255,255,255,0.12)] hover:text-white hover:bg-[rgba(255,255,255,0.04)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] transition-colors">
      {aberta ? 'Esconder tabela' : 'Mostrar tabela'}
    </button>
  )
}

function TabelaSimples({ id, caption, cabecalhos, linhas, total, apos }) {
  return (
    <div id={id} className="overflow-x-auto">
      <table className="w-full text-left text-sm border-collapse">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="text-xs font-medium text-[var(--color-text-secondary)]">
            {cabecalhos.map((c, i) => (
              <th key={c} scope="col" className={`py-2 font-medium ${i ? 'text-right pl-3' : 'pr-3'}`}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map(l => (
            <tr key={l.chave} className="border-t border-[rgba(255,255,255,0.06)]">
              {l.celulas.map((c, i) => i === 0
                ? <th key={i} scope="row" className="py-2 pr-3 font-normal text-[var(--color-text-soft)]">{c}</th>
                : <td key={i} className="py-2 pl-3 text-right text-white tabular-nums">{c}</td>)}
            </tr>
          ))}
          {total && (
            <tr className="border-t border-[var(--color-border-strong)] font-semibold">
              {total.map((c, i) => i === 0
                ? <th key={i} scope="row" className="py-2 pr-3 font-semibold text-white">{c}</th>
                : <td key={i} className="py-2 pl-3 text-right text-white tabular-nums">{c}</td>)}
            </tr>
          )}
          {(apos || []).map(l => (
            <tr key={l.chave} className="border-t border-[rgba(255,255,255,0.06)]">
              {l.celulas.map((c, i) => i === 0
                ? <th key={i} scope="row" className="py-2 pr-3 font-normal text-[var(--color-text-soft)]">{c}</th>
                : <td key={i} className="py-2 pl-3 text-right text-white tabular-nums">{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function FaixaErro({ comDados, falhou, rotuloDados, aoTentar }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-danger)]/40 bg-[var(--color-card)] px-4 py-3 text-sm text-[var(--color-text-soft)]">
      <span className="inline-flex items-center gap-2">
        <AlertCircle size={16} className="shrink-0 text-[var(--color-danger)]" aria-hidden="true" />
        {comDados
          ? (falhou
            ? `Não foi possível carregar ${falhou.rotulo}. Os números na tela são de ${rotuloDados}.`
            : 'Não foi possível atualizar. Os números podem estar desatualizados.')
          : 'Não foi possível carregar os relatórios.'}
      </span>
      <button type="button" onClick={aoTentar}
        className="min-h-11 px-4 rounded-lg text-sm font-semibold text-[var(--color-text-soft)] border border-[rgba(255,255,255,0.12)] hover:text-white hover:bg-[rgba(255,255,255,0.04)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)]">
        Tentar de novo
      </button>
    </div>
  )
}

// Altura reservada para cada cartão enquanto os dados não chegam (sem pulo de layout)
function EsqueletoCartoes() {
  return (
    <div className="space-y-3 md:space-y-6" aria-hidden="true">
      {[400, 300, 420, 300].map((h, i) => (
        <div key={i} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]" style={{ height: h }} />
      ))}
    </div>
  )
}

// ---------- (A) Vencimentos à frente ----------

function CartaoVencimentos({ v }) {
  const semanas = v.semanas
  const totalQtd = soma(semanas, 'quantidade')
  const duas = semanas.slice(0, 2)
  const valorDuas = soma(duas, 'valor')
  const qtdDuas = soma(duas, 'quantidade')
  const fimOitava = semanas[semanas.length - 1]?.fim
  const rotuloSemana = (s, i) => (i === 0 ? 'Esta semana' : i === 1 ? 'Semana que vem' : intervaloDias(s.inicio, s.fim))

  const linhas = semanas.map((s, i) => ({
    chave: s.inicio,
    rotulo: rotuloSemana(s, i),
    valor: s.quantidade ? reais(s.valor) : <><span aria-hidden="true">—</span><span className="sr-only">nenhum</span></>,
    complemento: boletos(s.quantidade),
    proporcao: s.valor,
  }))

  const sem = v.sem_data
  const depois = v.depois
  const extras = [
    sem.quantidade ? `${boletos(sem.quantidade)} sem data (${reais(sem.valor)})` : null,
    depois.quantidade ? `${inteiro(depois.quantidade)} depois disso (${reais(depois.valor)})` : null,
  ].filter(Boolean)
  const nota = [
    `Boletos em aberto no Quadro, de hoje até ${diaMes(fimOitava)}.`,
    extras.length ? `Mais ${extras.join(' e ')}.` : null,
    'Parcelas com o valor dividido em partes iguais.',
  ].filter(Boolean).join(' ')

  return (
    <Cartao id="cartao-vencimentos" titulo="A · Vencimentos à frente">
      <Frase>
        {qtdDuas
          ? <>Nas próximas 2 semanas vencem <strong className="font-semibold text-white">{reais(valorDuas)}</strong> em {boletos(qtdDuas)}.</>
          : 'Nada vence nas próximas 2 semanas.'}
      </Frase>
      {totalQtd > 0 ? (
        <LinhasDeBarra
          caption={`Vencimentos por semana, de hoje até ${diaMes(fimOitava)}`}
          colunas={['Semana', 'Valor', 'Boletos']}
          linhas={linhas}
          escalaMax={Math.max(...semanas.map(s => s.valor), 0)}
        />
      ) : (
        <Frase>Nenhum boleto vence nas próximas 8 semanas.</Frase>
      )}
      <Nota>{nota}</Nota>
    </Cartao>
  )
}

// ---------- (B) Cadastros e lançamentos ----------

function CartaoFluxo({ f, anoAtual, ocupado }) {
  const [tabelaAberta, setTabelaAberta] = useState(false)
  const idTabela = 'tabela-fluxo'
  const mes = f.agrupamento === 'mes'
  const grupos = f.grupos
  const ultimo = grupos.length - 1
  const rotuloX = (g) => (mes ? mesCurto(g.inicio.slice(0, 7), anoAtual) : diaMes(g.inicio))
  const titulo = mes ? 'mês' : 'semana'
  const nomeGrupo = (g) => (mes ? `${mesLongo(g.inicio.slice(0, 7))}` : `Semana de ${intervaloDias(g.inicio, g.fim)}`)
  const vazio = f.total_cadastrados === 0 && f.total_lancados === 0
  const sobra = f.total_cadastrados - f.total_lancados
  const altura = useMedia('(min-width: 768px)') ? 200 : 160

  const categorias = grupos.map((g) => ({
    rotuloX: rotuloX(g),
    descricao: `${nomeGrupo(g)}: ${inteiro(g.cadastrados)} cadastrados, ${inteiro(g.lancados)} lançados`,
    dica: [nomeGrupo(g), `Cadastrados ${inteiro(g.cadastrados)}`, `Lançados ${inteiro(g.lancados)}`],
  }))

  return (
    <Cartao id="cartao-fluxo" titulo="B · Cadastros e lançamentos" ocupado={ocupado}>
      {!vazio && (
        <Frase>
          No período, {f.total_cadastrados === 1 ? 'entrou 1 pedido' : `entraram ${inteiro(f.total_cadastrados)} pedidos`} e{' '}
          <strong className="font-semibold text-white">{inteiro(f.total_lancados)}</strong>{' '}
          {f.total_lancados === 1 ? 'foi lançado' : 'foram lançados'} no DDA.
          {sobra > 0 && <> Ficaram {inteiro(sobra)} sem lançar.</>}
        </Frase>
      )}
      {vazio ? (
        <Frase>Nenhum pedido cadastrado ou lançado nesse período.</Frase>
      ) : (
        <>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--color-text-soft)]" aria-label="Legenda">
            <li className="inline-flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[var(--color-chart-base)]" aria-hidden="true" />
              Cadastrados <span className="tabular-nums text-white">{inteiro(f.total_cadastrados)}</span>
            </li>
            <li className="inline-flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[var(--color-success)]" aria-hidden="true" />
              Lançados <span className="tabular-nums text-white">{inteiro(f.total_lancados)}</span>
            </li>
          </ul>
          <Colunas
            categorias={categorias}
            series={[
              { nome: 'Cadastrados', classe: CLASSE_BASE, valores: grupos.map(g => g.cadastrados) },
              { nome: 'Lançados', classe: CLASSE_LANCADO, valores: grupos.map(g => g.lancados) },
            ]}
            altura={altura}
            margemEsq={28}
            formatarEixo={(v) => inteiro(v)}
            rotuloDireto={(i, k) => (i === ultimo ? inteiro(k === 0 ? grupos[i].cadastrados : grupos[i].lancados) : null)}
            nomeAcessivel={`Cadastros e lançamentos por ${titulo}. Use as setas para ler cada ${titulo}.`}
          />
          <BotaoTabela aberta={tabelaAberta} aoAlternar={() => setTabelaAberta(a => !a)} controla={idTabela} />
          {tabelaAberta && (
            <TabelaSimples id={idTabela}
              caption={`Cadastros e lançamentos por ${titulo}`}
              cabecalhos={['Período', 'Cadastrados', 'Lançados']}
              linhas={grupos.map(g => ({ chave: g.inicio, celulas: [mes ? mesLongo(g.inicio.slice(0, 7)) : intervaloDias(g.inicio, g.fim), inteiro(g.cadastrados), inteiro(g.lancados)] }))}
              total={['Total', inteiro(f.total_cadastrados), inteiro(f.total_lancados)]}
            />
          )}
        </>
      )}
      <Nota>Lançado = a última vez que o pedido entrou em DDA Lançado. Inclui os arquivados.</Nota>
    </Cartao>
  )
}

// ---------- (C) Tempo até o lançamento ----------

function CartaoTempo({ t, ocupado, aoAbrirParado }) {
  const total = t.total
  const faixas = t.faixas
  const maxFaixa = Math.max(0, ...faixas.map(f => f.quantidade))

  let frase = null
  if (total > 0 && total < 5) {
    frase = <>{total === 1 ? '1 boleto lançado' : `${total} boletos lançados`} nesse período.</>
  } else if (total > 0) {
    const med = t.mediana_dias
    const quando = med === 0 ? 'no mesmo dia do cadastro' : med === 1 ? 'em até 1 dia' : `em até ${med} dias`
    const p90 = t.p90_dias === 0 ? 'no mesmo dia' : `em até ${dia(t.p90_dias)}`
    frase = t.maximo_dias === 0
      ? 'Todos os boletos foram lançados no mesmo dia do cadastro.'
      : (
        <>
          Metade dos boletos é lançada {quando}.{' '}
          9 em cada 10 {p90}; o mais demorado levou {dia(t.maximo_dias)}.
        </>
      )
  }

  const parados = t.parados
  const temMaisParados = parados.length > 5

  return (
    <Cartao id="cartao-tempo" titulo="C · Tempo até o lançamento" ocupado={ocupado}>
      {total === 0 ? (
        <Frase>Nenhum boleto passou por outra etapa antes de ser lançado nesse período.</Frase>
      ) : (
        <>
          <Frase>{frase}</Frase>
          <LinhasDeBarra
            caption="Tempo até o lançamento, em faixas de dias"
            colunas={['Faixa', 'Boletos', 'Parte']}
            linhas={faixas.map(f => ({
              chave: f.chave,
              rotulo: f.rotulo,
              valor: f.quantidade ? boletos(f.quantidade) : <span className="text-[var(--color-text-muted)]">0</span>,
              complemento: `${Math.round((f.quantidade / total) * 100)}%`,
              proporcao: f.quantidade,
            }))}
            escalaMax={maxFaixa}
          />
        </>
      )}
      {t.lancados_no_cadastro > 0 && (
        <Frase>Outros <strong className="font-semibold text-white">{inteiro(t.lancados_no_cadastro)}</strong> foram cadastrados já como DDA Lançado e não entram nesta conta.</Frase>
      )}
      <Nota>Dias de calendário, do cadastro até a última vez que o pedido entrou em DDA Lançado, para os lançados no período.</Nota>

      <div className="border-t border-[var(--color-border)] pt-4">
        <h3 id="titulo-parados" tabIndex={-1} className="text-sm font-semibold text-white rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)]">
          Parados em {STATUS_MAP.aguardando_dda.label} <span className="tabular-nums text-[var(--color-text-secondary)]">({parados.length})</span>
        </h3>
        <p className="text-xs text-[var(--color-text-muted)]">Agora, qualquer que seja o período.</p>
        {parados.length === 0 ? (
          <p className="mt-3 flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
            <Check size={16} className="shrink-0 text-[var(--color-success)]" aria-hidden="true" />
            Nenhum boleto parado em {STATUS_MAP.aguardando_dda.label}.
          </p>
        ) : (
          <ul className="mt-2">
            {parados.slice(0, 5).map(p => {
              const diasTxt = p.dias === 0 ? 'hoje' : `há ${dia(p.dias)}`
              return (
                <li key={p.id} className="border-t border-[rgba(255,255,255,0.06)]">
                  <button type="button" data-parado={p.id} onClick={() => aoAbrirParado(p.id)}
                    aria-label={`${diasTxt.charAt(0).toUpperCase() + diasTxt.slice(1)} em ${STATUS_MAP.aguardando_dda.label}, pedido ${p.pedido_tiny}, ${p.produtor || 'sem produtor'}, ${reais(p.valor)}. Abrir detalhe.`}
                    className="w-full min-h-11 py-2 flex items-center justify-between gap-3 text-left rounded-md hover:bg-[rgba(255,255,255,0.03)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-focus)]">
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-white">{diasTxt}</span>
                      <span className="block truncate text-xs text-[var(--color-text-secondary)]">
                        Pedido <span className="font-mono">#{p.pedido_tiny}</span>{p.produtor ? ` · ${p.produtor}` : ''}
                      </span>
                    </span>
                    <span className="shrink-0 text-sm font-semibold text-white tabular-nums">{reais(p.valor)}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        {temMaisParados && (
          <Link to="/quadro" className="mt-2 inline-flex min-h-11 items-center text-sm text-[var(--color-text-soft)] underline underline-offset-[3px] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] rounded-md px-1">
            Ver todos no Quadro ({parados.length})
          </Link>
        )}
      </div>
    </Cartao>
  )
}

// ---------- (D) Valor por mês e produtores ----------

function CartaoValor({ v: vCad, vv, p, hoje, anoAtual, ocupado }) {
  const [tabelaAberta, setTabelaAberta] = useState(false)
  // Q1 (c): as duas séries vêm da rota; o gráfico e a tabela trocam juntos
  const [base, setBaseEstado] = useState(valorPorSalvo)
  const setBase = (b) => { setBaseEstado(b); salvarValorPor(b) }
  const porVenc = base === 'vencimento' && !!vv
  const v = porVenc ? vv : vCad
  const unidade = porVenc ? boletos : pedidos
  const idTabela = 'tabela-valor-mes'
  const mesAtual = hoje.slice(0, 7)
  const meses = v.meses
  const maxValor = Math.max(0, ...meses.map(m => m.valor))
  const idxMax = meses.findIndex(m => m.valor === maxValor)
  const comValor = meses.filter(m => m.valor > 0)
  const altura = useMedia('(min-width: 768px)') ? 180 : 140

  // Visão por vencimento (anexo 5.5): meses atual e futuros vêm marcados pela rota
  const idxAtual = porVenc ? meses.findIndex(m => m.atual) : -1
  const idxPrimeiroFuturo = porVenc ? meses.findIndex(m => m.futuro) : -1
  const futuros = porVenc ? meses.filter(m => m.futuro) : []
  const valorFuturo = soma(futuros, 'valor')
  const qtdFuturo = soma(futuros, 'quantidade')
  let idxMaxFuturo = -1
  meses.forEach((m, i) => { if (m.futuro && m.valor > 0 && (idxMaxFuturo < 0 || m.valor > meses[idxMaxFuturo].valor)) idxMaxFuturo = i })
  const situacao = (m) => (m.atual ? 'Mês atual' : m.futuro ? 'Previsto' : 'Passado')

  const categorias = meses.map(m => {
    // Cadastro: "até hoje" no mês aberto. Vencimento: "(mês atual)" e "(previsto)"
    const sufixo = porVenc
      ? (m.atual ? ' (mês atual)' : m.futuro ? ' (previsto)' : '')
      : (m.mes === mesAtual ? ' (até hoje)' : '')
    const nome = `${mesLongo(m.mes)}${sufixo}`
    return {
      rotuloX: mesCurto(m.mes, anoAtual),
      descricao: `${nome}: ${reais(m.valor)}, ${unidade(m.quantidade)}`,
      dica: [nome, reais(m.valor), unidade(m.quantidade)],
    }
  })

  // Produtores sempre pelo mês de cadastro
  const produtores = p.lista
  const maximoProd = Math.max(0, ...produtores.map(x => x.valor))
  const somaLista = soma(produtores, 'valor')
  const pctLista = vCad.total_valor > 0 ? Math.round((somaLista / vCad.total_valor) * 100) : 0
  const linhasProd = produtores.map((x, i) => ({
    chave: `${i}-${x.nome}`,
    rotulo: <span title={x.nome}>{x.nome}</span>,
    valor: reais(x.valor),
    complemento: `${pedidos(x.quantidade)} · ${vCad.total_valor > 0 ? Math.round((x.valor / vCad.total_valor) * 100) : 0}%`,
    proporcao: x.valor,
  }))
  if (p.outros) {
    linhasProd.push({
      chave: 'outros',
      rotulo: `Outros (${inteiro(p.outros.produtores)} produtores)`,
      valor: reais(p.outros.valor),
      complemento: `${pedidos(p.outros.quantidade)} · ${vCad.total_valor > 0 ? Math.round((p.outros.valor / vCad.total_valor) * 100) : 0}%`,
      proporcao: Math.min(p.outros.valor, maximoProd),
    })
  }

  return (
    <Cartao id="cartao-valor" titulo="D · Valor por mês e produtores" ocupado={ocupado}>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <h3 className="text-sm font-semibold text-white">{porVenc ? 'Valor por mês de vencimento' : 'Valor cadastrado por mês'}</h3>
          {vv && (
            <div role="group" aria-label="Contar o valor por" className="flex flex-wrap gap-2">
              {[['cadastro', 'Por cadastro'], ['vencimento', 'Por vencimento']].map(([chave, rotulo]) => (
                <button key={chave} type="button" aria-pressed={base === chave} onClick={() => setBase(chave)}
                  className={`min-h-11 px-3 rounded-lg text-sm font-medium border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] ${
                    base === chave
                      ? 'bg-[var(--color-selected)] border-[var(--color-text-soft)] text-white forced-colors:outline forced-colors:outline-2'
                      : 'border-[rgba(255,255,255,0.12)] text-[var(--color-text-soft)] hover:text-white hover:bg-[rgba(255,255,255,0.04)]'
                  }`}>
                  {rotulo}
                </button>
              ))}
            </div>
          )}
          {v.total_quantidade === 0 ? (
            <>
              <Frase>{porVenc ? 'Nenhum boleto vence nessa janela.' : 'Nenhum pedido cadastrado nesse período.'}</Frase>
              {porVenc && (vv.sem_data?.quantidade > 0 || vv.depois) && (
                <Nota>
                  {vv.sem_data?.quantidade > 0 && `Mais ${boletos(vv.sem_data.quantidade)} sem data (${reais(vv.sem_data.valor)}), fora do gráfico.`}
                  {vv.depois && ` Mais ${boletos(vv.depois.quantidade)} depois da janela (${reais(vv.depois.valor)}), fora do gráfico.`}
                </Nota>
              )}
            </>
          ) : (
            <>
              {porVenc ? (
                <Frase>
                  De {mesCurto(meses[0].mes, anoAtual)} a {mesCurto(meses[meses.length - 1].mes, anoAtual)} vencem{' '}
                  <strong className="font-semibold text-white">{reais(v.total_valor)}</strong> em {boletos(v.total_quantidade)}.
                  {valorFuturo > 0 && <> <strong className="font-semibold text-white">{reais(valorFuturo)}</strong> ainda estão previstos ({mesCurto(futuros[0].mes, anoAtual)} a {mesCurto(futuros[futuros.length - 1].mes, anoAtual)}).</>}
                </Frase>
              ) : (
                <Frase>
                  <strong className="font-semibold text-white">{reais(v.total_valor)}</strong> em {pedidos(v.total_quantidade)} no período.
                  {comValor.length > 1 && <> O maior foi {mesCurto(meses[idxMax].mes, anoAtual)}, com {reais(maxValor)}.</>}
                </Frase>
              )}
              <Colunas
                categorias={categorias}
                series={[{ nome: 'Valor', classe: CLASSE_UNICA, valores: meses.map(m => m.valor) }]}
                classeColuna={porVenc ? (i) => (meses[i].futuro ? CLASSE_BASE : CLASSE_UNICA) : undefined}
                divisor={porVenc && idxPrimeiroFuturo > 0 ? idxPrimeiroFuturo : undefined}
                destaqueX={porVenc ? (i) => meses[i].atual : undefined}
                ancoraX={porVenc && idxAtual >= 0 ? idxAtual : undefined}
                altura={altura}
                margemEsq={56}
                formatarEixo={(x) => reaisCurto(x)}
                rotuloDireto={(i, k, cabe) => {
                  const m = meses[i]
                  if (!m.valor) return null
                  if (porVenc) return i === idxAtual || i === idxMaxFuturo ? reaisCurto(m.valor) : null
                  return cabe || i === idxMax || m.mes === mesAtual ? reaisCurto(m.valor) : null
                }}
                nomeAcessivel={`${porVenc ? 'Valor por mês de vencimento' : 'Valor cadastrado por mês'}. Use as setas para ler cada mês.`}
              />
              <BotaoTabela aberta={tabelaAberta} aoAlternar={() => setTabelaAberta(a => !a)} controla={idTabela} />
              {tabelaAberta && (
                <TabelaSimples id={idTabela}
                  caption={porVenc ? 'Valor por mês de vencimento' : 'Valor cadastrado por mês'}
                  cabecalhos={porVenc ? ['Mês', 'Boletos', 'Valor', 'Situação'] : ['Mês', 'Pedidos', 'Valor']}
                  linhas={meses.map(m => ({
                    chave: m.mes,
                    celulas: porVenc
                      ? [mesCurto(m.mes, anoAtual), inteiro(m.quantidade), reais(m.valor), situacao(m)]
                      : [m.mes === mesAtual ? `${mesCurto(m.mes, anoAtual)} (até hoje)` : mesCurto(m.mes, anoAtual), inteiro(m.quantidade), reais(m.valor)],
                  }))}
                  total={porVenc ? ['Total', inteiro(v.total_quantidade), reais(v.total_valor), ''] : ['Total', inteiro(v.total_quantidade), reais(v.total_valor)]}
                  apos={porVenc ? [
                    vv.sem_data?.quantidade > 0 ? { chave: 'sem-data', celulas: ['Sem data', inteiro(vv.sem_data.quantidade), reais(vv.sem_data.valor), ''] } : null,
                    vv.depois ? { chave: 'depois', celulas: [`Depois de ${mesCurto(meses[meses.length - 1].mes, anoAtual)}`, inteiro(vv.depois.quantidade), reais(vv.depois.valor), ''] } : null,
                  ].filter(Boolean) : undefined}
                />
              )}
              {porVenc && (
                <Nota>
                  Por data de vencimento de cada boleto, incluindo os arquivados. Parcelas com o valor dividido em partes iguais.
                  {vv.sem_data?.quantidade > 0 && ` Mais ${boletos(vv.sem_data.quantidade)} sem data (${reais(vv.sem_data.valor)}), fora do gráfico.`}
                  {vv.depois && ` Mais ${boletos(vv.depois.quantidade)} depois de ${mesCurto(meses[meses.length - 1].mes, anoAtual)} (${reais(vv.depois.valor)}), fora do gráfico.`}
                </Nota>
              )}
            </>
          )}
        </div>

        <div className="min-w-0 space-y-3">
          <h3 className="text-sm font-semibold text-white">Produtores com maior valor</h3>
          {produtores.length === 0 ? (
            <Frase>Nenhum produtor no período.</Frase>
          ) : (
            <>
              <Frase>
                {p.outros
                  ? <>Os 5 maiores somam <strong className="font-semibold text-white">{reais(somaLista)}</strong> ({pctLista}% do período).</>
                  : `${inteiro(produtores.length)} ${produtores.length === 1 ? 'produtor' : 'produtores'} no período.`}
              </Frase>
              <LinhasDeBarra
                caption="Produtores com maior valor no período"
                colunas={['Produtor', 'Valor', 'Pedidos e parte']}
                linhas={linhasProd}
                escalaMax={maximoProd}
              />
            </>
          )}
        </div>
      </div>
    </Cartao>
  )
}
