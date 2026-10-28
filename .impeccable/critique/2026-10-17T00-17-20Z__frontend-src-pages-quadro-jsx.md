---
target: Kanban quadro, setima rodada
total_score: 29
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 2
target_identity: "file:C:\\Users\\yansa\\Yan\\Controle de boleto\\frontend\\src\\pages\\Quadro.jsx"
target_fingerprint: "sha256:b5f26c9048ccf5077c33119449a20305fed25af869e7f82cb273e7d417d1ee09"
target_path: "C:\\Users\\yansa\\Yan\\Controle de boleto\\frontend\\src\\pages\\Quadro.jsx"
timestamp: 2026-10-17T00-17-20Z
slug: frontend-src-pages-quadro-jsx
---
Method: dual-agent (A: ac1f2896d70b279b6 · B: a76492cfb80e88101)

## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 3 | Totais e chips claros; o quadro não atualiza sozinho (totais ficaram velhos durante a sessão) |
| 2 | Match System / Real World | 3 | Linguagem do domínio; "Não aparece no Inter" é jargão do dono |
| 3 | User Control and Freedom | 3 | "Avançar" e menu movem; sem "Desfazer" depois de mover |
| 4 | Consistency and Standards | 3 | Card compacto inverte a hierarquia dos pendentes; duas buscas com função parecida |
| 5 | Error Prevention | 3 | "Avançar" é clique fácil e sem desfazer; Excluir separado por 12px |
| 6 | Recognition Rather Than Recall | 3 | Triângulo de atenção explicado só por `title` |
| 7 | Flexibility and Efficiency | 3 | Ctrl K, F, arrastar, "Avançar"; sem filtro por etapa ou produtor |
| 8 | Aesthetic and Minimalist Design | 3 | Limpo; vazio entre busca e Filtros; controles raros no cabeçalho |
| 9 | Error Recovery | 3 | Erro de carga com retry; vazio de filtro explicado; mover reverte com toast |
| 10 | Help and Documentation | 2 | Só a frase da alça (oculta no celular); sem legenda de cores |

**Total: 29/40 (73%), faixa Good.**

## Design Specificity Verdict

LLM assessment: parcialmente específico (baixo a médio). A semântica do domínio está presente (vencimento com urgência por cor, "Em aberto / Vencidos", concluídos recolhidos, "Avançar"), mas a casca é o dark SaaS genérico (roxo sobre zinco, Inter, cards arredondados). Para o modo Operate é aceitável.

Deterministic scan: detector estático limpo (0 achados). O overlay só reportou `overused-font` (Inter, 94% do texto; index.html:11-12 e index.css:4). Celular (375px): 0 de 27 elementos interativos abaixo de 44px de altura ou 32px de largura; 0 botões fora da borda do card; página com 1103px; primeiro card a 369px do topo. Desktop (1100x800): cards pendentes de 160 a 206px; as três colunas rolam por dentro; documento com 800px, sem rolagem da página.

## Overall Impression

A tela está sólida e estável (três rodadas seguidas entre 27 e 29). O que sobra é de natureza diferente do visual: confiança nos dados (quadro que não atualiza), reversibilidade do ato central (avançar) e hierarquia da coluna concluída.

## What's Working

1. Vencimento domina o card pendente, com cor por urgência e texto relativo.
2. Resumo do topo honesto durante filtro, com chips removíveis e estado vazio explicado.
3. Acessibilidade e celular: abas por etapa com alvos de 44px, menu como alternativa ao arrastar, ARIA nos menus e abas.

## Priority Issues

1. **[P1] "Avançar" sem "Desfazer".** Mover é o ato central do produto; um toque errado exige abrir o menu e escolher a etapa de volta. **Fix:** toast com ação "Desfazer" por ~5s. **Comando:** /impeccable harden.
2. **[P1] "Sem data" empobrece a coluna "Falta o DDA".** Os cards ficam só com valor e produtor; dígitos "...xxxx" e "...0000" parecem dado quebrado. **Fix:** linha de estado explícita e esconder dígitos placeholder. **Comandos:** /impeccable clarify, depois /impeccable layout.
3. **[P2] Quadro e totais ficam velhos em silêncio.** Os totais do topo mudaram durante a sessão sem recarregar; sem "atualizado às HH:MM". **Fix:** recarregar ao voltar para a janela e a cada 60s, mostrar o horário. **Comando:** /impeccable harden.
4. **[P2] Hierarquia invertida na coluna concluída.** Valor em `font-black` pesa mais que o vencimento dos pendentes; a coluna ordena os mais antigos primeiro. **Fix:** valor mais leve; ordenar lançados do mais recente para o mais antigo. **Comandos:** /impeccable quieter, /impeccable layout.
5. **[P3] Busca e Filtros desalinhados no desktop; dois atalhos exibidos no cabeçalho.** **Comandos:** /impeccable layout, /impeccable distill.

## Persona Red Flags

- **Alex:** sem atalho no quadro; sem desfazer; erra em lote.
- **Jordan:** "Falta o DDA" e "Não aparece no Inter" sem explicação; "Sem data" sem próximo passo; "xxxx" parece erro.
- **Sam:** aba ativa distinguida por borda sutil; texto muted a 12px perto do limite de contraste; Esc no modal de detalhe a confirmar.
- **Casey:** total em R$ da etapa some no celular; primeiro card ainda a ~metade da tela.

## Minor Observations

- Selo de atenção absoluto é redundante com o botão de atenção.
- Ramo morto em `getVencimentoColor` (checagem de `dda_lancado` repetida).
- "Mostrando N boletos com filtro" usa o total de todas as etapas.
- Itens "Em breve" desativados no menu "Novo Pedido".

## Questions to Consider

- Qual o custo de mostrar dado velho: o dono confere pelo banco depois ou confia no total?
- O quadro precisa de arrastar quando "Avançar" resolve a maioria dos casos?
- Os 35 lançados deveriam viver num histórico, deixando o Kanban só com o que exige ação?
