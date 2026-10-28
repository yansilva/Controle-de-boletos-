---
target: Kanban quadro, sexta rodada
total_score: 27
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 2
target_identity: "file:C:\\Users\\yansa\\Yan\\Controle de boleto\\frontend\\src\\pages\\Quadro.jsx"
target_fingerprint: "sha256:ec94e8ab3b0272f6c888cb9eb642635dea39faebe406fcdc75d72390adc68492"
target_path: "C:\\Users\\yansa\\Yan\\Controle de boleto\\frontend\\src\\pages\\Quadro.jsx"
timestamp: 2026-10-16T23-58-46Z
slug: frontend-src-pages-quadro-jsx
---
Method: dual-agent (A: a5e45c06012a37c45 · B: ab7d3ffd7a649d716)

## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 3 | Totais por coluna e chips bons; rótulos dos tiles mudam de largura com filtro |
| 2 | Match System / Real World | 3 | pt-BR natural; "Falta DDA" (aba) e "Falta o DDA" (título) divergem |
| 3 | User Control and Freedom | 3 | Confirmação de exclusão; só toast "Movido para X", sem desfazer |
| 4 | Consistency and Standards | 2 | Etapa do meio com quatro nomes; dois buscadores |
| 5 | Error Prevention | 2 | "Excluir" a um separador de "Mover para"; alça de arrastar pequena |
| 6 | Recognition Rather Than Recall | 3 | Informação visível; dica de arrastar vira ruído para quem já sabe |
| 7 | Flexibility and Efficiency | 3 | Ctrl K, F, "Mover para" e arrastar; sem filtro rápido de vencidos |
| 8 | Aesthetic and Minimalist Design | 3 | Limpo, com duplicações (busca, atenção, "Sem data") |
| 9 | Error Recovery | 3 | Erro de carga com retry; reversão com toast ao falhar |
| 10 | Help and Documentation | 2 | Sem onboarding; "atenção" não é explicada |

**Total: 27/40 (68%), faixa Good.**

## Design Specificity Verdict

LLM assessment: genérico mas funcional. Dark mode de template SaaS (Inter, roxo, ícones Lucide); a especificidade está no conteúdo (totais por coluna, "Em aberto / Vencidos", cor de urgência só em vencimento e atenção).

Deterministic scan: detector estático limpo (0 achados). O overlay só reportou `overused-font` (Inter, 94% do texto; index.css:4 e :49). Celular a 375px: 0 de 24 elementos interativos abaixo de 44px de altura ou 32px de largura; página com 1144px; sem rolagem horizontal; 1 tablist com 3 tabs, `aria-selected` e `aria-controls` apontando para ids existentes (o B não verificou o `role=tabpanel`, que existe no código).

## Overall Impression

A tela lê bem e o celular melhorou muito com as abas. O que falta é consistência de nomes e dar ao vencimento o peso que o valor tem hoje.

## What's Working

1. Colunas pendentes neutras e cor semântica só para vencido e atenção.
2. Resumo "Em aberto / Vencidos" honesto durante filtro, com chips removíveis.
3. Acessibilidade e resiliência: menu com setas, alvos de 44px, abas com ARIA, erro de carga com retry, reversão otimista.

## Priority Issues

1. **[P1] Vencimento não é o elemento mais forte do card.** Valor em `text-xl` domina; vencimento em pílula menor. **Fix:** inverter pesos e mostrar prazo relativo. **Comandos:** /impeccable layout, /impeccable typeset.
2. **[P1] Quatro nomes para a mesma etapa e dois buscadores.** Confirmado no código: "Falta o DDA" / "Falta DDA"; "DDA ainda não aparece no inter" / "Não aparece no inter" / "Não aparece" / "Não aparece no Inter" (pedidos.js, Cadastro.jsx, modais). **Fix:** um nome por etapa em todos os lugares. **Comando:** /impeccable clarify.
3. **[P2] "Mover para" escondido e perto de "Excluir".** A ação mais frequente exige dois cliques; o item destrutivo fica a um separador. **Fix:** botão de avançar visível no card; mais distância para Excluir; desfazer no toast. **Comandos:** /impeccable harden, /impeccable adapt.
4. **[P2] Celular: dados começam a ~550px.** Título, tiles, busca, Filtros, abas e cabeçalho da coluna (que repete a aba) empurram o primeiro card. **Fix:** esconder o cabeçalho da coluna no celular e juntar busca e Filtros. **Comando:** /impeccable adapt.
5. **[P3] Carregamento.** Spinner solitário por 10 a 20s e animação de entrada com opacidade 0. **Fix:** skeleton das colunas. **Comandos:** /impeccable animate, /impeccable optimize.

## Persona Red Flags

- **Alex:** três passos por boleto (menu, "Mover para", toast); sem ação em lote.
- **Jordan:** "DDA ainda não aparece no inter" e o triângulo de atenção sem explicação.
- **Sam:** contraste do texto muted a 12px é limítrofe; botão "Remoto" e "+" só com ícone no celular (a conferir).
- **Casey:** primeiro card a ~555px de 812px; cabeçalho de coluna duplica a aba.

## Minor Observations

- "Mostrando 0 boletos com filtro:" poderia ser "Nenhum boleto".
- `animate-fade-in-up` aninhado anima em dobro no cabeçalho.
- Badge de atenção absoluto é redundante com o botão de atenção.
- Ícones das colunas pendentes em cinza apagam a distinção.

## Questions to Consider

- Se o vencimento decide a ação, por que o valor é o maior número do card?
- Com 33 lançados, a coluna do meio (a mais acompanhada) não fica escondida?
- O card "Vencidos" não deveria ser um filtro de um clique?
