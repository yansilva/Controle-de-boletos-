# Memória do designer — Controle de boleto

- 2026-11-26 · Tokens em `frontend/src/index.css` (@theme). Muted #8F8F9A dá ~5,9:1 no surface: para esmaecer, troque a cor e nunca use `opacity` (cai abaixo de 4,5:1).
- 2026-11-26 · O nome da etapa vem sempre de `STATUS_MAP[...].label` (PRODUCT.md exige um nome único); nunca escrever o rótulo à mão na spec.
- 2026-11-26 · Atalhos globais já usados: F e Ctrl/⌘+K (Skiper92), e 0/+/- e setas no visualizador de foto. Atalho novo precisa ignorar campos de texto, modificadores e `[aria-modal="true"]`.
- 2026-11-26 · Já existe aviso com "Desfazer" (15 s) em `Quadro.jsx:186`: reutilize o padrão em vez de inventar outro.
- 2026-11-26 · Erro da v2: guardar o prazo junto com a etapa anulou o recorte urgente e podia esconder vencidos. Guarde só preferências que não escondem risco; o que é urgente se decide a cada abertura.
- 2026-11-26 · Erro da v2: cartões e chips contavam coisas diferentes. Use uma regra só para os números: "quantos a lista teria ao clicar".
- 2026-11-26 · Os filtros por prazo precisam cobrir todo boleto em aberto ou dizer onde ele está: na v2, o boleto sem data e o de mais de 7 dias ficaram sem cartão.
- 2026-11-26 · Meta de posição no celular: prefira uma altura estável em qualquer filtro a um número que oscila (chips que quebram linha mudaram a posição de 403 para 544).
- 2026-11-26 · Nunca crie rótulo curto para uma etapa (PRODUCT.md exige um nome só); para caber no celular, use rolagem horizontal.
- 2026-11-26 · Erro da v2/v3: inventei três nomes para o mesmo conceito (Aguardando o DDA / Sem data / sem data de vencimento), e um deles colidia com a etapa `aguardando_dda`. Antes de propor um texto, procure no código os nomes que já existem para aquele conceito.
- 2026-11-26 · Erro da v2: a borda lateral colorida (atenção) é proibida pelo craft-floor do impeccable. Leia `~/.claude/skills/impeccable/reference/craft-floor.md` antes de especificar visual.
- 2026-11-26 · A linguagem visual do app agora fica em `DESIGN.md` (raiz). Toda spec visual deve citar esse arquivo e atualizá-lo, sem redefinir tokens dentro da spec.
- 2026-11-26 · Na conta de altura do celular, use a entrelinha real (o veredito com 1.4 ocupa 3 × 25 px). Na v3 a conta saiu otimista porque usei 1.25.
