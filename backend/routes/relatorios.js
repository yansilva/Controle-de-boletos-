const express = require('express');
const router = express.Router();
const { queryAll, queryOne } = require('../lib/consulta');

// Rota só de leitura: apenas consultas SELECT, sem gravar nada no banco nem em disco.
// Contrato e regras de contagem: .equipe/specs/2026-11-27-relatorios.md, seção 5.

const PERIODOS = { '3m': 3, '6m': 6, '12m': 12 };
const SEMANAS_VENCIMENTO = 8;
const TOP_PRODUTORES = 5;
const FAIXAS = [
  { chave: '0', rotulo: 'No mesmo dia', min: 0, max: 0 },
  { chave: '1', rotulo: '1 dia', min: 1, max: 1 },
  { chave: '2-3', rotulo: '2 a 3 dias', min: 2, max: 3 },
  { chave: '4-7', rotulo: '4 a 7 dias', min: 4, max: 7 },
  { chave: '8-14', rotulo: '8 a 14 dias', min: 8, max: 14 },
  { chave: '15+', rotulo: '15 dias ou mais', min: 15, max: Infinity },
];

// Datas são textos AAAA-MM-DD. A aritmética é em UTC, para não depender do fuso do servidor.
const DIA_MS = 86400000;

function paraData(iso) {
  const [ano, mes, dia] = iso.split('-').map(Number);
  return new Date(Date.UTC(ano, mes - 1, dia));
}

function isoDe(data) {
  return data.toISOString().slice(0, 10);
}

function somarDias(iso, n) {
  const d = paraData(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return isoDe(d);
}

// Dias de calendário entre duas datas (ate − de)
function diasEntre(de, ate) {
  return Math.round((paraData(ate) - paraData(de)) / DIA_MS);
}

// Segunda-feira da semana da data (a semana vai de segunda a domingo)
function segundaDe(iso) {
  const diaDaSemana = paraData(iso).getUTCDay(); // 0 = domingo
  return somarDias(iso, -((diaDaSemana + 6) % 7));
}

// Primeiro dia do mês de uma data
function inicioDoMes(iso) {
  return `${iso.slice(0, 7)}-01`;
}

// Soma meses a partir de um dia 1 (o dia 1 não tem o problema de meses curtos)
function somarMeses(inicioDoMesIso, n) {
  const d = paraData(inicioDoMesIso);
  d.setUTCMonth(d.getUTCMonth() + n);
  return isoDe(d);
}

function fimDoMes(inicioDoMesIso) {
  const d = paraData(inicioDoMesIso);
  return isoDe(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)));
}

function dentro(data, de, ate) {
  return data >= de && data <= ate;
}

// Dinheiro sempre em centavos inteiros; a conversão para reais só na resposta
function centavos(valor) {
  return Math.round(Number(valor || 0) * 100);
}

function reais(c) {
  return c / 100;
}

function soma(acumulador, c) {
  acumulador.quantidade += 1;
  acumulador.centavos += c;
}

// Cada parcela é um boleto, com o valor dividido em partes iguais pelo total de parcelas
// (as n−1 primeiras recebem floor(total/n) e a última recebe o resto). Sem nenhuma parcela
// com data, o pedido é um só boleto, com o valor total e pedidos.data_vencimento.
function boletosDoPedido(pedido, parcelas) {
  const total = centavos(pedido.valor);
  if (parcelas.length > 0 && parcelas.some((pc) => pc.data_vencimento)) {
    const n = parcelas.length;
    const parte = Math.floor(total / n);
    return parcelas.map((pc, i) => ({
      data: pc.data_vencimento || null,
      centavos: i === n - 1 ? total - parte * (n - 1) : parte,
    }));
  }
  return [{ data: pedido.data_vencimento || null, centavos: total }];
}

function montarRelatorio(chave) {
  const N = PERIODOS[chave];
  const { hoje, gerado_em } = queryOne(
    "SELECT date('now', 'localtime') AS hoje, datetime('now', 'localtime') AS gerado_em"
  );

  const inicioMesAtual = inicioDoMes(hoje);
  const inicio = somarMeses(inicioMesAtual, -(N - 1));
  const meses = Array.from({ length: N }, (_, i) => somarMeses(inicioMesAtual, -(N - 1) + i));
  const agrupamento = chave === '3m' ? 'semana' : 'mes';

  // Consultas de leitura; o resto é contado em JavaScript
  const pedidos = queryAll(`
    SELECT id, pedido_tiny, produtor, valor, status, data_vencimento, criado_em,
           date(criado_em) AS criado_dia
    FROM pedidos`);
  const parcelasPorPedido = new Map();
  queryAll(`SELECT pedido_id, numero_parcela, data_vencimento
    FROM pedido_parcelas ORDER BY pedido_id, numero_parcela, id`).forEach((pc) => {
    if (!parcelasPorPedido.has(pc.pedido_id)) parcelasPorPedido.set(pc.pedido_id, []);
    parcelasPorPedido.get(pc.pedido_id).push(pc);
  });
  // JOIN: histórico órfão (de pedido que não existe mais) é ignorado
  const historico = queryAll(`
    SELECT h.pedido_id, h.status_anterior, h.status_novo, date(h.alterado_em) AS dia
    FROM pedido_historico h JOIN pedidos p ON p.id = h.pedido_id
    ORDER BY h.alterado_em, h.id`);

  const pedidoPorId = new Map(pedidos.map((p) => [p.id, p]));

  // Lançamento = a última entrada em DDA Lançado que não veio dos arquivados (regra 5.2-3)
  // Aguardando = a última entrada em Não aparece no Inter
  const lancamentoPorPedido = new Map();
  const aguardandoDesde = new Map();
  historico.forEach((h) => {
    if (h.status_novo === 'dda_lancado' && h.status_anterior !== 'concluido') {
      lancamentoPorPedido.set(h.pedido_id, { dia: h.dia, noCadastro: h.status_anterior === null });
    }
    if (h.status_novo === 'aguardando_dda') {
      aguardandoDesde.set(h.pedido_id, h.dia);
    }
  });
  // Só conta se o status atual ainda for lançado (um lançamento desfeito não conta)
  const lancamentos = [...lancamentoPorPedido.entries()]
    .map(([pid, l]) => ({ ...l, pedido: pedidoPorId.get(pid) }))
    .filter((l) => l.pedido && (l.pedido.status === 'dda_lancado' || l.pedido.status === 'concluido'));

  const pedidosPeriodo = pedidos.filter((p) => dentro(p.criado_dia, inicio, hoje));

  // (A) Vencimentos: boletos em aberto (status diferente de concluido)
  const boletosTodos = pedidos.flatMap((p) =>
    boletosDoPedido(p, parcelasPorPedido.get(p.id) || []).map((b) => ({ ...b, aberto: p.status !== 'concluido' }))
  );
  const boletosAbertos = boletosTodos.filter((b) => b.aberto);

  const segundaHoje = segundaDe(hoje);
  const semanas = Array.from({ length: SEMANAS_VENCIMENTO }, (_, k) => {
    const ini = somarDias(segundaHoje, 7 * k);
    return { inicio: ini, fim: somarDias(ini, 6), quantidade: 0, centavos: 0 };
  });
  const limiteDepois = semanas[SEMANAS_VENCIMENTO - 1].fim;
  const depois = { quantidade: 0, centavos: 0 };
  const semData = { quantidade: 0, centavos: 0 };
  boletosAbertos.forEach((b) => {
    if (!b.data) return soma(semData, b.centavos);
    if (b.data < hoje) return; // vencido não entra em lugar nenhum de (A)
    if (b.data > limiteDepois) return soma(depois, b.centavos);
    const semana = semanas.find((s) => dentro(b.data, s.inicio, s.fim));
    if (semana) soma(semana, b.centavos);
  });

  // (B) Fluxo de cadastros e lançamentos
  let grupos;
  if (agrupamento === 'semana') {
    grupos = [];
    for (let ini = segundaDe(inicio); ini <= segundaHoje; ini = somarDias(ini, 7)) {
      grupos.push({ inicio: ini, fim: somarDias(ini, 6) });
    }
  } else {
    grupos = meses.map((m) => ({
      inicio: m,
      fim: m.slice(0, 7) === hoje.slice(0, 7) ? hoje : fimDoMes(m),
    }));
  }
  const fluxoGrupos = grupos.map((g) => {
    // Só conta a partir do início do período e até hoje
    const lo = g.inicio < inicio ? inicio : g.inicio;
    const hi = g.fim > hoje ? hoje : g.fim;
    return {
      inicio: g.inicio,
      fim: g.fim,
      cadastrados: pedidos.filter((p) => dentro(p.criado_dia, lo, hi)).length,
      lancados: lancamentos.filter((l) => dentro(l.dia, lo, hi)).length,
    };
  });

  // (C) Tempo até o lançamento (sem os lançados no cadastro)
  const lancamentosPeriodo = lancamentos.filter((l) => dentro(l.dia, inicio, hoje));
  const dias = lancamentosPeriodo
    .filter((l) => !l.noCadastro)
    .map((l) => diasEntre(l.pedido.criado_dia, l.dia))
    .sort((a, b) => a - b);
  const nDias = dias.length;
  // Método do posto mais próximo: a posição ceil(p·n), contando a partir de 1
  const percentil = (p) => (nDias ? dias[Math.ceil(p * nDias) - 1] : null);

  const parados = pedidos
    .filter((p) => p.status === 'aguardando_dda')
    .map((p) => {
      const desde = aguardandoDesde.get(p.id) || p.criado_dia;
      return {
        id: p.id,
        pedido_tiny: p.pedido_tiny,
        produtor: (p.produtor || '').trim() || null,
        valor: reais(centavos(p.valor)),
        desde,
        dias: diasEntre(desde, hoje),
        _c: centavos(p.valor),
      };
    })
    .sort((a, b) => b.dias - a.dias || b._c - a._c)
    .map(({ _c, ...item }) => item);

  // Valor cadastrado por mês (total do pedido, pela data de cadastro)
  const cadastroPorMes = new Map(meses.map((m) => [m.slice(0, 7), { quantidade: 0, centavos: 0 }]));
  let totalCentavosPeriodo = 0;
  pedidosPeriodo.forEach((p) => {
    const c = centavos(p.valor);
    totalCentavosPeriodo += c;
    const acc = cadastroPorMes.get(p.criado_dia.slice(0, 7));
    if (acc) soma(acc, c);
  });

  // Valor por vencimento (anexo 5.5): todos os status, parcelas divididas em centavos.
  // Janela: do início do período até o último mês com vencimento conhecido, no máximo
  // 12 meses depois do mês atual. O que passar disso vai em "depois".
  const mesAtual = hoje.slice(0, 7);
  const limiteFuturo = somarMeses(inicioMesAtual, 12).slice(0, 7);
  const ultimoMesConhecido = boletosTodos.reduce(
    (maior, b) => (b.data && b.data.slice(0, 7) > maior ? b.data.slice(0, 7) : maior),
    mesAtual
  );
  const ultimoMesJanela = ultimoMesConhecido < limiteFuturo ? ultimoMesConhecido : limiteFuturo;
  const mesesVencimento = [];
  for (let m = inicio; m.slice(0, 7) <= ultimoMesJanela; m = somarMeses(m, 1)) {
    mesesVencimento.push(m.slice(0, 7));
  }
  const vencimentoPorMes = new Map(mesesVencimento.map((m) => [m, { quantidade: 0, centavos: 0 }]));
  const semDataVencimentoMes = { quantidade: 0, centavos: 0 };
  const depoisVencimento = { quantidade: 0, centavos: 0 };
  boletosTodos.forEach((b) => {
    if (!b.data) return soma(semDataVencimentoMes, b.centavos);
    const mes = b.data.slice(0, 7);
    if (mes > ultimoMesJanela) return soma(depoisVencimento, b.centavos);
    const acc = vencimentoPorMes.get(mes);
    if (acc) soma(acc, b.centavos); // antes do início do período não entra
  });

  // Produtores: agrupados pelo nome sem espaços nas pontas e em minúsculas, feito em JavaScript
  // de propósito. O LOWER/TRIM do SQLite só tira o espaço comum e só baixa letras ASCII; o
  // trim() daqui tira todo tipo de espaço e o toLowerCase() baixa também as maiúsculas com
  // acento ("MÁRIO" e "Mário" viram o mesmo produtor). A grafia mostrada é a do pedido mais recente.
  const porProdutor = new Map();
  pedidosPeriodo.forEach((p) => {
    const chaveProdutor = (p.produtor || '').trim().toLowerCase();
    const g = porProdutor.get(chaveProdutor) || { chave: chaveProdutor, ultimo: null, quantidade: 0, centavos: 0 };
    soma(g, centavos(p.valor));
    if (!g.ultimo || p.criado_em > g.ultimo.criado_em || (p.criado_em === g.ultimo.criado_em && p.id > g.ultimo.id)) {
      g.ultimo = p;
    }
    porProdutor.set(chaveProdutor, g);
  });
  const listaProdutores = [...porProdutor.values()]
    .map((g) => ({
      nome: g.chave === '' ? 'Sem produtor' : (g.ultimo.produtor || '').trim(),
      quantidade: g.quantidade,
      centavos: g.centavos,
    }))
    .sort((a, b) => b.centavos - a.centavos || b.quantidade - a.quantidade || a.nome.localeCompare(b.nome, 'pt-BR'));
  const resto = listaProdutores.slice(TOP_PRODUTORES);
  const somaResto = resto.reduce((acc, g) => ({ quantidade: acc.quantidade + g.quantidade, centavos: acc.centavos + g.centavos }), { quantidade: 0, centavos: 0 });

  const formatar = (acc) => ({ quantidade: acc.quantidade, valor: reais(acc.centavos) });
  const mesesFormatados = (mapa) => meses.map((m) => ({ mes: m.slice(0, 7), ...formatar(mapa.get(m.slice(0, 7))) }));
  const somaMeses = (mapa) => [...mapa.values()].reduce((acc, v) => ({ quantidade: acc.quantidade + v.quantidade, centavos: acc.centavos + v.centavos }), { quantidade: 0, centavos: 0 });

  const totalVencimentoMeses = somaMeses(vencimentoPorMes);

  return {
    gerado_em,
    hoje,
    periodo: { chave, inicio, fim: hoje, agrupamento },
    vencimentos: {
      semanas: semanas.map((s) => ({ inicio: s.inicio, fim: s.fim, ...formatar(s) })),
      sem_data: formatar(semData),
      depois: formatar(depois),
    },
    fluxo: {
      agrupamento,
      grupos: fluxoGrupos,
      total_cadastrados: pedidosPeriodo.length,
      total_lancados: lancamentosPeriodo.length,
    },
    tempo_lancamento: {
      faixas: FAIXAS.map((f) => ({
        chave: f.chave,
        rotulo: f.rotulo,
        quantidade: dias.filter((d) => d >= f.min && d <= f.max).length,
      })),
      total: nDias,
      mediana_dias: percentil(0.5),
      p90_dias: percentil(0.9),
      maximo_dias: nDias ? dias[nDias - 1] : null,
      lancados_no_cadastro: lancamentosPeriodo.filter((l) => l.noCadastro).length,
      parados,
    },
    valor_mensal: {
      meses: mesesFormatados(cadastroPorMes),
      total_valor: reais(totalCentavosPeriodo),
      total_quantidade: pedidosPeriodo.length,
    },
    valor_mensal_vencimento: {
      meses: mesesVencimento.map((mes) => ({
        mes,
        ...formatar(vencimentoPorMes.get(mes)),
        atual: mes === mesAtual,
        futuro: mes > mesAtual,
      })),
      total_valor: reais(totalVencimentoMeses.centavos),
      total_quantidade: totalVencimentoMeses.quantidade,
      sem_data: formatar(semDataVencimentoMes),
      depois: depoisVencimento.quantidade > 0 ? formatar(depoisVencimento) : null,
    },
    produtores: {
      lista: listaProdutores.slice(0, TOP_PRODUTORES).map((g) => ({
        nome: g.nome,
        quantidade: g.quantidade,
        valor: reais(g.centavos),
      })),
      outros: listaProdutores.length > TOP_PRODUTORES
        ? { produtores: resto.length, quantidade: somaResto.quantidade, valor: reais(somaResto.centavos) }
        : null,
      total_valor: reais(totalCentavosPeriodo),
    },
  };
}

// GET /api/relatorios?periodo=3m|6m|12m — Dados da página Relatórios (só leitura)
router.get('/', (req, res) => {
  try {
    const chave = req.query.periodo === undefined ? '3m' : req.query.periodo;
    if (typeof chave !== 'string' || !Object.prototype.hasOwnProperty.call(PERIODOS, chave)) {
      return res.status(400).json({ error: 'Período inválido: use 3m, 6m ou 12m' });
    }
    res.json(montarRelatorio(chave));
  } catch (error) {
    console.error('Erro ao montar relatórios:', error);
    res.status(500).json({ error: 'Erro ao montar os relatórios' });
  }
});

module.exports = router;
