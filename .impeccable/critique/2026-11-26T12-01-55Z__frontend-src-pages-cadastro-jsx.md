---
target: tela Hoje
total_score: 26
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 2
target_identity: "file:C:\\Users\\yansa\\Yan\\Controle de boleto\\frontend\\src\\pages\\Cadastro.jsx"
target_fingerprint: "sha256:2cb38c01bcb1b855b8fa00f7178bd2fcf602e163be5364182c2d16c7f35abdbb"
target_path: "C:\\Users\\yansa\\Yan\\Controle de boleto\\frontend\\src\\pages\\Cadastro.jsx"
timestamp: 2026-11-26T12-01-55Z
slug: frontend-src-pages-cadastro-jsx
---
Method: dual-agent (A: revisão de design · B: detector + navegador)

## Nota de saúde (Nielsen)
| # | Heurística | Nota | Principal problema |
|---|---|---|---|
| 1 | Visibilidade do estado | 3 | "Atualizado às", aviso de dado antigo e anúncio para leitor de tela bons; não diz por que abriu no recorte escolhido. |
| 2 | Linguagem do mundo real | 3 | Termos do domínio; "recorte" e "Aguardando vencimento · há Nd" ambíguos. |
| 3 | Controle e liberdade | 2 | A tela só mostra; agir exige Detalhe → Editar ou ir ao Quadro; o recorte escolhido se perde ao sair. |
| 4 | Consistência | 2 | Menu "Dashboard" e título "Hoje"; menu "Kanban" e botão "Abrir o Quadro"; mesmo vermelho para vencido e atenção. |
| 5 | Prevenção de erros | 3 | Tela de leitura; datas impossíveis já tratadas. |
| 6 | Reconhecer em vez de lembrar | 3 | Linha mostra etapa, NF e prazo; o próximo passo de cada etapa fica na memória. |
| 7 | Flexibilidade e eficiência | 2 | Só o atalho global de busca; sem atalhos para os recortes nem ação na linha. |
| 8 | Estética minimalista | 3 | Cor contida; quatro cartões "0 · nada aqui" pesam mais que o boleto real. |
| 9 | Recuperação de erros | 3 | "Tentar de novo", horário do dado antigo, tempo limite. |
| 10 | Ajuda | 2 | Nada explica o que fazer em cada etapa. |
| **Total** | | **26/40** | **Aceitável** |

## Veredito de especificidade
Na lógica, sim; na aparência, não. Recorte automático pelo mais urgente, ordem de trabalho e textos do domínio são deste produto. A pele (escuro, violeta, Inter), os cinco cartões de número e o Resumo em três cartões caberiam em qualquer painel de sistema. A tela se chama "Hoje" e tem "Para fazer", mas nunca diz o que fazer.

Detector: 0 achados no código (Cadastro.jsx e DetailModal.jsx). No navegador, nos três estados (abertura, outro recorte, 375 px): só `overused-font` (Inter em 100% do texto), questão de gosto e não defeito.

## Problemas prioritários
1. [P1] "Para fazer" não diz o que fazer, nem deixa fazer ali. A linha abre o Detalhe com "Editar Pedido" como ação principal (DetailModal.jsx:244); avançar a etapa exige o formulário ou arrastar no Quadro. Correção: verbo por etapa e, no Detalhe, a ação principal "Marcar como [próxima etapa]", com Editar secundária. Comando: /impeccable shape
2. [P1] O cabeçalho não responde "o que vence" (Cadastro.jsx:186-192). Correção: veredito ("Nada vencido nem vencendo hoje · próximo: #4029 em 16/12 (20 dias)" ou "2 vencidos · R$ X"); esmaecer os cartões com zero e tirar "nada aqui". Comando: /impeccable clarify
3. [P2] Dois eixos (prazo e etapa) em cinco cartões iguais, com contagens que se sobrepõem e sete escolhas. Correção: prazo como eixo principal com três cartões; etapa como filtro na lista ou fora daqui. Comando: /impeccable distill
4. [P2] Nomes inconsistentes: "Dashboard" no menu e no nome acessível do logo (Layout.jsx:15, 52), "Kanban" no menu e "Quadro" no botão. Correção: "Hoje" e "Quadro" em todo lugar e PRODUCT.md atualizado. Comando: /impeccable clarify
5. [P2] O sinal de atenção fica escondido: nenhum recorte o reúne, a ordenação o ignora e ele usa o mesmo vermelho de vencido (Cadastro.jsx:340). Correção: fixar no topo com ícone e cor próprios. Comando: /impeccable layout

## Alertas por perfil
- Alex: cerca de 12 Tabs até a primeira linha; sem atalhos para os recortes nem setas e Enter na lista; o recorte escolhido não fica guardado.
- Sam: "Ver todos em aberto" leva o foco a um h2 sem contorno visível (Cadastro.jsx:225); rótulo do grupo lido duas vezes; o Detalhe se anuncia sem o número e usa h1 para o valor; a borda do cartão ativo tem 3,1:1, no limite.
- Casey: abaixo de 768 px, menu só com ícones, logo e busca com 40 a 43 px de largura; "Novo pedido" no canto de cima; a primeira linha da lista só começa perto de y≈604 de 812.

## Observações menores
- Resumo como "51 de 52 lançados".
- "Aguardando vencimento · há Nd" não diz o que aguarda.
- Banco vazio: frase repetida e sem botão "Novo pedido".
- Conteúdo começa com opacity 0 pela animação escalonada (index.css:181); se a animação travar, a tela some.
- "Verificar com o Tanaka" fixo no DetailModal.
- O arquivo Cadastro.jsx guarda a tela Hoje.

## Perguntas
- Se a tela se chama "Hoje", por que não diz em uma frase o que fazer hoje, inclusive quando a resposta é "nada"?
- O que se faz de fato com um boleto "Não aparece no Inter"? Se é uma ação concreta, por que não é um botão?
- "Por etapa" precisa existir aqui, se o Quadro já é a vista por etapa?
