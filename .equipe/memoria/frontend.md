# Memória do frontend — Controle de boleto

- 2026-11-19 · Roda do mouse com `preventDefault` precisa de `addEventListener('wheel', fn, { passive: false })` em `useEffect`. O `onWheel` do React é passivo e não impede a rolagem.
- 2026-11-19 · Zoom que mantém o ponto sob o cursor: `novo = p - (z2/z1)·(p - d1)`, com `p` medido a partir do centro da área (o transform é `translate(x,y) scale(z)`, origem no centro).
