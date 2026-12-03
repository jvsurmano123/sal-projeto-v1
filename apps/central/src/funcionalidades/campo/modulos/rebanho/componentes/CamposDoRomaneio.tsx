import { CampoDeTexto, NumeroComUnidade } from '@central/ui';
import type { SituacaoDaSaida, TipoDeSaida, ValoresDaSaida } from '../regrasDaSaida.ts';

export type PropsCamposDoRomaneio = {
  readonly tipo: TipoDeSaida;
  readonly valores: ValoresDaSaida;
  readonly situacao: SituacaoDaSaida;
  readonly mudar: (mudanca: Partial<ValoresDaSaida>) => void;
};

function Carcaca({ valores, situacao, mudar }: Omit<PropsCamposDoRomaneio, 'tipo'>) {
  return (
    <>
      <NumeroComUnidade
        rotulo="Peso da carcaça (romaneio)"
        unidade="kg"
        value={valores.carcaca}
        onChange={(evento) => {
          mudar({ carcaca: evento.target.value });
        }}
      />
      <p className="flex items-center justify-between border-l-4 border-status-info bg-status-info-soft p-3 text-base">
        <span>Rendimento</span>
        <span className="font-semibold tabular-nums">{situacao.rendimento ?? 'sem pesagem'}</span>
      </p>
    </>
  );
}

export function CamposDoRomaneio({ tipo, valores, situacao, mudar }: PropsCamposDoRomaneio) {
  return (
    <>
      <NumeroComUnidade
        rotulo={tipo === 'abate' ? 'Peso vivo (romaneio)' : 'Peso vivo (opcional)'}
        unidade="kg"
        value={valores.vivo}
        onChange={(evento) => {
          mudar({ vivo: evento.target.value });
        }}
      />
      {tipo === 'abate' ? <Carcaca valores={valores} situacao={situacao} mudar={mudar} /> : null}
      <CampoDeTexto
        rotulo="GTA (opcional)"
        value={valores.gta}
        onChange={(evento) => {
          mudar({ gta: evento.target.value });
        }}
      />
    </>
  );
}
