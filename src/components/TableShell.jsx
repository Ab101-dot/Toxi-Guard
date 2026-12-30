/**
 * Table frame used by the page tables. It never forces a minimum width: pages show it only where it
 * fits (wide screens) and switch to cards below that. If it still overflows it scrolls, and the scroller
 * is a labelled, focusable region so keyboard users can reach it.
 */
export function TableShell({ label, columns, children, className = '' }) {
  return (
    <div className={`overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_18px_38px_-30px_rgba(15,23,42,0.55)] ${className}`}>
      <div className="overflow-x-auto" role="region" aria-label={label} tabIndex={0}>
        <table className="w-full text-left">
          <caption className="sr-only">{label}</caption>
          <thead className="bg-slate-50">
            <tr>
              {columns.map((column) => (
                <th key={column} scope="col" className="px-4 py-3.5 text-[0.7rem] font-extrabold uppercase tracking-[0.14em] text-slate-600">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">{children}</tbody>
        </table>
      </div>
    </div>
  )
}
