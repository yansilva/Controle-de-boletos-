import { useState, useEffect, useCallback, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useModalFoco } from '../hooks/useModal'
import { listarAnexos, enviarAnexo, excluirAnexo, urlAnexo } from '../api/pedidos'
import { comprimirImagem } from '../api/imagens'
import { Plus, Trash2, X, Loader2, ChevronLeft, ChevronRight } from 'lucide-react'

export const MAX_FOTOS_POR_TIPO = 6

export const TIPOS_FOTO = [
  { tipo: 'nf', titulo: 'Foto da NF', descricao: 'foto da NF' },
  { tipo: 'boleto', titulo: 'Foto do boleto', descricao: 'foto do boleto' },
]

const botaoSecundario = 'min-h-11 md:min-h-8 px-3 rounded-lg inline-flex items-center gap-2 text-sm font-medium text-[var(--color-text-soft)] border border-[rgba(255,255,255,0.12)] hover:text-white hover:border-[rgba(255,255,255,0.25)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] transition-colors disabled:opacity-40 disabled:pointer-events-none'

const botaoIcone = 'min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md flex items-center justify-center text-[var(--color-text-secondary)] hover:text-white hover:bg-[var(--color-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] transition-colors'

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
        <Loader2 size={18} className="animate-spin text-[var(--color-accent)]" aria-hidden="true" />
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
                          className="block w-full aspect-square rounded-lg overflow-hidden border border-[rgba(255,255,255,0.08)] bg-[var(--color-background)] hover:border-[rgba(255,255,255,0.25)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] transition-colors">
                          <img src={urlAnexo(foto.id)} alt={rotulo} loading="lazy" className="w-full h-full object-cover" />
                        </button>
                        {confirmando && (
                          <div role="group" aria-label={`Confirmar exclusão da ${descricao} ${idx + 1}`}
                            className="absolute inset-0 rounded-lg bg-[rgba(0,0,0,0.85)] flex flex-col items-center justify-center gap-2 p-1">
                            <p className="text-xs font-semibold text-white">Excluir?</p>
                            <div className="flex gap-1.5">
                              <button type="button" autoFocus onClick={() => setConfirmandoId(null)}
                                className="min-h-11 min-w-11 md:min-h-8 md:min-w-8 px-2 rounded-md text-xs font-semibold text-white border border-[rgba(255,255,255,0.2)] hover:bg-[rgba(255,255,255,0.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]">
                                Não
                              </button>
                              <button type="button" onClick={() => excluir(foto)}
                                className="min-h-11 min-w-11 md:min-h-8 md:min-w-8 px-2 rounded-md text-xs font-semibold text-white bg-[var(--color-danger)] hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]">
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
                          <Loader2 size={18} className="animate-spin text-[var(--color-accent)]" aria-hidden="true" />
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

// Visualizador em tela cheia. Vai para o body (portal) porque o diálogo de baixo usa transform,
// que prenderia um position: fixed dentro da própria caixa.
function VisualizadorFoto({ titulo, fotos, indice, onNavegar, onFechar }) {
  const caixaRef = useModalFoco()
  const foto = fotos[indice]
  const total = fotos.length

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
    }
  }

  if (!foto) return null

  return createPortal(
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-3 md:p-6 bg-[rgba(0,0,0,0.92)]" onClick={onFechar}>
      <div ref={caixaRef} role="dialog" aria-modal="true" aria-label="Foto ampliada"
        onKeyDown={handleKeyDown} onClick={(e) => e.stopPropagation()}
        className="relative w-full h-full max-w-5xl flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3 shrink-0">
          <p className="text-sm font-semibold text-white">{titulo} {indice + 1} de {total}</p>
          <button type="button" onClick={onFechar}
            className="min-h-11 md:min-h-8 px-3 rounded-lg inline-flex items-center gap-2 text-sm font-semibold text-white border border-[rgba(255,255,255,0.16)] hover:bg-[rgba(255,255,255,0.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] transition-colors">
            <X size={18} aria-hidden="true" />
            Fechar
          </button>
        </div>

        <div className="flex-1 min-h-0 flex items-center gap-2 md:gap-4">
          <button type="button" onClick={() => onNavegar(-1)} disabled={indice === 0} aria-label="Foto anterior"
            className="shrink-0 min-h-11 min-w-11 md:min-h-10 md:min-w-10 rounded-full flex items-center justify-center text-white bg-[rgba(255,255,255,0.08)] hover:bg-[rgba(255,255,255,0.16)] disabled:opacity-30 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] transition-colors">
            <ChevronLeft size={24} aria-hidden="true" />
          </button>

          <div className="relative flex-1 min-w-0 h-full">
            <img key={foto.id} src={urlAnexo(foto.id)} alt={`${titulo} ${indice + 1} de ${total}`}
              className="absolute inset-0 w-full h-full object-contain" />
          </div>

          <button type="button" onClick={() => onNavegar(1)} disabled={indice >= total - 1} aria-label="Próxima foto"
            className="shrink-0 min-h-11 min-w-11 md:min-h-10 md:min-w-10 rounded-full flex items-center justify-center text-white bg-[rgba(255,255,255,0.08)] hover:bg-[rgba(255,255,255,0.16)] disabled:opacity-30 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] transition-colors">
            <ChevronRight size={24} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
