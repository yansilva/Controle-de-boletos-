// Linhas de barra horizontal (spec 2026-11-27 §6): uma <table> de verdade, em que cada linha tem uma barra decorativa.
// A barra é aria-hidden e nada depende de cor: o número sempre está escrito na linha.
// No celular, cada linha vira um bloco de duas linhas (rótulo e valores em cima, barra embaixo).

export default function LinhasDeBarra({ caption, colunas, linhas, escalaMax }) {
  // colunas: [rótulo da linha, rótulo do valor, rótulo do complemento]
  // linhas: [{ chave, rotulo, valor, complemento, proporcao (0..1 ou null), nomeAcessivel? }]
  const max = escalaMax ?? Math.max(0, ...linhas.map(l => l.proporcao ?? 0))

  return (
    <table role="table" className="w-full border-collapse text-left">
      <caption className="sr-only">{caption}</caption>
      <thead role="rowgroup" className="sr-only sm:not-sr-only">
        <tr role="row" className="text-xs font-medium text-[var(--color-text-secondary)]">
          <th role="columnheader" scope="col" className="py-1.5 pr-3 font-medium sm:w-32">{colunas[0]}</th>
          <th role="columnheader" scope="col" className="py-1.5 font-medium"><span className="sr-only">Proporção</span></th>
          <th role="columnheader" scope="col" className="py-1.5 pl-3 text-right font-medium sm:w-[8.5rem]">{colunas[1]}</th>
          <th role="columnheader" scope="col" className="py-1.5 pl-3 text-right font-medium sm:w-24">{colunas[2]}</th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        {linhas.map((l) => {
          const pct = l.proporcao != null && max > 0 ? Math.min(1, l.proporcao / max) : 0
          return (
            <tr key={l.chave} role="row"
              className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 border-t border-[rgba(255,255,255,0.06)] py-3 sm:table-row sm:h-11 sm:py-0">
              <th role="rowheader" scope="row" className="col-start-1 row-start-1 min-w-0 break-words pr-1 text-left text-sm font-normal text-[var(--color-text-soft)] sm:w-32 sm:table-cell sm:max-w-0 sm:truncate">
                {l.rotulo}
              </th>
              <td role="cell" aria-hidden="true" className="col-span-3 row-start-2 pt-2 sm:table-cell sm:w-auto sm:pt-0 sm:pr-4">
                <div className="relative h-2 w-full sm:h-3">
                  {pct > 0 && (
                    <div className="absolute inset-y-0 left-0 rounded-r-[4px] bg-[var(--color-chart)] forced-color-adjust-none forced-colors:bg-[CanvasText]"
                      style={{ width: `${pct * 100}%`, minWidth: 2 }} />
                  )}
                </div>
              </td>
              <td role="cell" className="col-start-2 row-start-1 text-right text-sm font-medium text-white tabular-nums sm:w-[8.5rem] sm:table-cell">
                {l.valor}
              </td>
              <td role="cell" className="col-start-3 row-start-1 text-right text-xs text-[var(--color-text-secondary)] tabular-nums sm:w-24 sm:table-cell">
                {l.complemento}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
