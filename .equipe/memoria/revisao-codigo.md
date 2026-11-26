# Lições — revisao-codigo

- 2026-11-26 · Aviso global (`components/Aviso.jsx`, evento `mostrar-aviso`) vive no Layout, que envolve todas as rotas (`App.jsx`): uma instância só. Quadro não tem mais toast próprio.
- 2026-11-26 · Skiper92 (busca) não tem `aria-modal`; checagens do tipo "há diálogo aberto" via `[aria-modal="true"]` não o enxergam.
- 2026-11-26 · Refs de foco consumidas em efeito de `[pedidos]` disparam também nas recargas de 60 s: conferir se o modal ainda está aberto antes de consumir.
- 2026-11-26 · Em async de modal, conferir o que acontece se o modal for fechado (Esc) durante a requisição: erro mostrado só no modal some em silêncio.
