import type { MesDaCargaSuporte, MesDoBalancoMensal } from '@central/dominio';
import { palavraDaFaixa, SeloDaFaixa } from '../../lotacao/componentes/SeloDaFaixa.tsx';
import { comOrigem, comSinal, decimal, inteiro, mesCurto, toneladas } from '../exibicao.ts';

const CABECALHO = ['Mês', 'Oferta', 'Demanda', 'Saldo', 'Silagem', 'Carga × suporte'] as const;

function SeloDoMes({ carga }: { readonly carga: MesDaCargaSuporte | undefined }) {
  if (carga === undefined) return <span className="text-muted-foreground">Sem base</span>;
  return <SeloDaFaixa estado={carga.classificacao.faixa} texto={palavraDaFaixa(carga.classificacao.faixa)} />;
}

function Barras({ mes, maximo }: { readonly mes: MesDoBalancoMensal; readonly maximo: number }) {
  const altura = (valor: number) => `${String(maximo === 0 ? 0 : Math.round((valor / maximo) * 100))}%`;
  return (
    <div className="flex h-24 items-end gap-0.5" aria-hidden="true">
      <span className="w-2 bg-primary" style={{ height: altura(mes.ofertaEmKgMs) }} />
      {mes.planoTatico === 'sem_base' ? null : (
        <span
          className={`w-2 ${mes.saldoEmKgMs < 0 ? 'bg-status-danger' : 'bg-muted-foreground'}`}
          style={{ height: altura(mes.demandaEmKgMs) }}
        />
      )}
    </div>
  );
}

function Grafico({ meses }: { readonly meses: ReadonlyArray<MesDoBalancoMensal> }) {
  const maximo = Math.max(0, ...meses.flatMap((mes) => [mes.ofertaEmKgMs, mes.demandaEmKgMs]));
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-12 gap-1">
        {meses.map((mes) => (
          <div key={mes.mes} className="flex flex-col items-center gap-1">
            <Barras mes={mes} maximo={maximo} />
            <span className="text-xs text-muted-foreground">{mesCurto(mes.mes)}</span>
          </div>
        ))}
      </div>
      <p className="flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2.5 bg-primary" />
          Oferta
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2.5 bg-muted-foreground" />
          Demanda
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2.5 bg-status-danger" />
          Demanda em mês de déficit
        </span>
      </p>
    </div>
  );
}

function LinhaDoMes({
  mes,
  carga,
}: {
  readonly mes: MesDoBalancoMensal;
  readonly carga: MesDaCargaSuporte | undefined;
}) {
  if (mes.planoTatico === 'sem_base') {
    return (
      <tr className="border-t border-border">
        <th scope="row" className="px-3 py-2 text-left font-medium">
          {mesCurto(mes.mes)}
        </th>
        <td className="px-3 py-2 text-right tabular-nums">{inteiro(toneladas(mes.ofertaEmKgMs))}</td>
        <td colSpan={3} className="px-3 py-2 text-right text-muted-foreground">
          Sem base: não há rebanho no mês para estimar o peso das entradas do Plano Tático
        </td>
        <td className="px-3 py-2">
          <SeloDoMes carga={carga} />
        </td>
      </tr>
    );
  }
  const deficit = mes.saldoEmKgMs < 0;
  const estimada = mes.planoTatico === 'estimado';
  return (
    <tr className={`border-t border-border ${deficit ? 'bg-status-danger-soft' : ''}`}>
      <th scope="row" className="px-3 py-2 text-left font-medium">
        {mesCurto(mes.mes)}
      </th>
      <td className="px-3 py-2 text-right tabular-nums">{inteiro(toneladas(mes.ofertaEmKgMs))}</td>
      <td
        className="px-3 py-2 text-right tabular-nums"
        title={estimada ? 'Entradas do Plano Tático com o peso médio do rebanho no mês' : undefined}
      >
        {comOrigem(inteiro(toneladas(mes.demandaEmKgMs)), estimada ? 'estimado' : 'pesagem')}
      </td>
      <td className={`px-3 py-2 text-right tabular-nums ${deficit ? 'font-semibold text-status-danger' : ''}`}>
        {`${comSinal(Math.round(toneladas(mes.saldoEmKgMs)))}${deficit ? ' · Déficit' : ''}`}
      </td>
      <td className="px-3 py-2 text-right tabular-nums">
        {mes.silagem === null ? '—' : `≈ ${decimal(mes.silagem.hectares, 1)} ha`}
      </td>
      <td className="px-3 py-2">
        <SeloDoMes carga={carga} />
      </td>
    </tr>
  );
}

export function BalancoMensal({
  meses,
  carga,
}: {
  readonly meses: ReadonlyArray<MesDoBalancoMensal>;
  readonly carga: ReadonlyArray<MesDaCargaSuporte> | null;
}) {
  if (meses.length === 0) return null;
  const mesesComDeficit = meses.filter((mes) => mes.planoTatico !== 'sem_base' && mes.saldoEmKgMs < 0).length;
  return (
    <section aria-label="Balanço mês a mês" className="flex flex-col gap-4 border border-border bg-card p-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-base leading-6 font-semibold text-foreground">Balanço mês a mês</h2>
        <p className="text-sm leading-5 text-muted-foreground">
          {`Oferta dos pastos e das áreas integradas contra a demanda dos lotes, em toneladas de MS. ${mesesComDeficit === 0 ? 'Nenhum mês com déficit.' : `${String(mesesComDeficit)} ${mesesComDeficit === 1 ? 'mês' : 'meses'} com déficit.`}`}
        </p>
      </div>
      <Grafico meses={meses} />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="text-xs text-muted-foreground">
              {CABECALHO.map((titulo, indice) => (
                <th
                  key={titulo}
                  scope="col"
                  className={`px-3 py-2 font-medium ${indice === 0 || indice === 5 ? 'text-left' : 'text-right'}`}
                >
                  {titulo}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {meses.map((mes) => (
              <LinhaDoMes key={mes.mes} mes={mes} carga={carga?.find((doMes) => doMes.mes === mes.mes)} />
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
