import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, XCircle } from 'lucide-react'

// Aviso único do app. Quem quiser avisar dispara window 'mostrar-aviso' com { mensagem, tipo, acao }.
// `acao` ({ rotulo, onClick }) mostra um botão, como "Desfazer" (15 s); erros ficam 8 s; o resto 2,5 s.
export default function Aviso() {
  const [aviso, setAviso] = useState(null)
  const timers = useRef([])

  useEffect(() => {
    function mostrar(e) {
      const { mensagem, tipo = 'success', acao } = e.detail || {}
      timers.current.forEach(clearTimeout)
      const duracao = acao ? 15000 : tipo === 'error' ? 8000 : 2500
      setAviso({ mensagem, tipo, acao })
      timers.current = [
        setTimeout(() => setAviso(prev => prev ? { ...prev, saindo: true } : null), duracao),
        setTimeout(() => setAviso(null), duracao + 300),
      ]
    }
    window.addEventListener('mostrar-aviso', mostrar)
    return () => {
      window.removeEventListener('mostrar-aviso', mostrar)
      timers.current.forEach(clearTimeout)
    }
  }, [])

  const textoLido = aviso
    ? aviso.acao ? `${aviso.mensagem} Desfazer disponível no aviso.` : aviso.mensagem
    : ''

  return (
    <>
      {/* Regiões ao vivo persistentes: anunciam o aviso para leitores de tela */}
      <div role="status" aria-live="polite" className="sr-only">
        {aviso?.tipo === 'success' ? textoLido : ''}
      </div>
      <div role="alert" aria-live="assertive" className="sr-only">
        {aviso && aviso.tipo !== 'success' ? textoLido : ''}
      </div>

      {aviso && (
        <div aria-hidden={aviso.acao ? undefined : 'true'}
          className={`fixed bottom-24 left-4 right-4 md:bottom-8 md:left-auto md:right-8 md:max-w-md z-50 px-5 py-4 rounded-xl text-sm font-medium shadow-2xl flex items-center gap-3 border bg-[var(--color-card)] ${
            aviso.tipo === 'success'
              ? 'text-[var(--color-success)] border-[var(--color-success)]/40'
              : 'text-[var(--color-danger)] border-[var(--color-danger)]/40'
          } ${aviso.saindo ? 'animate-fade-out-down' : 'animate-fade-in-up'}`}>
          {aviso.tipo === 'success' ? <CheckCircle2 size={18} className="shrink-0" aria-hidden="true" /> : <XCircle size={18} className="shrink-0" aria-hidden="true" />}
          <span className="min-w-0">{aviso.mensagem}</span>
          {aviso.acao && (
            <button type="button"
              onClick={() => {
                const fazer = aviso.acao.onClick
                // O botão some com o aviso: o foco vai para o h2 da lista (tela Hoje) ou para o conteúdo
                const alvo = document.getElementById('titulo-lista') || document.getElementById('conteudo')
                alvo?.focus()
                setAviso(null)
                fazer()
              }}
              className="ml-auto shrink-0 min-h-11 md:min-h-8 px-3 rounded-lg text-sm font-semibold text-white bg-[rgba(255,255,255,0.12)] hover:bg-[rgba(255,255,255,0.2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white transition-colors">
              {aviso.acao.rotulo}
            </button>
          )}
        </div>
      )}
    </>
  )
}
