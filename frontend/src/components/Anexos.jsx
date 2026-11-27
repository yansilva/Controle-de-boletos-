import { useState, useEffect, useCallback, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useModalFoco } from '../hooks/useModal'
import { listarAnexos, enviarAnexo, excluirAnexo, urlAnexo } from '../api/pedidos'
import { comprimirImagem } from '../api/imagens'
import { Plus, Trash2, X, Loader2, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Maximize } from 'lucide-react'

export const MAX_FOTOS_POR_TIPO = 6

export const TIPOS_FOTO = [
  { tipo: 'nf', titulo: 'Foto da NF', descricao: 'foto da NF' },
  { tipo: 'boleto', titulo: 'Foto do boleto', descricao: 'foto do boleto' },
]

const botaoSecundario = 'min-h-11 md:min-h-8 px-3 rounded-lg inline-flex items-center gap-2 text-sm font-medium text-[var(--color-text-soft)] border border-[rgba(255,255,255,0.12)] hover:text-white hover:border-[rgba(255,255,255,0.25)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] transition-colors disabled:opacity-40 disabled:pointer-events-none'

const botaoIcone = 'min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md flex items-center justify-center text-[var(--color-text-secondary)] hover:text-white hover:bg-[var(--color-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] transition-colors'

export function formatarTamanho(bytes) {
  if (!bytes) return '0 KB'
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`
}

const plural = (n) => `${n} ${n === 1 ? 'foto' : 'fotos'}`

export default function Anexos({ pedidoId, somenteLeitura = false, onAlterado }) {
  const [anexos, setAnexos] = useState(null)
  const [erroCarga, setErroCarga] = useState('')
  const [pendentes, setPendentes] = useState([])
  const [visualizando, setVisualizando] = useState(null)
  const [confirmandoId, setConfirmandoId] = useState(null)
  const [excluindoId, setExcluindoId] = useState(null)
  const [erroAcao, setErroAcao] = useState('')
  const proximoKey = useRef(0)
  const inputsRef = { nf: useRef(null), boleto: useRef(null) }

  const carregar = useCallback(() => {
    setAnexos(null)
    setErroCarga('')
    listarAnexos(pedidoId)
      .then(setAnexos)
      .catch((err) => setErroCarga(err.message || 'Não foi possível carregar as fotos'))
  }, [pedidoId])

  useEffect(() => {
    setPendentes([])
    setVisualizando(null)
    setConfirmandoId(null)
    setErroAcao('')
    carregar()
  }, [carregar])

  async function enviarFotos(tipo, arquivos) {
    const ocupadas = (anexos || []).filter(a => a.tipo === tipo).length
      + pendentes.filter(p => p.tipo === tipo && p.status === 'enviando').length
    const vagas = Math.max(0, MAX_FOTOS_POR_TIPO - ocupadas)
    const escolhidos = arquivos.slice(0, vagas)
    setErroAcao(arquivos.length > escolhidos.length
      ? `Limite de ${MAX_FOTOS_POR_TIPO} fotos por tipo: ${arquivos.length - escolhidos.length} foto(s) não foram enviadas.`
      : '')

    for (const file of escolhidos) {
      const key = proximoKey.current++
      setPendentes(prev => [...prev, { key, tipo, nome: file.name, status: 'enviando', erro: '' }])
      try {
        const blob = await comprimirImagem(file)
        const criado = await enviarAnexo(pedidoId, tipo, blob, file.name)
        setAnexos(prev => [...(prev || []), criado])
        setPendentes(prev => prev.filter(p => p.key !== key))
        onAlterado?.()
      } catch (err) {
        setPendentes(prev => prev.map(p => p.key === key
          ? { ...p, status: 'erro', erro: err.message || 'Não foi possível enviar esta foto' }
          : p))
      }
    }
  }

  function handleArquivos(tipo, e) {
    // Copia a lista antes de limpar o input, senão a seleção some
    const arquivos = Array.from(e.target.files || [])
    e.target.value = ''
    if (arquivos.length) enviarFotos(tipo, arquivos)
  }

  async function excluir(foto) {
    setConfirmandoId(null)
    setExcluindoId(foto.id)
    setErroAcao('')
    try {
      await excluirAnexo(foto.id)
      setAnexos(prev => prev.filter(a => a.id !== foto.id))
      onAlterado?.()
    } catch (err) {
      setErroAcao(err.message || 'Não foi possível excluir a foto')
    } finally {
      setExcluindoId(null)
    }
  }

  if (erroCarga) {
    return (
      <div className="space-y-3">
        <p role="alert" className="text-sm text-[#FCA5A5]">{erroCarga}</p>
        <button type="button" onClick={carregar} className={botaoSecundario}>Tentar de novo</button>
      </div>
    )
  }

  if (anexos === null) {
    return (
      <div role="status" className="flex items-center justify-center gap-2 py-6 text-sm text-[var(--color-text-secondary)]">
        <Loader2 size={18} className="animate-spin text-[var(--color-text-secondary)]" aria-hidden="true" />
        Carregando fotos…
      </div>
    )
  }

  const totalBytes = anexos.reduce((soma, a) => soma + (a.tamanho || 0), 0)

  return (
    <div className="space-y-6">
      {anexos.length > 0 && (
        <p className="text-xs text-[var(--color-text-secondary)]">
          {plural(anexos.length)} · {formatarTamanho(totalBytes)}
        </p>
      )}

      {erroAcao && <p role="alert" className="text-sm text-[#FCA5A5]">{erroAcao}</p>}

      {TIPOS_FOTO.map(({ tipo, titulo, descricao }) => {
        const fotos = anexos.filter(a => a.tipo === tipo)
        const enviando = pendentes.filter(p => p.tipo === tipo)
        const ocupadas = fotos.length + enviando.filter(p => p.status === 'enviando').length
        const cheio = ocupadas >= MAX_FOTOS_POR_TIPO

        return (
          <section key={tipo} aria-labelledby={`anexos-${tipo}`}>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <h4 id={`anexos-${tipo}`} className="text-sm font-semibold text-white">
                {titulo} <span className="text-xs font-normal text-[var(--color-text-secondary)]">{ocupadas} de {MAX_FOTOS_POR_TIPO}</span>
              </h4>
              {!somenteLeitura && (
                <>
                  <input
                    ref={inputsRef[tipo]}
                    type="file"
                    accept="image/*"
                    multiple
                    hidden
                    // Escolher foto não é alteração do formulário: não pode acionar a guarda de descarte do diálogo
                    onInput={(e) => e.stopPropagation()}
                    onChange={(e) => handleArquivos(tipo, e)}
                  />
                  <button type="button" onClick={() => inputsRef[tipo].current?.click()} disabled={cheio}
                    className={botaoSecundario}>
                    <Plus size={16} aria-hidden="true" />
                    Adicionar foto
                  </button>
                </>
              )}
            </div>

            {fotos.length === 0 && enviando.length === 0 ? (
              <p className="text-sm text-[var(--color-text-secondary)] text-center py-6 rounded-xl border border-dashed border-[rgba(255,255,255,0.08)]">
                Nenhuma foto
              </p>
            ) : (
              <ul className="grid grid-cols-3 md:grid-cols-4 gap-3">
                {fotos.map((foto, idx) => {
                  const rotulo = `${titulo} ${idx + 1} de ${fotos.length}`
                  const confirmando = confirmandoId === foto.id
                  const excluindo = excluindoId === foto.id
                  return (
                    <li key={foto.id}>
                      <div className="relative">
                        <button type="button" onClick={() => setVisualizando({ tipo, indice: idx })}
                          className="block w-full aspect-square rounded-lg overflow-hidden border border-[rgba(255,255,255,0.08)] bg-[var(--color-background)] hover:border-[rgba(255,255,255,0.25)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] transition-colors">
                          <img src={urlAnexo(foto.id)} alt={rotulo} loading="lazy" className="w-full h-full object-cover" />
                        </button>
                        {confirmando && (
                          <div role="group" aria-label={`Confirmar exclusão da ${descricao} ${idx + 1}`}
                            className="absolute inset-0 rounded-lg bg-[rgba(0,0,0,0.85)] flex flex-col items-center justify-center gap-2 p-1">
                            <p className="text-xs font-semibold text-white">Excluir?</p>
                            <div className="flex gap-1.5">
                              <button type="button" autoFocus onClick={() => setConfirmandoId(null)}
                                className="min-h-11 min-w-11 md:min-h-8 md:min-w-8 px-2 rounded-md text-xs font-semibold text-white border border-[rgba(255,255,255,0.2)] hover:bg-[rgba(255,255,255,0.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)]">
                                Não
                              </button>
                              <button type="button" onClick={() => excluir(foto)}
                                className="min-h-11 min-w-11 md:min-h-8 md:min-w-8 px-2 rounded-md text-xs font-semibold text-white bg-[var(--color-danger)] hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)]">
                                Sim
                              </button>
                            </div>
                          </div>
                        )}
                        {excluindo && (
                          <div role="status" className="absolute inset-0 rounded-lg bg-[rgba(0,0,0,0.6)] flex items-center justify-center">
                            <Loader2 size={20} className="animate-spin text-white" aria-hidden="true" />
                            <span className="sr-only">Excluindo foto…</span>
                          </div>
                        )}
                      </div>
                      {!somenteLeitura && !confirmando && !excluindo && (
                        <div className="flex justify-end mt-1">
                          <button type="button" aria-label={`Excluir ${descricao} ${idx + 1}`} title="Excluir foto"
                            onClick={() => setConfirmandoId(foto.id)} className={`${botaoIcone} hover:text-[var(--color-danger)]`}>
                            <Trash2 size={16} aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </li>
                  )
                })}

                {enviando.map((p) => (
                  <li key={p.key}>
                    <div className="w-full aspect-square rounded-lg border border-dashed border-[rgba(255,255,255,0.12)] bg-[var(--color-background)] flex flex-col items-center justify-center gap-1 p-2 text-center">
                      {p.status === 'enviando' ? (
                        <>
                          <Loader2 size={18} className="animate-spin text-[var(--color-text-secondary)]" aria-hidden="true" />
                          <span className="text-xs text-[var(--color-text-secondary)]">Enviando…</span>
                        </>
                      ) : (
                        <span role="alert" className="text-xs text-[#FCA5A5] break-words">{p.erro}</span>
                      )}
                    </div>
                    {p.status === 'erro' && (
                      <div className="flex justify-end mt-1">
                        <button type="button" onClick={() => setPendentes(prev => prev.filter(x => x.key !== p.key))}
                          aria-label={`Dispensar erro da foto ${p.nome}`}
                          className={botaoIcone}>
                          <X size={16} aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )
      })}

      {visualizando && (
        <VisualizadorFoto
          titulo={TIPOS_FOTO.find(t => t.tipo === visualizando.tipo).titulo}
          fotos={anexos.filter(a => a.tipo === visualizando.tipo)}
          indice={visualizando.indice}
          onNavegar={(delta) => setVisualizando(v => ({ ...v, indice: v.indice + delta }))}
          onFechar={() => setVisualizando(null)}
        />
      )}
    </div>
  )
}

const ZOOM_MIN = 1
const ZOOM_MAX = 4
const ZOOM_PASSO = 0.5
const VISTA_INICIAL = { zoom: ZOOM_MIN, x: 0, y: 0 }

const botaoZoom = 'min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-lg flex items-center justify-center text-white border border-[rgba(255,255,255,0.16)] hover:bg-[rgba(255,255,255,0.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] transition-colors disabled:opacity-30 disabled:pointer-events-none'

const limitarZoom = (z) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(z * 100) / 100))
const limitar = (v, min, max) => Math.min(max, Math.max(min, v))
const distancia = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

// Visualizador em tela cheia. Vai para o body (portal) porque o diálogo de baixo usa transform,
// que prenderia um position: fixed dentro da própria caixa.
function VisualizadorFoto({ titulo, fotos, indice, onNavegar, onFechar }) {
  const caixaRef = useModalFoco()
  const foto = fotos[indice]
  const total = fotos.length
  const fotoId = foto?.id
  const [vista, setVista] = useState(VISTA_INICIAL)
  const [arrastando, setArrastando] = useState(false)
  const [animar, setAnimar] = useState(false)
  const vistaRef = useRef(VISTA_INICIAL)
  const areaRef = useRef(null)
  const ponteiros = useRef(new Map())
  const arrasto = useRef(null)
  const pinca = useRef(null)
  const gesto = useRef({ moveu: false, x: 0, y: 0 })
  const toque = useRef({ t: 0, x: 0, y: 0 })
  const ultimoToque = useRef(0)

  // Teclas tratadas na fase de captura da janela: clicar ou arrastar a foto tira o foco do
  // visualizador, e sem isso o Esc chegava ao modal de baixo e fechava os dois
  const teclaRef = useRef(null)
  useEffect(() => {
    const onKey = (e) => teclaRef.current?.(e)
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])

  // Volta ao zoom inicial quando a foto muda
  useEffect(() => {
    vistaRef.current = VISTA_INICIAL
    setVista(VISTA_INICIAL)
    setAnimar(false)
  }, [fotoId])

  // Roda do mouse: registrado sem passive para poder impedir a rolagem da página
  useEffect(() => {
    const el = areaRef.current
    if (!el) return undefined
    function onWheel(e) {
      e.preventDefault()
      setAnimar(false)
      const p = centroDe(e.clientX, e.clientY)
      zoomEm(vistaRef.current.zoom + (e.deltaY < 0 ? 0.25 : -0.25), p.x, p.y)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  })

  function aplicar(nova) {
    vistaRef.current = nova
    setVista(nova)
  }

  // Limita o deslocamento para a imagem não sair inteira da área
  function comLimite(zoom, x, y) {
    const mx = ((zoom - 1) * (areaRef.current?.clientWidth || 0)) / 2
    const my = ((zoom - 1) * (areaRef.current?.clientHeight || 0)) / 2
    return { zoom, x: limitar(x, -mx, mx), y: limitar(y, -my, my) }
  }

  // Posição do ponteiro em relação ao centro da área
  function centroDe(clientX, clientY) {
    const r = areaRef.current.getBoundingClientRect()
    return { x: clientX - r.left - r.width / 2, y: clientY - r.top - r.height / 2 }
  }

  // Muda o zoom mantendo parado o ponto (px, py) sob o cursor ou o meio dos dedos
  function zoomEm(alvo, px = 0, py = 0) {
    const { zoom: z1, x, y } = vistaRef.current
    const z2 = limitarZoom(alvo)
    const f = z2 / z1
    aplicar(comLimite(z2, px - f * (px - x), py - f * (py - y)))
  }

  function ajustarZoom(delta) {
    setAnimar(true)
    zoomEm(vistaRef.current.zoom + delta)
  }

  function ajustarTela() {
    setAnimar(true)
    aplicar(comLimite(ZOOM_MIN, 0, 0))
  }

  function alternarZoom(p) {
    if (vistaRef.current.zoom > ZOOM_MIN) {
      ajustarTela()
    } else {
      setAnimar(true)
      zoomEm(2.5, p.x, p.y)
    }
  }

  function atualizarArrastando() {
    setArrastando(ponteiros.current.size > 0 && (vistaRef.current.zoom > ZOOM_MIN || ponteiros.current.size > 1))
  }

  function iniciarArrasto(x, y) {
    const v = vistaRef.current
    arrasto.current = v.zoom > ZOOM_MIN ? { x, y, baseX: v.x, baseY: v.y } : null
  }

  function pontoAbaixo(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    setAnimar(false)
    e.currentTarget.setPointerCapture?.(e.pointerId)
    ponteiros.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (ponteiros.current.size === 1) gesto.current = { moveu: false, x: e.clientX, y: e.clientY }
    if (ponteiros.current.size === 2) {
      const [a, b] = ponteiros.current.values()
      pinca.current = { dist: distancia(a, b) || 1, zoom: vistaRef.current.zoom }
      arrasto.current = null
      gesto.current.moveu = true
    } else {
      iniciarArrasto(e.clientX, e.clientY)
    }
    atualizarArrastando()
  }

  function pontoMovido(e) {
    if (!ponteiros.current.has(e.pointerId)) return
    ponteiros.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (ponteiros.current.size >= 2 && pinca.current) {
      const [a, b] = ponteiros.current.values()
      const meio = centroDe((a.x + b.x) / 2, (a.y + b.y) / 2)
      zoomEm(pinca.current.zoom * distancia(a, b) / pinca.current.dist, meio.x, meio.y)
      return
    }
    const g = gesto.current
    if (Math.abs(e.clientX - g.x) + Math.abs(e.clientY - g.y) > 8) g.moveu = true
    const a = arrasto.current
    if (!a) return
    const v = vistaRef.current
    aplicar(comLimite(v.zoom, v.x + e.clientX - a.x, v.y + e.clientY - a.y))
    arrasto.current = { ...a, x: e.clientX, y: e.clientY, baseX: vistaRef.current.x, baseY: vistaRef.current.y }
  }

  // Toque: dois toques rápidos no mesmo lugar alternam o zoom
  function tocar(e) {
    const agora = Date.now()
    ultimoToque.current = agora
    const anterior = toque.current
    if (agora - anterior.t < 300 && Math.hypot(e.clientX - anterior.x, e.clientY - anterior.y) < 30) {
      toque.current = { t: 0, x: 0, y: 0 }
      alternarZoom(centroDe(e.clientX, e.clientY))
    } else {
      toque.current = { t: agora, x: e.clientX, y: e.clientY }
    }
  }

  function pontoSoltado(e) {
    if (!ponteiros.current.delete(e.pointerId)) return
    pinca.current = null
    arrasto.current = null
    if (ponteiros.current.size === 0 && e.type === 'pointerup' && e.pointerType === 'touch' && !gesto.current.moveu) {
      tocar(e)
    }
    if (ponteiros.current.size === 1) {
      const [p] = ponteiros.current.values()
      iniciarArrasto(p.x, p.y)
    }
    atualizarArrastando()
  }

  function duploClique(e) {
    // Depois de um toque, o navegador pode disparar dblclick: não alterna duas vezes
    if (Date.now() - ultimoToque.current < 600) return
    setAnimar(true)
    alternarZoom(centroDe(e.clientX, e.clientY))
  }

  function handleKeyDown(e) {
    if (e.key === 'Escape') {
      // Para o Esc aqui: o modal de baixo (Detalhe/Editar/Cadastro) não pode fechar junto
      e.stopPropagation()
      onFechar()
    } else if (e.key === 'ArrowLeft') {
      e.stopPropagation()
      if (indice > 0) { e.preventDefault(); onNavegar(-1) }
    } else if (e.key === 'ArrowRight') {
      e.stopPropagation()
      if (indice < total - 1) { e.preventDefault(); onNavegar(1) }
    } else if (e.key === '+' || e.key === '=') {
      e.stopPropagation()
      e.preventDefault()
      ajustarZoom(ZOOM_PASSO)
    } else if (e.key === '-') {
      e.stopPropagation()
      e.preventDefault()
      ajustarZoom(-ZOOM_PASSO)
    } else if (e.key === '0') {
      e.stopPropagation()
      e.preventDefault()
      ajustarTela()
    }
  }
  teclaRef.current = handleKeyDown

  if (!foto) return null

  return createPortal(
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-3 md:p-6 bg-[rgba(0,0,0,0.92)]" onClick={onFechar}>
      <div ref={caixaRef} role="dialog" aria-modal="true" aria-label="Foto ampliada" aria-describedby="dica-zoom"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full h-full max-w-5xl flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3 shrink-0">
          <p className="text-sm font-semibold text-white">{titulo} {indice + 1} de {total}</p>
          <button type="button" onClick={onFechar}
            className="min-h-11 md:min-h-8 px-3 rounded-lg inline-flex items-center gap-2 text-sm font-semibold text-white border border-[rgba(255,255,255,0.16)] hover:bg-[rgba(255,255,255,0.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] transition-colors">
            <X size={18} aria-hidden="true" />
            Fechar
          </button>
        </div>

        <div className="flex-1 min-h-0 flex items-center gap-2 md:gap-4">
          <button type="button" onClick={() => onNavegar(-1)} disabled={indice === 0} aria-label="Foto anterior"
            className="shrink-0 min-h-11 min-w-11 md:min-h-10 md:min-w-10 rounded-full flex items-center justify-center text-white bg-[rgba(255,255,255,0.08)] hover:bg-[rgba(255,255,255,0.16)] disabled:opacity-30 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] transition-colors">
            <ChevronLeft size={24} aria-hidden="true" />
          </button>

          <div ref={areaRef} title="Use a roda do mouse, duplo clique ou pinça para aproximar"
            onPointerDown={pontoAbaixo} onPointerMove={pontoMovido} onPointerUp={pontoSoltado} onPointerCancel={pontoSoltado}
            onDoubleClick={duploClique}
            className={`relative flex-1 min-w-0 h-full overflow-hidden touch-none select-none ${vista.zoom > ZOOM_MIN ? (arrastando ? 'cursor-grabbing' : 'cursor-grab') : ''}`}>
            <img key={foto.id} src={urlAnexo(foto.id)} alt={`${titulo} ${indice + 1} de ${total}`} draggable={false}
              style={{ transform: `translate(${vista.x}px, ${vista.y}px) scale(${vista.zoom})` }}
              className={`absolute inset-0 w-full h-full object-contain ${animar && !arrastando ? 'transition-transform duration-200 motion-reduce:transition-none' : ''}`} />
          </div>

          <button type="button" onClick={() => onNavegar(1)} disabled={indice >= total - 1} aria-label="Próxima foto"
            className="shrink-0 min-h-11 min-w-11 md:min-h-10 md:min-w-10 rounded-full flex items-center justify-center text-white bg-[rgba(255,255,255,0.08)] hover:bg-[rgba(255,255,255,0.16)] disabled:opacity-30 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] transition-colors">
            <ChevronRight size={24} aria-hidden="true" />
          </button>
        </div>

        <div role="toolbar" aria-label="Zoom da foto" className="shrink-0 flex items-center justify-center gap-2">
          <button type="button" onClick={() => ajustarZoom(-ZOOM_PASSO)} disabled={vista.zoom <= ZOOM_MIN}
            aria-label="Diminuir zoom" title="Diminuir zoom" className={botaoZoom}>
            <ZoomOut size={18} aria-hidden="true" />
          </button>
          <span className="min-w-14 text-center text-sm font-semibold text-white tabular-nums">{Math.round(vista.zoom * 100)}%</span>
          <button type="button" onClick={() => ajustarZoom(ZOOM_PASSO)} disabled={vista.zoom >= ZOOM_MAX}
            aria-label="Aumentar zoom" title="Aumentar zoom" className={botaoZoom}>
            <ZoomIn size={18} aria-hidden="true" />
          </button>
          <button type="button" onClick={ajustarTela} aria-label="Ajustar à tela" title="Ajustar à tela" className={botaoZoom}>
            <Maximize size={18} aria-hidden="true" />
          </button>
          <p id="dica-zoom" className="sr-only">Use a roda do mouse, duplo clique ou pinça para aproximar</p>
        </div>
      </div>
    </div>,
    document.body,
  )
}
