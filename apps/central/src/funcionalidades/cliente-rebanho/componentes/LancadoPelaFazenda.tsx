import { Info } from 'lucide-react';

export function LancadoPelaFazenda(props: { readonly acao: string }) {
  return (
    <aside
      aria-label="Onde lançar"
      className="flex max-w-[720px] items-start gap-2 border-l-[3px] border-status-info bg-status-info-soft px-4 py-3"
    >
      <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-status-info" />
      <div className="flex flex-col gap-1 text-sm leading-5">
        <p className="font-semibold text-foreground">Lançado pela fazenda</p>
        <p className="text-foreground">
          {props.acao} Lote, nascimento, compra e venda são lançados pela fazenda, no campo ou no app da fazenda. Aqui a
          equipe Máxima acompanha o que foi lançado.
        </p>
      </div>
    </aside>
  );
}
