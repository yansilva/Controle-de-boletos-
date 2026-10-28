---
target: Kanban quadro, oitava rodada
total_score: 28
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 2
target_identity: "file:C:\\Users\\yansa\\Yan\\Controle de boleto\\frontend\\src\\pages\\Quadro.jsx"
target_fingerprint: "sha256:eb6d5770f543634de50928a8ff6e995edc5f2e46eb49c9aae8a810012a570bac"
target_path: "C:\\Users\\yansa\\Yan\\Controle de boleto\\frontend\\src\\pages\\Quadro.jsx"
timestamp: 2026-10-22T00-17-45Z
slug: frontend-src-pages-quadro-jsx
---
Method: dual-agent (A: a57048449cb995551 · B: ad985085cf6032834)

## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 3 | "Atualizado às" e contagens ajudam; sem total por etapa no celular |
| 2 | Match System / Real World | 3 | Vocabulário do domínio; "Não aparece no Inter" não diz o que fazer; pedidos com nome em vez de número ("#Gelox") |
| 3 | User Control and Freedom | 3 | "Desfazer" no aviso (some em 6s); exclusão sem desfazer |
| 4 | Consistency and Standards | 3 | Duas buscas; o placeholder da busca promete "pedido, NF ou boleto" mas também acha produtor |
| 5 | Error Prevention | 3 | "Excluir" separado só por um respiro; "Avançar" com desfazer |
| 6 | Recognition Rather Than Recall | 2 | Boleto mascarado ("...xxx") e "Sem data" sem explicação visível |
| 7 | Flexibility and Efficiency | 3 | Ctrl K, F, arrastar, "Avançar"; sem filtro rápido de vencendo ou atenção |
| 8 | Aesthetic and Minimalist Design | 3 | Limpo; NF e boleto mascarado repetidos em cards sem dado |
| 9 | Error Recovery | 3 | Erro de carga com retry; vazio filtrado com "Limpar filtros" |
| 10 | Help and Documentation | 2 | Só a dica da alça (some no celular); etapas sem explicação |

**Total: 28/40 (70%), faixa Good.**

## Design Specificity Verdict

LLM assessment: genérico competente, com duas decisões próprias: cor de urgência reservada (colunas pendentes neutras, vermelho e âmbar só em vencimento e atenção) e vencimento como dado dominante do card. O risco é a identidade ser só "mais um kanban escuro".

Deterministic scan: detector estático limpo (0 achados). O overlay só reportou `overused-font` (Inter, 93% do texto; index.html:11 e index.css:4 e :49). Celular (375px): nenhum elemento interativo abaixo de 44px de altura ou 32px de largura; nenhum botão fora da borda dos 18 cards; página com 1359px; primeiro card a 498px do topo. Desktop (1100x800): cards pendentes de 160px; as três colunas rolam por dentro; documento com 800px. "Atualizado às HH:MM" e "Atualizar agora" presentes; abas com tablist, 3 tabs com aria-selected e 3 tabpanels.

## Overall Impression

A tela é estável: seis rodadas entre 27 e 29. O que mais custa agora é espaço: no celular o primeiro card começa a ~500px e no desktop cabem ~2 cards por coluna, enquanto o maior número da tela é o total da coluna menos importante (concluída).

## What's Working

1. Urgência em um lugar só: cor semântica no vencimento e em atenção; "Vencidos 0 / nada vencido" responde em 1 segundo.
2. Busca e filtros bem acabados: chips removíveis, totais rotulados "(todos os boletos)", estado vazio explicativo.
3. Celular pensado: abas por etapa com contagem, alvos de 44px, "Avançar" e menu como alternativa ao arrastar.

## Priority Issues

1. **[P1] Celular: o primeiro card só aparece depois de ~500px de cabeçalho.** Título, resumo, "Atualizado", busca, Filtros e abas vêm antes. **Fix:** resumo numa linha, busca e Filtros juntos, abas fixas. **Comandos:** /impeccable layout, depois /impeccable adapt.
2. **[P1] O maior número da tela é o total da coluna concluída.** "DDA Lançado R$ 34.753,01" (arquivo) compete com o que decide a ação. **Fix:** nessa coluna mostrar só a contagem. **Comandos:** /impeccable quieter, /impeccable clarify.
3. **[P2] Dado vazio ou mascarado vira ruído.** "...xxx" e "...0000", "#Gelox" como número, "Sem data" sem explicação visível. **Fix:** omitir o boleto mascarado; texto visível "Aguardando vencimento"; tirar o "#" de nomes. **Comando:** /impeccable clarify.
4. **[P2] Só ~2 cards por coluna cabem no desktop.** **Fix:** compactar o cabeçalho da página e o card sem data. **Comandos:** /impeccable layout, /impeccable distill.
5. **[P3] Menu de ações:** "Excluir" sob "Mover para..." com 12px de respiro; "Mover para Não aparece no Inter" quebra em duas linhas. **Comando:** /impeccable polish.

## Persona Red Flags

- **Alex:** sem filtro rápido "vence em até 3 dias" ou "com atenção"; dois atalhos de busca (Ctrl K e F).
- **Jordan:** "Não aparece no Inter" não diz o que fazer; "Sem data" sem explicação; a dica da alça some no celular.
- **Sam:** boa base; texto de 12px em muita informação-chave; botão "Filtros" do cabeçalho sem o mesmo padrão de foco a conferir.
- **Casey:** primeiro card em y≈500; abas quebram em duas linhas; sem total por etapa.

## Minor Observations

- Linha de chips empurra o quadro ~40px ao buscar (deslocamento de layout).
- Ramo morto em `getVencimentoColor` (checagem de `dda_lancado` repetida).
- Dica "Arraste pela alça (⋮⋮)" usa glifo de fonte diferente do ícone real.
- Se "Falta o DDA" chega a zero, só aparece uma coluna vazia.

## Questions to Consider

- Se "DDA Lançado" é arquivo, por que tem o maior número e um terço da tela?
- Uma lista única por vencimento, com a etapa como etiqueta, não seria mais rápida que três colunas?
- O app sabe sozinho que um boleto "não aparece no Inter", ou o operador precisa lembrar de conferir?
