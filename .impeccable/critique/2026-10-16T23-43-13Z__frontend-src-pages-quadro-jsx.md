---
target: Kanban quadro, quinta rodada
total_score: 29
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 2
target_identity: "file:C:\\Users\\yansa\\Yan\\Controle de boleto\\frontend\\src\\pages\\Quadro.jsx"
target_fingerprint: "sha256:fce8ccddd29d8794d2585e8844ef18f1a3bfde0ba0d685abc20bc551257f50aa"
target_path: "C:\\Users\\yansa\\Yan\\Controle de boleto\\frontend\\src\\pages\\Quadro.jsx"
timestamp: 2026-10-16T23-43-13Z
slug: frontend-src-pages-quadro-jsx
---
Method: dual-agent (A: aa38d38d669677a15 · B: a3feda4f30089e7ff)

## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 3 | Chips e "Mostrando N" bons; os tiles "Em aberto/Vencidos" mudam com a busca sem aviso |
| 2 | Match System / Real World | 4 | Vocabulário do domínio claro em pt-BR |
| 3 | User Control and Freedom | 3 | Esc, "Limpar tudo", chips, confirmação de exclusão; sem desfazer |
| 4 | Consistency and Standards | 3 | Duas buscas; campo de filtros com altura e raio diferentes da busca |
| 5 | Error Prevention | 3 | Alça evita arraste acidental; "atenção" ao lado do menu é fácil de acertar errado |
| 6 | Recognition Rather Than Recall | 3 | "...xxxx" e "...0000" parecem placeholder |
| 7 | Flexibility and Efficiency | 2 | Sem "mover para a próxima etapa"; Ctrl K e F não focam a busca do quadro |
| 8 | Aesthetic and Minimalist Design | 3 | Card denso mas hierarquizado; "Sem data" repetido |
| 9 | Error Recovery | 3 | Erro de carga com retry; busca sem resultado mostra 3 colunas vazias |
| 10 | Help and Documentation | 2 | Só a linha sobre arrastar; etapas e "atenção" sem explicação |

**Total: 29/40 (73%), faixa Good.**

## Design Specificity Verdict

LLM assessment: genérico competente, com um acerto de domínio. Visual é o dark mode padrão de SaaS; a especificidade vem do conteúdo (vencimento como dado principal, "Em aberto" e "Vencidos" no topo, concluídos recolhidos, cores de alerta reservadas). O roxo não codifica nada do negócio e as duas colunas pendentes têm o mesmo tratamento.

Deterministic scan: detector estático limpo (0 achados). No navegador o overlay só reportou `overused-font` (Inter, 94% do texto; origem frontend/index.html:11 e index.css:4), que o CLI não detecta. Os 15 `nested-cards` da rodada anterior sumiram. Alvos de toque no celular: B mediu 0 de 74 abaixo de 44px de altura ou 32px de largura no app (só 2 botões do próprio overlay); A registrou 19 abaixo de 44px, provavelmente por usar também a largura de 44px, então os dois números não são comparáveis.

## Overall Impression

A tela já lê bem o essencial. O maior risco agora não é visual: o indicador "Vencidos: 0" pode mentir enquanto se busca, e a urgência âmbar aparece em cards já lançados.

## What's Working

1. Card hierarquizado para decisão: vencimento com cor por urgência, valor, produtor e metadados discretos.
2. Cor disciplinada: vermelho e âmbar para vencido e atenção; colunas pendentes neutras; verde só no concluído.
3. Estados e acessibilidade: chips removíveis, menus com aria, alvos de 44px, avisos ao vivo, erro de carga com retry.

## Priority Issues

1. **[P1] Totais do topo mudam com a busca.** `emAberto`, `valorEmAberto` e `vencidos` são calculados sobre a lista filtrada; com a busca "zzz" mostraram R$ 0,00 e "nada vencido". Risco financeiro: "Vencidos: 0" pode estar errado. **Fix:** calcular sobre a lista completa, ou rotular "(filtrado)" quando houver filtro. **Comando:** /impeccable harden.
2. **[P1] Urgência âmbar em card já lançado.** `getVencimentoColor` só neutraliza `dda_lancado` quando vencido; "Hoje" e "Amanhã" continuam âmbar na coluna concluída. **Fix:** sempre neutro quando lançado. **Comando:** /impeccable colorize.
3. **[P2] Colunas esticadas até a altura da maior.** As três colunas medem 1367px; as pendentes (3 cards cada) ficam com grandes vazios e o quadro exige rolagem longa. **Fix:** altura máxima com rolagem interna por coluna e/ou limite menor para a concluída. **Comando:** /impeccable layout.
4. **[P2] Duas buscas competindo.** Ctrl K e F abrem "Ir para...", não focam o campo visível do quadro. **Fix:** ligar o atalho ao campo do quadro e deixar "Ir para..." para navegação. **Comando:** /impeccable distill.
5. **[P3] Celular: três colunas empilhadas, ~3250px de página.** Sem abas por etapa e sem "Mover para..." no menu do card. **Comando:** /impeccable adapt.

## Persona Red Flags

- **Alex (power user):** sem ação para mover de etapa; sem ordenação alternativa; atalho não foca a busca visível.
- **Jordan (primeiro uso):** "DDA ainda não aparece no inter" e o triângulo de atenção sem explicação.
- **Sam (teclado e leitor de tela):** "Atenção" é só ícone e cor; áreas pequenas no desktop (`md:p-1.5`).
- **Casey (celular):** página muito longa, terceira etapa a duas telas, totais que mudam ao filtrar.

## Minor Observations

- Busca sem resultado mostra três "Nenhum pedido"; melhor um único estado vazio com "Limpar busca".
- `font-black` só na coluna concluída; pesos de valor inconsistentes entre card cheio e compacto.
- `.dragging-card` em index.css sem uso; timeouts do toast sem limpeza no unmount.
- Menu de ações abre sobre o texto do próprio card.

## Questions to Consider

- Qual é a única coisa que, se estiver errada nesta tela, custa dinheiro?
- O Kanban de três colunas é a forma certa para o acesso pelo celular, ou seria uma lista por etapa?
- Um boleto precisa de arrastar para avançar, ou existe uma ação óbvia "marcar como lançado"?
