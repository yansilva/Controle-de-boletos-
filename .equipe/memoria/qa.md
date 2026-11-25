# Memória do QA: Controle de boleto

Lições deste projeto. Uma linha por lição, com data.

- 2026-11-25 · Testar a tela Hoje com o banco real: ele tem só 1 boleto em aberto, sem vencido nem vence hoje. Para os recortes com dados, use `window.fetch` simulado no navegador (só no cliente, sem gravar nada) e dispare "Atualizar agora". Não precisa de cópia do banco para isso.
- 2026-11-25 · O foco de volta ao fechar um diálogo: clique com `.click()` por JavaScript não move o foco. Para testar foco, use clique real ou tecla real.
- 2026-11-25 · Datas: o frontend aceita `2026-02-30` como data válida (rola para 02/03) e conta no recorte errado. Vale testar datas impossíveis, além de "abc" e nulo.
- 2026-11-25 · Teste de API: o `curl` no PowerShell perde as aspas do JSON; grave o corpo em arquivo e use `--data-binary @arquivo`. Para ler a mensagem de 400 do Express, use o `curl` ou leia o corpo, não só o código. O texto "invÃ¡lida" que aparece no console do Windows é só decodificação (o servidor manda UTF-8).
- 2026-11-25 · Reteste: a altura medida pelo `getBoundingClientRect` sai reduzida (0,96) enquanto o modal anima (`modalSlideIn`, `forwards`). Meça `getComputedStyle(el).height`. Para a pane em segundo plano, a animação pode ficar parada em 0, então a medida fica errada. Aí o cálculo por CSS é o confiável.
- 2026-11-25 · Cópia da API: `robocopy` sem `node_modules`, junção (`mklink /J`) para o `node_modules` real e `cmd /c rmdir` (sem `/S`) para desfazer a junção. Nunca `Remove-Item -Recurse` numa junção: pode apagar o alvo. Antes de apagar a cópia, confirme o hash do banco real.
- 2026-11-25 · Bug de data validado no servidor (400, mensagem `Data de vencimento inválida: <valor>`) e no frontend (`diasAte` retorna null para data impossível). Os dois lados precisam ser testados.
