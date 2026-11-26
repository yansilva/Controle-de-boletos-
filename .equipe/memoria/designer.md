# Memória do designer — Controle de boleto

- 2026-11-26 · Tokens em `frontend/src/index.css` (@theme). Muted #8F8F9A dá ~5,9:1 no surface: para esmaecer, troque a cor e nunca use `opacity` (cai abaixo de 4,5:1).
- 2026-11-26 · O nome da etapa vem sempre de `STATUS_MAP[...].label` (PRODUCT.md exige um nome único); nunca escrever o rótulo à mão na spec.
- 2026-11-26 · Atalhos globais já usados: F e Ctrl/⌘+K (Skiper92), e 0/+/- e setas no visualizador de foto. Atalho novo precisa ignorar campos de texto, modificadores e `[aria-modal="true"]`.
- 2026-11-26 · Já existe aviso com "Desfazer" (15 s) em `Quadro.jsx:186`: reutilize o padrão em vez de inventar outro.
