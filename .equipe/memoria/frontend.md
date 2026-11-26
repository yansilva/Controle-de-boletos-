# Memória do frontend — Controle de boleto

- 2026-11-19 · Roda do mouse com `preventDefault` precisa de `addEventListener('wheel', fn, { passive: false })` em `useEffect`. O `onWheel` do React é passivo e não impede a rolagem.
- 2026-11-25 · Recorte automático de lista deve ser decidido uma vez, na primeira carga (`setRecorteFixo(atual => atual ?? ...)`). Recalcular a cada recarga troca o filtro sozinho.
- 2026-11-25 · Datas: `Math.round` de um NaN continua NaN. Checar com `Number.isFinite` antes de retornar.
- 2026-11-25 · `new Date(2026, 1, 30)` não dá erro: vira 03/03. Para validar data, confira ano, mês e dia de volta depois de montar o Date.
- 2026-11-26 · Tailwind v4: `outline-none` + `ring` (box-shadow) somem no alto contraste (forced-colors). A regra global `:focus-visible` em `index.css` dentro de `@media (forced-colors: active)` cobre o app inteiro, sem editar componente.
- 2026-11-19 · Zoom que mantém o ponto sob o cursor: `novo = p - (z2/z1)·(p - d1)`, com `p` medido a partir do centro da área (o transform é `translate(x,y) scale(z)`, origem no centro).
