import type { IndicadorDeMetaDaTelaDePlanos } from '@central/aplicacao';
import { SeloDeStatus } from '@central/ui';

function LinhaDaMeta(props: {
  readonly indicador: IndicadorDeMetaDaTelaDePlanos;
  readonly aberta: 'sim' | 'nao';
  readonly aoAbrir: () => void;
}) {
  const { indicador } = props;
  return (
    <tr
      aria-selected={props.aberta === 'sim'}
      className="border-t border-border hover:bg-secondary aria-selected:bg-secondary"
    >
      <td className="px-3 py-2">
        <button type="button" onClick={props.aoAbrir} className="min-h-11 cursor-pointer text-left lg:min-h-0">
          {indicador.nome}
        </button>
      </td>
      <td className="px-3 py-2 text-muted-foreground">{indicador.tipo}</td>
      <td className="px-3 py-2 text-right">{indicador.realizado}</td>
      <td className="px-3 py-2 text-right text-muted-foreground">{indicador.sugestao}</td>
      <td className="px-3 py-2 text-right font-semibold">
        {indicador.acordado ?? <span className="font-normal text-status-warning">a acordar</span>}
      </td>
      <td className="px-3 py-2">
        <SeloDeStatus estado={indicador.situacao.estado} palavra={indicador.situacao.palavra} />
      </td>
    </tr>
  );
}

export function TabelaDeMetas(props: {
  readonly indicadores: readonly IndicadorDeMetaDaTelaDePlanos[];
  readonly abertoId: string;
  readonly anoRealizado: number;
  readonly anoAcordado: number;
  readonly aoAbrir: (id: string) => void;
}) {
  const colunas: readonly (readonly [string, string])[] = [
    ['Indicador', ''],
    ['Tipo', ''],
    [`${String(props.anoRealizado)} · realizado`, 'text-right'],
    ['Sugestão Máxima', 'text-right'],
    [`Acordado ${String(props.anoAcordado)}`, 'text-right'],
    [`Situação ${String(props.anoRealizado)} (semáforo)`, ''],
  ];
  return (
    <div className="overflow-x-auto border border-border bg-card">
      <table aria-label="Metas por indicador" className="w-full min-w-[860px] border-collapse text-left text-sm">
        <thead className="bg-secondary text-xs font-semibold">
          <tr>
            {colunas.map(([titulo, alinhamento]) => (
              <th key={titulo} scope="col" className={`px-3 py-2.5 ${alinhamento}`}>
                {titulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {props.indicadores.map((indicador) => (
            <LinhaDaMeta
              key={indicador.id}
              indicador={indicador}
              aberta={indicador.id === props.abertoId ? 'sim' : 'nao'}
              aoAbrir={() => {
                props.aoAbrir(indicador.id);
              }}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
