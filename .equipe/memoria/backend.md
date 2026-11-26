# Memória do Back-end — Controle de boleto

- 2026-11-25 · Ao testar a API, não use curl pelo PowerShell para enviar JSON: as aspas somem e o corpo chega inválido. Use um script Node com `fetch` (em `scratchpad`) e apague a pasta depois.
- 2026-11-25 · Ao acrescentar linha no `.equipe/quadro.md`, ancore o `Edit` na última linha do arquivo. Eu inseri uma linha no meio por engano e corrigi; a regra é só no fim.
- 2026-11-25 · Tabela `pedidos`: `digitos_boleto` é NOT NULL no banco. POST sem esse campo responde 500 ("NOT NULL constraint failed"). Isso é pré-existente e não foi tratado; a tela sempre envia o campo. Se a API precisar responder 400 nesse caso, é tarefa a pedir ao líder.
- 2026-11-26 · Regra de dígitos resolvida em `pedidos.js` (`digitosObrigatorios`): sem parcelamento (menos de 2 parcelas) exige dígitos (400 `Informe os dígitos do boleto`); com 2 ou mais grava `''`. Lição: o PUT sem o campo `parcelas` conta como sem parcelamento, então um pedido que já tem parcelas no banco e chega com dígitos vazios e sem `parcelas` recebe 400. Se a tela puder mandar isso, tratar no líder.
- 2026-11-25 · Validação de datas de pedidos: função `dataInvalida` e `primeiraDataInvalida` em `backend/routes/pedidos.js`. Datas aceitas: vazia (null, undefined, '') ou AAAA-MM-DD real. A checagem roda antes de `emTransacao`, no POST e no PUT, no pedido e em cada parcela.
