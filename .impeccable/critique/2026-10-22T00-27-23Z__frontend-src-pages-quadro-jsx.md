---
target: Kanban quadro, nona rodada
total_score: 28
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 2
target_identity: "file:C:\\Users\\yansa\\Yan\\Controle de boleto\\frontend\\src\\pages\\Quadro.jsx"
target_fingerprint: "sha256:8e3432ac2f7fa740f6e8812e7dcbbfcae6969249ea9bc1b43a9271ead9021f92"
target_path: "C:\\Users\\yansa\\Yan\\Controle de boleto\\frontend\\src\\pages\\Quadro.jsx"
timestamp: 2026-10-22T00-27-23Z
slug: frontend-src-pages-quadro-jsx
---
Method: dual-agent (A: a5e441c299aa57540 · B: a4730015b886efdfa)

## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 3 | Timestamp, toast e totais bons; no celular some o total em R$ por etapa |
| 2 | Match System / Real World | 3 | Vocabulário do domínio; "Não aparece no Inter" é jargão da operação |
| 3 | User Control and Freedom | 3 | "Desfazer" no aviso (6s); exclusão com confirmação |
| 4 | Consistency and Standards | 2 | Dois sistemas de card; mesmo ícone de atenção no botão e no selo; separadores do menu com margens diferentes |
| 5 | Error Prevention | 3 | Alça de arrastar evita acidente; "Avançar" em um clique, com desfazer |
| 6 | Recognition Rather Than Recall | 3 | Chips e totais "(todos os boletos)"; hover do #pedido parece link ativo |
| 7 | Flexibilidade e eficiência | 3 | Ctrl K, F, arrastar, "Avançar", "Mover para"; sem ação em lote |
| 8 | Aesthetic and Minimalist Design | 3 | Limpo; ícones de atenção repetidos em todos os cards |
| 9 | Error Recovery | 3 | Erro de carga com retry; erro ao mover reverte e avisa |
| 10 | Help and Documentation | 2 | Só a frase da alça (some no celular); sem legenda do ícone de atenção |

**Total: 28/40 (70%), faixa Good.**

## Design Specificity Verdict

LLM assessment: funcional e coerente, mas visualmente genérico (dark SaaS padrão). A especificidade está no comportamento: cor reservada à urgência, vencimento como dado principal, coluna concluída como arquivo (compacta, sem R$ no cabeçalho, recolhida em 10), "Aguardando vencimento" discreto, dígitos de boleto de preenchimento suprimidos nos cards.

Deterministic scan: detector estático limpo (0 achados). O overlay só reportou `overused-font` (Inter, 96% do texto; index.html:11-12 e index.css:4 e :49). Celular (375px): 0 alvos abaixo de 44px de altura ou 32px de largura; 0 botões fora da borda do card; página com 1263px; primeiro card a 418px do topo; abas com `position: sticky` e `top: 56px` (comportamento ao rolar não observado). Desktop: página com 800px; as três colunas rolam por dentro; "DDA Lançado" só com contador. "Atualizado às HH:MM" e "Atualizar agora" (44x44) presentes; nenhum "Sem data". Os "...NNNN" que o B contou são os 4 últimos dígitos reais, não placeholders.

## Overall Impression

A nota está estável na faixa Good há seis rodadas. O que resta é acabamento e eficiência: o ícone de atenção que parece sempre ativo, a coluna "Falta o DDA" com cards pouco informativos e o menu que pode extrapolar a coluna rolável.

## What's Working

1. Cor com função semântica e honestidade nos totais ("Vencidos" considera todos os boletos mesmo com filtro).
2. Fluxo reversível e acessível: "Avançar", menu "Mover para", arrastar, "Desfazer" e alvos de 44px no celular.
3. Divulgação progressiva certa: concluídos recolhidos, filtros com chips, estado vazio claro.

## Priority Issues

1. **[P1] "Falta o DDA" não destaca ação nem urgência.** Os 4 cards mostram "Aguardando vencimento" discreto; o único ponto de peso é o valor e o botão "Avançar" tem mais contraste que o prazo. **Fix:** rótulo mais claro para "sem data" e ordenar a coluna pelos mais antigos. **Comandos:** /impeccable layout, /impeccable clarify.
2. **[P1] O ícone de atenção parece sempre ativo.** O botão cinza aparece em todos os cards e o selo ativo é um círculo vermelho separado; dezenas de ícones iguais. **Fix:** estado ativo mudando o fundo do card, botão só no hover ou foco no desktop. **Comando:** /impeccable distill.
3. **[P2] Consistência do card e do menu.** Dois layouts com hierarquias invertidas; "Mover para Não aparece no Inter" quebra em duas linhas; o menu do último card pode extrapolar a coluna rolável (menu a 732px contra coluna a 728px). **Comando:** /impeccable polish.
4. **[P2] Celular: total em R$ por etapa e dica da alça somem; abas em duas linhas.** **Fix:** uma linha com o total da etapa ativa abaixo das abas; rótulos mais curtos. **Comando:** /impeccable adapt.
5. **[P3] "Vencidos 0 / nada vencido" ocupa o mesmo espaço que "Em aberto".** **Comandos:** /impeccable quieter, /impeccable distill.

## Persona Red Flags

- **Alex:** sem ação em lote nem atalho de teclado para mover (só o menu).
- **Jordan:** "Não aparece no Inter" e "Aguardando vencimento" exigem conhecimento do fluxo; o ícone de atenção cinza parece erro.
- **Sam:** boa base; ⋯ e ⚠ com ~26px no desktop; selo de atenção sem texto.
- **Casey:** abas fixas e botões de 44px bons; aviso de 2,5s some antes de ler; "Avançar" perto do NF compete com o toque no card.

## Minor Observations

- O modal de detalhe mostra "•••• xxx" sem o filtro de dígitos de preenchimento que os cards usam (DetailModal.jsx:101 e :154).
- `colorConfig` duplica `red` e `yellow` idênticos; `Badge.jsx` tem variantes sem uso real.
- Cores `rgba(...)` repetidas como literais em vez de tokens.
- Coluna vazia mostra "R$ 0,00" no cabeçalho e "Nenhum pedido" no corpo.
- Frase "Arraste pela alça (⋮⋮)" usa glifo diferente do ícone real.

## Questions to Consider

- Quem precisa do botão de atenção em 40 cards ao mesmo tempo?
- O que a tela teria de diferente se "nada vencido" merecesse uma linha, não um bloco?
- Esta identidade seria reconhecível sem o nome e sem o roxo?
