import { numero } from '../../../componentes/formatos.ts';
import { deuProblema, estaNoAparelho, foiLancada, type ItemDaRota } from './useRotaDoRetiro.ts';

function Legenda({ amostra, texto }: { readonly amostra: string; readonly texto: string }) {
  return (
    <span className="flex items-center gap-1.5 text-base leading-5">
      <span aria-hidden="true" className={`size-2.5 shrink-0 ${amostra}`} />
      {texto}
    </span>
  );
}

export function ResumoDaRota({ itens }: { readonly itens: ReadonlyArray<ItemDaRota> }) {
  const total = itens.length;
  const lancadas = itens.filter(foiLancada);
  const noAparelho = lancadas.filter(estaNoAparelho).length;
  const enviados = lancadas.filter((item) => !estaNoAparelho(item) && !deuProblema(item)).length;
  const faltam = total - enviados - noAparelho;
  const largura = (parte: number) => `${String(total === 0 ? 0 : (parte / total) * 100)}%`;
  return (
    <section
      aria-label="Resumo da rota"
      className="-mx-4 -mt-4 flex flex-col gap-2 border-b border-border bg-card px-4 pt-4 pb-3.5"
    >
      <p className="flex items-baseline justify-between">
        <span className="text-base leading-5 font-semibold">Rota de hoje</span>
        <span>
          <span className="text-2xl leading-7 font-bold tabular-nums">{numero(enviados + noAparelho)}</span>
          <span className="text-base font-medium"> de {numero(total)}</span>
        </span>
      </p>
      <div className="flex h-3 border border-foreground bg-card" aria-hidden="true">
        <span className="bg-status-ok" style={{ width: largura(enviados) }} />
        <span className="border-l-2 border-card bg-status-offline" style={{ width: largura(noAparelho) }} />
      </div>
      <div className="flex flex-wrap gap-x-3.5 gap-y-1">
        <Legenda amostra="bg-status-ok" texto={`${numero(enviados)} enviados`} />
        <Legenda amostra="bg-status-offline" texto={`${numero(noAparelho)} no aparelho`} />
        <Legenda amostra="border border-foreground bg-card" texto={`${numero(faltam)} faltam`} />
      </div>
    </section>
  );
}
