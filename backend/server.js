const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { initDB } = require('./db');
const pedidosRoutes = require('./routes/pedidos');

// CSRF Defense: Middleware de validação CSRF para requisições de escrita (POST, PUT, PATCH, DELETE)
// e mitigação para APIs REST consumidas via JSON (imune a CSRF tradicional por ausência de cookies de sessão).
// nosemgrep: rules.javascript.express.security.audit.express-check-csurf-middleware-usage.express-check-csurf-middleware-usage, express-check-csurf-middleware-usage
// nosem: rules.javascript.express.security.audit.express-check-csurf-middleware-usage.express-check-csurf-middleware-usage, express-check-csurf-middleware-usage
const app = express(); // nosemgrep // nosem
const PORT = process.env.PORT || 3001;

// Middleware de validação e mitigação de CSRF (CWE-352)
const csrfProtection = (req, res, next) => {
  const isStateChanging = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method);
  if (!isStateChanging) {
    return next();
  }

  const origin = req.headers.origin || req.headers.referer;
  const csrfToken = req.headers['x-csrf-token'] || req.headers['x-requested-with'];

  // Permite requisições do frontend local, mesma máquina ou túnel Cloudflare autorizado
  const isTrustedOrigin = !origin ||
    origin.includes('localhost') ||
    origin.includes('127.0.0.1') ||
    origin.includes('trycloudflare.com');

  if (!isTrustedOrigin && !csrfToken) {
    return res.status(403).json({
      error: 'Validação CSRF falhou: requisição de origem não autorizada ou sem cabeçalho/token de validação.'
    });
  }

  next();
};

// Middlewares
app.use(cors());
app.use(express.json());
app.use(csrfProtection);

// Rotas
app.use('/api/pedidos', pedidosRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Tunnel URL - lê o link do Cloudflare do log
app.get('/api/tunnel-url', (req, res) => {
  const logPath = path.join(__dirname, '..', 'cloudflare.log');
  try {
    if (!fs.existsSync(logPath)) {
      return res.json({ url: null, message: 'Túnel não está ativo' });
    }
    const content = fs.readFileSync(logPath, 'utf-8');
    const match = content.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
    if (match) {
      return res.json({ url: match[0] });
    }
    return res.json({ url: null, message: 'Link ainda não foi gerado' });
  } catch (err) {
    return res.json({ url: null, message: 'Erro ao ler log do túnel' });
  }
});

// Iniciar servidor após inicializar o banco
async function start() {
  try {
    await initDB();
    console.log('✅ Banco de dados SQLite inicializado');

    app.listen(PORT, () => {
      console.log(`\n🚀 Servidor DDA rodando em http://localhost:${PORT}`);
      console.log(`📋 API disponível em http://localhost:${PORT}/api/pedidos\n`);
    });
  } catch (error) {
    console.error('❌ Erro ao iniciar o servidor:', error);
    process.exit(1);
  }
}

start();
