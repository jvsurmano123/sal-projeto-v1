import type { DadosDasMetasDaTelaDePlanos, IndicadorDeMetaDaTelaDePlanos } from '@central/aplicacao';
import { Cartao } from '../../cliente/index.ts';

function corDoMes(valor: number, meta: number, faixas: DadosDasMetasDaTelaDePlanos['faixas']) {
  const razao = (valor / meta) * 100;
  if (razao >= faixas.ok) return 'text-status-ok';
  if (razao >= faixas.atencao) return 'text-status-warning';
  return 'text-status-danger';
}

export function SerieDeMeta(props: {
  readonly indicador: IndicadorDeMetaDaTelaDePlanos;
  readonly ano: number;
  readonly faixas: DadosDasMetasDaTelaDePlanos['faixas'];
  readonly observacao: string;
}) {
  const { serie } = props.indicador;
  const meses = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  return (
    <Cartao>
      <h3 className="text-sm font-semibold">
        {props.indicador.nome.replace(/ \(.*\)$/, '')} · {props.ano} mês a mês{' '}
        {serie === null ? null : (
          <span className="font-normal text-muted-foreground">
            (meta {serie.meta.toLocaleString('pt-BR')} {serie.unidade} · clique numa linha para abrir o ano)
          </span>
        )}
      </h3>
      {serie === null ? (
        <p className="text-sm text-muted-foreground">Sem série mês a mês nos dados de exemplo para este indicador.</p>
      ) : (
        <ol aria-label="Série mensal" className="flex flex-wrap gap-x-2 gap-y-1 text-sm tabular-nums">
          {meses.map((mes, indice) => {
            const valor = serie.meses[indice] ?? null;
            const depois = indice >= serie.mesAtual;
            return (
              <li key={mes}>
                {mes}{' '}
                {valor === null ? (
                  <span className="text-muted-foreground">{depois ? '—' : 'sem pesagem'}</span>
                ) : (
                  <strong className={corDoMes(valor, serie.meta, props.faixas)}>
                    {valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </strong>
                )}
                {indice < meses.length - 1 ? ' ·' : ''}
              </li>
            );
          })}
        </ol>
      )}
      <p className="text-[13px] leading-5 text-muted-foreground">{props.observacao}</p>
    </Cartao>
  );
}
