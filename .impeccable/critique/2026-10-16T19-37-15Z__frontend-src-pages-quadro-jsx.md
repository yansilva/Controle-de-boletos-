---
target: Kanban /quadro
total_score: 21
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 2
target_identity: "file:C:\\Users\\yansa\\Yan\\Controle de boleto\\frontend\\src\\pages\\Quadro.jsx"
target_fingerprint: "sha256:1a8d58cf712fdd7c7c1dc6646f80de863fac8adf7ead94353ae86fac2249fa84"
target_path: "C:\\Users\\yansa\\Yan\\Controle de boleto\\frontend\\src\\pages\\Quadro.jsx"
timestamp: 2026-10-16T19-37-15Z
slug: frontend-src-pages-quadro-jsx
---
Method: dual-agent (A: a80455b77eaaac580 · B: ae8f3885214a77932)

## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 3 | Contagens e total ok; sem feedback visível ao arrastar entre etapas |
| 2 | Match System / Real World | 3 | Termos pt-BR e datas naturais; vencimento vazio em vários cards; "...xxxx" no boleto |
| 3 | User Control and Freedom | 2 | Exclusão tem confirmação; mover card e alternar atenção não têm desfazer |
| 4 | Consistency and Standards | 2 | Busca em três pontos; nav mobile só com ícones |
| 5 | Error Prevention | 2 | Ações do card pequenas e agrupadas, aparecem só no hover; Excluir perto de Editar |
| 6 | Recognition Rather Than Recall | 1 | Ações do card são ícones com opacity 0; cor do vencimento e ícone de atenção sem legenda |
| 7 | Flexibility and Efficiency | 3 | Atalhos F e Ctrl+K funcionam; sem ação em lote nem mudança de status sem arrastar |
| 8 | Aesthetic and Minimalist Design | 2 | Cards de ~252px com 6 dados; coluna "DDA Lançado" com 30 cards; brilho e gradiente sem função |
| 9 | Error Recovery | 2 | Rollback de atenção é bom; "Erro ao excluir pedido" não diz motivo nem próximo passo |
| 10 | Help and Documentation | 1 | Só o subtítulo; o badge de contagem tem ícone de "?" que parece ajuda |

**Total: 21/40 (52%), faixa Acceptable.**

## Design Specificity Verdict

LLM assessment: parcialmente específico. A estrutura é do produto (três etapas DDA, NF, dígitos do boleto, produtor, vencimento em "Hoje/Amanhã/(vencido)"), mas a linguagem visual é um painel escuro violeta genérico: gradiente roxo, brilho no badge, cards arredondados idênticos. Quase qualquer admin de kanban usaria esse visual.

Deterministic scan: `overused-font` em frontend/src/index.css linha 1 (Inter). Decisão já registrada: manter Inter, que é uma escolha do modo Operate. No overlay do navegador apareceram ainda `skipped-heading` (confirmado no código: h1 "Quadro Kanban" seguido de h3 nas colunas, sem h2), `ai-color-palette` (roxo em botões, chips e logo), e no console `low-contrast` (branco sobre #8b5cf6 no logo, 4.2:1) e `dark-glow` (sombras roxas), esses dois não confirmados visualmente.

## Overall Impression

Leitura rápida do estado por coluna funciona bem; é o objetivo principal do produto. O maior problema é que as ações de cada card ficam escondidas e a coluna concluída vira uma lista longa.

## What's Working

1. Colunas com cor semântica, ícone, nome e contagem no cabeçalho: dá para ler o estado de cada etapa de relance.
2. Valor em destaque e vencimento em linguagem natural ("Hoje", "Amanhã", "(vencido)") com cor de urgência.
3. Exclusão com confirmação e atenção com atualização otimista e rollback: protege dados em operação de risco.

## Priority Issues

1. **[P1] Ações do card escondidas, pequenas e aninhadas.** Editar, Histórico, Atenção e Excluir têm opacity 0 e ~26px, aparecem só no hover, e ficam dentro de um elemento role="button" (controle interativo dentro de controle). **Por que importa:** sem hover no toque, e o teclado cai em alvo invisível; Excluir fica perto de Editar. **Fix:** mostrar as ações em repouso ou em menu "..." com alvo de 44px; tirar o botão aninhado do card. **Comando:** /impeccable adapt, depois /impeccable harden.
2. **[P1] Coluna "DDA Lançado" com 30 cards de ~252px.** Quebra chunking; no mobile vira um scroll de ~9000px, e arrastar para outra etapa fica trabalhoso. **Fix:** variante compacta do card (~90px) ou coluna concluída colapsada por padrão com "Ver todos". **Comando:** /impeccable layout.
3. **[P2] Hierarquia de títulos pula de nível.** `h1` "Quadro Kanban" seguido de `h3` nas colunas, sem `h2`. Confirmado no código e no overlay. **Fix:** trocar o `h3` das colunas por `h2`. **Comando:** /impeccable clarify (ou correção direta).
4. **[P2] Sinais sem legenda e campos vazios.** Cor do vencimento, ícone de atenção e badge com "?" não se explicam; vencimento vazio em vários cards (#3907, #3892, #3816, #3900). **Fix:** "Sem vencimento" no lugar do vazio, legenda curta, e um ícone que não lembre ajuda no badge. **Comando:** /impeccable clarify.
5. **[P2] Busca e navegação duplicadas e pouco claras.** Três pontos de busca; nav mobile só com ícones; "Remoto" sem explicação. **Fix:** uma busca visível por tela, nav com rótulo em mobile, nome do "Remoto" que diga o que faz. **Comando:** /impeccable adapt, depois /impeccable clarify.
6. **[P3] Visual genérico e decorativo.** Gradiente, brilho e "PEDIDO" repetido em todo card gastam atenção sem função. **Fix:** remover brilho e rótulo redundante, deixando o número como rótulo. **Comando:** /impeccable distill, depois /impeccable polish.

## Persona Red Flags

- **Alex (power user):** atalhos F e Ctrl+K funcionam. Falta ação em lote e mudança de status sem arrastar. Editar exige clicar no card e depois no botão do DetailModal.
- **Jordan (primeiro uso):** "Remoto" não explica nada; badge "36 Boletos" com ícone de "?"; legenda de vencimento e atenção não existe; "Falta o DDA" vazia mostra só ícone sem próximo passo.
- **Sam (teclado e leitor de tela):** card role="button" com botões aninhados; foco cai em alvo invisível até ser revelado; texto de 12px em rótulos e vencimento; contraste do âmbar e do cinza #A1A1AA a confirmar em uso real.
- **Casey (celular):** no 375px o card de 252px ocupa a tela; ações não acessíveis por toque; botões do topo com ~27px de altura. Arrastar entre etapas exige scroll longo (hipótese pela geometria, não testada com toque real).

## Minor Observations

- Número do pedido vem de texto livre ("#DCA etiquetas", "#Peça de tulha"); o prefixo "#" fica estranho.
- NF sem separador ("161786").
- Boleto mostra "...xxxx": confirmar se é máscara intencional ou placeholder vazando.
- Subtítulo "Arraste os cards..." poderia virar legenda das cores.
- Título ocupa muito espaço vertical no mobile.

## Questions to Consider

- E se o card mostrasse só pedido, valor e vencimento, e o resto ficasse no DetailModal?
- E se a coluna concluída fosse um resumo (contagem e total), com a lista só ao expandir?
- O que o operador precisa saber em 2 segundos: quanto falta fazer ou o que está vencendo?
