# Lições — revisao-codigo

- 2026-11-26 · Aviso global (`components/Aviso.jsx`, evento `mostrar-aviso`) vive no Layout, que envolve todas as rotas (`App.jsx`): uma instância só. Quadro não tem mais toast próprio.
- 2026-11-26 · Skiper92 (busca) não tem `aria-modal`; checagens do tipo "há diálogo aberto" via `[aria-modal="true"]` não o enxergam.
- 2026-11-26 · Refs de foco consumidas em efeito de `[pedidos]` disparam também nas recargas de 60 s: conferir se o modal ainda está aberto antes de consumir.
- 2026-11-26 · O projeto usa React 19 (`frontend/package.json`): `inert` booleano é suportado; não apontar como bug.
- 2026-11-26 · Na tela Hoje, o veredito é global e os cartões contam dentro da etapa: todo texto que resume os cartões (linha recolhida, legenda) precisa dizer a etapa, senão contradiz o veredito.
- 2026-11-26 · Em atalhos que ligam e desligam, conferir `e.repeat` (segurar a tecla alterna sem parar).
- 2026-11-26 · `criado_em` é gravado em hora local (`datetime('now','localtime')` em `backend/db.js`); "há N dias" deve contar dias do calendário, não 24 h corridas.
- 2026-11-26 · Critério de grep (ex.: `color-accent`) pega também CSS morto em `index.css`; conferir regras sem uso (`.dragging-card`, `.stagger-*`).
- 2026-11-27 · Dica (tooltip) posicionada com largura chutada (`largura - 150`) e `whitespace-nowrap` pode passar da borda no celular: o `main` do Layout não corta `overflow-x`, então vira rolagem horizontal.
- 2026-11-27 · Rotas do backend repetem `queryAll` (pedidos, anexos, relatorios); formatadores de moeda e data já existem em `api/pedidos.js` (`formatarValor`) e `utils/prazo.js` (`dataVencimento`).
- 2026-11-26 · Em async de modal, conferir o que acontece se o modal for fechado (Esc) durante a requisição: erro mostrado só no modal some em silêncio.
