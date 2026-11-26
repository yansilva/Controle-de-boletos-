---
target: tela Hoje v2
total_score: 27
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 2
target_identity: "file:C:\\Users\\yansa\\Yan\\Controle de boleto\\frontend\\src\\pages\\Cadastro.jsx"
target_fingerprint: "sha256:95295c193a0aca4868732a1076e27ddc9e3f1abb55655c59b7195ea6741fe3f3"
target_path: "C:\\Users\\yansa\\Yan\\Controle de boleto\\frontend\\src\\pages\\Cadastro.jsx"
timestamp: 2026-11-26T12-57-39Z
slug: frontend-src-pages-cadastro-jsx
---
Method: dual-agent (A: revisão de design · B: detector + navegador)

## Nota de saúde (Nielsen)
| # | Heurística | Nota | Principal problema |
|---|---|---|---|
| 1 | Visibilidade do estado | 3 | "Atualizado às" e o aviso de falha funcionam; com o dado desatualizado, o veredito mantém o visto verde. |
| 2 | Linguagem do mundo real | 3 | Textos ótimos; a mesma data em três formatos (veredito, linha, Detalhe). |
| 3 | Controle e liberdade | 3 | Desfazer por 15 s e Esc; o filtro guardado prende a tela. |
| 4 | Consistência | 2 | Clique no cartão liga e desliga, a tecla só liga; dica de tecla sobre o ícone; números de cartões e chips contam coisas diferentes. |
| 5 | Prevenção de erros | 3 | Tempo limite e datas validadas; o filtro guardado pode esconder vencidos. |
| 6 | Reconhecer em vez de lembrar | 3 | Chips com contagem e título que reflete o filtro; dicas de tecla ilegíveis ou ausentes. |
| 7 | Flexibilidade e eficiência | 2 | Sem tecla para "Todos", sem navegação entre linhas, sem avançar a etapa sem abrir o Detalhe. |
| 8 | Estética minimalista | 3 | Cor só na urgência; três cartões zerados dominam a tela. |
| 9 | Recuperação de erros | 3 | "Tentar de novo" e aviso de falha; o aviso quebra mal no celular. |
| 10 | Ajuda | 2 | Atalhos escondidos; etapas só explicadas no Detalhe. |
| **Total** | | **27/40** | **Aceitável** |

## Veredito de especificidade
No texto e na organização, sim; no visual, ainda não. O veredito, os nomes das etapas e o "Próximo passo" são deste produto. A casca (escuro com violeta, Inter, cartões de número arredondados) serviria a qualquer painel, e os três cartões grandes parecem um painel de indicadores, não um filtro de trabalho.

Detector: 0 achados no código (Cadastro.jsx, DetailModal.jsx, Layout.jsx, Aviso.jsx). No navegador: overused-font (Inter em 100% do texto) nos três estados, questão de gosto; dark-glow só no celular, no botão flutuante "Novo pedido" (Layout.jsx:137, shadow violeta 0,35), real e de baixa gravidade. O mesmo efeito existe em ui/Button.jsx:7 e skiper92.jsx:312/363, fora da varredura.

## Problemas prioritários
1. [P1] O filtro guardado anula o "prazo mais urgente" e pode esconder vencidos (Cadastro.jsx:160-162, 188-193). Qualquer filtro guardado, até {null,null}, impede o recorte urgente. Correção: guardar só a etapa; se houver vencidos, abrir sempre neles. Comando: /impeccable harden
2. [P1] Os cartões de prazo deixam de fora os boletos sem data e os com mais de 7 dias (Cadastro.jsx:14-18). Com os dados reais, os três mostram 0 e o único boleto em aberto (20 dias) não cabe em nenhum. Correção: recolher os cartões numa linha quando todos são 0 e criar o estado "Sem data". Comando: /impeccable distill
3. [P2] A dica de tecla fica sobre o ícone a partir de 1024 px (Cadastro.jsx:483, 490). Correção: a dica toma o lugar do ícone ou vai para outro canto. Comando: /impeccable polish
4. [P2] A linha não destaca o vencimento: o prazo em 12 px (Cadastro.jsx:587-599) e a data em três formatos. Correção: prazo relativo colorido na primeira linha, com formato único. Comando: /impeccable typeset
5. [P2] No tablet, os botões do cabeçalho têm 32 px (Layout.jsx:53, 69, 107, 118; min-h-11 só abaixo de md). Correção: 44 px em todas as larguras. Comando: /impeccable adapt

## Alertas por perfil
- Alex: sem tecla para "Todos em aberto" e repetir a tecla não desmarca; sem navegação entre linhas nem avançar a etapa sem abrir o Detalhe.
- Sam: sem link para pular ao conteúdo (7 Tabs no cabeçalho); a linha é lida como frase corrida e "em 20d" sai como "20 d".
- Casey: "Vencem hoje" e "Próximos 7 dias" quebram em duas linhas; o botão flutuante cobre o valor da última linha visível; chips em duas linhas; "Abrir o Quadro" só como ícone.

## Observações menores
- Veredito neutro durante a falha de atualização.
- Valor dos cartões some abaixo de 640 px.
- A regra "lançados saem do quadro dois dias depois" escondida em texto apagado.
- PRODUCT.md ainda fala em "Dashboard com gráficos".
- O aviso com Desfazer dura 15 s fixos; não confirmado se pausa com foco.
- Brilho violeta do botão flutuante (detector).

## Perguntas
- Se o veredito já diz o que vence, os três cartões merecem o topo, ou deveriam aparecer só quando há algo acima de 0?
- Onde fica, nos prazos, o boleto "Falta o DDA" sem data? Ele não é o maior risco?
- Como o próximo passo é sempre uma de duas ações, a linha não deveria deixar avançar a etapa ali mesmo, com Desfazer?
