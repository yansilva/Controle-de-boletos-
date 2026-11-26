# Memória do frontend — Controle de boleto

- 2026-11-19 · Roda do mouse com `preventDefault` precisa de `addEventListener('wheel', fn, { passive: false })` em `useEffect`. O `onWheel` do React é passivo e não impede a rolagem.
- 2026-11-25 · Recorte automático de lista deve ser decidido uma vez, na primeira carga (`setRecorteFixo(atual => atual ?? ...)`). Recalcular a cada recarga troca o filtro sozinho.
- 2026-11-25 · Datas: `Math.round` de um NaN continua NaN. Checar com `Number.isFinite` antes de retornar.
- 2026-11-25 · `new Date(2026, 1, 30)` não dá erro: vira 03/03. Para validar data, confira ano, mês e dia de volta depois de montar o Date.
- 2026-11-26 · Tailwind v4: `outline-none` + `ring` (box-shadow) somem no alto contraste (forced-colors). A regra global `:focus-visible` em `index.css` dentro de `@media (forced-colors: active)` cobre o app inteiro, sem editar componente.
- 2026-11-19 · Zoom que mantém o ponto sob o cursor: `novo = p - (z2/z1)·(p - d1)`, com `p` medido a partir do centro da área (o transform é `translate(x,y) scale(z)`, origem no centro).
- 2026-11-26 · Teste de tamanho no celular: durante a animação de entrada do modal (`modalSlideIn`, escala 0,96) o `getBoundingClientRect` dá 42 px para um botão de 44. Medir só depois de a animação terminar (ou ler `getComputedStyle`).
- 2026-11-26 · O proxy do `vite.config.js` aponta para a 3001 fixa. Para testar uma cópia isolada, um config temporário dentro de `frontend/` (estende o original, troca o proxy) e apagar no fim. Não mexer no config do projeto.
- 2026-11-26 · Estado de seleção com cor só não some no alto contraste: marcador com `forced-colors:outline`. Foco por script em `tabindex="-1"` também precisa de contorno na regra global de forced-colors.
- 2026-11-26 · Ref de foco que espera uma recarga só deve ser consumida com nenhum `[aria-modal]` na página, e limpa quando o Detalhe fecha sem marcar (evento `detalhe-fechado` com `marcou`).
- 2026-11-26 · Animação de entrada: `.animate-fade-in-up` com `backwards` (não `forwards`), e `.stagger-*` só com `animation-delay`, sem `opacity: 0` fixo. Assim o conteúdo aparece mesmo se a animação não rodar.
