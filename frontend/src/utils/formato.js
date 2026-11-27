// Formatação de números e datas da página Relatórios (spec 2026-11-27, §2 e §6)

const reaisIntl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const inteiroIntl = new Intl.NumberFormat('pt-BR')
const curtoIntl = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })

// "R$ 22.843,35"
export function reais(valor) {
  return reaisIntl.format(Number(valor) || 0)
}

// Forma curta, só para o eixo e o rótulo direto: "R$ 22,8 mil", "R$ 20 mil", "R$ 0"
export function reaisCurto(valor) {
  const n = Number(valor) || 0
  const abs = Math.abs(n)
  if (abs >= 1_000_000) return `R$ ${curtoIntl.format(n / 1_000_000)} mi`
  if (abs >= 1000) return `R$ ${curtoIntl.format(n / 1000)} mil`
  return `R$ ${curtoIntl.format(n)}`
}

// "1 boleto", "19 boletos"
export function boletos(n) {
  const q = Number(n) || 0
  return `${inteiroIntl.format(q)} ${q === 1 ? 'boleto' : 'boletos'}`
}

// "1 pedido", "80 pedidos"
export function pedidos(n) {
  const q = Number(n) || 0
  return `${inteiroIntl.format(q)} ${q === 1 ? 'pedido' : 'pedidos'}`
}

export function inteiro(n) {
  return inteiroIntl.format(Number(n) || 0)
}

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

// "2026-11-30" → "30/11", ou "30/11/2025" quando o ano não é o de `anoAtual`
export function diaMes(iso, anoAtual) {
  if (!iso) return ''
  const [a, m, d] = String(iso).slice(0, 10).split('-')
  const base = `${d}/${m}`
  return anoAtual !== undefined && Number(a) !== anoAtual ? `${base}/${a}` : base
}

// "2026-11" → "nov", com "/25" quando o ano não é o de `anoAtual`
export function mesCurto(ym, anoAtual) {
  const [a, m] = String(ym).split('-').map(Number)
  const base = MESES_CURTOS[m - 1] || ''
  return anoAtual !== undefined && a !== anoAtual ? `${base}/${String(a).slice(2)}` : base
}

// "2026-11" → "novembro de 2026"
export function mesLongo(ym) {
  const [a, m] = String(ym).split('-').map(Number)
  return `${MESES_LONGOS[m - 1] || ''} de ${a}`
}

// "2026-11-23" → "23/11 a 29/11"
export function intervaloDias(inicio, fim, anoAtual) {
  return `${diaMes(inicio, anoAtual)} a ${diaMes(fim, anoAtual)}`
}
