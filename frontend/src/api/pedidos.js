const API_BASE = '/api/pedidos';

export async function listarPedidos(filtros = {}) {
  const params = new URLSearchParams();
  Object.entries(filtros).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      params.append(key, value);
    }
  });
  const queryString = params.toString();
  const url = queryString ? `${API_BASE}?${queryString}` : API_BASE;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Erro ao listar pedidos');
  return res.json();
}

export async function buscarPedido(id) {
  const res = await fetch(`${API_BASE}/${id}`);
  if (!res.ok) throw new Error('Pedido não encontrado');
  return res.json();
}

export async function criarPedido(dados) {
  const res = await fetch(API_BASE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dados),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || 'Erro ao criar pedido');
  }
  return res.json();
}

export async function editarPedido(id, dados) {
  const res = await fetch(`${API_BASE}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dados),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || 'Erro ao editar pedido');
  }
  return res.json();
}

export async function atualizarStatus(id, status) {
  const res = await fetch(`${API_BASE}/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || 'Erro ao atualizar status');
  }
  return res.json();
}

export async function atualizarAtencao(id, atencao) {
  const res = await fetch(`${API_BASE}/${id}/atencao`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ atencao }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || 'Erro ao atualizar atenção');
  }
  return res.json();
}

export async function excluirPedido(id) {
  const res = await fetch(`${API_BASE}/${id}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error('Erro ao excluir pedido');
  return res.json();
}

export async function buscarHistorico(id) {
  const res = await fetch(`${API_BASE}/${id}/historico`);
  if (!res.ok) throw new Error('Erro ao buscar histórico');
  return res.json();
}

export async function listarProdutores() {
  const res = await fetch(`${API_BASE}/produtores`);
  if (!res.ok) throw new Error('Erro ao listar produtores');
  return res.json();
}

export async function listarArquivados(busca = '') {
  const params = new URLSearchParams();
  if (busca) params.append('busca', busca);
  const qs = params.toString();
  const res = await fetch(qs ? `${API_BASE}/arquivados?${qs}` : `${API_BASE}/arquivados`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Erro ao listar arquivados');
  }
  return res.json();
}

export async function excluirArquivados(ids) {
  const res = await fetch(`${API_BASE}/arquivados/excluir`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Erro ao excluir arquivados');
  }
  return res.json();
}

export async function restaurarPedido(id) {
  const res = await fetch(`${API_BASE}/${id}/restaurar`, { method: 'POST' });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Erro ao restaurar pedido');
  }
  return res.json();
}

// Fotos de NF e boleto (anexos do pedido)
const ANEXOS_API = '/api/anexos';

export async function listarAnexos(pedidoId) {
  const res = await fetch(`${API_BASE}/${pedidoId}/anexos`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Erro ao listar fotos');
  }
  return res.json();
}

export async function enviarAnexo(pedidoId, tipo, blob, nome) {
  const params = new URLSearchParams({ tipo, nome });
  const res = await fetch(`${API_BASE}/${pedidoId}/anexos?${params}`, {
    method: 'POST',
    headers: { 'Content-Type': blob.type || 'image/jpeg' },
    body: blob,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Erro ao enviar foto');
  }
  return res.json();
}

export async function excluirAnexo(anexoId) {
  const res = await fetch(`${ANEXOS_API}/${anexoId}`, { method: 'DELETE' });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Erro ao excluir foto');
  }
  return res.json();
}

export function urlAnexo(anexoId) {
  return `${ANEXOS_API}/${anexoId}/arquivo`;
}

// Helpers de formatação
export const STATUS_MAP = {
  falta_dda: { label: 'Falta o DDA', color: 'red' },
  aguardando_dda: { label: 'Não aparece no Inter', color: 'yellow' },
  dda_lancado: { label: 'DDA Lançado', color: 'green' },
  concluido: { label: 'Arquivado', color: 'default' },
};

export const COLUNAS_ORDER = ['falta_dda', 'aguardando_dda', 'dda_lancado'];
export function formatarValor(valor) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(valor);
}

export function formatarData(dataStr) {
  if (!dataStr) return '';
  const data = new Date(dataStr);
  return data.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatarDataCurta(dataStr) {
  if (!dataStr) return '';
  const data = new Date(dataStr);
  return data.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

// Data pura (AAAA-MM-DD) sem fuso: new Date('2026-10-21') vira UTC e mostra o dia anterior no Brasil
export function formatarDataVencimento(dataStr) {
  if (!dataStr) return '';
  const [ano, mes, dia] = String(dataStr).slice(0, 10).split('-');
  return `${dia}/${mes}/${ano}`;
}

export function calcularValorParcela(valorTotal, parcelamentoStr) {
  if (!valorTotal || !parcelamentoStr) return null;
  
  let numParcelas = 1;

  // Suporte para formato numérico simples (ex: "3", 3)
  const numSimples = parseInt(parcelamentoStr, 10);
  if (!isNaN(numSimples) && numSimples > 1 && String(numSimples) === String(parcelamentoStr).trim()) {
    numParcelas = numSimples;
  } else {
    // Formato antigo: "1/3", "2/5", "3x"
    const matchFraction = parcelamentoStr.toString().match(/\/\s*(\d+)/);
    if (matchFraction && matchFraction[1]) {
      numParcelas = parseInt(matchFraction[1], 10);
    } else {
      const matchTimes = parcelamentoStr.toString().match(/^(\d+)/);
      if (matchTimes && matchTimes[1]) {
        numParcelas = parseInt(matchTimes[1], 10);
      }
    }
  }

  if (numParcelas > 1) {
    return {
      numero: numParcelas,
      valorDaParcela: valorTotal / numParcelas
    };
  }
  return null;
}

// "#" só faz sentido para número de pedido; nomes livres ("Gelox") aparecem sem o prefixo
export function rotuloPedido(tiny) {
  return /^\d+$/.test(String(tiny)) ? '#' + tiny : String(tiny ?? '')
}
