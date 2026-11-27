# DESIGN.md: Controle DDA

A linguagem visual do app inteiro (Hoje, Quadro, Arquivados, Detalhe, cadastro, edição e busca). Começou na spec `.equipe/specs/2026-11-26-tela-hoje-v4.md`.

Os valores marcados com **[Q1]**, **[Q2]** ou **[Q3]** são o padrão recomendado e estão esperando a resposta do usuário (ver o fim da spec v4). Quando ele responder, atualize este arquivo, e não o código direto.

## 1. Cena de uso

- **Quem:** uma pessoa, que é ao mesmo tempo quem opera e quem decide.
- **Onde:**
  - no computador do escritório, todo dia, com teclado e mouse;
  - no tablet ou no celular pela rede local, para conferir rápido.
- **O que importa:** responder de relance "o que vence?" e registrar se o boleto apareceu no DDA do Inter.
- **Consequência:** o app é uma **ferramenta de trabalho**, não um painel de indicadores. Cada cor tem uma razão, e os números servem à lista.

## 2. Princípios

1. **Cor só para urgência e estado.** O fundo, o texto e os controles são neutros. A cor aparece quando algo pede atenção (vencido, vence logo, atenção) ou confirma um estado final (lançado).
2. **O vencimento é a informação principal da linha.** Ele vem primeiro, com peso, e o resto vem depois.
3. **Os dígitos têm forma de dado.** Os dígitos do boleto e o número da NF usam fonte de largura fixa; valores e datas usam algarismos tabulares.
4. **Nada decorativo:**
   - sem brilho (sombra colorida com deslocamento zero);
   - sem gradiente;
   - sem vidro ou desfoque como enfeite;
   - sem rótulo em caixa alta acima de títulos;
   - sem borda lateral colorida.
5. **Uma palavra para cada coisa.**
   - Uma etapa tem um só nome, o de `STATUS_MAP`.
   - O boleto sem vencimento é sempre **"Sem data"**.
6. **Só a inicial maiúscula** em rótulos, títulos e botões. Exemplos: "Valor do pedido", "Novo pedido", "Histórico recente".

## 3. Cores (tokens em `frontend/src/index.css`, `@theme`)

### Neutros (fundo e texto), sem mudança de valor
| Token | Valor | Uso |
|---|---|---|
| `--color-background` | #09090B | fundo da página |
| `--color-surface` | #101012 | blocos discretos, cartões de prazo |
| `--color-card` | #171717 | lista, modais, aviso |
| `--color-hover` | #262626 | hover; trilho da barra de progresso |
| `--color-selected` **(novo)** | #1F1F23 | fundo de controle escolhido (cartão de prazo e chip) |
| `--color-border` | rgba(255,255,255,0.08) | borda padrão |
| `--color-border-strong` **(novo)** | rgba(255,255,255,0.16) | borda no hover e de botão secundário |
| `--color-text-primary` | #FFFFFF | títulos e valores |
| `--color-text-soft` | #D4D4D8 | texto principal comum; **borda de seleção** (2 px) |
| `--color-text-secondary` | #A1A1AA | texto de apoio (cerca de 7,4:1 sobre #171717) |
| `--color-text-muted` | #8F8F9A | rótulos esmaecidos e zeros (cerca de 5,9:1 sobre #101012) |
| `--color-focus` **(novo)** | #FAFAFA | anel de foco de todo o app (2 px, com 2 px de afastamento na cor do fundo) |

### Urgência e estado: as únicas cores
| Token | Valor | Uso exclusivo |
|---|---|---|
| `--color-danger` | #EF4444 | vencido; erro |
| `--color-warning` | #F59E0B | vence hoje ou em até 3 dias |
| `--color-info` | #38BDF8 | atenção (bandeira) |
| `--color-success` | #10B981 | DDA Lançado; barra de progresso |

### Ação [Q1]
| Token | Valor | Uso exclusivo |
|---|---|---|
| `--color-accent` | #7C3AED | fundo do **botão principal** e o quadrado do logo |
| `--color-accent-hover` | #8B5CF6 | hover do botão principal |

- **O violeta não aparece em:**
  - texto;
  - ícones (nem no item ativo do menu);
  - seleção (cartões e chips);
  - foco;
  - spinners;
  - barras;
  - números de parcela;
  - hover de título;
  - sombras.
- **Sai:** `--color-accent-glow` e todo `rgba(124,58,237,…)` / `rgba(139,92,246,…)` fora do botão principal.
- **Contraste:** o texto branco sobre #7C3AED tem cerca de 5,7:1.

### Superfícies do navegador
- `::selection`: `rgba(255,255,255,0.18)`, com o texto branco.
- `caret-color`: `--color-text-primary`.
- Barra de rolagem: o tema que já existe (`index.css`).
- Sublinhado de link: `underline-offset: 3px`, cor `currentColor`.

## 4. Tipografia [Q3]

- **Texto:** `--font-sans: 'Inter', system-ui, sans-serif` (como hoje). Use `font-variant-numeric: tabular-nums` em valores, datas, contagens e horários.
- **Dados de largura fixa:** `--font-mono: 'IBM Plex Mono', ui-monospace, 'Cascadia Mono', Consolas, monospace` (fonte hospedada no próprio app, pesos 400 e 500). Vale **só** para:
  - os dígitos do boleto (`•••• 1234`);
  - o número da NF;
  - a linha do boleto (código de barras), se um dia aparecer;
  - o `<kbd>` das dicas de tecla.

  Não vale para títulos, valores nem rótulos.

### Escala (sem tamanhos fora dela)
| Nome | Tamanho / entrelinha | Peso | Uso |
|---|---|---|---|
| h1 | 24 / 1.25 | 700, tracking −0,01em | título da tela ("Hoje", "Quadro") |
| veredito | 18 / 1.4 (md: 20 / 1.4) | 600 | frase do veredito |
| destaque | 18 / 1.4 | 600 | vencimento e valor no Detalhe |
| h2 | 16 / 1.4 | 600 | título da lista, de seção, de coluna |
| corpo | 14 / 1.5 | 400–500 | linhas, botões, chips |
| apoio | 12 / 1.5 | 400–500 | metadados, legendas, notas |

- **Entrelinha mínima de 1.375** em qualquer texto que possa ter mais de uma linha. O 1.25 fica só para o h1, que tem uma linha.
- **Saem:** `text-4xl`, `font-extrabold`, `uppercase` com `tracking-wider` e o "eyebrow" (rótulo pequeno acima do título).

## 5. Espaço, forma e profundidade

- **Escala de espaço:** 4 · 8 · 12 · 16 · 24 · 32.
- **Ritmo entre blocos da página:** 12 no celular, 24 a partir de md e 32 a partir de lg. Dentro de um bloco: 8.
- **Largura do conteúdo de trabalho:** `max-w-[54rem]` (864 px), centralizada no `main`. Vale para a tela Hoje; o Quadro usa a largura toda, por causa das colunas.
- **Raio:**
  - 8 em controles (botão, chip de filtro quadrado, kbd);
  - 12 em blocos (lista, cartões de prazo, aviso);
  - 16 em modais;
  - `full` em chips de etapa e no botão flutuante.
- **Borda:** 1 px `--color-border`. Seleção: 2 px `--color-text-soft` com fundo `--color-selected`. Hover: `--color-border-strong`.
- **Sombra:**
  - só onde há camada de verdade: modal, menu suspenso, aviso e botão flutuante;
  - sempre preta, com deslocamento e desfoque: `0 8px 24px rgba(0,0,0,0.5)`;
  - superfícies planas (lista, cartões, colunas) não têm sombra.
- **Proibido:** borda lateral colorida (> 1 px), brilho, gradiente, `backdrop-filter` fora do fundo do modal e do header fixo.

## 6. Movimento

- **Um momento só:** a entrada de modal e de aviso (fade e subida de 8 px, 200 ms, `cubic-bezier(0.16, 1, 0.3, 1)`).
- As seções das páginas **não** têm entrada animada; as classes `animate-fade-in-up stagger-*` saem das páginas.
- O botão flutuante entra e sai em 150 ms.
- Com `prefers-reduced-motion`, nada se move.

## 7. Componentes

| Componente | Regra |
|---|---|
| **Botão principal** | fundo `--color-accent` [Q1], texto branco 600, `min-h-11`, raio 8. Um só por área de ação. |
| **Botão secundário** | sem fundo, borda `--color-border-strong`, texto `--color-text-soft`, raio 8, `min-h-11`. |
| **Botão de decisão** (Detalhe) | dois lado a lado e de mesmo peso: fundo `--color-hover`, borda `--color-border-strong`, texto branco 600, ícone à esquerda, `min-h-12`. |
| **Botão fantasma** | sem fundo e sem borda, texto `--color-text-secondary`; no hover, texto branco e fundo `rgba(255,255,255,0.04)`. Para Fechar, Editar e ações de rodapé. |
| **Chip de etapa** | raio full, `min-h-11`, borda `--color-border`; escolhido: fundo `--color-selected` e borda de 2 px `--color-text-soft`. |
| **Cartão de prazo** | fundo `--color-surface`, raio 12; escolhido: o mesmo do chip. O número fica na cor de urgência (vencidos e hoje) ou em branco. |
| **Linha da lista** | prazo primeiro (destaque), depois a identificação e os metadados; valor à direita, tabular. Atenção = ícone `Flag` e o texto "com atenção" em info, **sem** borda lateral nem fundo tingido. |
| **Etiqueta de etapa** | texto 12/500, fundo `rgba(255,255,255,0.06)`, raio 6, texto `--color-text-soft`. "DDA Lançado": texto `--color-success` e fundo `--color-success-bg`. |
| **Histórico** | lista simples, sem bolinhas: data e hora tabulares à esquerda (`--color-text-secondary`) e a etapa à direita (`--color-text-soft`; DDA Lançado em success). |
| **Aviso** | fundo `--color-card`, borda de 1 px na cor do tipo a 40%, sombra preta. |
| **Kbd** | `--font-mono` 12, fundo `rgba(255,255,255,0.06)`, borda `--color-border`, raio 4. |
| **Foco** | `focus-visible:ring-2 ring-[var(--color-focus)] ring-offset-2 ring-offset-[fundo do contêiner]` em **todo** elemento interativo, inclusive no X, no Fechar e no Editar do Detalhe. |
| **Logo** | o quadrado com "D" em `--color-accent` [Q1]; é a única marca. |

## 8. Gráficos (página Relatórios; spec `.equipe/specs/2026-11-27-relatorios.md`)

- **Feitos à mão em SVG**, sem biblioteca. O texto do gráfico é medido em pixels, nunca encolhido por `viewBox`.
- **Cor das marcas:**
  - `--color-chart` (novo) #A1A1AA para a série única (7,4:1 sobre #171717);
  - `--color-chart-base` (novo) #71717A para a série de comparação ("Cadastrados") e para os meses **previstos** (futuros), separados por uma linha fina "Previsto";
  - `--color-success` só para o que é "DDA Lançado".
  - O violeta e as outras cores de urgência ficam de fora dos gráficos. Um gráfico de dinheiro não é alarme.
- **Grade:**
  - linha fina sólida `rgba(255,255,255,0.06)`;
  - linha de base `--color-border-strong`;
  - nunca tracejada.
- **Marcas:**
  - colunas e barras com no máximo 24 px de espessura;
  - ponta com raio de 4 px e base reta;
  - 2 px de fundo entre colunas vizinhas;
  - nenhuma borda em volta das marcas.
- **Texto:**
  - eixos e rótulos em `--color-text-muted`, 12 px, `tabular-nums`;
  - valores em `--color-text-soft` ou branco;
  - o texto nunca usa a cor da série;
  - o eixo do dinheiro usa forma curta ("R$ 20 mil"), e a tabela e a dica mostram o valor completo ("R$ 22.843,35").
- **Um eixo só.** Quantidade e valor nunca dividem a mesma área com duas escalas: o segundo número vai em texto.
- **Leitura sem cor e sem mouse:**
  - com duas séries ou mais, há legenda e rótulo direto;
  - todo gráfico tem uma tabela equivalente;
  - a dica (tooltip) completa a leitura, mas nunca é o único jeito de ler um valor.
- **Dica:**
  - visual do Aviso, com fundo `--color-card`, borda `--color-border-strong` e sombra preta;
  - sem animação.

## 9. Palavras fixas

| Conceito | Texto |
|---|---|
| Boleto sem vencimento | **Sem data** (linha, cartão, Detalhe, veredito e Quadro) |
| Etapas | `STATUS_MAP[...].label`, nunca reescritas |
| Telas | Hoje · Quadro · Arquivados · Relatórios |
| Criar | Novo pedido |
| Número no Tiny | Pedido Tiny (nome do sistema de origem) |
