import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, XCircle } from 'lucide-react'

// Aviso único do app. Quem quiser avisar dispara window 'mostrar-aviso' com { mensagem, tipo, acao }.
// `acao` ({ rotulo, onClick }) mostra um botão, como "Desfazer" (15 s); erros ficam 8 s; o resto 2,5 s.
// Pausa com o mouse em cima, com o foco dentro ou com a aba escondida; ao retomar, tem pelo menos 5 s.
const MIN_RESTANTE_MS = 5000

export default function Aviso() {
  const [aviso, setAviso] = useState(null)
  const timers = useRef([])
  const fimRef = useRef(0)
  const restanteRef = useRef(0)
  const pausadoRef = useRef(false)
  const sobRef = useRef(false)
  const focoRef = useRef(false)
  const saindoRef = useRef(false)

  function limpar() {
    timers.current.forEach(clearTimeout)
    timers.current = []
  }

  function agendar(ms) {
    limpar()
    fimRef.current = Date.now() + ms
    saindoRef.current = false
    timers.current = [
      setTimeout(() => { saindoRef.current = true; setAviso(prev => (prev ? { ...prev, saindo: true } : null)) }, ms),
      setTimeout(() => setAviso(null), ms + 300),
    ]
  }

  function pausar() {
    if (pausadoRef.current || timers.current.length === 0) return
    // Já saindo ou com o tempo esgotado: pausar não pode manter um aviso invisível bloqueando cliques
    if (saindoRef.current || Date.now() >= fimRef.current) return
    pausadoRef.current = true
    restanteRef.current = Math.max(0, fimRef.current - Date.now())
    limpar()
  }

  // Retoma se nem o mouse nem o foco estão no aviso; com `forcar` (aba voltou), retoma mesmo assim
  function retomar(forcar = false) {
    if (!pausadoRef.current) return
    if (!forcar && (sobRef.current || focoRef.current)) return
    if (document.visibilityState === 'hidden') return
    pausadoRef.current = false
    agendar(Math.max(restanteRef.current, MIN_RESTANTE_MS))
  }

  // Fecha já (ex.: ao clicar em Desfazer, que dispara a própria ação)
  function fechar() {
    limpar()
    pausadoRef.current = false
    sobRef.current = false
    focoRef.current = false
    setAviso(null)
  }

  useEffect(() => {
    function mostrar(e) {
      const { mensagem, tipo = 'success', acao } = e.detail || {}
      limpar()
      pausadoRef.current = false
      saindoRef.current = false
      const duracao = acao ? 15000 : tipo === 'error' ? 8000 : 2500
      setAviso({ mensagem, tipo, acao })
      if (sobRef.current || focoRef.current || document.visibilityState === 'hidden') {
        pausadoRef.current = true
        restanteRef.current = duracao
      } else {
        agendar(duracao)
      }
    }
    function aoVisibilidade() {
      if (document.visibilityState === 'hidden') pausar()
      else retomar(true)
    }
    window.addEventListener('mostrar-aviso', mostrar)
    document.addEventListener('visibilitychange', aoVisibilidade)
    return () => {
      window.removeEventListener('mostrar-aviso', mostrar)
      document.removeEventListener('visibilitychange', aoVisibilidade)
      limpar()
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
          onMouseEnter={() => { sobRef.current = true; pausar() }}
          onMouseLeave={() => { sobRef.current = false; retomar() }}
          onFocus={() => { focoRef.current = true; pausar() }}
          onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) { focoRef.current = false; retomar() } }}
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
                fechar()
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
