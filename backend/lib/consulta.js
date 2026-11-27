const { getDB } = require('../db');

// Consultas de leitura do sql.js, compartilhadas pelas rotas: devolvem objetos em vez de linhas cruas.
function queryAll(sql, params = []) {
  const stmt = getDB().prepare(sql);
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

module.exports = { queryAll, queryOne };
