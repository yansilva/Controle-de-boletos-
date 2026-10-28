const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { getDB, saveDB, pastaUploads } = require('../db');

const router = express.Router();

const TIPOS = ['nf', 'boleto'];
const MAX_POR_TIPO = 6;
const MAX_BYTES = 8 * 1024 * 1024; // o app já reduz a foto antes de enviar; isto é só um teto de segurança

function queryAll(sql, params = []) {
  const stmt = getDB().prepare(sql);
  if (params.length) stmt.bind(params);
  const rows = [];
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  return rows;
}

// Identifica o formato pelos primeiros bytes, sem confiar no cabeçalho nem na extensão enviados pelo cliente
function detectarImagem(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' };
  if (buf[0] === 0x89 && buf.toString('ascii', 1, 4) === 'PNG') return { mime: 'image/png', ext: 'png' };
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return { mime: 'image/webp', ext: 'webp' };
  return null;
}

function removerArquivo(nome) {
  try {
    fs.unlinkSync(path.join(pastaUploads, path.basename(nome)));
  } catch (e) {
    // arquivo já não existe: nada a fazer
  }
}

// Apaga do disco e do banco todas as fotos dos pedidos informados (usado ao excluir pedidos)
function removerAnexosDosPedidos(ids) {
  if (!ids || ids.length === 0) return 0;
  const marcas = ids.map(() => '?').join(',');
  const anexos = queryAll(`SELECT id, arquivo FROM pedido_anexos WHERE pedido_id IN (${marcas})`, ids);
  anexos.forEach((a) => removerArquivo(a.arquivo));
  getDB().run(`DELETE FROM pedido_anexos WHERE pedido_id IN (${marcas})`, ids);
  return anexos.length;
}

// GET /api/pedidos/:id/anexos — fotos do pedido (sem o conteúdo)
router.get('/pedidos/:id/anexos', (req, res) => {
  try {
    const anexos = queryAll(
      'SELECT id, pedido_id, tipo, nome_original, mime, tamanho, criado_em FROM pedido_anexos WHERE pedido_id = ? ORDER BY tipo ASC, id ASC',
      [Number(req.params.id)]
    );
    res.json(anexos);
  } catch (error) {
    console.error('Erro ao listar fotos:', error);
    res.status(500).json({ error: 'Erro ao listar fotos' });
  }
});

// POST /api/pedidos/:id/anexos?tipo=nf|boleto&nome=arquivo.jpg — o corpo é a própria imagem
router.post(
  '/pedidos/:id/anexos',
  express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: MAX_BYTES }),
  (req, res) => {
    try {
      const pedidoId = Number(req.params.id);
      const tipo = String(req.query.tipo || '');
      if (!TIPOS.includes(tipo)) {
        return res.status(400).json({ error: 'Tipo de foto inválido (use NF ou boleto)' });
      }
      const pedido = queryAll('SELECT id FROM pedidos WHERE id = ?', [pedidoId])[0];
      if (!pedido) return res.status(404).json({ error: 'Pedido não encontrado' });

      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        return res.status(400).json({ error: 'Envie uma imagem JPG, PNG ou WebP' });
      }
      const formato = detectarImagem(req.body);
      if (!formato) return res.status(400).json({ error: 'O arquivo não é uma imagem JPG, PNG ou WebP válida' });

      const qtd = queryAll('SELECT COUNT(*) AS n FROM pedido_anexos WHERE pedido_id = ? AND tipo = ?', [pedidoId, tipo])[0].n;
      if (qtd >= MAX_POR_TIPO) {
        return res.status(409).json({ error: `Limite de ${MAX_POR_TIPO} fotos por tipo neste pedido` });
      }

      // Nome gerado pelo servidor: nada que veio do cliente vira caminho de arquivo
      const arquivo = `${crypto.randomBytes(16).toString('hex')}.${formato.ext}`;
      fs.writeFileSync(path.join(pastaUploads, arquivo), req.body);

      const nomeOriginal = String(req.query.nome || '').replace(/[^\w.\- ]+/g, '').slice(0, 80) || null;
      const db = getDB();
      db.run(
        'INSERT INTO pedido_anexos (pedido_id, tipo, arquivo, nome_original, mime, tamanho) VALUES (?, ?, ?, ?, ?, ?)',
        [pedidoId, tipo, arquivo, nomeOriginal, formato.mime, req.body.length]
      );
      const stmt = db.prepare('SELECT last_insert_rowid() AS id');
      stmt.step();
      const id = stmt.getAsObject().id;
      stmt.free();
      saveDB();

      res.status(201).json({ id, pedido_id: pedidoId, tipo, nome_original: nomeOriginal, mime: formato.mime, tamanho: req.body.length });
    } catch (error) {
      console.error('Erro ao salvar foto:', error);
      res.status(500).json({ error: 'Erro ao salvar foto' });
    }
  }
);

// GET /api/anexos/:id/arquivo — a imagem
router.get('/anexos/:id/arquivo', (req, res) => {
  try {
    const anexo = queryAll('SELECT arquivo, mime FROM pedido_anexos WHERE id = ?', [Number(req.params.id)])[0];
    if (!anexo) return res.status(404).json({ error: 'Foto não encontrada' });
    res.set({
      'Content-Type': anexo.mime,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, max-age=3600',
      'Content-Security-Policy': "default-src 'none'",
    });
    res.sendFile(path.basename(anexo.arquivo), { root: pastaUploads }, (err) => {
      if (err && !res.headersSent) res.status(404).json({ error: 'Arquivo da foto não encontrado' });
    });
  } catch (error) {
    console.error('Erro ao ler foto:', error);
    res.status(500).json({ error: 'Erro ao ler foto' });
  }
});

// DELETE /api/anexos/:id — exclui uma foto
router.delete('/anexos/:id', (req, res) => {
  try {
    const id = Number(req.params.id);
    const anexo = queryAll('SELECT arquivo FROM pedido_anexos WHERE id = ?', [id])[0];
    if (!anexo) return res.status(404).json({ error: 'Foto não encontrada' });
    removerArquivo(anexo.arquivo);
    getDB().run('DELETE FROM pedido_anexos WHERE id = ?', [id]);
    saveDB();
    res.json({ message: 'Foto excluída' });
  } catch (error) {
    console.error('Erro ao excluir foto:', error);
    res.status(500).json({ error: 'Erro ao excluir foto' });
  }
});

module.exports = router;
module.exports.removerAnexosDosPedidos = removerAnexosDosPedidos;
