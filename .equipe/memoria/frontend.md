# Memória do frontend — Controle de boleto

- 2026-11-19 · Roda do mouse com `preventDefault` precisa de `addEventListener('wheel', fn, { passive: false })` em `useEffect`. O `onWheel` do React é passivo e não impede a rolagem.
- 2026-11-25 · Recorte automático de lista deve ser decidido uma vez, na primeira carga (`setRecorteFixo(atual => atual ?? ...)`). Recalcular a cada recarga troca o filtro sozinho.
- 2026-11-25 · Datas: `Math.round` de um NaN continua NaN. Checar com `Number.isFinite` antes de retornar.
- 2026-11-25 · `new Date(2026, 1, 30)` não dá erro: vira 03/03. Para validar data, confira ano, mês e dia de volta depois de montar o Date.
- 2026-11-26 · Tailwind v4: `outline-none` + `ring` (box-shadow) somem no alto contraste (forced-colors). A regra global `:focus-visible` em `index.css` dentro de `@media (forced-colors: active)` cobre o app inteiro, sem editar componente.
- 2026-11-19 · Zoom que mantém o ponto sob o cursor: `novo = p - (z2/z1)·(p - d1)`, com `p` medido a partir do centro da área (o transform é `translate(x,y) scale(z)`, origem no centro).
- 2026-11-26 · Teste de tamanho no celular: durante a animação de entrada do modal (`modalSlideIn`, escala 0,96) o `getBoundingClientRect` dá 42 px para um botão de 44. Medir só depois de a animação terminar (ou ler `getComputedStyle`).
- 2026-11-26 · O proxy do `vite.config.js` aponta para a 3001 fixa. Para testar uma cópia isolada, um config temporário dentro de `frontend/` (estende o original, troca o proxy) e apagar no fim. Não mexer no config do projeto.
- 2026-11-26 · React 19 aceita `inert` como booleano (`inert={x}`). Com `inert=""` a prop saiu vazia e o atributo não foi para o DOM.
- 2026-11-26 · No painel do navegador de teste, `requestAnimationFrame`, eventos `scroll` e `scrollTo` não chegam ao app. Para testar um comportamento ligado à rolagem, dá para trocar o rAF por `setTimeout` e disparar `scroll` com `scrollY` simulado. A rolagem real precisa de teste manual.
- 2026-11-26 · Rótulo de cartão compacto em 320 px: "Próximos 7 dias" + ícone não cabem em 140 px com 14 px. Abaixo de 380 px, 12 px e padding menor.
- 2026-11-26 · Recolhido com botão: texto e "Mostrar prazos" no mesmo fluxo (não em flex com `justify-between`). Senão o texto quebra em 4 linhas no celular.
- 2026-11-26 · Medir altura no painel de teste: as animações de entrada ficam paradas em `currentTime 0`, e os blocos com `stagger` ficam 12 px abaixo (transform). Antes de medir, `document.getAnimations().forEach(a => a.finish())`.
- 2026-11-26 · Primeira linha no celular: a legenda, o "Ver todos" e os espaçamentos de md somam muito. Pôr o "Ver todos" na linha do título, tirar a legenda visível (ficar como nome da seção) e espaçar menos em md/celular fecha 445 em 375 e 320 px.
- 2026-11-26 · PowerShell: strings com aspas duplas e `$` (ex.: `${pedido.x}`) são expandidas. Para trocas em arquivo JSX, use aspas simples ou a ferramenta de edição. Um lote com `Replace` falhou no meio e deixou o arquivo parcial.
- 2026-11-26 · Cabeçalho do Detalhe a 375 px: título, etiqueta e X só cabem numa linha com `whitespace-nowrap` na etiqueta e no título, e `gap-2`. Etiqueta com texto quebrado faz a linha ter 60 px.
- 2026-11-26 · `Campo` de texto com "A data chega com o DDA." precisa de `whitespace-nowrap`, senão a coluna do vencimento ganha uma linha (16 px) e o cabeçalho passa de 160.
- 2026-11-26 · Dias do calendário: comparar datas à meia-noite local (`setHours(0,0,0,0)` no "hoje" e a data do vencimento/cadastro montada de `AAAA-MM-DD`), senão 23h59 de ontem vira "hoje".
- 2026-11-26 · Rótulo de prazo: um só texto por prazo em cartão, zerado, título e nome acessível. Duas formas ("Em 7 dias" e "7 dias") parecem dois prazos e quebram o "label in name".
- 2026-11-26 · Foco ao escolher um zerado: o zerado some e um cartão nasce em outro elemento. Guardar o id em ref, e focar `[data-prazo="id"]` num efeito de `[filtro.prazo]`.
- 2026-11-26 · Classificador do modo automático pode negar uma escrita na cópia isolada. Não contornar por outro caminho (curl, PowerShell); medir só com leitura e reportar o que ficou sem medir.
- 2026-11-26 · Rótulo curto só para o cartão compacto ("Em 7 dias" abaixo de sm); o aria-label mantém o nome completo. Não usar reticências em rótulo de cartão.
- 2026-11-26 · Recolher cartões: decidir pela contagem global, não pela etapa. Senão trocar de chip faz os cartões sumirem e voltarem.
- 2026-11-26 · `scrollIntoView` rola a página inteira; para o chip ativo, `grupo.scrollTo({ left: chip.offsetLeft - 16 })` com o grupo em `relative`.
- 2026-11-26 · Estado de seleção com cor só não some no alto contraste: marcador com `forced-colors:outline`. Foco por script em `tabindex="-1"` também precisa de contorno na regra global de forced-colors.
- 2026-11-26 · Ref de foco que espera uma recarga só deve ser consumida com nenhum `[aria-modal]` na página, e limpa quando o Detalhe fecha sem marcar (evento `detalhe-fechado` com `marcou`).
- 2026-11-26 · Animação de entrada: `.animate-fade-in-up` com `backwards` (não `forwards`), e `.stagger-*` só com `animation-delay`, sem `opacity: 0` fixo. Assim o conteúdo aparece mesmo se a animação não rodar.
- 2026-11-27 · Medir o pior caso do Hoje: confira no cenário que os quatro prazos estão ocupados e que o filtro é o esperado antes de medir. Um PATCH de status na cópia tirou o boleto do filtro e a lista ficou vazia (0 boletos), o que escondeu o pior caso.
- 2026-11-27 · Cartão de prazo em sm: trocar sm:p-3 por sm:px-3 sm:py-2 e tirar o mt do número e da linha de valor tira ~12 px da primeira linha do md sem mexer nos espaços entre seções.
- 2026-11-27 · Rótulo de prazo no cabeçalho do Detalhe: 'Venceu há 7 dias' em text-lg quebra em 2 linhas com 375 px e 320 px. text-sm abaixo de 380 px e text-base até sm deixam uma linha (cabeçalho 185 → 141 px).
- 2026-11-27 · Teste sem banco: um Vite temporário (config em rontend/, apagado depois) com um plugin que responde a rota nova com um JSON do scratchpad. Para variar o cenário (erro, vazio, muitos itens), troque o arquivo; no PowerShell 5.1 grave sem BOM ([IO.File]::WriteAllText com UTF8Encoding($false)), senão o JSON.parse falha.
- 2026-11-27 · ocus() por script no painel de teste não dispara o onFocus do React; para testar, dispare ocusin com ubbles. Gráfico SVG com onFocus que abre no último grupo precisa disso.
