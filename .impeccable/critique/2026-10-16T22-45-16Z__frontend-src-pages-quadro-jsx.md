---
target: Kanban quadro, segunda rodada
total_score: 22
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 3
target_identity: "file:C:\\Users\\yansa\\Yan\\Controle de boleto\\frontend\\src\\pages\\Quadro.jsx"
target_fingerprint: "sha256:5066dc8baf395045cff8b747a4a241d6636c2cd463e9ca748b0dd2aac9c1efcf"
target_path: "C:\\Users\\yansa\\Yan\\Controle de boleto\\frontend\\src\\pages\\Quadro.jsx"
timestamp: 2026-10-16T22-45-16Z
slug: frontend-src-pages-quadro-jsx
---
Method: dual-agent (A: af0210de7b395850a · B: a648a22f05bba4044)

## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 3 | Contagem por coluna e total ok; sem valor por coluna; filtro ativo some com o painel fechado |
| 2 | Match System / Real World | 3 | Rótulo de coluna em jargão ("não aparece no inter"); "...xxxx" parece placeholder |
| 3 | User Control and Freedom | 2 | Sem desfazer ao mover ou excluir; mover não dá feedback |
| 4 | Consistency and Standards | 2 | Dois buscadores; FilterBar com indigo próprio (#6366f1); card compacto e cheio divergem |
| 5 | Error Prevention | 2 | Lixeira ao lado de Editar; no celular a lixeira ficava fora do card (corrigido) |
| 6 | Recognition Rather Than Recall | 3 | Info rotulada; ações só com title, sem texto |
| 7 | Flexibility and Efficiency | 2 | F e Ctrl+K funcionam; sem ordenação nem filtro rápido de vencidos |
| 8 | Aesthetic and Minimalist Design | 2 | ~9 elementos por card pendente; rótulo "PEDIDO" repetido |
| 9 | Error Recovery | 1 | Falha de carga só vai ao console; quadro vazio parece "nada cadastrado" |
| 10 | Help and Documentation | 2 | Só o subtítulo; sem legenda de cores ou ícones |

**Total: 22/40 (55%), faixa Acceptable.**

## Design Specificity Verdict

LLM assessment: médio-baixo. A estrutura serve ao produto (3 colunas DDA, NF, final do boleto, produtor, vencimento relativo), mas o visual é um dark mode genérico de SaaS: roxo neon, glow, gradiente, ícones em tile, hover que sobe o card. O roxo da marca disputa com o semáforo vermelho/âmbar/verde das colunas, que deveria ser o sinal principal.

Deterministic scan: detector estático limpo (0 achados nos 8 arquivos). No navegador, o overlay marcou `low-contrast` (branco sobre #8b5cf6 no logo, 4.2:1), `ai-color-palette` (gradiente roxo), `dark-glow` (2 mensagens, botão "Novo Pedido") e o selo de fonte Inter (a fonte agora vem só do index.html). Nenhum falso positivo claro. Glow e contraste do logo não foram confirmados visualmente.

## Overall Impression

A espinha dorsal funciona e a acessibilidade melhorou muito. O que atrapalha agora é a hierarquia do card: o valor e o produtor chamam mais atenção que o vencimento, que é o dado que decide a ação.

## What's Working

1. Card compacto na coluna concluída: reconhece que concluído importa menos.
2. Vencimento relativo e semântico ("Hoje", "Amanhã", "(vencido)") com cor de urgência, neutralizada em itens já lançados.
3. Base de acessibilidade: alça de arrastar com nome, avisos ao vivo, alvos de 44px no celular, foco visível.

## Priority Issues

1. **[P1] Vencimento e estado enterrados no card.** Vencimento na última linha em xs; valor é o maior elemento; chip roxo do produtor mais saliente que "(vencido)". **Fix:** vencimento junto do número, com cor e texto de urgência; valor menor; produtor sem chip; tirar o rótulo "PEDIDO". **Comando:** /impeccable layout, depois /impeccable typeset.
2. **[P1] Quatro ações sem texto por card.** Atenção, histórico, editar e excluir em todos os 36 cards, com lixeira vizinha de editar. **Fix:** deixar só "atenção" visível; agrupar o resto num menu "⋯" com excluir separado; `aria-label` nos botões. **Comando:** /impeccable distill, depois /impeccable adapt.
3. **[P1] Colunas sem priorização.** 30 concluídos competem com 6 pendentes. **Fix:** mais largura nas duas pendentes; concluídos limitados com "ver todos"; no celular, seções colapsáveis; valor somado por coluna. **Comando:** /impeccable layout.
4. **[P2] Falha de carga silenciosa.** `loadPedidos` só faz `console.error`; o quadro mostra "0 Boletos / R$ 0,00". **Fix:** estado de erro com "Tentar de novo"; toast "Movido para X" com Desfazer. **Comando:** /impeccable harden.
5. **[P2] Identidade genérica e cor concorrente.** Glow, gradientes e três azuis/roxos (#7C3AED, #6366f1, #4338ca). **Fix:** uma cor de marca contida; vermelho/âmbar/verde só para estado, com mais contraste; tirar glow e hover que levanta. **Comando:** /impeccable colorize, depois /impeccable quieter.

## Persona Red Flags

- **Alex (power user):** sem ordenação por vencimento nem filtro rápido de vencidos/atenção; dois buscadores; filtros exigem abrir o painel e clicar "Aplicar".
- **Jordan (primeiro uso):** rótulo "não aparece no inter" é jargão; sem legenda de atenção/histórico; "...xxxx" parece bug.
- **Sam (teclado e leitor de tela):** botões de ação só com `title`; botão de Filtros sem `aria-expanded`; alternativa por teclado fica só no arrastar da biblioteca.
- **Casey (celular):** a lixeira ficava fora da borda do card (confirmado e corrigido nesta rodada); arrastar entre colunas empilhadas com 30 cards é impraticável.

## Minor Observations

- Primeiro render mostra spinner e depois zero antes de carregar.
- Imports não usados em `Quadro.jsx`.
- Badge "Ativos" do filtro some com o painel fechado.
- Tooltip cita "F ou Ctrl+K", mas o kbd mostra ⌘K (símbolo de Mac) no Windows.
- Toast fixo pode cobrir cards no celular.

## Questions to Consider

- Se o objetivo é "o que falta fazer hoje", por que mostrar 36 boletos com o mesmo peso?
- Um quadro de 3 etapas precisa de cards com 9 informações, ou o card poderia ser uma linha?
- O que acontece se você excluir o pedido errado: dá para desfazer?
