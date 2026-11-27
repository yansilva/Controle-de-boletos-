# Spec: página Relatórios (gráficos)

- **Data:** 2026-11-27
- **Autor:** designer
- **Pedido do usuário:** "vamos voltar com os gráficos só que agora um pouco mais elaborado"
- **Base:** `DESIGN.md` (seção 8, nova: Gráficos), as regras da skill `dataviz` e os dados reais lidos de uma **cópia** do banco em 27/11 às 08:46.

## 0. Decisões já tomadas pelo usuário (não reabrir)

1. É uma página própria, "Relatórios", no menu. A tela Hoje continua só com o que vence.
2. São quatro gráficos:
   - (A) Vencimentos à frente;
   - (B) Cadastros e lançamentos;
   - (C) Tempo até o lançamento;
   - (D) Valor por mês e produtores.
3. O histórico inclui os arquivados (`concluido`). Isso pede uma rota nova no backend, só de leitura.

## 1. O que os dados reais mostram (e o que muda no desenho)

| Achado | Consequência na spec |
|---|---|
| 80 pedidos: 49 em DDA Lançado, 30 arquivados e 1 em Falta o DDA. Cadastros de 17/09 a 26/11. | Com "12 meses" a página ainda mostra só 3 meses com dados. Os meses vazios aparecem como zero, sem esconder nada. |
| 29 pedidos foram **cadastrados já como DDA Lançado**: o histórico tem só `NULL → dda_lancado`. | Em (C), esses pedidos não entram na distribuição, porque mediriam "0 dia" por definição. Eles aparecem numa linha própria. Em (B), contam como lançados na semana do cadastro. |
| Há 88 linhas de histórico **órfãs**, de pedidos que não existem mais, incluindo 30 com `pedido_id = 0`, de 28/05 a 06/07. | A rota conta só o histórico de pedidos que existem (`JOIN pedidos`). |
| 7 pedidos entraram em DDA Lançado duas vezes, por causa de um vaivém ou de um Desfazer. | O lançamento que vale é o **último** (regra 5.3). |
| 4 pedidos parcelados em 3x; `valor` é o total. | Cada parcela é um boleto em (A), com o valor dividido em partes iguais (regra 5.2). |
| 5 parcelas com data passada estão em pedidos ainda no Quadro. | O app não registra o pagamento, então "vencido e não pago" não existe nos dados. (A) mostra só datas de hoje em diante. |
| Nenhum pedido restaurado e nenhum em "Não aparece no Inter" agora. | O estado vazio de "parados" é o caso comum hoje e precisa estar bem resolvido. |
| 32 grafias de produtor, que viram 31 sem diferença de maiúsculas e espaços. | Os produtores são agrupados pelo nome aparado e em minúsculas (regra 5.2-7). |

## 2. Biblioteca: **SVG feito à mão** (recomendação)

| Opção | Peso aproximado (gzip) | Por que não |
|---|---|---|
| **SVG à mão** (recomendado) | 0 kB de dependência; cerca de 250 linhas em 2 componentes | — |
| Recharts | cerca de 95–110 kB, com partes do d3 | Pesada para 4 gráficos de barras. As cores, o foco e a leitura por teclado teriam de ser refeitos contra o padrão da biblioteca. |
| visx (só `@visx/scale` e `@visx/shape`) | cerca de 25–35 kB | Ajudaria só nas escalas, que aqui são lineares e simples. |

**Por quê:**
- os quatro gráficos são de barras ou colunas, com escala linear e começando no zero;
- o app já tem tokens, padrão de foco e aviso próprios;
- o SVG à mão segue o `DESIGN.md` sem brigar com o estilo padrão de uma biblioteca.

**Componentes novos:**
- `frontend/src/components/graficos/Colunas.jsx`: colunas verticais, com uma ou duas séries, eixo, dica e leitura por teclado;
- `frontend/src/components/graficos/LinhasDeBarra.jsx`: uma tabela HTML em que cada linha tem uma barra decorativa;
- `frontend/src/utils/formato.js`: `reais(v)` → "R$ 22.843,35", `reaisCurto(v)` → "R$ 22,8 mil" e `boletos(n)` → "1 boleto" ou "19 boletos". Todos usam `Intl` pt-BR.

**Regra do SVG:**
- a largura vem do contêiner, medida com `ResizeObserver`, e as escalas são calculadas em pixels;
- não se usa `viewBox` com `preserveAspectRatio`, porque isso encolheria o texto do eixo no celular;
- a altura do contêiner **inclui** a faixa do eixo X, para nunca aparecer uma rolagem interna.

## 3. Navegação

- **Rota:** `/relatorios`. A página fica em `frontend/src/pages/Relatorios.jsx`.
- **Menu:**
  - item "Relatórios" depois de Arquivados, com o ícone `ChartColumn` do lucide (o mesmo que `BarChart3`) [Q2];
  - mesmo estilo dos outros itens: só o ícone no celular, com `aria-label="Relatórios"`; ícone e texto do md em diante;
  - quando está ativo, ícone branco e marca de 2 px embaixo (no celular), como os outros.
- **Título da aba:** "Relatórios · Controle DDA".
- A página não tem botão flutuante de Novo pedido, a não ser que o Layout já o mostre em todas as páginas. Nesse caso, ele fica como está.

## 4. Layout da página

A coluna é `max-w-[54rem] mx-auto`, igual à da tela Hoje. O ritmo entre blocos é 12, 24 e 32 (celular, md e lg).

```
┌ Relatórios                               Atualizado às 08:46 ┐  h1 24/1.25 · apoio 12 muted
│ Período  [3 meses] [6 meses] [12 meses]                      │  chips (radiogroup)
│                                                              │
│ ┌ A · Vencimentos à frente ───────────────────────────────┐  │  cartão 1 (não segue o período)
│ ┌ B · Cadastros e lançamentos ────────────────────────────┐  │  cartão 2
│ ┌ C · Tempo até o lançamento ─────────────────────────────┐  │  cartão 3 (+ parados)
│ ┌ D · Valor por mês e produtores ─────────────────────────┐  │  cartão 4 (2 colunas a partir de md)
└──────────────────────────────────────────────────────────────┘
```

- **Cabeçalho:**
  - h1 "Relatórios" à esquerda e "Atualizado às HH:MM" (apoio, `--color-text-muted`, tabular) à direita, alinhado pela linha de base;
  - no celular, o horário fica embaixo do h1.
- **Período:**
  - rótulo visível "Período" (apoio 12/500, `--color-text-secondary`);
  - três chips no estilo de "Chip de etapa" (`DESIGN.md` §7): **3 meses** (padrão), **6 meses** e **12 meses**;
  - `role="radiogroup"` com `aria-label="Período"` e tabindex móvel, com as setas trocando a opção;
  - a escolha fica guardada em `localStorage['relatorios.periodo']`, dentro de try/catch; um valor inválido volta para 3m. Guardar é seguro, porque é uma preferência que não esconde risco.
  - O período **não vale** para (A) nem para a lista de parados de (C). Cada cartão diz o próprio escopo no subtítulo.
- **Cartão de gráfico:**
  - `<section aria-labelledby>`, fundo `--color-card`, borda `--color-border`, raio 12, sem sombra;
  - padding 16 no celular e 24 a partir de md;
  - conteúdo, em ordem:
    1. h2 (16/600);
    2. a **frase de leitura**: o que o gráfico diz, calculado a partir dos dados, em corpo 14 `--color-text-soft`, entrelinha 1.5;
    3. o gráfico;
    4. a nota de escopo (apoio 12 muted);
    5. o botão "Mostrar tabela", só nos gráficos de colunas.
  - **Sem** número gigante, eyebrow, ícone decorativo no título ou animação de entrada.
- **Celular (375 px):**
  - um cartão por linha;
  - área útil de 375 − 32 (margens) − 32 (padding) = **311 px**.
- **Tablet (768 px):** igual ao celular, com padding de 24. (D) passa a ter 2 colunas.
- **Computador (≥ 1024 px):** a mesma coluna de 864 px, centralizada; a área útil do gráfico fica em cerca de 814 px.

## 5. Contrato de dados (backend)

### 5.1 Rota

`GET /api/relatorios?periodo=3m|6m|12m`

- **Arquivos:**
  - arquivo novo `backend/routes/relatorios.js`;
  - em `server.js`, montar com `app.use('/api/relatorios', relatoriosRoutes)`.
- **Só leitura:**
  - só `SELECT`;
  - **sem** `saveDB`, `runSQL`, `emTransacao` ou `arquivarVencidos`;
  - nenhuma escrita em disco.
- **Parâmetros:**
  - sem `periodo` → `3m`;
  - qualquer outro valor → `400 { "error": "Período inválido: use 3m, 6m ou 12m" }`.
- **Erro interno:** `500 { "error": "Erro ao montar os relatórios" }`, com `console.error`, no mesmo padrão das outras rotas.
- **"Hoje":** vem de `date('now','localtime')` no SQLite, para usar o mesmo relógio do arquivamento.
- **Datas:**
  - `criado_em` e `alterado_em` já são texto em hora local (`AAAA-MM-DD HH:MM:SS`), então usar `date(...)` direto;
  - nada passa por UTC.
- **Semana:** de **segunda a domingo**. A segunda-feira de uma data `d` é `date(d, '-' || ((strftime('%w', d) + 6) % 7) || ' days')`.
- **Dinheiro:**
  - todas as contas em **centavos inteiros**, e a conversão para reais (2 casas) só na resposta;
  - na divisão em parcelas, as `n−1` primeiras recebem `floor(total/n)` centavos e a última recebe o resto, de modo que a soma das parcelas é igual ao `valor` do pedido.

### 5.2 Universo e regras de contagem

1. **Universo:**
   - as linhas de `pedidos`, em **todos** os status, inclusive `concluido`;
   - o histórico só conta com `JOIN pedidos ON pedidos.id = pedido_historico.pedido_id`, e as linhas órfãs são ignoradas.
2. **Início do período:** o 1º dia do mês, N−1 meses antes do mês de hoje (N = 3, 6 ou 12).
   - Exemplo em 27/11/2026, com 3m: o período vai de **01/09/2026** até hoje.
3. **Data de lançamento de um pedido:**
   - é a **última** linha do histórico com `status_novo = 'dda_lancado'` **e** `status_anterior` diferente de `'concluido'`. Restaurar dos arquivados não é lançar.
   - Ela só conta se o status **atual** do pedido for `dda_lancado` ou `concluido`. Um lançamento desfeito, em que o pedido voltou para Falta o DDA ou Não aparece no Inter, não conta.
4. **Lançado no cadastro:** o pedido cuja data de lançamento vem de uma linha com `status_anterior IS NULL`.
5. **Pedido restaurado:**
   - a restauração não muda nenhuma contagem: o cadastro e o lançamento continuam com as datas originais;
   - `restaurado_em` não é usado;
   - um restaurado volta a aparecer em (A) se tiver vencimento de hoje em diante, porque deixa de estar em `concluido`.
6. **Boleto a vencer, para (A):**
   - Se o pedido tem **pelo menos uma parcela com data**, cada parcela é um boleto, com a própria data e o valor do pedido dividido igualmente pelo **número total de parcelas** (veja 5.1). Uma parcela sem data, nesse caso, conta como "Sem data", com a parte dela.
   - Se não tem, o pedido é um boleto, com `pedidos.data_vencimento` e o valor total. Sem data, ele conta como "Sem data".
   - Só entram pedidos com status diferente de `concluido`.
7. **Produtor:**
   - a chave é o nome sem espaços nas pontas e em minúsculas, calculada em JavaScript (`trim()` e `toLowerCase()`). **Desvio em relação ao `LOWER(TRIM(produtor))` do SQLite, de propósito (27/11):** o SQLite só tira o espaço comum e só baixa letras ASCII, enquanto o JavaScript tira todo tipo de espaço e baixa também as maiúsculas com acento ("MÁRIO" e "Mário" são o mesmo produtor). Na cópia de 27/11 o resultado é o mesmo, 32 grafias que viram 31, e nenhum grupo muda;
   - o nome mostrado é a grafia do pedido **mais recente** daquele grupo;
   - um produtor vazio ou nulo vira o grupo "Sem produtor".

### 5.3 JSON de resposta (formato exato)

Os números são os da cópia em 27/11. As listas aparecem cortadas. O item de `parados` é só um exemplo de formato, porque hoje a lista vem vazia.

```json
{
  "gerado_em": "2026-11-27 08:46:48",
  "hoje": "2026-11-27",
  "periodo": { "chave": "3m", "inicio": "2026-09-01", "fim": "2026-11-27", "agrupamento": "semana" },

  "vencimentos": {
    "semanas": [
      { "inicio": "2026-11-23", "fim": "2026-11-29", "quantidade": 3,  "valor": 2643.89 },
      { "inicio": "2026-11-30", "fim": "2026-12-06", "quantidade": 19, "valor": 22843.35 }
    ],
    "sem_data": { "quantidade": 1, "valor": 1342.93 },
    "depois":   { "quantidade": 1, "valor": 1500.62 }
  },

  "fluxo": {
    "agrupamento": "semana",
    "grupos": [
      { "inicio": "2026-08-31", "fim": "2026-09-06", "cadastrados": 0, "lancados": 0 }
    ],
    "total_cadastrados": 80,
    "total_lancados": 79
  },

  "tempo_lancamento": {
    "faixas": [
      { "chave": "0",    "rotulo": "No mesmo dia",  "quantidade": 28 },
      { "chave": "1",    "rotulo": "1 dia",         "quantidade": 8 },
      { "chave": "2-3",  "rotulo": "2 a 3 dias",    "quantidade": 1 },
      { "chave": "4-7",  "rotulo": "4 a 7 dias",    "quantidade": 10 },
      { "chave": "8-14", "rotulo": "8 a 14 dias",   "quantidade": 2 },
      { "chave": "15+",  "rotulo": "15 dias ou mais", "quantidade": 1 }
    ],
    "total": 50,
    "mediana_dias": 0,
    "p90_dias": 7,
    "maximo_dias": 24,
    "lancados_no_cadastro": 29,
    "parados": [
      { "id": 401, "pedido_tiny": "4029", "produtor": "Rima", "valor": 1342.93, "desde": "2026-11-20", "dias": 7 }
    ]
  },

  "valor_mensal": {
    "meses": [ { "mes": "2026-09", "quantidade": 2, "valor": 5728.00 } ],
    "total_valor": 96650.04,
    "total_quantidade": 80
  },

  "produtores": {
    "lista": [ { "nome": "Serra das antas", "quantidade": 11, "valor": 18146.28 } ],
    "outros": { "produtores": 26, "quantidade": 47, "valor": 43901.34 },
    "total_valor": 96650.04
  }
}
```

**Regras de cada campo:**

- **`vencimentos.semanas`:**
  - sempre **8** itens: a semana de hoje e as 7 seguintes, inclusive as que têm zero;
  - na primeira semana, só contam as datas de **hoje em diante**, e a semana continua identificada pela segunda-feira em `inicio`;
  - datas anteriores a hoje não entram em lugar nenhum de (A);
  - `depois` = boletos com data **depois** do domingo da 8ª semana;
  - `sem_data` segue a regra 5.2-6.
- **`fluxo`:**
  - com `3m`, `agrupamento = "semana"`: os grupos vão da segunda da semana de `inicio` até a semana de hoje (13 grupos em 27/11). Só contam eventos de `inicio` em diante, então o primeiro grupo pode ser parcial;
  - com `6m` ou `12m`, `agrupamento = "mes"`: um grupo por mês, com `inicio` no dia 1 e `fim` no último dia (ou hoje, no mês atual);
  - os grupos vão em ordem crescente e sem buracos: um grupo sem evento vem com zero;
  - `cadastrados` = pedidos com `date(criado_em)` no grupo;
  - `lancados` = pedidos com a data de lançamento (5.2-3) no grupo, **incluindo** os lançados no cadastro.
- **`tempo_lancamento`:**
  - entram os pedidos com data de lançamento dentro do período, **excluindo** os lançados no cadastro;
  - `dias = julianday(date(lançamento)) − julianday(date(criado_em))`, contando dias de calendário;
  - as faixas são fixas e vêm sempre as 6, mesmo zeradas;
  - `mediana_dias` e `p90_dias` usam o método do posto mais próximo: o valor na posição `ceil(p·n)` da lista ordenada;
  - com `total = 0`, `mediana_dias`, `p90_dias` e `maximo_dias` vêm `null`;
  - `lancados_no_cadastro` conta só os do período.
- **`tempo_lancamento.parados`** (**não** depende do período):
  - todos os pedidos com status atual `aguardando_dda`, sem limite;
  - `desde` = data da última entrada em `aguardando_dda` no histórico, ou `date(criado_em)` se não houver;
  - `dias` = hoje − `desde`;
  - ordem: `dias` decrescente, depois `valor` decrescente.
- **`valor_mensal.meses`:**
  - os meses do período (3, 6 ou 12), inclusive os zerados, em ordem crescente;
  - a conta é pelo **mês de cadastro**, com o valor **total** do pedido [Q1].
- **`produtores`:**
  - pedidos cadastrados no período;
  - `lista` traz os 5 maiores por `valor`; no empate, vale a maior `quantidade` e depois o nome em ordem alfabética;
  - `outros` só aparece se houver mais de 5 grupos; senão vem `null`;
  - `total_valor` é igual a `valor_mensal.total_valor`.

### 5.4 Desempenho

- Com cerca de 100 pedidos, a rota pode montar tudo com 5 ou 6 consultas e terminar em JavaScript (faixas, percentis e preenchimento de zeros).
- Meta: responder em menos de 100 ms no PC do escritório.

### 5.5 Anexo (27/11): `valor_mensal_vencimento`, para Q1 (c), as duas visões

Mesmo formato de `valor_mensal`, com três campos a mais: `atual` e `futuro` em cada mês, e `depois`.

```json
"valor_mensal_vencimento": {
  "meses": [
    { "mes": "2026-09", "quantidade": 0,  "valor": 0,        "atual": false, "futuro": false },
    { "mes": "2026-11", "quantidade": 39, "valor": 45029.37, "atual": true,  "futuro": false },
    { "mes": "2026-12", "quantidade": 45, "valor": 47000.92, "atual": false, "futuro": true }
  ],
  "total_valor": 96388.90,
  "total_quantidade": 88,
  "sem_data": { "quantidade": 1, "valor": 1342.93 },
  "depois": null
}
```

1. **Janela:**
   - os meses do período (3, 6 ou 12, terminando no mês atual);
   - mais os meses **futuros** até o último mês com vencimento conhecido, até no máximo **12 meses depois** do atual. Os boletos além disso entram em `depois` (`{quantidade, valor}`, ou `null`);
   - meses sem vencimento dentro da janela vêm com zero, sem buracos.
   - Em 27/11, com 3m, a janela vai de set/2026 a jan/2027 (5 meses); com 6m, de jun/2026 a jan/2027 (8 meses).
2. **Quem entra:**
   - **todos os status, inclusive os arquivados** (`concluido`), pela data de vencimento de cada boleto, qualquer que seja a data de cadastro;
   - a regra 5.2-6 (parcelas divididas em centavos, com o resto na última, e a parcela sem data em "Sem data") vale igual, **sem** o filtro de status;
   - uma parcela de um pedido arquivado conta no mês dela, mesmo que seja futura (é raro, porque o arquivamento espera a última parcela);
   - um pedido restaurado não muda nada: conta uma vez só, pelas datas dele.
3. **`sem_data`:** boletos sem data em todos os status, sem depender do período.
4. **`atual`:** `mes` é o mês de hoje. **`futuro`:** `mes` é maior que o mês de hoje. O mês atual inteiro conta como "atual", inclusive os dias que ainda vão chegar.
5. **`total_valor` e `total_quantidade`:** a soma de `meses`, sem `sem_data` nem `depois`.

## 6. Os quatro gráficos

**Formato de número:**
- reais completos ("R$ 22.843,35") em linhas, tabelas e dicas;
- forma curta ("R$ 22,8 mil") só no eixo;
- datas no formato dd/mm, com /aaaa só quando o ano não é o atual (`dataVencimento` de `utils/prazo.js` serve de referência);
- `tabular-nums` em toda coluna de números.

### (A) Vencimentos à frente

- **Pergunta que responde:** "quanto vou pagar em cada semana?"
- **Forma:**
  - **linhas de barra horizontal**: uma `<table>` com 8 linhas, cada uma com uma barra decorativa;
  - foi escolhida porque o rótulo da semana e o valor completo cabem lidos, sem dica, até no celular;
  - a barra horizontal compara as semanas de relance.
- **Escala:**
  - a largura da barra é proporcional ao **valor**, de 0 até o maior valor das 8 semanas;
  - a quantidade é **texto**, não uma segunda escala.
- **Colunas da tabela:**
  1. **Semana:**
     - linha 1: "Esta semana";
     - linha 2: "Semana que vem";
     - demais: "07/12 a 13/12".
  2. **Barra:** `aria-hidden`, cor `--color-chart`, 12 px de altura (8 px abaixo de sm), raio de 4 px só na ponta e trilho invisível.
  3. **Valor:** "R$ 22.843,35", em corpo 14/500, branco.
  4. **Boletos:** "19 boletos", em apoio 12, `--color-text-secondary`.
- **Semana zerada:** sem barra, com o valor "—" (`aria-label="nenhum"`) e "0 boletos" em muted.
- **Celular (< sm):** cada linha vira um bloco de 2 linhas:
  - em cima, a semana à esquerda e "R$ 22.843,35 · 19" à direita;
  - embaixo, a barra com a largura toda.
  - A tabela continua sendo uma tabela, com `display:block` nas células só para o visual, e o cabeçalho `<th>` fica `sr-only`.
- **A partir de sm:** grid `[8rem_1fr_8.5rem_6rem]` e altura de linha 44.
- **Frase de leitura:**
  - "Nas próximas 2 semanas vencem **R$ 25.487,24** em 22 boletos.", somando as linhas 1 e 2;
  - se as duas forem zero: "Nada vence nas próximas 2 semanas.".
- **Nota de escopo** (apoio, muted), com as partes que fazem sentido: "Boletos em aberto no Quadro, de hoje até 17/01. Mais 1 boleto sem data (R$ 1.342,93) e 1 depois disso (R$ 1.500,62). Parcelas com o valor dividido em partes iguais."
- **Vazio:** se todas as 8 semanas forem zero, a tabela some e aparece "Nenhum boleto vence nas próximas 8 semanas.", seguido da nota de sem data e depois, se houver.
- **Acessibilidade:**
  - é uma `<table>` real, com `<caption class="sr-only">` "Vencimentos por semana, de hoje até 17/01", `<th scope="row">` na semana e `<th scope="col">`;
  - não precisa de dica nem de "Mostrar tabela", porque a tabela já é o gráfico.
- **Cor:** neutra, de propósito. As cores de urgência continuam na tela Hoje; aqui é planejamento de caixa, não alarme.

### (B) Cadastros e lançamentos

- **Pergunta que responde:** "estou dando conta do que entra?"
- **Forma:**
  - **colunas agrupadas**, duas por grupo: "Cadastrados" em `--color-chart-base` #71717A e "Lançados" em `--color-success` #10B981;
  - foi escolhida porque as contagens semanais são discretas e as duas séries andam quase juntas. Duas linhas se sobreporiam e esconderiam uma delas.
- **Eixo Y:**
  - quantidade, começando em 0;
  - 3 ou 4 marcas redondas (0, 10, 20, 30), com grade fina sólida;
  - rótulos à esquerda, 12 px muted, numa faixa de 28 px.
- **Eixo X:**
  - na semana, a data da segunda-feira ("09/11"); no mês, "set", "out", "nov" (com "/27" quando o ano for diferente do atual);
  - no celular com 13 semanas, só um rótulo a cada 2, sempre incluindo o último;
  - a faixa tem 24 px.
- **Medidas:**
  - área do gráfico com 160 px de altura no celular e 200 px a partir de md, mais os 24 px do eixo X;
  - coluna com `min(24, (largura do grupo − 6) / 2)` px;
  - 2 px de fundo entre as duas colunas do grupo;
  - ponta arredondada em 4 px.
  - No celular, com 311 − 28 = 283 px para 13 grupos, cada grupo tem cerca de 20 px e cada coluna cerca de 7 px. É fina, mas legível. Com 6 ou 12 meses as colunas ficam largas.
- **Legenda:**
  - acima do gráfico, à esquerda: um quadrado de 10 px com raio 2 e a cor da série, seguido do texto em 12 px `--color-text-soft`;
  - "Cadastrados 80 · Lançados 79" (o total do período ao lado de cada nome);
  - por haver duas séries, a legenda é obrigatória.
- **Rótulo direto:** só no último grupo, com os dois números acima das colunas em 12 px `--color-text-soft`. Nenhum número em todas as colunas.
- **Frase de leitura:**
  - "No período, entraram **80** pedidos e **79** foram lançados no DDA.";
  - e, se houver diferença: "Ficaram 1 sem lançar.". Se `lancados > cadastrados`, porque houve lançamentos de pedidos cadastrados antes do período, a segunda frase sai.
- **Nota de escopo:** "Lançado = a última vez que o pedido entrou em DDA Lançado. Inclui os arquivados."
- **Vazio:** quando `total_cadastrados = 0` e `total_lancados = 0`: "Nenhum pedido cadastrado ou lançado nesse período." A grade e os eixos não são desenhados.
- **Interação:**
  - a área de cada grupo tem a altura toda e a largura do grupo, e é sensível ao ponteiro;
  - a dica mostra "Semana de 09/11 a 15/11", "Cadastrados 22" e "Lançados 24";
  - o grupo sob o ponteiro ganha um fundo `rgba(255,255,255,0.04)` atrás das colunas.
- **Teclado:**
  - o gráfico é **uma parada de Tab** (`tabindex=0`, `role="group"`), com `aria-label="Cadastros e lançamentos por semana. Use as setas para ler cada semana."` e `aria-roledescription="gráfico"`;
  - ← e → trocam de grupo, e Home e End vão ao primeiro e ao último;
  - Esc fecha a dica;
  - ao receber foco, abre no último grupo;
  - uma região `aria-live="polite"` `sr-only` lê "Semana de 09/11 a 15/11: 22 cadastrados, 24 lançados";
  - anel de foco do app no contêiner.
- **Tabela:**
  - botão fantasma "Mostrar tabela" / "Esconder tabela", com `aria-expanded` e `aria-controls`;
  - a `<table>` tem as colunas Semana | Cadastrados | Lançados e uma linha final "Total".

### (C) Tempo até o lançamento

- **Pergunta que responde:** "quanto tempo um boleto leva para aparecer no DDA, e quem está parado?"
- **Forma:** **linhas de barra horizontal** (como em A), com 6 faixas fixas. É uma distribuição de poucas classes ordenadas.
  - Colunas: Faixa | barra (`--color-chart`, proporcional à quantidade, até o máximo das faixas) | "28 boletos" | "56%" (apoio, secondary).
  - Uma faixa zerada fica sem barra e com "0" em muted.
- **Frase de leitura:** monte a partir da mediana e do p90:
  - mediana 0: "Metade dos boletos é lançada **no mesmo dia** do cadastro.";
  - mediana 1: "…em **até 1 dia**.";
  - mediana N > 1: "…em **até N dias**.".
  - Em seguida: "9 em cada 10 em até **7 dias**; o mais demorado levou 24." (o p90 no lugar do 7 e o máximo no lugar do 24).
  - Com `total < 5`, a frase vira só "N boletos lançados nesse período.", porque a mediana de 1 a 4 boletos engana.
- **Linha própria, abaixo da tabela** (corpo 14 secondary): "Outros **29** foram cadastrados já como DDA Lançado e não entram nesta conta."
- **Nota de escopo:** "Dias de calendário, do cadastro até a última vez que o pedido entrou em DDA Lançado, para os lançados no período."
- **Bloco "Parados em Não aparece no Inter"** (o rótulo vem de `STATUS_MAP.aguardando_dda.label`, nunca escrito à mão):
  - h3, 14/600: "Parados em Não aparece no Inter", seguido da quantidade, "(2)";
  - subtítulo apoio: "Agora, qualquer que seja o período.";
  - lista de até **5** linhas, na ordem da rota. Cada linha é um **botão** (`min-h-11`) que dispara `ver-detalhe-pedido` com o id. Assim reaproveita o Detalhe e a decisão de etapa da v4;
  - conteúdo da linha:
    - à esquerda, "há 7 dias" (corpo 14/500, branco), "Pedido #4029 · Rima" (apoio secondary) e "#4029" em `--font-mono`;
    - à direita, o valor em tabular;
  - nome acessível: "Há 7 dias em Não aparece no Inter, pedido 4029, Rima, R$ 1.342,93. Abrir detalhe.";
  - com mais de 5: um link fantasma "Ver todos no Quadro (N)" para `/quadro`;
  - vazio: "Nenhum boleto parado em Não aparece no Inter.", com o ícone `Check` em `--color-success` e o texto em secondary. **Esse é o estado de hoje.**
  - Cor: nenhuma cor de urgência na idade. O número de dias é texto. A urgência de verdade aparece na tela Hoje.
- **Vazio do gráfico** (`total = 0`): "Nenhum boleto passou por outra etapa antes de ser lançado nesse período.", seguido da linha dos lançados no cadastro, se houver. O bloco de parados continua.

### (D) Valor por mês e produtores

- **Pergunta que responde:** "quanto movimentei por mês e com quem?"
- **Layout:**
  - um cartão com h2 "Valor por mês e produtores";
  - a partir de md, duas metades (grid `md:grid-cols-2 gap-6`); no celular, uma embaixo da outra (gap 24);
  - cada metade tem um h3 de 14/600.

**D1. "Valor cadastrado por mês"** [Q1]
- **Forma:** colunas simples, uma série, `--color-chart`. Com 3 a 12 meses, colunas comparam bem.
- **Eixo Y:**
  - em reais, na forma curta;
  - marcas redondas, por exemplo R$ 0, R$ 20 mil, R$ 40 mil, R$ 60 mil;
  - faixa de rótulos de 48 px.
- **Eixo X:** "set", "out", "nov".
- **Altura:** 140 px no celular e 180 px a partir de md, mais os 24 px do eixo.
- **Rótulo direto:**
  - o valor curto acima de cada coluna **só se houver até 6 colunas e cada uma tiver pelo menos 40 px de largura de faixa**;
  - senão, rótulo só no mês atual e no maior.
- **Mês atual:** a coluna leva o rótulo "nov (até hoje)" na dica e na tabela, porque o mês ainda está aberto.
- **Frase de leitura:**
  - "**R$ 96.650,04** em 80 pedidos no período.";
  - e, se houver mais de um mês com valor: "O maior foi nov, com R$ 64.981,36.".
- **Interação, teclado e tabela:**
  - igual a (B): uma parada de Tab, setas, região viva e "Mostrar tabela";
  - dica: "Novembro de 2026 (até hoje)", "R$ 64.981,36" e "55 pedidos";
  - tabela: Mês | Pedidos | Valor | Total.

**D1, visão "Por vencimento"** (Q1 c, anexo 5.5)
- **Seletor:**
  - no topo de D1, um grupo de dois botões de alternância: **Por cadastro** (padrão) e **Por vencimento**;
  - `role="radiogroup"` com `aria-label="Contar valor por"`, ou os dois botões com `aria-pressed` que já estão no código (os dois servem); estilo de chip e `min-h-11`;
  - a escolha fica guardada em `localStorage['relatorios.valorPor']`.
- **Título (h3):** troca para "Valor por mês de vencimento" e, na outra visão, volta para "Valor cadastrado por mês".
- **Marcas:**
  - meses passados e o mês atual em `--color-chart`;
  - meses **futuros** em `--color-chart-base` (cinza mais escuro), sem cor de urgência, sem tracejado e sem borda;
  - entre o mês atual e o primeiro futuro, uma linha vertical fina sólida `--color-border-strong` com a altura da área do gráfico, e o texto "Previsto" (12 muted) no alto, à direita dela;
  - sem mês futuro, sem linha e sem rótulo.
- **Eixo X:**
  - o rótulo do mês atual fica em `--color-text-primary` 500, e os outros em muted;
  - um mês de outro ano leva "/27" ("jan/27").
- **Eixo Y:** a escala é própria de cada visão. Trocar a visão redesenha o eixo, que vai de 0 até o maior mês da janela, sem animação.
- **Celular:** com 6m ou 12m e futuros, podem ser até 24 colunas. Acima de 12 colunas, mostre o rótulo do eixo X a cada 2 meses, sempre incluindo o mês atual.
- **Rótulo direto:** só no mês atual e no maior mês futuro.
- **Frase de leitura:**
  - "De set a jan/27 vencem **R$ 96.388,90** em 88 boletos. **R$ 48.501,54** ainda estão previstos (dez a jan/27).";
  - sem meses futuros com valor, a segunda frase sai;
  - com `sem_data` maior que zero, entra na nota: "Mais 1 boleto sem data (R$ 1.342,93), fora do gráfico.", e o mesmo vale para `depois`.
- **Nota de escopo:** "Por data de vencimento de cada boleto, incluindo os arquivados. Parcelas com o valor dividido em partes iguais."
- **Dica:**
  - "Dezembro de 2026 (previsto)" ou "Novembro de 2026 (mês atual)";
  - o valor completo;
  - "45 boletos".
- **Tabela equivalente:**
  - colunas Mês | Boletos | Valor | Situação, com Situação = "Passado", "Mês atual" ou "Previsto";
  - uma linha "Total";
  - depois, as linhas "Sem data" e "Depois de …", quando não são zero.
- **Vazio:** com todos os meses zerados e `sem_data` zero, "Nenhum boleto vence nessa janela."
- **Produtores (D2)** não mudam com o seletor: continuam pelo cadastro.
- **Vazio:** "Nenhum pedido cadastrado nesse período."

**D2. "Produtores com maior valor"**
- **Forma:** linhas de barra horizontal, ordenadas (como em A), com até 6 linhas: os 5 primeiros e "Outros (26 produtores)".
- **Colunas:**
  - Produtor;
  - barra (`--color-chart`, proporcional ao valor, até o maior entre os 5; "Outros" usa a mesma escala, mas a barra é limitada a 100% e a cor é `--color-chart-base`);
  - "R$ 18.146,28";
  - "11 pedidos · 19%" (apoio secondary; % do `total_valor`, arredondado para inteiro).
- **Nome:** um nome longo é truncado com reticências em uma linha, e o `title` e o nome acessível levam o nome inteiro.
- **Frase de leitura:**
  - "Os 5 maiores somam **R$ 52.748,70** (55% do período)." (o total e o percentual de `lista`);
  - com 5 grupos ou menos: "N produtores no período.".
- **Vazio:** "Nenhum produtor no período.", exibido junto com o vazio de D1.

## 7. Estados da página

| Estado | Como fica |
|---|---|
| **Primeira carga** | Cabeçalho e chips aparecem de imediato. Os 4 cartões ficam com a **altura final reservada** (A cerca de 400, B cerca de 300, C cerca de 420, D cerca de 300 px no celular): título real e área do gráfico como bloco `--color-surface`, raio 8, sem brilho pulsando. Com `prefers-reduced-motion` não há pulso nenhum. Uma região `role="status"` `sr-only` diz "Carregando relatórios…". |
| **Troca de período** | O conteúdo anterior fica na tela com `opacity: 0.6` e `aria-busy="true"` nos cartões que dependem do período. **Sem** esqueleto e sem pulo de layout. O chip escolhido muda na hora. A região de status diz "Atualizando para 6 meses…" e depois "Relatórios de 6 meses carregados". |
| **Erro sem dado anterior** | No lugar dos cartões, uma faixa no padrão de erro da tela Hoje: ícone `AlertCircle` em danger e "Não foi possível carregar os relatórios.", com o botão secundário "Tentar de novo". `role="alert"`. |
| **Erro com dado anterior** | Os cartões ficam com os dados anteriores, em opacidade normal. A mesma faixa aparece acima deles, com "Não foi possível atualizar. Os números podem estar desatualizados." e "Tentar de novo". O horário do cabeçalho continua sendo o do último sucesso. |
| **Vazio por gráfico** | As frases de cada seção (§6). O cartão nunca some. |
| **Banco vazio** (0 pedidos) | Todos os cartões mostram o vazio. A frase de (A) é "Nenhum boleto vence nas próximas 8 semanas.". Não há uma tela especial. |

- **Quando os dados são buscados:**
  - ao abrir a página;
  - ao trocar de período;
  - ao voltar para a aba (`visibilitychange`), se a última busca tiver mais de 5 min;
  - nos eventos `pedido-criado` e `detalhe-fechado`.
- **Sem** atualização automática por intervalo.

## 8. Acessibilidade (resumo do que o QA confere)

- **Estrutura:**
  - um h1;
  - um h2 por cartão;
  - h3 nas metades de D e em "Parados";
  - `<section aria-labelledby>`.
- **Gráficos de linhas de barra** (A, C e D2): são `<table>` de verdade. As barras são `aria-hidden` e nada depende de cor.
- **Gráficos de colunas** (B e D1):
  - o SVG é `aria-hidden="true"`;
  - o contêiner tem um `aria-label` com o resumo, e a leitura por setas fica na região viva;
  - a tabela equivalente aparece em "Mostrar tabela".
  - O resumo é a mesma frase de leitura, para não haver duas versões.
- **Identidade sem cor:** em (B) há legenda com texto e a ordem fixa (Cadastrados à esquerda e Lançados à direita em cada grupo), que vale também para a dica e a tabela.
- **Contraste:**
  - as marcas `--color-chart` (7,4:1), `--color-chart-base` (cerca de 3,9:1) e `--color-success` sobre #171717 têm todas pelo menos 3:1;
  - todo texto tem pelo menos 4,5:1, porque usa só tokens de texto.
- **Validação da paleta** (`dataviz/scripts/validate_palette.js "#71717A,#10B981" --mode dark --surface "#171717"`):
  - passaram a separação para daltonismo (ΔE 15,3), a visão normal (ΔE 21,3) e o contraste;
  - não passaram a faixa de luminosidade e o croma, porque são checagens de paleta **categórica**. Aqui o par é intencional: um cinza de base e uma cor de estado. A legenda e a ordem fixa cobrem a identidade.
- **Alvos:**
  - chips, botões das linhas de parados e "Mostrar tabela" com pelo menos 44 px;
  - a área de ponteiro de cada grupo de colunas tem a altura toda e pelo menos 20 px de largura.
- **Foco:** o anel `--color-focus` em tudo, inclusive no contêiner do gráfico.
- **Movimento:** nenhum. Não há animação de crescimento das barras.
- **Alto contraste** (`forced-colors: active`):
  - barras e colunas usam `fill: CanvasText`, e "Lançados" usa `Highlight`;
  - a legenda continua com o texto;
  - a grade usa `GrayText`.

## 9. Critérios de aceite (QA)

**Na cópia isolada do banco.** Os números esperados abaixo foram lidos da cópia em **27/11/2026 às 08:46**. Se o banco mudar antes do teste, refaça as contas com as regras de §5 na mesma cópia que a rota usar. A tolerância é de R$ 0,01 por linha, só por causa do resto de centavos das parcelas.

**Rota e contagens**
1. `GET /api/relatorios` sem parâmetro responde 200 com `periodo.chave = "3m"`, `periodo.inicio = "2026-09-01"` e todas as chaves de §5.3. `?periodo=2m` responde 400 com a mensagem de §5.1.
2. **Só leitura:** o hash do arquivo do banco é o mesmo antes e depois de 20 chamadas seguidas, com os 3 períodos. `routes/relatorios.js` não contém `saveDB`, `runSQL`, `emTransacao`, `INSERT`, `UPDATE` nem `DELETE`.
3. **(A)** `vencimentos.semanas` tem 8 itens; o primeiro começa em 2026-11-23. Valores esperados:
   - 23/11: 3 boletos, R$ 2.643,89;
   - 30/11: 19, R$ 22.843,35;
   - 07/12: 15, R$ 13.206,59;
   - 14/12: 11, R$ 12.837,17;
   - 21/12: 1, R$ 1.103,59;
   - 28/12: 2, R$ 2.449,30;
   - 04/01 e 11/01: 0.

   **Nota (27/11):** esses três valores têm 1 centavo a mais ou a menos do que a primeira versão da spec (2.643,90; 12.837,16; 2.449,29). A rota segue a regra da §5.1, em que as parcelas vão com `floor(total/n)` centavos e o resto fica na última. A primeira versão tinha dividido de outro jeito. Os valores acima são os da rota, e o QA não deve reprovar por esse centavo.

   Além disso: `depois` = 1, R$ 1.500,62; `sem_data` = 1, R$ 1.342,93.
4. **(A) parcelas:** o pedido 339, de R$ 4.501,86 em 3x, contribui com 3 boletos (30/11, 28/12 e 27/01), e a soma deles é exatamente R$ 4.501,86. Nenhuma parcela com data anterior a hoje aparece.
5. **(B), 3m:**
   - `total_cadastrados = 80` e `total_lancados = 79`;
   - semana de 09/11: 22 cadastrados e 24 lançados;
   - semana de 23/11: 9 cadastrados e 12 lançados;
   - os grupos começam em 2026-08-31, são contínuos (13 itens) e têm zero nas semanas sem evento.
6. **(B), 6m:** `agrupamento = "mes"`, com 6 grupos de jun a nov. Cadastrados: set 2, out 23, nov 55.
7. **(C), 3m:**
   - faixas 28 / 8 / 1 / 10 / 2 / 1;
   - `total = 50`, `mediana_dias = 0`, `p90_dias = 7`, `maximo_dias = 24`;
   - `lancados_no_cadastro = 29`;
   - `parados = []`.
8. **(C) regras:**
   - um pedido com `dda_lancado → aguardando_dda → dda_lancado` conta pela última entrada;
   - uma restauração (`concluido → dda_lancado`) não conta como lançamento;
   - as linhas de histórico com `pedido_id = 0` ou de pedidos inexistentes não mudam nenhum número.

   Na cópia: crie esses casos e compare.
9. **(D), 3m:**
   - meses set R$ 5.728,00 (2), out R$ 25.940,68 (23), nov R$ 64.981,36 (55);
   - `total_valor` = R$ 96.650,04;
   - produtores: Serra das antas R$ 18.146,28 (11), Atalaia R$ 15.056,36 (6), De Paula R$ 7.581,52 (5), Rima R$ 6.129,75 (9) e Pardinho R$ 5.834,79 (2), salvo se o agrupamento sem diferença de maiúsculas juntar algum deles a outra grafia (32 grafias viram 31). Nesse caso, confira o grupo juntado;
   - `outros.valor` + soma da lista = `total_valor`.
10. **Fuso:** um pedido cadastrado num domingo às 23:30 (hora local) conta na semana que começa na segunda **anterior**, e não na seguinte. Teste na cópia.

**Tela**
11. O menu tem "Relatórios", com rota `/relatorios`, ativo com o mesmo estilo dos outros. No celular o ícone tem `aria-label="Relatórios"`.
12. Os chips de período trocam (B), (C, mas não os parados) e (D). (A) e os parados não mudam de valor ao trocar de período. A escolha volta igual ao recarregar a página.
13. Cada cartão mostra a frase de leitura calculada. Com os dados de hoje, em 3m:
    - (A): "Nas próximas 2 semanas vencem R$ 25.487,24 em 22 boletos." (2.643,89 + 22.843,35; era 25.487,25 antes do acerto do centavo);
    - (C): "Metade dos boletos é lançada no mesmo dia do cadastro.".
14. Na tela, em (A), (C) e D2 os valores aparecem **sem** precisar de ponteiro. Em (B) e D1, a dica mostra o valor completo, e "Mostrar tabela" abre uma tabela com os mesmos números da rota.
15. Nenhum número em todas as colunas: em (B), rótulo direto só no último grupo; em D1, a regra de até 6 colunas.

**Estados**
16. **Carregando:** cada cartão reserva a altura final. Na troca para o conteúdo, o deslocamento de layout medido (CLS) é menor que 0,05.
17. **Troca de período:** o conteúdo anterior fica a 60% de opacidade com `aria-busy`, sem esqueleto.
18. **Erro:**
    - com o backend parado na cópia, aparece a faixa com "Tentar de novo";
    - depois de um sucesso, um erro mantém os dados e mostra "Os números podem estar desatualizados.".
19. **Vazio:** com um banco vazio na cópia, os 4 cartões mostram as frases de §6, sem eixo nem grade, e não há erro no console.
20. **Parados:**
    - com 1 pedido posto em Não aparece no Inter na cópia, a linha mostra "há N dias" e abre o Detalhe ao clicar e com Enter;
    - com 6 pedidos, aparecem 5 e o link "Ver todos no Quadro (6)".

**Acessibilidade**
21. Com Tab, a ordem é: chips → gráfico (B) → "Mostrar tabela" (B) → parados → gráfico D1 → "Mostrar tabela" (D1). Todos têm o anel de foco do app.
22. No gráfico (B) com foco:
    - ← → Home End mudam de semana, e Esc fecha a dica;
    - o leitor de tela (NVDA) lê "Semana de 09/11 a 15/11: 22 cadastrados, 24 lançados".
23. (A), (C) e D2 são lidos pelo NVDA como tabelas, com cabeçalhos de linha e coluna. As barras não são lidas.
24. Nenhum texto usa a cor da série; o contraste de todo texto é pelo menos 4,5:1. Busca no código: `Relatorios.jsx` e `components/graficos/*` não contêm `color-accent`, `rgba(124,58,237` nem `#7C3AED`.
25. Com `forced-colors: active`, as colunas e as barras continuam visíveis. Com `prefers-reduced-motion`, nada se move.

**Celular (375 × 812)**
26. Não há rolagem horizontal na página. O gráfico (B), com 13 semanas, cabe em 311 px, com rótulos do eixo X sem sobreposição (um a cada 2).
27. As linhas de (A) e D2 viram blocos de 2 linhas, com o valor completo legível, sem cortar "R$ 22.843,35".
28. **Anexo 5.5, por vencimento, 3m, na cópia de 27/11 às 09:07:**
    - `valor_mensal_vencimento.meses` = set 0 / R$ 0,00; out 3 / R$ 2.857,99; nov 39 / R$ 45.029,37 (`atual`, com 30 boletos de pedidos arquivados); dez 45 / R$ 47.000,92 (`futuro`); jan/27 1 / R$ 1.500,62 (`futuro`);
    - `total_valor` = R$ 96.388,90 e `total_quantidade` = 88;
    - `sem_data` = 1 / R$ 1.342,93; `depois` = null.
    - Com 6m: 8 meses, de jun a jan/27, com jun a ago zerados.
    - O pedido 339 contribui com R$ 1.500,62 em nov, dez e jan/27.
    - **Na tela:** dez e jan/27 aparecem em `--color-chart-base`, depois da linha "Previsto"; "nov" fica em branco no eixo; a frase é a de §6 D1; a tabela tem a coluna Situação.
    - Se o banco mudar, refaça as contas na mesma cópia.
29. Os chips de período cabem em uma linha (3 chips em 311 px) e têm pelo menos 44 px de altura.

## 10. Perguntas ao usuário

Os padrões (opção a) deixam o backend e o frontend começarem já. As duas perguntas mudam pouco código.

- **Q1. "Valor por mês" conta por qual data?**
  - (a) **Mês do cadastro**, com o valor total do pedido. Mostra quanto entrou de compra em cada mês e combina com os produtores e com (B). *[recomendado]*
  - (b) **Mês do vencimento**, com as parcelas divididas. Mostra quanto saiu ou vai sair de caixa em cada mês, mas repete parte do que (A) já mostra por semana.
  - (c) As duas, com um seletor "por cadastro / por vencimento" dentro do cartão.
- **Q2. Onde fica "Relatórios" no menu?**
  - (a) **Por último**: Hoje · Quadro · Arquivados · Relatórios. Não mexe na posição do que já é usado. *[recomendado]*
  - (b) Antes de Arquivados: Hoje · Quadro · Relatórios · Arquivados.

## 11. Fora do escopo

- Exportar para CSV ou imprimir.
- Escolher datas livres.
- Marcar pagamento, porque o app não sabe se o boleto foi pago.
- Gráficos na tela Hoje.
- O antigo "lançados por dia da semana", que contava pela data de cadastro, não volta.
