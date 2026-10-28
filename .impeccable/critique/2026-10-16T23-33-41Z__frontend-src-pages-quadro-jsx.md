---
target: Kanban quadro, quarta rodada
total_score: 28
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 2
target_identity: "file:C:\\Users\\yansa\\Yan\\Controle de boleto\\frontend\\src\\pages\\Quadro.jsx"
target_fingerprint: "sha256:b1faa4e104f8aaa9a557d7e74ea9889a3229840f5b63eb4ac710af888f52e3b6"
target_path: "C:\\Users\\yansa\\Yan\\Controle de boleto\\frontend\\src\\pages\\Quadro.jsx"
timestamp: 2026-10-16T23-33-41Z
slug: frontend-src-pages-quadro-jsx
---
Method: dual-agent (A: a6ba9c8feb8da13ba · B: ae9b3a385d64a90a2)

## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 3 | Resumo "Em aberto / Vencidos" claro; "Sem vencimento" aparece como pílula que parece erro |
| 2 | Match System / Real World | 3 | Vocabulário do domínio correto; "DDA ainda não aparece no inter" é longo e ambíguo |
| 3 | User Control and Freedom | 3 | Chips removíveis, "Limpar tudo", confirmação de exclusão; sem desfazer ao mover |
| 4 | Consistency and Standards | 2 | Três fundos (surface azul-marinho, card zinc, input azul-escuro); índigo no filtro; raios variados |
| 5 | Error Prevention | 3 | Alça evita arraste acidental; exclusão pede confirmação |
| 6 | Recognition Rather Than Recall | 3 | Alça explicada; dois cards com "...xxxx" parecem placeholder |
| 7 | Flexibility and Efficiency | 3 | Ctrl+K e F, busca e filtros; sem atalho para mover entre etapas |
| 8 | Aesthetic and Minimalist Design | 3 | Pouco ruído; linha de total geral de baixo valor |
| 9 | Error Recovery | 3 | Erro de carga com "Tentar de novo"; falha ao mover avisa |
| 10 | Help and Documentation | 2 | Uma frase de instrução; sem explicação das etapas |

**Total: 28/40 (70%), faixa Good.**

## Design Specificity Verdict

LLM assessment: genérica, mas competente (~5/10). Dark mode zinc com acento violeta, cards arredondados e ícones Lucide. A única marca de identidade é o verde semântico da coluna concluída; vermelho e âmbar ficam reservados para urgência. Detalhe que quebra a coerência: as colunas usam `--color-surface` (#111827, azul-marinho) enquanto página e cards são zinc neutro.

Deterministic scan: detector estático limpo (0 achados). No navegador, o overlay reportou 16 anti-patterns: `overused-font` (Inter, 95% do texto; origem frontend/index.html:11-12 e index.css) e 15 `nested-cards`, um por card de pedido (PedidoCard.jsx, wrapper `rounded-xl` do arraste contendo o card visual). Provável falso positivo: o wrapper não tem fundo, borda nem sombra; só `mb-4 rounded-xl`. Alvos de toque no celular (375px): 0 de 70 elementos abaixo de 44px de altura ou 32px de largura; ressalva: `div` com `onClick` do React não entram nessa contagem.

## Overall Impression

A tela já lê o essencial em dois segundos (em aberto, vencidos, vencimento no card) e a cor tem disciplina semântica. O que resta é acabamento de superfície e a densidade dos cards pendentes.

## What's Working

1. Hierarquia do card: vencimento com fundo por urgência, valor logo abaixo, produtor e NF em segundo plano.
2. Disciplina de cor: etapas pendentes neutras; vermelho e âmbar só para vencido e atenção; verde só no concluído.
3. Estados e acessibilidade: alça separada, alvos de 44px, menu com teclado, chips removíveis, avisos ao vivo, erro de carga com retry.

## Priority Issues

1. **[P1] "Sem vencimento" parece erro.** Em "Falta o DDA" os 3 cards mostram a pílula grande com ícone de calendário, no mesmo peso das datas de urgência, embora a ausência de data seja esperada nessa etapa. **Fix:** texto pequeno e neutro ("Aguardando vencimento") sem pílula; pílula só para datas reais. **Comando:** /impeccable clarify.
2. **[P1] Cards pendentes altos demais.** ~170px cada; 2 a 3 por tela. **Fix:** valor e vencimento na mesma linha, NF e boleto para o detalhe, menos padding. **Comandos:** /impeccable distill, depois /impeccable layout.
3. **[P2] Superfícies inconsistentes.** Colunas azul-marinho, cards zinc, inputs `rgba(10,14,26,.5)`, filtro e badge "Ativos" em índigo, raios variados. **Fix:** surface neutro, token para o fundo de input, acento único. **Comandos:** /impeccable polish, /impeccable colorize.
4. **[P2] Duas buscas com o mesmo nome.** A paleta do cabeçalho e a caixa do quadro se chamam "Buscar". **Fix:** rotular a paleta de outra forma ("Comandos"). **Comando:** /impeccable clarify.
5. **[P3] Total geral solto no cabeçalho.** Inclui o concluído e pouco ajuda a decidir. **Fix:** remover ou mover. **Comando:** /impeccable distill.

## Persona Red Flags

- **Alex (power user):** sem atalho para mover entre etapas e sem seleção múltipla; cards altos forçam rolagem.
- **Jordan (primeiro uso):** a etapa do meio não se explica; ícone de atenção sem rótulo visível.
- **Sam (teclado e leitor de tela):** o botão de Filtros não tem `aria-expanded` nem foco visível (confirmado no código); texto muted perto do limite de contraste em 12px.
- **Casey (celular):** três colunas empilhadas; a concluída fica muito abaixo; sem abas por etapa. Alvos de 44px corretos.

## Minor Observations

- "...xxxx" e "...0000" nos boletos de dois cards parecem dado falso.
- Título "Quadro Kanban" repete o item "Kanban" do menu.
- Menu do "Novo Pedido" com 3 de 4 itens "Em breve" desabilitados.
- Selos "Ativos" e botão de filtro em índigo fora do sistema.
- Wrapper `rounded-xl` do arraste dispara `nested-cards` 15 vezes no overlay.

## Questions to Consider

- Por que o card ainda repete NF e boleto em todas as etapas ativas, e não só no detalhe?
- Um boleto sem data pode virar o próximo vencido sem que ninguém perceba?
- O que o app teria de diferente se fosse desenhado para boleto e não para "qualquer Kanban"?
