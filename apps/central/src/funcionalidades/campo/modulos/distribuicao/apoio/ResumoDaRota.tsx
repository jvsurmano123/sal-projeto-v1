import { numero } from '../../../componentes/formatos.ts';
import { deuProblema, estaNoAparelho, foiLancada, type ItemDaRota } from './useRotaDoRetiro.ts';

function Legenda({ amostra, texto }: { readonly amostra: string; readonly texto: string }) {
  return (
    <span className="flex items-center gap-1.5 text-base leading-5">
      <span aria-hidden="true" className={`size-3 ${amostra}`} />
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
    <section aria-label="Resumo da rota" className="flex flex-col gap-2">
      <p className="flex items-baseline justify-between">
        <span className="text-lg leading-6 font-semibold">Rota de hoje</span>
        <span>
          <span className="text-3xl leading-8 font-bold tabular-nums">{numero(enviados + noAparelho)}</span>
          <span className="text-lg"> de {numero(total)}</span>
        </span>
      </p>
      <div className="flex h-4 border-2 border-foreground bg-card" aria-hidden="true">
        <span className="bg-status-ok" style={{ width: largura(enviados) }} />
        <span className="bg-status-offline" style={{ width: largura(noAparelho) }} />
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        <Legenda amostra="bg-status-ok" texto={`${numero(enviados)} enviados`} />
        <Legenda amostra="bg-status-offline" texto={`${numero(noAparelho)} no aparelho`} />
        <Legenda amostra="border-2 border-foreground bg-card" texto={`${numero(faltam)} faltam`} />
      </div>
    </section>
  );
}
