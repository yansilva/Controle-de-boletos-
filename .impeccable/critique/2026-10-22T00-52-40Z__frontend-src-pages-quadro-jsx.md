---
target: Kanban quadro, decima segunda rodada
total_score: 29
max_score: 40
p0_count: 0
p1_count: 2
target_identity: "file:C:\\Users\\yansa\\Yan\\Controle de boleto\\frontend\\src\\pages\\Quadro.jsx"
target_fingerprint: "sha256:e43bdf3a175e0e361695b86915dc78afcadda13605db89fb0f8385068e524101"
target_path: "C:\\Users\\yansa\\Yan\\Controle de boleto\\frontend\\src\\pages\\Quadro.jsx"
timestamp: 2026-10-22T00-52-40Z
slug: frontend-src-pages-quadro-jsx
---
Method: dual-agent (A: ac4a7f16cead20f55 · B: a8ea7ac96c19a2a25)

## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 3 | "DDA Lançado" mostra 10 de 32; resumo honesto sob filtro |
| 2 | Match System / Real World | 3 | "Não aparece no Inter" soa a diagnóstico, não a ação |
| 3 | User Control and Freedom | 3 | Desfazer de 6s; exclusão sem desfazer |
| 4 | Consistency and Standards | 3 | Âmbar com dois significados (espera 30d+ e vence em 3d) |
| 5 | Error Prevention | 3 | 5 alvos por card, 4px entre bandeira e "⋯" |
| 6 | Recognition Rather Than Recall | 3 | Histórico e Editar escondidos no "⋯" |
| 7 | Flexibility and Efficiency | 3 | Sem atalho por card nem mover em lote |
| 8 | Aesthetic and Minimalist Design | 3 | Cards de 198-232px, 1-3 visíveis por coluna |
| 9 | Error Recovery | 3 | Erro de mover não diz o motivo |
| 10 | Help and Documentation | 2 | Dica de arrastar só em title/sr-only |
| **Total** | | **29/40** | |

## Priority Issues

- P1 Âmbar ambíguo entre espera longa e vencimento próximo
- P1 Altura do card limita a visão: ~2 cards por coluna em 800px
- P2 Bandeira a 50% de opacidade com contraste abaixo de 3:1
- P2 Cinco alvos por card; separar bandeira e "⋯"
- P3 Sem ajuda visível; "Vencidos 0" sem estado positivo

## Evidence (B)

CLI: 0 achados. Overlay: nested-cards x21, todos card de pedido dentro da coluna (falso positivo conceitual). Celular 375: 0 alvos pequenos, botão de destino em uma linha. Desktop 1100: botão de etapa em posição fixa por coluna, 32px; só 1 de 4 esperas em âmbar (55d).
