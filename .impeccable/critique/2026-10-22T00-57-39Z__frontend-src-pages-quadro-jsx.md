---
target: Kanban quadro, decima terceira rodada
total_score: 29
max_score: 40
p0_count: 0
p1_count: 2
target_identity: "file:C:\\Users\\yansa\\Yan\\Controle de boleto\\frontend\\src\\pages\\Quadro.jsx"
target_fingerprint: "sha256:e43bdf3a175e0e361695b86915dc78afcadda13605db89fb0f8385068e524101"
target_path: "C:\\Users\\yansa\\Yan\\Controle de boleto\\frontend\\src\\pages\\Quadro.jsx"
timestamp: 2026-10-22T00-57-39Z
slug: frontend-src-pages-quadro-jsx
---
Method: dual-agent (A: afcb967e021ec3339 · B: a509f31119b693fa0)

## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 3 | Auto-refresh de 60s e sua pausa não aparecem; Vencidos 0 nunca exercitou o caso crítico |
| 2 | Match System / Real World | 3 | "Aguardando vencimento · há 55d" mistura sem data e tempo de espera |
| 3 | User Control and Freedom | 3 | Desfazer de 6s; um toast novo apaga o Desfazer anterior |
| 4 | Consistency and Standards | 3 | Card compacto com outra anatomia; dois atalhos de busca |
| 5 | Error Prevention | 3 | Botão de etapa move ao primeiro clique, alvo de 32px |
| 6 | Recognition Rather Than Recall | 3 | Dica de arrastar só em title |
| 7 | Flexibility and Efficiency | 3 | Sem atalho de teclado por card nem lote |
| 8 | Aesthetic and Minimalist Design | 3 | 5 linhas por card; card de 180px |
| 9 | Error Recovery | 3 | Toasts de 2,5s passam despercebidos |
| 10 | Help and Documentation | 2 | Sem legenda de cores nem do limite de 30d |
| **Total** | | **29/40** | |

## Priority Issues

- P1 Espera de 30d+ só se distingue por peso, e o limite não aparece em lugar nenhum
- P1 Botão de etapa move no primeiro clique; janela de desfazer curta
- P2 Coluna DDA Lançado com o mesmo peso visual das colunas ativas
- P2 Ajuda e descoberta (legenda de cores, dica de arrastar)
- P3 Contraste do texto secundário e bandeira

## Evidence (B)

CLI: 0 achados; overlay: só overused-font Inter (o nested-cards da rodada anterior não voltou). Injeção revertida (git diff limpo). Celular 375: 0 alvos pequenos, botão em 1 linha. Desktop 1100: cards de 180/214/110px, 2/1/3 inteiros visíveis; bandeira 4,06:1 com opacidade 0,7, gap de 8px.
