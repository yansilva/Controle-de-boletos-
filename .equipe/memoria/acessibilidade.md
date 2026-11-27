# Memória do acessibilidade: Controle de boleto

- 2026-11-26 · Painel do navegador oculto mede tudo como 0x0. Antes de medir alvos ou ler layout, usar `tabs_select` e aguardar a tela (as animações de entrada levam ~0,5 s).
- 2026-11-26 · Clicar no fundo da página antes de dar Tab muda o ponto de partida: o Tab segue a ordem do DOM a partir do clique, então o primeiro foco pode parecer fora de ordem. Para testar a ordem, partir do início do documento.
- 2026-11-26 · Botão só com imagem não tem `innerText`: o nome vem do `alt` do `img` (ex.: a miniatura de foto em `Anexos.jsx:178-181`). Conferir pelo `aria-label`, o `alt` ou o texto, nessa ordem, antes de apontar botão sem nome.
- 2026-11-26 · Estado de seleção (cartão ativo, chip ativo) não pode ser só cor de fundo ou de borda: alto contraste (forced-colors) troca essas cores. Usar também contorno, ícone ou texto.
- 2026-11-26 · Tela Hoje v2: contrastes conferidos e aprovados: info #38BDF8 8,4:1; borda ativa #8B5CF6 4,2:1; muted #8F8F9A 5,9:1 sobre surface; danger #EF4444 4,8:1 sobre card; accent com texto branco 5,7:1.

- 2026-11-26 · Painel oculto não dispara scroll, rAF nem transições: FAB e aviso não se atualizam. Antes de testar rolagem, pôr o painel na frente (`tabs_select` + screenshot) e usar `scrollTo({behavior:'instant'})`, porque a rolagem suave da página atrasa a leitura.
- 2026-11-26 · Estado do React não aparece na leitura logo após um `dispatchEvent` por JS: a atualização é assíncrona. Testar atalhos com `computer key`, que passa por evento real.
- 2026-11-26 · Efeito que ajusta rolagem (ex.: chip ativo) precisa depender também de quando o elemento existe. Com dependência só em `filtro.etapa`, não roda na primeira carga, quando a lista ainda não tem dados.
- 2026-11-26 · Tailwind v4 gera as regras de `forced-colors:` dentro de `@layer utilities` > `@media`. Para conferir, percorrer `cssRules` recursivamente; `selectorText` pode vir vazio.

- 2026-11-26 · Botão com `aria-label` fixo não anuncia o estado de carregamento que muda só o texto visível. Ou o rótulo muda junto, ou há uma região viva.
- 2026-11-26 · Quando um controle muda de tipo ou de lugar no DOM (botão de zerado vira cartão), o foco cai no `body`. Focar o novo elemento pelo id depois da mudança.
- 2026-11-26 · Rótulo curto só do celular, com `aria-label` do nome longo, quebra "Label in Name" (2.5.3). O `aria-label` precisa começar pelo texto visível.
- 2026-11-26 · Antes de revisar runtime, conferir se `localhost:5173` responde (`Invoke-WebRequest`). Se não responder, dizer que a revisão foi por código.

Relacionados: [[acessibilidade]]
