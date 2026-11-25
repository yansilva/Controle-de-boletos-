---
target: Dashboard
total_score: 18
max_score: 40
na_heuristics: 
p0_count: 1
p1_count: 2
target_identity: "file:C:\\Users\\yansa\\Yan\\Controle de boleto\\frontend\\src\\pages\\Cadastro.jsx"
target_fingerprint: "sha256:813ec2515000b225644af11ae70e58be87af95a916a0427117da692f9908fddd"
target_path: "C:\\Users\\yansa\\Yan\\Controle de boleto\\frontend\\src\\pages\\Cadastro.jsx"
timestamp: 2026-11-25T14-14-40Z
slug: frontend-src-pages-cadastro-jsx
---
Method: dual-agent (A: ab6fa5025d1dddcf1 · B: acf5b4a786281736f)

## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 1 | Sem carregamento nem erro: mostra 0 e "Nenhuma atividade" enquanto carrega ou se falhar; sem "Atualizado às" nem recarga automática |
| 2 | Match System / Real World | 2 | "Valor Pendente" contra "Em aberto" do Quadro; "Atividade Recente" são só cadastros; "4 sem" ambíguo |
| 3 | User Control and Freedom | 2 | Detalhe aberto pela tabela fica fora da tela e sem "Editar" |
| 4 | Consistency and Standards | 1 | Etapas pintadas de vermelho e âmbar, que o Quadro reserva para vencido e atenção |
| 5 | Error Prevention | 3 | valorAberto += p.valor sem proteção (Cadastro.jsx:45) |
| 6 | Recognition Rather Than Recall | 2 | Vencidos e Vencem Hoje só como números; tabela esconde valor e vencimento no celular |
| 7 | Flexibility and Efficiency | 2 | Cartões não clicáveis |
| 8 | Aesthetic and Minimalist Design | 2 | Seis métricas com o mesmo peso; "Lançados por Dia" usa a data de cadastro |
| 9 | Error Recovery | 1 | Falha de carga só vai ao console |
| 10 | Help and Documentation | 2 | Nada explica pendente nem por que arquivados ficam fora |
| **Total** | | **18/40** | **Poor** |

## Design Specificity Verdict

Painel genérico de template com os nomes do produto por cima. Responde "quanto já foi feito", não "o que falta fazer"; perde para o Quadro.

Detector: 0 achados em Cadastro.jsx. Overlay: overused-font (Inter) e skipped-heading (h1 "Dashboard" seguido de h3, Cadastro.jsx:132/154). Números conferem com Quadro e API (Valor Pendente R$ 3.098,38, Lançados 50, Vencidos 0).

## What's Working

1. Números conferem com o Quadro, mesma regra de Vencidos.
2. "Vencem Hoje" é a métrica certa para operar.
3. Celular sem rolagem horizontal; cabeçalho com alvos de 44 px.

## Priority Issues

- [P0] Detalhe abre fora da tela: DetailModal dentro de div.animate-fade-in-up (Cadastro.jsx:129, 310; forwards em index.css:142) quebra o position fixed. Fix: renderizar fora do bloco animado e passar onEdit. Command: harden.
- [P1] Não responde "o que falta fazer hoje". Fix: faixa "Para fazer" clicável no topo, rebaixar Pedidos e Total, cortar Lançados por Dia. Command: distill, layout.
- [P1] Zeros falsos ao carregar ou falhar e dados velhos. Fix: loading, faixa de erro com Tentar de novo, Atualizado às, recarga a cada 60 s. Command: harden.
- [P2] Cores e nomes diferentes do Quadro. Fix: etapas neutras, vermelho só para vencido, "Em aberto (N boletos)". Command: quieter, clarify.
- [P2] Gráfico com dado errado e tabela que não ajuda; títulos fora de ordem; alvos de 20 px no celular. Command: distill, adapt.

## Persona Red Flags

- Alex: cartões não clicáveis; Detalhe sem Editar; passo extra antes do Quadro.
- Sam: gráficos sem rótulo nem tabela; títulos pulam de nível; cor como único sinal no gráfico.
- Casey: página de 2.106 px; métricas antes do que importa; modal mostra só "Fechar" perto do fim.

## Minor Observations

Animação de entrada aninhada; brilho e gradientes de template; Total Financeiro com contraste 3,15:1; tabela sem produtor; foto no Detalhe não atualiza o Dashboard.

## Questions to Consider

1. O app deveria abrir no Quadro, ou o Dashboard virar "Hoje"?
2. Que decisão Total Financeiro e Lançados por Dia sustentam?
3. Mostrar há quantos dias cada boleto está parado em "Não aparece no Inter"?
4. Num dia com 10 vencidos, eles apareceriam antes de tudo?
