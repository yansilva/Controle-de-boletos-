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

// Texto curto do prazo: "venceu há 3 dias", "vence hoje", "amanhã", "em 20 dias"
export function prazoRelativo(dias) {
  if (dias === null) return null
  if (dias < 0) return `venceu há ${-dias} ${-dias === 1 ? 'dia' : 'dias'}`
  if (dias === 0) return 'vence hoje'
  if (dias === 1) return 'amanhã'
  return `em ${dias} dias`
}
