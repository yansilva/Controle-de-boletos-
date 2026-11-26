# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Uso pessoal/familiar: um operador controla os pedidos e os boletos DDA (Débito Direto Autorizado). Não há outros perfis confirmados.

## Product Purpose

Organizar, acompanhar e controlar boletos DDA em um Quadro de três etapas, com a tela Hoje como ponto de partida, do cadastro até o lançamento do DDA. Sucesso significa saber, de relance, em que etapa está cada boleto e o que falta fazer.

## Positioning

[Não confirmado.] O README não define um diferencial. Registrar aqui quando houver uma posição clara.

## Operating Context

- Fluxo diário: cadastro do pedido, depois acompanhamento pela tela Hoje e pelo Quadro.
- Acesso em `localhost:5173` e, na mesma rede Wi-Fi, por `http://IP-DO-COMPUTADOR:5173` (tablet e celular). O acesso remoto via túnel foi removido por não ser usado.
- Dados persistidos em SQLite (`sql.js`) no backend.

## Capabilities and Constraints

- Três etapas fixas, nesta ordem (`COLUNAS_ORDER` em `frontend/src/api/pedidos.js`): `Falta o DDA`, `Não aparece no Inter`, `DDA Lançado`. Cada etapa tem um único nome, definido em `STATUS_MAP` e usado no Quadro, na tela Hoje, no menu, no Detalhe e nos formulários.
- **Hoje** (tela inicial, `/`): diz em uma frase o que vence (vencidos, vence hoje ou o próximo vencimento) e lista os boletos em aberto na ordem de trabalho. Filtra por prazo (Vencidos, Vencem hoje, Próximos 7 dias, Sem data) e por etapa, com atalhos de teclado de 1 a 4 e 0. Os boletos com atenção ficam no topo.
- **Quadro** (`/quadro`): as três etapas em colunas, com arrastar e soltar, filtros por período, faixa de valor e busca textual.
- **Detalhe do pedido**: avança a etapa ("Marcar como …", com Desfazer), mostra o vencimento relativo, as fotos da NF e do boleto e o histórico de alterações.
- **Arquivados** (`/arquivados`): boletos que saíram do Quadro; podem ser restaurados ou excluídos.
- Cadastro com parcelamento e autocomplete de produtores, aberto de qualquer tela (botão "Novo pedido", busca com F ou Ctrl+K).
- Interface em português (pt-BR).

## Product Principles

- Leitura rápida do estado: cada boleto deve mostrar sua etapa sem esforço.
- Entrada ágil: cadastrar um pedido exige poucos passos.

## Evidence on Hand

Nenhum material de marca, depoimento ou métrica foi informado. Não criar prova social nem números de uso.
