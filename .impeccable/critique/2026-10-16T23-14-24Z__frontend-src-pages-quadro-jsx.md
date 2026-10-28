---
target: Kanban quadro, terceira rodada
total_score: 25
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 3
target_identity: "file:C:\\Users\\yansa\\Yan\\Controle de boleto\\frontend\\src\\pages\\Quadro.jsx"
target_fingerprint: "sha256:5b603edbb4d87174243da529dc0fe6c171f543ec241f1648c7b551a821772281"
target_path: "C:\\Users\\yansa\\Yan\\Controle de boleto\\frontend\\src\\pages\\Quadro.jsx"
timestamp: 2026-10-16T23-14-24Z
slug: frontend-src-pages-quadro-jsx
---
Method: dual-agent (A: ae9593d19884c9e5e · B: af9f2fdd3adeed762)

## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 3 | Estado por coluna e vencimento colorido; contador com ícone "?" confunde |
| 2 | Match System / Real World | 3 | pt-BR, "Parcela N", "vencido"; rótulos de coluna são jargão do dono |
| 3 | User Control and Freedom | 2 | Excluir tem confirmação; mover não tem desfazer nem atalho |
| 4 | Consistency and Standards | 2 | "?" nos contadores; duas buscas; FilterBar com indigo próprio |
| 5 | Error Prevention | 3 | Confirmação de exclusão e reversão ao mover |
| 6 | Recognition Rather Than Recall | 3 | Cards mostram o essencial; filtros ativos só como "Ativos" |
| 7 | Flexibility and Efficiency | 2 | F e Ctrl+K; sem ação rápida "marcar lançado" nem filtro de vencidos |
| 8 | Aesthetic and Minimalist Design | 2 | Glow, gradiente e hover com elevação além do que o modo Operate pede |
| 9 | Error Recovery | 3 | Erro de carga com "Tentar de novo"; falha ao mover avisa |
| 10 | Help and Documentation | 2 | Subtítulo é a única orientação; itens "Em breve" no menu |

**Total: 25/40 (63%), faixa Acceptable.**

## Design Specificity Verdict

LLM assessment: genérico com acertos pontuais. A tela segue o template de SaaS escuro (fundo escuro, roxo com glow, cards arredondados). O que tem caráter de domínio: o bloco de vencimento colorido por urgência, o rótulo "Parcela N" e os dígitos do boleto em fonte mono.

Deterministic scan: detector estático limpo (0 achados em 9 arquivos). O overlay no navegador marcou o logo "D" do cabeçalho (`Layout.jsx:113`): `low-contrast` (4.2:1), `dark-glow` e `ai-color-palette`; mais um `dark-glow` de offset zero num botão, provavelmente o "Novo Pedido" (inferido, não confirmado), e o selo da fonte Inter. Nenhum falso positivo claro; o contraste do logo é real mas de baixa gravidade (28px, decorativo).

## Overall Impression

O quadro já lê bem o essencial (vencimento primeiro, concluídos recolhidos, erros tratados). O que falta é o cabeçalho dar o número que importa e a tela abrir mão de efeitos decorativos.

## What's Working

1. Vencimento no topo do card, com fundo por urgência e neutro nos concluídos.
2. Coluna concluída tratada como arquivo (10 de 30, "Ver todos").
3. Acessibilidade e responsividade: alvos de 44px, menu com teclado, avisos ao vivo, movimento reduzido.

## Priority Issues

1. **[P1] Ícone "?" nos contadores.** O `Badge` padrão usa `HelpCircle` (confirmado em `ui/Badge.jsx`): aparece em "36 Boletos", no total e no contador de cada coluna. Sugere dúvida onde o usuário confere o estado. **Fix:** badge sem ícone para contagens. **Comando:** /impeccable clarify.
2. **[P1] Cabeçalho dá mais peso à instrução que ao dado.** Título 3xl e subtítulo permanente vencem os totais em pílula de 12px; o total de R$ 44.007,80 inclui os 30 concluídos e não é o valor em aberto (R$ 4.564,05). **Fix:** título menor; destacar "em aberto" e "vencidos: N". **Comandos:** /impeccable layout, /impeccable typeset.
3. **[P1] Duas buscas e filtros sem estado visível.** Barra local colapsada e busca global no cabeçalho; filtros só indicam "Ativos"; o atalho aparece como ⌘K no Windows. **Fix:** uma busca visível, chips dos filtros ativos, "Mostrando X de 36". **Comandos:** /impeccable distill, /impeccable clarify.
4. **[P2] Cor das colunas sem função de estado.** O vermelho de "Falta o DDA" colide com o de "vencido" e "atenção" nos cards. **Comandos:** /impeccable colorize, /impeccable quieter.
5. **[P2] Efeitos de painel SaaS em tela operacional.** Glow roxo, hover que levanta o card, animação de entrada; também o menu "Novo Pedido" com 3 de 4 itens "Em breve". **Comandos:** /impeccable quieter, /impeccable optimize.

## Persona Red Flags

- **Alex (power user):** só arrasta para avançar; sem "marcar lançado" no card; alça de arrastar pequena no desktop.
- **Jordan (primeiro uso):** "não aparece no inter" sem contexto; "?" nos contadores; itens "Em breve".
- **Sam (teclado e leitor de tela):** base acima da média; toggle de Filtros sem foco visível consistente; texto muted perto do limite de contraste.
- **Casey (celular):** colunas empilhadas e primeiro boleto só após ~740px; arrastar entre colunas empilhadas é impraticável; falta botão de mover ou abas por coluna.

## Minor Observations

- "Sem vencimento" e "...xxxx" não distinguem "sem dados ainda" de erro.
- Busca com `window._searchTimeout` global; `handleSearch` mescla filtros duas vezes.
- Toast fixo pode cobrir o último card no celular.
- Cores de FilterBar e SearchBar fora dos tokens.
- Outros glows roxos além do cabeçalho: Quadro.jsx:142, CadastroPedido.jsx:200 e 413, DetailModal.jsx:235, EditModal.jsx:456.

## Questions to Consider

- Qual é o único número que o usuário precisa ver antes de rolar?
- Um botão "Avançar" por card não seria mais rápido e seguro que arrastar, inclusive no celular?
- Por que há duas buscas?
