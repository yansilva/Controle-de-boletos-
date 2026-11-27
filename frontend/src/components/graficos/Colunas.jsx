import { useLayoutEffect, useRef, useState } from 'react'

// Gráfico de colunas em SVG feito à mão (spec 2026-11-27 §2 e §6; DESIGN.md §8).
// A largura vem do contêiner (ResizeObserver) e as escalas são em pixels: sem viewBox, para o texto não encolher.
// Uma parada de Tab. ← → Home End trocam de grupo; Esc fecha a dica; a região viva lê o grupo ativo.

const GAP = 2          // px entre as colunas de um mesmo grupo
const TOPO = 18        // folga em cima para os rótulos diretos
const EIXO_X = 24      // faixa do eixo X (24 px, como na spec)
const COLUNA_MAX = 24  // px de espessura máxima da coluna
const RAIO = 4

// Escolhe um passo "redondo" com no máximo 4 intervalos. Retorna { topo, ticks }
function escala(max) {
  const alvo = max > 0 ? max : 1
  let pot = Math.max(1, 10 ** Math.floor(Math.log10(alvo)) / 10)
  for (;;) {
    for (const f of [1, 2, 5]) {
      const passo = f * pot
      const n = Math.ceil(alvo / passo)
      if (n <= 4) {
        const ticks = Array.from({ length: n + 1 }, (_, i) => i * passo)
        return { topo: n * passo, ticks }
      }
    }
    pot *= 10
  }
}

function caminhoColuna(x, y, w, h) {
  const r = Math.min(RAIO, w / 2, h / 2)
  if (h <= 0) return ''
  return `M${x},${y + h} L${x},${y + r} Q${x},${y} ${x + r},${y} L${x + w - r},${y} Q${x + w},${y} ${x + w},${y + r} L${x + w},${y + h} Z`
}

export default function Colunas({
  categorias,        // [{ rotuloX, descricao, dica: string[] }]
  series,            // [{ nome, classe, valores: number[] }]
  altura,            // altura da área de colunas (sem o eixo X), em px
  margemEsq = 28,    // faixa dos rótulos do eixo Y, em px
  formatarEixo,      // (valor) => texto do eixo Y
  rotuloDireto,      // (i, k, cabe) => texto acima da coluna, ou null
  nomeAcessivel,     // aria-label do grupo
  classeColuna,      // opcional: (i, k) => classe da coluna (ex.: meses futuros em outra cor)
  divisor,           // opcional: índice do grupo onde começa o "Previsto" (linha vertical à esquerda dele)
  textoDivisor = 'Previsto',
  destaqueX,         // opcional: (i) => true para o rótulo do eixo X em destaque (mês atual)
  ancoraX,           // opcional: índice que sempre mostra rótulo quando só se mostra a cada 2
}) {
  const contRef = useRef(null)
  const [largura, setLargura] = useState(0)
  const [ativo, setAtivo] = useState(null)
  const [dicaAberta, setDicaAberta] = useState(true)

  useLayoutEffect(() => {
    const el = contRef.current
    if (!el) return
    const medir = () => setLargura(Math.floor(el.clientWidth))
    medir()
    const ro = new ResizeObserver(medir)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const n = categorias.length
  const maximo = Math.max(0, ...series.flatMap(s => s.valores))
  const { topo, ticks } = escala(maximo)
  const svgAltura = TOPO + altura + EIXO_X
  const plotX0 = margemEsq
  const plotW = Math.max(0, largura - margemEsq)
  const banda = n > 0 ? plotW / n : 0
  const cabe = n <= 6 && banda >= 40
  // Intervalo dos rótulos do eixo X pela largura medida: largura do rótulo mais 8 px de folga, dividida pela coluna
  const larguraRotuloX = Math.max(0, ...categorias.map(c => (c.rotuloX || '').length)) * 7
  const passoX = banda > 0 ? Math.max(1, Math.ceil((larguraRotuloX + 8) / banda)) : 1
  const yDe = (v) => TOPO + altura - (v / topo) * altura

  // Rótulos do eixo X visíveis: a partir da âncora (último grupo ou mês atual), de passo em passo, e só os que
  // não encostam no vizinho (o rótulo das pontas é empurrado para dentro do gráfico e pode chegar perto do anterior)
  const posRotuloX = (i) => {
    const w = (categorias[i].rotuloX || '').length * 3.6
    return { x: Math.min(Math.max(plotX0 + i * banda + banda / 2, plotX0 + w), largura - w), w }
  }
  const visiveisX = new Set()
  if (n > 0 && largura > 0) {
    const ancora = Math.min(n - 1, ancoraX ?? n - 1)
    const pa = posRotuloX(ancora)
    if (categorias[ancora].rotuloX) visiveisX.add(ancora)
    let limiteEsq = pa.x - pa.w
    let limiteDir = pa.x + pa.w
    for (let i = ancora - passoX; i >= 0; i -= passoX) {
      if (!categorias[i].rotuloX) continue
      const p = posRotuloX(i)
      if (p.x + p.w <= limiteEsq - 6) { visiveisX.add(i); limiteEsq = p.x - p.w }
    }
    for (let i = ancora + passoX; i < n; i += passoX) {
      if (!categorias[i].rotuloX) continue
      const p = posRotuloX(i)
      if (p.x - p.w >= limiteDir + 6) { visiveisX.add(i); limiteDir = p.x + p.w }
    }
  }

  // O índice guardado pode ficar maior que a lista quando o período ou a visão mudam: nunca usar direto
  const at = ativo != null && ativo < n ? ativo : null
  const dicaRef = useRef(null)
  const [larguraDica, setLarguraDica] = useState(150)

  // Mede a dica para não passar da borda do gráfico (no celular criaria rolagem horizontal)
  useLayoutEffect(() => {
    if (dicaRef.current) setLarguraDica(dicaRef.current.offsetWidth)
  }, [at, dicaAberta, largura, categorias])

  const alterar = (i) => { setAtivo(i); setDicaAberta(true) }

  const aoTeclar = (e) => {
    if (n === 0) return
    const a = at ?? 0
    let proximo = null
    if (e.key === 'ArrowRight') proximo = Math.min(n - 1, a + 1)
    else if (e.key === 'ArrowLeft') proximo = Math.max(0, a - 1)
    else if (e.key === 'Home') proximo = 0
    else if (e.key === 'End') proximo = n - 1
    else if (e.key === 'Escape') { setDicaAberta(false); return }
    if (proximo !== null) { e.preventDefault(); alterar(proximo) }
  }

  const legendaTexto = at !== null ? categorias[at].descricao : ''

  return (
    <div className="relative">
      <div
        ref={contRef}
        role="group"
        tabIndex={0}
        aria-label={nomeAcessivel}
        aria-roledescription="gráfico"
        onKeyDown={aoTeclar}
        onFocus={() => alterar(n - 1)}
        onPointerLeave={() => setAtivo(null)}
        className="relative rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-card)]"
        style={{ height: svgAltura }}
      >
        {largura > 0 && n > 0 && (
          <svg width={largura} height={svgAltura} aria-hidden="true" className="block overflow-visible">
            {/* Grupo ativo: fundo sutil atrás das colunas */}
            {at !== null && (
              <rect x={plotX0 + at * banda} y={0} width={banda} height={TOPO + altura}
                className="fill-[rgba(255,255,255,0.04)]" />
            )}

            {/* Grade e marcas do eixo Y */}
            {ticks.map((v) => (
              <g key={v}>
                <line x1={plotX0} x2={largura} y1={yDe(v)} y2={yDe(v)}
                  className={v === 0 ? 'stroke-[var(--color-border-strong)] forced-colors:stroke-[CanvasText]' : 'stroke-[rgba(255,255,255,0.06)] forced-colors:stroke-[GrayText]'}
                  strokeWidth={1} />
                <text x={plotX0 - 8} y={yDe(v) + 4} textAnchor="end"
                  className="fill-[var(--color-text-muted)] text-xs tabular-nums">{formatarEixo(v)}</text>
              </g>
            ))}

            {/* Colunas */}
            {categorias.map((_, i) => {
              const gx = plotX0 + i * banda
              const k = series.length
              const bw = Math.min(COLUNA_MAX, (banda - 6) / k)
              const total = k * bw + (k - 1) * GAP
              const inicio = gx + (banda - total) / 2
              const rotulos = series.map((_, j) => (rotuloDireto ? rotuloDireto(i, j, cabe) : null))
              const comRotulo = rotulos.filter(Boolean)
              // Colunas finas: dois números lado a lado se sobrepõem ("13" e "14" viram "1314").
              // Então vira um rótulo só, centrado no grupo, na ordem das séries ("10 · 13").
              const larguraMaior = Math.max(0, ...comRotulo.map(r => r.length)) * 7.5 + 2
              const combinar = comRotulo.length > 1 && larguraMaior > bw + GAP
              const topoGrupo = Math.min(...series.map(s => TOPO + altura - ((s.valores[i] || 0) / topo) * altura))
              const textoComb = comRotulo.join(' · ')
              const metade = textoComb.length * 3.6
              const xComb = Math.min(Math.max(gx + banda / 2, plotX0 + metade), largura - metade)
              return (
                <g key={i}>
                  {series.map((s, j) => {
                    const v = s.valores[i] || 0
                    const h = (v / topo) * altura
                    const x = inicio + j * (bw + GAP)
                    const y = TOPO + altura - h
                    const texto = rotulos[j]
                    return (
                      <g key={j}>
                        {h > 0 && <path d={caminhoColuna(x, y, bw, h)} className={classeColuna ? classeColuna(i, j) : s.classe} />}
                        {texto && !combinar && (
                          <text x={x + bw / 2} y={Math.max(10, y - 5)} textAnchor="middle"
                            className="fill-[var(--color-text-soft)] text-xs tabular-nums">{texto}</text>
                        )}
                      </g>
                    )
                  })}
                  {combinar && (
                    <text x={xComb} y={Math.max(10, topoGrupo - 5)} textAnchor="middle"
                      className="fill-[var(--color-text-soft)] text-xs tabular-nums">{textoComb}</text>
                  )}
                  {/* Área de ponteiro do grupo: altura toda e largura do grupo */}
                  <rect x={gx} y={0} width={banda} height={TOPO + altura} fill="transparent"
                    onPointerEnter={() => alterar(i)} onClick={() => alterar(i)} />
                </g>
              )
            })}

            {/* Linha de base por cima das colunas */}
            <line x1={plotX0} x2={largura} y1={yDe(0)} y2={yDe(0)}
              className="stroke-[var(--color-border-strong)] forced-colors:stroke-[CanvasText]" strokeWidth={1} />

            {/* Divisor "Previsto": linha fina e o texto no alto, à direita dela */}
            {divisor != null && divisor > 0 && divisor < n && (
              <g>
                <line x1={plotX0 + divisor * banda} x2={plotX0 + divisor * banda} y1={0} y2={TOPO + altura}
                  className="stroke-[var(--color-border-strong)] forced-colors:stroke-[GrayText]" strokeWidth={1} />
                {/* Sem espaço à direita da linha, o texto passa para a esquerda dela */}
                {plotX0 + divisor * banda + 6 + 52 > largura
                  ? <text x={plotX0 + divisor * banda - 6} y={11} textAnchor="end" className="fill-[var(--color-text-muted)] text-xs">{textoDivisor}</text>
                  : <text x={plotX0 + divisor * banda + 6} y={11} className="fill-[var(--color-text-muted)] text-xs">{textoDivisor}</text>}
              </g>
            )}

            {/* Rótulos do eixo X */}
            {categorias.map((cat, i) => (
              visiveisX.has(i) && cat.rotuloX ? (
                <text key={i} x={posRotuloX(i).x} y={TOPO + altura + 17} textAnchor="middle"
                  className={`${destaqueX && destaqueX(i) ? 'fill-white font-medium' : 'fill-[var(--color-text-muted)]'} text-xs tabular-nums`}>{cat.rotuloX}</text>
              ) : null
            ))}
          </svg>
        )}

        {/* Dica: visual do Aviso, sem animação */}
        {at !== null && dicaAberta && largura > 0 && (
          <div
            ref={dicaRef}
            className="absolute top-0 z-10 pointer-events-none rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-card)] px-3 py-2 text-xs text-[var(--color-text-soft)] shadow-[0_8px_24px_rgba(0,0,0,0.5)] whitespace-nowrap"
            style={{ left: Math.max(0, Math.min(plotX0 + at * banda + banda / 2 - larguraDica / 2, largura - larguraDica)) }}
            aria-hidden="true"
          >
            {categorias[at].dica.map((linha, idx) => (
              <p key={idx} className={idx === 0 ? 'font-semibold text-white' : 'tabular-nums'}>{linha}</p>
            ))}
          </div>
        )}
      </div>

      {/* Região viva: lê o grupo ativo ao mover pelo teclado */}
      <p aria-live="polite" className="sr-only">{legendaTexto}</p>
    </div>
  )
}
