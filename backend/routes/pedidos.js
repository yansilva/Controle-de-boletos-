const express = require('express');
const router = express.Router();
const { getDB, saveDB, tamanhoBanco } = require('../db');
const { removerAnexosDosPedidos } = require('./anexos');

const STATUSES_VALIDOS = ['falta_dda', 'aguardando_dda', 'dda_lancado', 'concluido'];

// Data de vencimento: vazia (sem vencimento) ou AAAA-MM-DD real. Ex.: 2026-02-30 é recusada.
// Devolve true quando a data é inválida.
function dataInvalida(valor) {
  if (valor === null || valor === undefined || valor === '') return false;
  if (typeof valor !== 'string') return true;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  if (!m) return true;
  const [ano, mes, dia] = m.slice(1).map(Number);
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  return d.getUTCFullYear() !== ano || d.getUTCMonth() !== mes - 1 || d.getUTCDate() !== dia;
}

// Procura a primeira data inválida no pedido e nas parcelas. Devolve o valor recusado, ou undefined se tudo estiver certo.
function primeiraDataInvalida(dataPedido, parcelas) {
  if (dataInvalida(dataPedido)) return dataPedido;
  if (Array.isArray(parcelas)) {
    for (const p of parcelas) {
      const valor = p ? p.data_vencimento : undefined;
      if (dataInvalida(valor)) return valor;
    }
  }
  return undefined;
}

// Dígitos do boleto são obrigatórios só quando não há parcelamento (menos de 2 parcelas).
// Com 2 ou mais parcelas, cada parcela tem os seus dígitos e o pedido pode ficar sem.
function digitosObrigatorios(parcelas) {
  return !(Array.isArray(parcelas) && parcelas.length >= 2);
}

// Helper para converter resultado sql.js para array de objetos
function queryAll(sql, params = []) {
  const db = getDB();
  const stmt = db.prepare(sql);
  if (params.length) stmt.bind(params);

  const results = [];
  while (stmt.step()) {
    results.push(stmt.getAsObject());
  }
  stmt.free();
  return results;
}

function queryOne(sql, params = []) {
  const results = queryAll(sql, params);
  return results.length > 0 ? results[0] : null;
}

function runSQL(sql, params = []) {
  const db = getDB();
  db.run(sql, params);
  // Captura o last_insert_rowid ANTES do saveDB, pois saveDB() reseta esse valor no sql.js
  const stmt = db.prepare('SELECT last_insert_rowid() as id');
  stmt.step();
  const lastId = stmt.getAsObject().id;
  stmt.free();
  saveDB();
  return lastId;
}

// Agrupa várias gravações: ou todas valem, ou nenhuma (ROLLBACK). O arquivo é salvo uma vez, no fim.
// Sem isso, uma falha no meio de "apaga as parcelas e insere de novo" deixava o pedido sem parcelas.
function emTransacao(fn) {
  const db = getDB();
  db.run('BEGIN');
  try {
    const resultado = fn(db);
    db.run('COMMIT');
    saveDB();
    return resultado;
  } catch (error) {
    db.run('ROLLBACK');
    throw error;
  }
}

function getLastInsertId() {
  const db = getDB();
  const stmt = db.prepare('SELECT last_insert_rowid() as id');
  stmt.step();
  const lastId = stmt.getAsObject().id;
  stmt.free();
  return lastId;
}

// Helper para buscar parcelas de um pedido
function getParcelas(pedidoId) {
  return queryAll(
    'SELECT * FROM pedido_parcelas WHERE pedido_id = ? ORDER BY numero_parcela ASC',
    [pedidoId]
  );
}

// Helper para salvar parcelas de um pedido; roda dentro de emTransacao, que salva o arquivo no fim
function saveParcelas(db, pedidoId, parcelas) {
  // Deletar parcelas existentes
  db.run('DELETE FROM pedido_parcelas WHERE pedido_id = ?', [pedidoId]);
  // Inserir novas parcelas
  if (parcelas && Array.isArray(parcelas)) {
    parcelas.forEach((p) => {
      db.run(
        'INSERT INTO pedido_parcelas (pedido_id, numero_parcela, digitos_boleto, data_vencimento) VALUES (?, ?, ?, ?)',
        [pedidoId, p.numero_parcela, p.digitos_boleto || null, p.data_vencimento || null]
      );
    });
  }
}

// GET /api/pedidos/produtores — Listar produtores únicos para autocomplete
router.get('/produtores', (req, res) => {
  try {
    const produtores = queryAll(
      "SELECT DISTINCT produtor FROM pedidos WHERE produtor IS NOT NULL AND produtor != '' ORDER BY produtor ASC"
    );
    res.json(produtores.map(p => p.produtor));
  } catch (error) {
    console.error('Erro ao listar produtores:', error);
    res.status(500).json({ error: 'Erro ao listar produtores' });
  }
});

// Data final do pagamento: a última parcela, ou a data do pedido quando não há parcelas com data.
// Pedido parcelado só deixa de estar "em andamento" depois da última parcela.
const DATA_FINAL = `COALESCE(
  (SELECT MAX(pp.data_vencimento) FROM pedido_parcelas pp
    WHERE pp.pedido_id = pedidos.id AND pp.data_vencimento IS NOT NULL AND pp.data_vencimento != ''),
  NULLIF(pedidos.data_vencimento, '')
)`;

// Passou do prazo: fica no quadro no dia da data final e no dia seguinte, e vai para os arquivados a partir daí
const PASSOU_DO_PRAZO = `${DATA_FINAL} IS NOT NULL AND date(${DATA_FINAL}, '+1 day') < date('now', 'localtime')`;

// Um pedido restaurado dos arquivados fica no quadro por este número de dias antes de poder ser arquivado de novo
const DIAS_APOS_RESTAURAR = 7;
const SEM_RESTAURO_RECENTE = `(pedidos.restaurado_em IS NULL OR date(pedidos.restaurado_em, '+${DIAS_APOS_RESTAURAR} day') < date('now', 'localtime'))`;

// Arquiva os "DDA Lançado" que passaram do prazo e registra cada troca no histórico.
// Roda ao iniciar o servidor e de hora em hora, nunca dentro de uma leitura.
function arquivarVencidos() {
  const db = getDB();
  const ids = queryAll(`SELECT id FROM pedidos WHERE status = 'dda_lancado' AND ${PASSOU_DO_PRAZO} AND ${SEM_RESTAURO_RECENTE}`).map(r => r.id);
  if (ids.length === 0) return 0;
  ids.forEach((id) => {
    db.run(`UPDATE pedidos SET status = 'concluido', atualizado_em = datetime('now', 'localtime') WHERE id = ?`, [id]);
    db.run(`INSERT INTO pedido_historico (pedido_id, status_anterior, status_novo) VALUES (?, 'dda_lancado', 'concluido')`, [id]);
  });
  saveDB();
  return ids.length;
}

// GET /api/pedidos/arquivados — Pedidos arquivados (fora do quadro) e o espaço que ocupam
router.get('/arquivados', (req, res) => {
  try {
    const { busca } = req.query;
    let sql = `SELECT id, pedido_tiny, numero_nf, valor, produtor, parcelamento, atualizado_em,
        ${DATA_FINAL} AS data_final,
        (SELECT COUNT(*) FROM pedido_anexos a WHERE a.pedido_id = pedidos.id) AS qtd_fotos,
        (SELECT COALESCE(SUM(a.tamanho), 0) FROM pedido_anexos a WHERE a.pedido_id = pedidos.id) AS bytes_fotos
      FROM pedidos WHERE status = 'concluido'`;
    const params = [];
    if (busca) {
      sql += ' AND (pedido_tiny LIKE ? OR numero_nf LIKE ? OR produtor LIKE ?)';
      const termo = `%${busca}%`;
      params.push(termo, termo, termo);
    }
    sql += ' ORDER BY atualizado_em DESC, id DESC';
    const itens = queryAll(sql, params);
    const total = queryOne("SELECT COUNT(*) AS n FROM pedidos WHERE status = 'concluido'").n;
    const bytesFotos = queryOne(
      "SELECT COALESCE(SUM(a.tamanho), 0) AS n FROM pedido_anexos a JOIN pedidos p ON p.id = a.pedido_id WHERE p.status = 'concluido'"
    ).n;
    res.json({ itens, total, bytes_banco: tamanhoBanco(), bytes_fotos: bytesFotos });
  } catch (error) {
    console.error('Erro ao listar arquivados:', error);
    res.status(500).json({ error: 'Erro ao listar arquivados' });
  }
});

// POST /api/pedidos/arquivados/excluir — Exclui definitivamente pedidos arquivados e libera espaço em disco
router.post('/arquivados/excluir', (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0 || ids.length > 5000 || !ids.every(Number.isInteger)) {
      return res.status(400).json({ error: 'Informe os pedidos arquivados a excluir' });
    }
    const db = getDB();
    // Só apaga o que está arquivado: nunca um pedido que ainda aparece no quadro
    const marcas = ids.map(() => '?').join(',');
    const alvo = queryAll(`SELECT id FROM pedidos WHERE status = 'concluido' AND id IN (${marcas})`, ids).map(r => r.id);
    removerAnexosDosPedidos(alvo);
    alvo.forEach((id) => {
      db.run('DELETE FROM pedido_parcelas WHERE pedido_id = ?', [id]);
      db.run('DELETE FROM pedido_historico WHERE pedido_id = ?', [id]);
      db.run('DELETE FROM pedidos WHERE id = ?', [id]);
    });
    // O arquivo só encolhe depois do VACUUM; sem isso o espaço apagado continua reservado
    if (alvo.length > 0) db.run('VACUUM');
    saveDB();
    res.json({ excluidos: alvo.length, bytes_banco: tamanhoBanco() });
  } catch (error) {
    console.error('Erro ao excluir arquivados:', error);
    res.status(500).json({ error: 'Erro ao excluir arquivados' });
  }
});

// POST /api/pedidos/:id/restaurar — Traz um arquivado de volta para "DDA Lançado"
router.post('/:id/restaurar', (req, res) => {
  try {
    const id = Number(req.params.id);
    const pedido = queryOne('SELECT id, status FROM pedidos WHERE id = ?', [id]);
    if (!pedido) return res.status(404).json({ error: 'Pedido não encontrado' });
    if (pedido.status !== 'concluido') return res.status(409).json({ error: 'Este pedido não está arquivado' });
    // restaurado_em segura o arquivamento automático por DIAS_APOS_RESTAURAR dias; sem isso, um pedido de prazo antigo voltaria a sumir na próxima hora
    runSQL(`UPDATE pedidos SET status = 'dda_lancado', restaurado_em = datetime('now', 'localtime'), atualizado_em = datetime('now', 'localtime') WHERE id = ?`, [id]);
    runSQL(`INSERT INTO pedido_historico (pedido_id, status_anterior, status_novo) VALUES (?, 'concluido', 'dda_lancado')`, [id]);
    res.json(queryOne('SELECT * FROM pedidos WHERE id = ?', [id]));
  } catch (error) {
    console.error('Erro ao restaurar pedido:', error);
    res.status(500).json({ error: 'Erro ao restaurar pedido' });
  }
});

// GET /api/pedidos — Listar todos com filtros opcionais
router.get('/', (req, res) => {
  try {
    const { status, data_inicio, data_fim, valor_min, valor_max, busca } = req.query;

    let sql = "SELECT * FROM pedidos WHERE status != 'concluido'";
    const params = [];

    if (status && STATUSES_VALIDOS.includes(status)) {
      sql += ' AND status = ?';
      params.push(status);
    }

    // Período de vencimento: vale a data do pedido ou a de qualquer parcela (o boleto parcelado
    // aparece em todo mês em que tem parcela). Antes filtrava pela data de cadastro.
    if (data_inicio || data_fim) {
      const noPeriodo = (coluna) => [
        data_inicio ? `${coluna} >= ?` : null,
        data_fim ? `${coluna} <= ?` : null,
      ].filter(Boolean).join(' AND ');
      const limites = [data_inicio, data_fim].filter(Boolean);
      sql += ` AND ((pedidos.data_vencimento IS NOT NULL AND pedidos.data_vencimento != '' AND ${noPeriodo('pedidos.data_vencimento')})
        OR EXISTS (SELECT 1 FROM pedido_parcelas pp WHERE pp.pedido_id = pedidos.id AND pp.data_vencimento IS NOT NULL AND pp.data_vencimento != '' AND ${noPeriodo('pp.data_vencimento')}))`;
      params.push(...limites, ...limites);
    }

    if (valor_min) {
      sql += ' AND valor >= ?';
      params.push(parseFloat(valor_min));
    }

    if (valor_max) {
      sql += ' AND valor <= ?';
      params.push(parseFloat(valor_max));
    }

    if (busca) {
      sql += ' AND (pedido_tiny LIKE ? OR numero_nf LIKE ? OR digitos_boleto LIKE ? OR produtor LIKE ?)';
      const termo = `%${busca}%`;
      params.push(termo, termo, termo, termo);
    }

    // Ordenar por data de vencimento efetiva (mais próxima primeiro)
    // Para pedidos com parcelas, usa a próxima parcela a vencer
    // Pedidos sem data de vencimento ficam por último
    sql += ' ORDER BY CASE WHEN data_vencimento IS NULL OR data_vencimento = "" THEN 1 ELSE 0 END ASC, data_vencimento ASC, criado_em DESC';

    const pedidos = queryAll(sql, params);
    // Quantas fotos de NF e de boleto cada pedido tem (uma consulta só para a lista inteira)
    const fotos = {};
    queryAll('SELECT pedido_id, tipo, COUNT(*) AS n FROM pedido_anexos GROUP BY pedido_id, tipo').forEach((f) => {
      fotos[f.pedido_id] = { ...(fotos[f.pedido_id] || {}), [f.tipo]: f.n };
    });
    // Incluir parcelas em cada pedido
    const pedidosComParcelas = pedidos.map(p => {
      const parcelas = getParcelas(p.id);
      
      // Para pedidos com parcelas, calcular a próxima parcela a vencer
      let dataVencimentoEfetiva = p.data_vencimento;
      let proximaParcela = null;
      
      if (parcelas.length > 0) {
        const hoje = new Date();
        hoje.setHours(0, 0, 0, 0);
        
        // Encontra a próxima parcela a vencer (data >= hoje)
        const parcelasComData = parcelas
          .filter(parc => parc.data_vencimento)
          .sort((a, b) => new Date(a.data_vencimento) - new Date(b.data_vencimento));
        
        const proxima = parcelasComData.find(parc => {
          const dataParc = new Date(parc.data_vencimento + 'T00:00:00');
          return dataParc >= hoje;
        });
        
        if (proxima) {
          dataVencimentoEfetiva = proxima.data_vencimento;
          proximaParcela = proxima.numero_parcela;
        } else if (parcelasComData.length > 0) {
          // Se todas já venceram, usa a última
          const ultima = parcelasComData[parcelasComData.length - 1];
          dataVencimentoEfetiva = ultima.data_vencimento;
          proximaParcela = ultima.numero_parcela;
        }
      }
      
      return {
        ...p,
        parcelas,
        data_vencimento_efetiva: dataVencimentoEfetiva,
        proxima_parcela: proximaParcela,
        fotos_nf: fotos[p.id]?.nf || 0,
        fotos_boleto: fotos[p.id]?.boleto || 0,
      };
    });
    
    // Reordenar no JS levando em conta a data efetiva (com parcelas)
    pedidosComParcelas.sort((a, b) => {
      const dataA = a.data_vencimento_efetiva;
      const dataB = b.data_vencimento_efetiva;
      
      // Sem data vai para o final
      if (!dataA && !dataB) return 0;
      if (!dataA) return 1;
      if (!dataB) return -1;
      
      return new Date(dataA) - new Date(dataB);
    });
    
    res.json(pedidosComParcelas);
  } catch (error) {
    console.error('Erro ao listar pedidos:', error);
    res.status(500).json({ error: 'Erro ao listar pedidos' });
  }
});

// GET /api/pedidos/:id — Detalhe de um pedido
router.get('/:id', (req, res) => {
  try {
    const pedido = queryOne('SELECT * FROM pedidos WHERE id = ?', [Number(req.params.id)]);
    if (!pedido) {
      return res.status(404).json({ error: 'Pedido não encontrado' });
    }
    pedido.parcelas = getParcelas(pedido.id);
    res.json(pedido);
  } catch (error) {
    console.error('Erro ao buscar pedido:', error);
    res.status(500).json({ error: 'Erro ao buscar pedido' });
  }
});

// GET /api/pedidos/:id/historico — Histórico de mudanças
router.get('/:id/historico', (req, res) => {
  try {
    const historico = queryAll(
      'SELECT * FROM pedido_historico WHERE pedido_id = ? ORDER BY alterado_em DESC',
      [Number(req.params.id)]
    );
    res.json(historico);
  } catch (error) {
    console.error('Erro ao buscar histórico:', error);
    res.status(500).json({ error: 'Erro ao buscar histórico' });
  }
});

// POST /api/pedidos — Criar novo pedido
router.post('/', (req, res) => {
  try {
    const { pedido_tiny, numero_nf, digitos_boleto, valor, data_vencimento, observacoes, parcelamento, status, atencao, parcelas, produtor } = req.body;

    // Validação
    if (!pedido_tiny || !numero_nf || valor === undefined || valor === null) {
      return res.status(400).json({ error: 'Todos os campos obrigatórios devem ser preenchidos' });
    }

    if (digitosObrigatorios(parcelas) && !digitos_boleto) {
      return res.status(400).json({ error: 'Informe os dígitos do boleto' });
    }

    const dataErro = primeiraDataInvalida(data_vencimento, parcelas);
    if (dataErro !== undefined) {
      return res.status(400).json({ error: `Data de vencimento inválida: ${dataErro}` });
    }

    const statusFinal = status && STATUSES_VALIDOS.includes(status) ? status : 'falta_dda';
    const atencaoFinal = atencao ? 1 : 0;

    // Pedido, parcelas e histórico entram juntos: se algo falhar, nada fica gravado pela metade
    const lastId = emTransacao((db) => {
      db.run(
        `INSERT INTO pedidos (pedido_tiny, numero_nf, digitos_boleto, valor, data_vencimento, observacoes, parcelamento, status, atencao, produtor)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [pedido_tiny, numero_nf, digitos_boleto || '', parseFloat(valor), data_vencimento || null, observacoes || null, parcelamento || null, statusFinal, atencaoFinal, produtor || null]
      );
      const novoId = getLastInsertId();

      // Salvar parcelas se existirem
      if (parcelas && Array.isArray(parcelas) && parcelas.length > 0) {
        saveParcelas(db, novoId, parcelas);
      }

      // Registrar no histórico
      db.run(
        `INSERT INTO pedido_historico (pedido_id, status_anterior, status_novo)
         VALUES (?, NULL, ?)`,
        [novoId, statusFinal]
      );
      return novoId;
    });

    const novoPedido = queryOne('SELECT * FROM pedidos WHERE id = ?', [lastId]);
    novoPedido.parcelas = getParcelas(lastId);
    res.status(201).json(novoPedido);
  } catch (error) {
    console.error('Erro ao criar pedido:', error);
    res.status(500).json({ error: 'Erro ao criar pedido' });
  }
});

// PUT /api/pedidos/:id — Editar pedido completo
router.put('/:id', (req, res) => {
  try {
    const { pedido_tiny, numero_nf, digitos_boleto, valor, data_vencimento, observacoes, parcelamento, status, atencao, parcelas, produtor } = req.body;
    const id = Number(req.params.id);

    const pedidoAtual = queryOne('SELECT * FROM pedidos WHERE id = ?', [id]);
    if (!pedidoAtual) {
      return res.status(404).json({ error: 'Pedido não encontrado' });
    }

    if (!pedido_tiny || !numero_nf || valor === undefined || valor === null) {
      return res.status(400).json({ error: 'Todos os campos obrigatórios devem ser preenchidos' });
    }

    if (digitosObrigatorios(parcelas) && !digitos_boleto) {
      return res.status(400).json({ error: 'Informe os dígitos do boleto' });
    }

    const dataErro = primeiraDataInvalida(data_vencimento, parcelas);
    if (dataErro !== undefined) {
      return res.status(400).json({ error: `Data de vencimento inválida: ${dataErro}` });
    }

    const statusFinal = status && STATUSES_VALIDOS.includes(status) ? status : pedidoAtual.status;
    const atencaoFinal = atencao !== undefined ? (atencao ? 1 : 0) : pedidoAtual.atencao;

    // Pedido, parcelas e histórico mudam juntos: se algo falhar, o pedido fica como estava
    emTransacao((db) => {
      db.run(
        `UPDATE pedidos
         SET pedido_tiny = ?, numero_nf = ?, digitos_boleto = ?, valor = ?, data_vencimento = ?, observacoes = ?, parcelamento = ?, status = ?, atencao = ?, produtor = ?, atualizado_em = datetime('now', 'localtime')
         WHERE id = ?`,
        [pedido_tiny, numero_nf, digitos_boleto || '', parseFloat(valor), data_vencimento || null, observacoes || null, parcelamento || null, statusFinal, atencaoFinal, produtor || null, id]
      );

      // Atualizar parcelas
      if (parcelas !== undefined) {
        saveParcelas(db, id, parcelas || []);
      }

      // Registrar mudança de status no histórico se mudou
      if (pedidoAtual.status !== statusFinal) {
        db.run(
          `INSERT INTO pedido_historico (pedido_id, status_anterior, status_novo)
           VALUES (?, ?, ?)`,
          [id, pedidoAtual.status, statusFinal]
        );
      }
    });

    const pedidoAtualizado = queryOne('SELECT * FROM pedidos WHERE id = ?', [id]);
    pedidoAtualizado.parcelas = getParcelas(id);
    res.json(pedidoAtualizado);
  } catch (error) {
    console.error('Erro ao editar pedido:', error);
    res.status(500).json({ error: 'Erro ao editar pedido' });
  }
});

// PATCH /api/pedidos/:id/status — Atualizar apenas o status (drag-and-drop)
router.patch('/:id/status', (req, res) => {
  try {
    const { status } = req.body;
    const id = Number(req.params.id);

    if (!status || !STATUSES_VALIDOS.includes(status)) {
      return res.status(400).json({ error: 'Status inválido' });
    }

    const pedidoAtual = queryOne('SELECT * FROM pedidos WHERE id = ?', [id]);
    if (!pedidoAtual) {
      return res.status(404).json({ error: 'Pedido não encontrado' });
    }

    if (pedidoAtual.status === status) {
      return res.json(pedidoAtual);
    }

    runSQL(
      `UPDATE pedidos SET status = ?, atualizado_em = datetime('now', 'localtime') WHERE id = ?`,
      [status, id]
    );

    // Registrar no histórico
    runSQL(
      `INSERT INTO pedido_historico (pedido_id, status_anterior, status_novo)
       VALUES (?, ?, ?)`,
      [id, pedidoAtual.status, status]
    );

    const pedidoAtualizado = queryOne('SELECT * FROM pedidos WHERE id = ?', [id]);
    res.json(pedidoAtualizado);
  } catch (error) {
    console.error('Erro ao atualizar status:', error);
    res.status(500).json({ error: 'Erro ao atualizar status' });
  }
});

// PATCH /api/pedidos/:id/atencao — Atualizar flag de atencao
router.patch('/:id/atencao', (req, res) => {
  try {
    const { atencao } = req.body;
    const id = Number(req.params.id);

    const pedidoAtual = queryOne('SELECT * FROM pedidos WHERE id = ?', [id]);
    if (!pedidoAtual) {
      return res.status(404).json({ error: 'Pedido não encontrado' });
    }

    const novoValor = atencao ? 1 : 0;

    runSQL(
      `UPDATE pedidos SET atencao = ?, atualizado_em = datetime('now', 'localtime') WHERE id = ?`,
      [novoValor, id]
    );

    const pedidoAtualizado = queryOne('SELECT * FROM pedidos WHERE id = ?', [id]);
    res.json(pedidoAtualizado);
  } catch (error) {
    console.error('Erro ao atualizar atencao:', error);
    res.status(500).json({ error: 'Erro ao atualizar atenção' });
  }
});

// DELETE /api/pedidos/:id — Excluir pedido
router.delete('/:id', (req, res) => {
  try {
    const id = Number(req.params.id);
    const pedido = queryOne('SELECT * FROM pedidos WHERE id = ?', [id]);
    if (!pedido) {
      return res.status(404).json({ error: 'Pedido não encontrado' });
    }

    // Deletar fotos (arquivos incluídos), parcelas e histórico primeiro (sem FK cascade no sql.js)
    removerAnexosDosPedidos([id]);
    runSQL('DELETE FROM pedido_parcelas WHERE pedido_id = ?', [id]);
    runSQL('DELETE FROM pedido_historico WHERE pedido_id = ?', [id]);
    runSQL('DELETE FROM pedidos WHERE id = ?', [id]);

    res.json({ message: 'Pedido excluído com sucesso' });
  } catch (error) {
    console.error('Erro ao excluir pedido:', error);
    res.status(500).json({ error: 'Erro ao excluir pedido' });
  }
});

module.exports = router;
module.exports.arquivarVencidos = arquivarVencidos;
