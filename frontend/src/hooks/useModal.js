import { useEffect, useRef } from 'react'

const FOCAVEIS = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

// Foco do modal: entra ao abrir, não escapa com Tab e volta ao elemento que o abriu ao fechar
export function useModalFoco(ativo = true) {
  const ref = useRef(null)

  useEffect(() => {
    if (!ativo || !ref.current) return
    const anterior = document.activeElement
    const caixa = ref.current
    const itens = () => [...caixa.querySelectorAll(FOCAVEIS)].filter(el => el.offsetParent !== null)
    if (!caixa.contains(document.activeElement)) (itens()[0] || caixa).focus({ preventScroll: true })

    const prender = (e) => {
      if (e.key !== 'Tab') return
      // Diálogo aninhado (ex.: visualizador de fotos) cuida do próprio foco; este modal não disputa
      const dialogoAtivo = document.activeElement?.closest?.('[aria-modal="true"]')
      if (dialogoAtivo && dialogoAtivo !== caixa) return
      const lista = itens()
      if (lista.length === 0) { e.preventDefault(); return }
      const primeiro = lista[0]
      const ultimo = lista[lista.length - 1]
      if (e.shiftKey && (document.activeElement === primeiro || !caixa.contains(document.activeElement))) { e.preventDefault(); ultimo.focus() }
      else if (!e.shiftKey && (document.activeElement === ultimo || !caixa.contains(document.activeElement))) { e.preventDefault(); primeiro.focus() }
    }
    document.addEventListener('keydown', prender)
    return () => {
      document.removeEventListener('keydown', prender)
      if (anterior && document.contains(anterior)) anterior.focus({ preventScroll: true })
    }
  }, [ativo])

  return ref
}

// Fechar um formulário alterado pede confirmação antes de descartar o que foi digitado
export function confirmarDescarte(alterado) {
  return !alterado || window.confirm('Descartar as alterações deste formulário?')
}
