---
target: tela Hoje
total_score: 27
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 2
target_identity: "file:C:\\Users\\yansa\\Yan\\Controle de boleto\\frontend\\src\\pages\\Cadastro.jsx"
target_fingerprint: "sha256:a78a5e48e5ab6a94b7fe8c60cf33638d1d0a3baebad499254120a4ed26ae61c3"
target_path: "C:\\Users\\yansa\\Yan\\Controle de boleto\\frontend\\src\\pages\\Cadastro.jsx"
timestamp: 2026-11-26T18-00-18Z
slug: frontend-src-pages-cadastro-jsx
---
Method: dual-agent (A: revisão de design · B: detector + navegador)

## Nota de design (Nielsen) — 27/40, Aceitável

| # | Heurística | Nota | Ponto-chave |
|---|---|---|---|
| 1 | Visibilidade do estado | 3 | No erro, o horário se repete no cabeçalho e no aviso; no veredito, "desatualizado" quebra sozinho na linha. |
| 2 | Linguagem do mundo real | 2 | Sem data tem 3 nomes ("Aguardando o DDA" / "Sem data" / "sem data de vencimento"); "Aguardando o DDA" fica logo acima da etapa "Falta o DDA". |
| 3 | Controle e liberdade | 3 | Ao abrir, a etapa guardada é ignorada sem aviso. |
| 4 | Consistência | 2 | Três escopos de contagem; cartão ativo só com borda e chip com fundo; o Detalhe usa rótulos em maiúsculas. |
| 5 | Prevenção de erros | 3 | No Detalhe, o botão principal é o resultado ruim ("Não aparece no Inter"). |
| 6 | Reconhecer em vez de lembrar | 3 | Dicas das teclas só em telas largas; navegação só com ícones no celular. |
| 7 | Flexibilidade | 3 | Sem setas nas linhas; toda ação exige o Detalhe. |
| 8 | Minimalismo | 2 | 4 cartões (3 zerados) para 1 boleto; linha de 1.300 px em 1440. |
| 9 | Recuperação de erros | 3 | Mensagem clara com "Tentar de novo". |
| 10 | Ajuda | 3 | Nada explica o que fazer com um boleto sem data. |

## Design deste produto?
- Palavras e lógica são deste produto. O visual (grafite, roxo com brilho, Inter, cartões de números, rótulos em maiúsculas) serve para qualquer app.
- Detector, código: 0 problemas. Tela ao vivo: overused-font (Inter; alarme falso como defeito, é configuração global do projeto) e tight-leading no veredito do celular (Cadastro.jsx:454, 3 linhas com espaçamento 1,25 a 375 px). Real; a revisão de design notou o mesmo.

## O que funciona
1. Veredito com a lista na ordem de trabalho; abre em vencidos ou vence hoje.
2. Estados: aviso de dados desatualizados, telas vazias que dizem o filtro, cartões que se recolhem.
3. Acessibilidade: 44 px, link para pular, chips como grupo de opções, foco devolvido, alto contraste.

## Problemas prioritários
- [P1] Um conceito com três nomes, e um deles parece etapa. Usar "Sem data" em todo lugar, em cor discreta na linha, e "Vencimento: sem data" no Detalhe. Comando: clarify.
- [P1] O Detalhe destaca o resultado ruim. Usar "Achou no DDA do Inter?" com "Sim, lançado" e "Não aparece" do mesmo peso; Editar e Fechar mais discretos; cabeçalho menor no celular. Comando: layout + clarify.
- [P2] As contagens mudam de escopo sem avisar. Mostrar o escopo nos cartões; uma linha discreta quando a etapa guardada é ignorada. Comando: clarify.
- [P2] A densidade não diminui. Cartões só para prazos não zerados; lista com largura máxima de ~850 px; veredito com leading-snug no celular. Comando: distill + layout.
- [P3] Visual de modelo pronto. Dígitos em largura fixa, cor só para urgência, sem roxo decorativo, rótulos com só a inicial maiúscula. Comando: typeset + colorize.

## Por tipo de usuário
- Alex: sem setas, j/k ou Enter nas linhas; sem atalho de etapa; "Ver todos (1)" aparece sem mudar nada.
- Sam: o leitor fala "Aguardando o DDA" primeiro; X, Fechar e Editar do Detalhe sem o anel de foco do app.
- Casey: navegação só com ícones no topo; chip "Não aparece no Inter" cortado; caminho feliz num link de 2 linhas.

## Observações menores
10 px entre o resumo e os cartões no celular; nota de rodapé técnica; chips sem rótulo no celular; "Valor do Pedido" com maiúsculas de título; "Pedido Tiny"; bolinhas com brilho no histórico; "Última atualização" no erro.

## Perguntas
1. Se o mais comum é achar no Inter, por que isso é um link e não o botão?
2. Com 52 de 53 lançados, a tela precisa de cara de painel?
3. Desenhada em volta do boleto, o roxo sobreviveria?

Não verificado com os dados reais: estados de vencido, vence hoje e 7 dias; cartões recolhidos; etapa guardada ignorada; leitor de tela e alto contraste reais.
