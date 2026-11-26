// Prazo de vencimento, usado pela tela Hoje e pelo Detalhe do pedido
const MS_DIA = 86400000

// Data que vale para o prazo: a efetiva (parcela) ou a do pedido
export const vencimentoDe = (p) => p.data_vencimento_efetiva || p.data_vencimento || null

// Dias entre hoje e o vencimento (negativo = vencido); null quando não há data ou a data é impossível
export function diasAte(venc) {
  if (!venc) return null
  const [a, m, d] = String(venc).slice(0, 10).split('-').map(Number)
  const alvo = new Date(a, m - 1, d)
  // Data impossível (ex.: 2026-02-30) vira outro dia no Date: não aceita, para não cair em nenhum recorte
  if (alvo.getFullYear() !== a || alvo.getMonth() !== m - 1 || alvo.getDate() !== d) return null
  const hoje = new Date()
  hoje.setHours(0, 0, 0, 0)
  const dias = Math.round((alvo - hoje) / MS_DIA)
  return Number.isFinite(dias) ? dias : null
}

// Texto e cor do prazo: "Vence em 20 dias", "Venceu há 3 dias", "Aguardando o DDA"
export function textoPrazo(dias) {
  if (dias === null) return { texto: 'Aguardando o DDA', cor: 'text-[var(--color-text-secondary)]' }
  if (dias < 0) return { texto: `Venceu há ${-dias} ${-dias === 1 ? 'dia' : 'dias'}`, cor: 'text-[var(--color-danger)]' }
  if (dias === 0) return { texto: 'Vence hoje', cor: 'text-[var(--color-warning)]' }
  if (dias === 1) return { texto: 'Vence amanhã', cor: 'text-[var(--color-warning)]' }
  if (dias <= 3) return { texto: `Vence em ${dias} dias`, cor: 'text-[var(--color-warning)]' }
  return { texto: `Vence em ${dias} dias`, cor: 'text-[var(--color-text-soft)]' }
}

// Data curta: dd/mm, com /aaaa só quando o ano não é o atual. Sem data válida, null
export function dataVencimento(venc) {
  if (!venc || diasAte(venc) === null) return null
  const [a, m, d] = String(venc).slice(0, 10).split('-')
  const ano = Number(a) === new Date().getFullYear() ? '' : `/${a}`
  return `${d}/${m}${ano}`
}

// Data por extenso para o nome acessível: "16 de dezembro"; com o ano quando não é o atual
export function dataPorExtenso(venc) {
  if (!venc || diasAte(venc) === null) return null
  const [a, m, d] = String(venc).slice(0, 10).split('-').map(Number)
  const opcoes = { day: 'numeric', month: 'long' }
  if (a !== new Date().getFullYear()) opcoes.year = 'numeric'
  return new Date(a, m - 1, d).toLocaleDateString('pt-BR', opcoes)
}
