import type { PastoDaLista } from '@central/aplicacao';

function hectares(valor: number) {
  return `${valor.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} ha`;
}

export function CartaoDaArea({ pasto }: { readonly pasto: PastoDaLista }) {
  const oficial = pasto.areaOficial ?? null;
  const calculada = pasto.areaCalculada ?? null;
  const vale = pasto.origemDaArea === 'calculada' ? 'calculada' : 'oficial';
  return (
    <section aria-label="Área do pasto" className="flex flex-col gap-3 border border-border bg-card p-4">
      <div className="flex flex-col gap-1">
        <h3 className="font-semibold text-foreground">Área do pasto</h3>
        <p className="text-sm text-muted-foreground">
          A área oficial, quando existe, vale no lugar da calculada pelo polígono (D-204).
        </p>
      </div>
      <dl className="grid grid-cols-3 gap-3 text-sm">
        <div>
          <dt className="text-xs text-muted-foreground">Oficial</dt>
          <dd className="font-semibold tabular-nums text-foreground">
            {oficial === null ? 'sem área' : hectares(oficial)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Calculada do polígono</dt>
          <dd className="font-semibold tabular-nums text-foreground">
            {calculada === null ? 'sem polígono' : hectares(calculada)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Vale</dt>
          <dd className="font-semibold text-foreground">{vale === 'oficial' ? 'Oficial' : 'Calculada'}</dd>
        </div>
      </dl>
      <p className="text-sm text-foreground">
        Área formada que entra na lotação: <strong className="tabular-nums">{hectares(pasto.areaFormada)}</strong>
      </p>
    </section>
  );
}
