---
target: Kanban quadro, decima rodada
total_score: 28
max_score: 40
p0_count: 0
p1_count: 2
target_identity: "file:C:\\Users\\yansa\\Yan\\Controle de boleto\\frontend\\src\\pages\\Quadro.jsx"
target_fingerprint: "sha256:8e3432ac2f7fa740f6e8812e7dcbbfcae6969249ea9bc1b43a9271ead9021f92"
target_path: "C:\\Users\\yansa\\Yan\\Controle de boleto\\frontend\\src\\pages\\Quadro.jsx"
timestamp: 2026-10-22T00-39-43Z
slug: frontend-src-pages-quadro-jsx
---
Method: dual-agent (A: a497f67a930428192 · B: add5c91c14a73540a)

## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 3 | "Atualizado às" apagado; sem indicação de atualização em andamento |
| 2 | Match System / Real World | 3 | "Não aparece no Inter" é jargão e não diz se é problema ou etapa |
| 3 | User Control and Freedom | 3 | Desfazer só por 6s e só para mover; excluir sem desfazer |
| 4 | Consistency and Standards | 3 | Vencimento em pílula no card normal e texto solto no compacto |
| 5 | Error Prevention | 3 | Avançar em um clique; bandeira de atenção colada no "⋯" |
| 6 | Recognition Rather Than Recall | 3 | "Avançar →" não diz o destino |
| 7 | Flexibility and Efficiency | 2 | Sem atalhos para vencidos/atenção; filtros exigem "Aplicar" |
| 8 | Aesthetic and Minimalist Design | 3 | Cabeçalho com muitos blocos; só 2 cards visíveis por coluna |
| 9 | Error Recovery | 3 | Totais possivelmente falsos continuam visíveis na tela de erro |
| 10 | Help and Documentation | 2 | Etapas e ícone de atenção sem explicação |
| **Total** | | **28/40** | |

## Priority Issues

- P1 Alvos pequenos no desktop (bandeira e "⋯" 26px, alça 27x34) e bandeira escondida até o hover, ao lado do "⋯"
- P1 "Avançar" não diz para onde vai
- P2 Valor e vencimento brigam dentro do card; layouts diferentes entre normal e compacto
- P2 Cabeçalho ocupa ~330px; só 2 cards por coluna visíveis
- P2 Filtros com "Aplicar", inputs de 12px
- P3 Sem legenda das etapas; itens "Em breve" desabilitados no menu

## Evidence (B)

Detector CLI: 0 achados. Overlay: overused-font Inter (decisão do produto). Celular 375px: nenhum alvo abaixo de 44px, sem rolagem horizontal, página 1367px. Desktop: colunas rolam por dentro (393 de 824/1294/1296px).
