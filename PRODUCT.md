# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Uso pessoal/familiar: um operador controla os pedidos e os boletos DDA (Débito Direto Autorizado). Não há outros perfis confirmados.

## Product Purpose

Organizar, acompanhar e controlar boletos DDA em um quadro Kanban de três etapas, do cadastro até o lançamento do DDA. Sucesso significa saber, de relance, em que etapa está cada boleto e o que falta fazer.

## Positioning

[Não confirmado.] O README não define um diferencial. Registrar aqui quando houver uma posição clara.

## Operating Context

- Fluxo diário: cadastro do pedido, depois acompanhamento das etapas no quadro.
- Acesso em `localhost:5173` e, na mesma rede Wi-Fi, por `http://IP-DO-COMPUTADOR:5173` (tablet e celular). O acesso remoto via túnel foi removido por não ser usado.
- Dados persistidos em SQLite (`sql.js`) no backend.

## Capabilities and Constraints

- Três colunas fixas do quadro, nesta ordem (`COLUNAS_ORDER` em `frontend/src/api/pedidos.js`): `Falta o DDA`, `Não aparece no Inter`, `DDA Lançado`. Cada etapa tem um único nome, definido em `STATUS_MAP` e usado no quadro, nas abas, no menu, no Dashboard e nos formulários.
- Além do Kanban, há um Dashboard inicial com totais e gráficos (pedidos por status, cadastros e lançamentos por semana/dia).
- Quadro com arrastar e soltar, cadastro com parcelamento, autocomplete de produtores, filtros por período, faixa de valor e busca textual, e histórico de alterações.
- Interface em português (pt-BR).

## Product Principles

- Leitura rápida do estado: cada boleto deve mostrar sua etapa sem esforço.
- Entrada ágil: cadastrar um pedido exige poucos passos.

## Evidence on Hand

Nenhum material de marca, depoimento ou métrica foi informado. Não criar prova social nem números de uso.
