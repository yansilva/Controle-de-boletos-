const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, 'database.db');
const pastaUploads = path.join(__dirname, 'uploads');

let db = null;

async function initDB() {
  const SQL = await initSqlJs();

  // Carregar banco existente ou criar novo
  if (fs.existsSync(dbPath)) {
    const fileBuffer = fs.readFileSync(dbPath);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  // Criar tabelas se não existirem
  db.run(`
    CREATE TABLE IF NOT EXISTS pedidos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pedido_tiny TEXT NOT NULL,
      numero_nf TEXT NOT NULL,
      digitos_boleto TEXT NOT NULL,
      valor REAL NOT NULL,
      data_vencimento DATE,
      observacoes TEXT,
      status TEXT NOT NULL DEFAULT 'falta_dda',
      criado_em DATETIME DEFAULT (datetime('now', 'localtime')),
      atualizado_em DATETIME DEFAULT (datetime('now', 'localtime'))
    )
  `);

  // Migração: adicionar coluna data_vencimento se não existir
  try {
    db.run("ALTER TABLE pedidos ADD COLUMN data_vencimento DATE");
  } catch (e) {
    // Ignora se a coluna já existir
  }

  // Migração: adicionar coluna observacoes se não existir
  try {
    db.run("ALTER TABLE pedidos ADD COLUMN observacoes TEXT");
  } catch (e) {
    // Ignora se a coluna já existir
  }

  // Migração: adicionar coluna atencao se não existir
  try {
    db.run("ALTER TABLE pedidos ADD COLUMN atencao INTEGER DEFAULT 0");
  } catch (e) {
    // Ignora se a coluna já existir
  }

  // Migração: adicionar coluna parcelamento se não existir
  try {
    db.run("ALTER TABLE pedidos ADD COLUMN parcelamento TEXT");
  } catch (e) {
    // Ignora se a coluna já existir
  }

  // Migração: adicionar coluna produtor se não existir
  try {
    db.run("ALTER TABLE pedidos ADD COLUMN produtor TEXT");
  } catch (e) {
    // Ignora se a coluna já existir
  }

  // Migração: quando o pedido foi restaurado dos arquivados (segura o arquivamento automático por alguns dias)
  try {
    db.run("ALTER TABLE pedidos ADD COLUMN restaurado_em DATETIME");
  } catch (e) {
    // Ignora se a coluna já existir
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS pedido_historico (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pedido_id INTEGER NOT NULL,
      status_anterior TEXT,
      status_novo TEXT NOT NULL,
      alterado_em DATETIME DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE
    )
  `);

  // Criar tabela de parcelas
  db.run(`
    CREATE TABLE IF NOT EXISTS pedido_parcelas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pedido_id INTEGER NOT NULL,
      numero_parcela INTEGER NOT NULL,
      digitos_boleto TEXT,
      data_vencimento DATE,
      FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE
    )
  `);

  // Fotos da NF e do boleto: o arquivo fica em backend/uploads, aqui só o registro
  db.run(`
    CREATE TABLE IF NOT EXISTS pedido_anexos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pedido_id INTEGER NOT NULL,
      tipo TEXT NOT NULL,
      arquivo TEXT NOT NULL,
      nome_original TEXT,
      mime TEXT NOT NULL,
      tamanho INTEGER NOT NULL,
      criado_em DATETIME DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE
    )
  `);
  db.run('CREATE INDEX IF NOT EXISTS idx_anexos_pedido_id ON pedido_anexos(pedido_id)');
  fs.mkdirSync(pastaUploads, { recursive: true });

  // Criar índices
  db.run('CREATE INDEX IF NOT EXISTS idx_pedidos_status ON pedidos(status)');
  db.run('CREATE INDEX IF NOT EXISTS idx_pedidos_criado_em ON pedidos(criado_em)');
  db.run('CREATE INDEX IF NOT EXISTS idx_historico_pedido_id ON pedido_historico(pedido_id)');
  db.run('CREATE INDEX IF NOT EXISTS idx_parcelas_pedido_id ON pedido_parcelas(pedido_id)');

  saveDB();

  return db;
}

function saveDB() {
  if (db) {
    const buffer = Buffer.from(db.export());
    // Grava num arquivo temporário e troca de uma vez: uma queda de energia no meio
    // deixa o banco antigo inteiro, nunca um arquivo pela metade
    const temporario = `${dbPath}.tmp`;
    fs.writeFileSync(temporario, buffer);
    try {
      fs.renameSync(temporario, dbPath);
    } catch (e) {
      // No Windows a troca pode falhar se outro programa (antivírus) estiver lendo o banco
      fs.writeFileSync(dbPath, buffer);
      fs.rmSync(temporario, { force: true });
    }
  }
}

function getDB() {
  return db;
}

// Tamanho do arquivo do banco em disco (bytes), para mostrar quanto espaço os arquivados ocupam
function tamanhoBanco() {
  try {
    return fs.statSync(dbPath).size;
  } catch (e) {
    return 0;
  }
}

module.exports = { initDB, getDB, saveDB, tamanhoBanco, pastaUploads };
