import type { IndicadoresDaLotacao, ParametrosDaConsulta } from '@central/aplicacao';
import { CircleCheck, TriangleAlert } from 'lucide-react';
import { percentual, plural } from '../exibicao.ts';

type Indicador = {
  readonly rotulo: string;
  readonly valor: string;
  readonly detalhe: string;
  readonly meta: SituacaoDaMeta;
};

type SituacaoDaMeta = 'abaixo' | 'atingida';

function SeloDaMeta({ meta }: { readonly meta: SituacaoDaMeta }) {
  const abaixoDaMeta = meta === 'abaixo';
  const Icone = abaixoDaMeta ? TriangleAlert : CircleCheck;
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-[3px] px-2 py-[3px] text-xs leading-4 font-semibold whitespace-pre ${abaixoDaMeta ? 'bg-status-warning-soft text-status-warning' : 'bg-status-ok-soft text-status-ok'}`}
    >
      <Icone aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={2.4} />
      {abaixoDaMeta ? 'Abaixo da meta' : 'Na meta'}
    </span>
  );
}

function CartaoDoIndicador({ indicador }: { readonly indicador: Indicador }) {
  return (
    <section
      aria-label={indicador.rotulo}
      className={`flex grow basis-0 items-center gap-4 border border-l-3 border-border bg-card px-5 py-3.5 ${indicador.meta === 'abaixo' ? 'border-l-status-warning' : 'border-l-status-ok'}`}
    >
      <p className="text-[28px] leading-8 font-semibold whitespace-pre text-foreground tabular-nums">
        {indicador.valor}
      </p>
      <div className="flex grow basis-0 flex-col gap-0.5">
        <p className="text-sm leading-[18px] font-semibold text-foreground">{indicador.rotulo}</p>
        <p className="text-[13px] leading-4 text-muted-foreground tabular-nums">{indicador.detalhe}</p>
      </div>
      <SeloDaMeta meta={indicador.meta} />
    </section>
  );
}

function SemIndicador({ rotulo, motivo }: { readonly rotulo: string; readonly motivo: string }) {
  return (
    <section
      aria-label={rotulo}
      className="flex grow basis-0 flex-col gap-0.5 border border-border bg-card px-5 py-3.5"
    >
      <p className="text-sm leading-[18px] font-semibold text-foreground">{rotulo}</p>
      <p className="text-[13px] leading-4 text-muted-foreground">{motivo}</p>
    </section>
  );
}

const PASTOS = 'dos pastos ocupados dentro do suporte';
const LOTES = 'dos lotes no tamanho máximo';

export function IndicadoresDaFazenda({
  indicadores,
  parametros,
}: {
  readonly indicadores: IndicadoresDaLotacao;
  readonly parametros: ParametrosDaConsulta;
}) {
  const { pastosDentroDoSuporte: pastos, lotesAdequados: lotes } = indicadores;
  return (
    <div className="flex flex-col gap-4 md:flex-row">
      {pastos.ok ? (
        <CartaoDoIndicador
          indicador={{
            rotulo: PASTOS,
            valor: percentual(pastos.valor.percentual),
            detalhe: `${String(pastos.valor.pastosOcupados - pastos.valor.pastosAcimaDoSuporte)} de ${plural(pastos.valor.pastosOcupados, 'pasto ocupado', 'pastos ocupados')} · meta ${percentual(parametros.metas.pastosDentroDoSuporte)}`,
            meta: pastos.valor.abaixoDaMeta ? 'abaixo' : 'atingida',
          }}
        />
      ) : (
        <SemIndicador rotulo={PASTOS} motivo="Nenhum pasto com gado: sem base para o indicador." />
      )}
      {lotes.ok ? (
        <CartaoDoIndicador
          indicador={{
            rotulo: LOTES,
            valor: percentual(lotes.valor.percentual),
            detalhe: `${String(lotes.valor.lotesAvaliados - lotes.valor.lotesAcimaDoLimite)} de ${plural(lotes.valor.lotesAvaliados, 'lote', 'lotes')} · meta ${percentual(parametros.metas.lotesAdequados)}`,
            meta: lotes.valor.abaixoDaMeta ? 'abaixo' : 'atingida',
          }}
        />
      ) : (
        <SemIndicador rotulo={LOTES} motivo="Nenhum lote com categoria avaliada: sem base para o indicador." />
      )}
    </div>
  );
}
