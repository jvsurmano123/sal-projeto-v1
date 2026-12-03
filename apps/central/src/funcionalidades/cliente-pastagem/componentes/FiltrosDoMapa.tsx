import { CampoDeTexto } from '@central/ui';
import { FiltroPorChips, Seletor } from '../../cliente/index.ts';
import { INDICADORES_DO_MAPA, type IndicadorDoMapa } from './indicadoresDoMapa.ts';

export const TODOS_OS_RETIROS = 'todos';

export type FiltrosDoMapaAtuais = {
  readonly retiro: string;
  readonly busca: string;
  readonly indicador: IndicadorDoMapa;
};

export function FiltrosDoMapa(props: {
  readonly filtros: FiltrosDoMapaAtuais;
  readonly retiros: readonly string[];
  readonly aoMudar: (novos: Partial<FiltrosDoMapaAtuais>) => void;
}) {
  const opcoes = props.retiros.map((retiro) => ({ valor: retiro, rotulo: retiro }));
  return (
    <div className="flex flex-wrap items-end gap-3">
      <Seletor
        rotulo="Retiro"
        valor={props.filtros.retiro}
        aoMudar={(retiro) => {
          props.aoMudar({ retiro });
        }}
        opcoes={[{ valor: TODOS_OS_RETIROS, rotulo: 'Todos os retiros' }, ...opcoes]}
      />
      <div className="min-w-60 grow lg:max-w-sm">
        <CampoDeTexto
          rotulo="Buscar pasto, retiro ou lote"
          type="search"
          placeholder="Buscar por pasto, retiro ou lote…"
          value={props.filtros.busca}
          onChange={(evento) => {
            props.aoMudar({ busca: evento.target.value });
          }}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] leading-4 font-medium">Pintar por</span>
        <FiltroPorChips
          rotulo="Pintar por"
          opcoes={INDICADORES_DO_MAPA}
          valor={props.filtros.indicador}
          aoMudar={(indicador) => {
            props.aoMudar({ indicador });
          }}
        />
      </div>
    </div>
  );
}
