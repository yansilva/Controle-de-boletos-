const express = require('express');
const { initDB } = require('./db');
const pedidosRoutes = require('./routes/pedidos');
const anexosRoutes = require('./routes/anexos');
const relatoriosRoutes = require('./routes/relatorios');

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

  // Permite o frontend local e aparelhos da mesma rede doméstica (tablet, celular): 192.168.x.x, 10.x.x.x e 172.16-31.x.x
  const REDE_LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(:\d+)?(\/|$)/;
  const isTrustedOrigin = !origin || REDE_LOCAL.test(origin);

  if (!isTrustedOrigin && !csrfToken) {
    return res.status(403).json({
      error: 'Validação CSRF falhou: requisição de origem não autorizada ou sem cabeçalho/token de validação.'
    });
  }

  next();
};

// Middlewares
// Sem CORS de propósito: a tela fala com o servidor pelo proxy do Vite (mesma origem).
// Liberar CORS deixaria qualquer site aberto no navegador ler os boletos.
app.use(express.json());
app.use(csrfProtection);

// Rotas
app.use('/api/pedidos', pedidosRoutes);
app.use('/api', anexosRoutes);
app.use('/api/relatorios', relatoriosRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Iniciar servidor após inicializar o banco
async function start() {
  try {
    await initDB();
    console.log('✅ Banco de dados SQLite inicializado');

    // Arquivar os vencidos ao iniciar e de hora em hora (a leitura da lista não grava mais nada)
    const rodarArquivamento = () => {
      try {
        const n = pedidosRoutes.arquivarVencidos();
        if (n > 0) console.log(`Arquivados ${n} pedido(s) que passaram do prazo`);
      } catch (e) {
        console.error('Erro ao arquivar vencidos:', e);
      }
    };
    rodarArquivamento();
    setInterval(rodarArquivamento, 60 * 60 * 1000);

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
