import { useState, useEffect, useRef } from 'react'
import { Plus, X } from 'lucide-react'
import { MAX_FOTOS_POR_TIPO, TIPOS_FOTO } from './Anexos'

const botaoSecundario = 'min-h-11 md:min-h-8 px-3 rounded-lg inline-flex items-center gap-2 text-sm font-medium text-[var(--color-text-soft)] border border-[rgba(255,255,255,0.12)] hover:text-white hover:border-[rgba(255,255,255,0.25)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] transition-colors disabled:opacity-40 disabled:pointer-events-none'

// Fotos escolhidas antes de o pedido existir. O estado vive no pai: arquivos = [{ tipo, file, previewUrl }]
export default function AnexosPendentes({ arquivos, onChange }) {
  const [aviso, setAviso] = useState('')
  const urlsRef = useRef(new Set())
  const inputsRef = { nf: useRef(null), boleto: useRef(null) }

  // Libera as prévias que saíram da lista (removidas ou limpas pelo pai)
  useEffect(() => {
    const atuais = new Set(arquivos.map(a => a.previewUrl))
    urlsRef.current.forEach((url) => {
      if (!atuais.has(url)) {
        URL.revokeObjectURL(url)
        urlsRef.current.delete(url)
      }
    })
    atuais.forEach(url => urlsRef.current.add(url))
  }, [arquivos])

  // Ao desmontar (ex.: modal fechado), libera todas as prévias
  useEffect(() => {
    const urls = urlsRef.current
    return () => {
      urls.forEach(url => URL.revokeObjectURL(url))
      urls.clear()
    }
  }, [])

  function handleArquivos(tipo, e) {
    // Copia a lista antes de limpar o input, senão a seleção some
    const escolhidos = Array.from(e.target.files || [])
    e.target.value = ''
    if (escolhidos.length === 0) return

    const ocupadas = arquivos.filter(a => a.tipo === tipo).length
    const vagas = Math.max(0, MAX_FOTOS_POR_TIPO - ocupadas)
    const aceitos = escolhidos.slice(0, vagas)
    setAviso(escolhidos.length > aceitos.length
      ? `Limite de ${MAX_FOTOS_POR_TIPO} fotos por tipo: ${escolhidos.length - aceitos.length} foto(s) não foram adicionadas.`
      : '')

    if (aceitos.length > 0) {
      onChange([
        ...arquivos,
        ...aceitos.map(file => ({ tipo, file, previewUrl: URL.createObjectURL(file) })),
      ])
    }
  }

  function remover(previewUrl) {
    setAviso('')
    onChange(arquivos.filter(a => a.previewUrl !== previewUrl))
  }

  return (
    <div className="space-y-6">
      {aviso && <p role="alert" className="text-sm text-[#FCA5A5]">{aviso}</p>}

      {TIPOS_FOTO.map(({ tipo, titulo, descricao }) => {
        const fotos = arquivos.filter(a => a.tipo === tipo)
        const cheio = fotos.length >= MAX_FOTOS_POR_TIPO

        return (
          <section key={tipo} aria-labelledby={`pendentes-${tipo}`}>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <h4 id={`pendentes-${tipo}`} className="text-sm font-semibold text-white">
                {titulo} <span className="text-xs font-normal text-[var(--color-text-secondary)]">{fotos.length} de {MAX_FOTOS_POR_TIPO}</span>
              </h4>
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
            </div>

            {fotos.length === 0 ? (
              <p className="text-sm text-[var(--color-text-secondary)] text-center py-6 rounded-xl border border-dashed border-[rgba(255,255,255,0.08)]">
                Nenhuma foto
              </p>
            ) : (
              <ul className="grid grid-cols-3 md:grid-cols-4 gap-3">
                {fotos.map((a, idx) => (
                  <li key={a.previewUrl}>
                    <div className="w-full aspect-square rounded-lg overflow-hidden border border-[rgba(255,255,255,0.08)] bg-[var(--color-background)]">
                      <img src={a.previewUrl} alt={`${titulo} ${idx + 1} de ${fotos.length}`} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex justify-end mt-1">
                      <button type="button" aria-label={`Remover ${descricao} ${idx + 1}`} title="Remover foto"
                        onClick={() => remover(a.previewUrl)}
                        className="min-h-11 min-w-11 md:min-h-8 md:min-w-8 rounded-md flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-danger)] hover:bg-[var(--color-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] transition-colors">
                        <X size={16} aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )
      })}
    </div>
  )
}
