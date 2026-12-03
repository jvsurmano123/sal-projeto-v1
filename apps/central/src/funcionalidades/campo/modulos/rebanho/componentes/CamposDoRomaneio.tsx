import type { SituacaoDaSaida, TipoDeSaida, ValoresDaSaida } from '../regrasDaSaida.ts';
import { NumeroDoCampo } from '../../../componentes/NumeroDoCampo.tsx';
import { TextoDoCampo } from './TextoDoCampo.tsx';

export type PropsCamposDoRomaneio = {
  readonly tipo: TipoDeSaida;
  readonly valores: ValoresDaSaida;
  readonly situacao: SituacaoDaSaida;
  readonly mudar: (mudanca: Partial<ValoresDaSaida>) => void;
};

function Rendimento({ rendimento }: { readonly rendimento: string | null }) {
  return (
    <p className="flex justify-between bg-secondary px-3 py-2.5 text-base leading-5 tabular-nums">
      <span>Rendimento de carcaça</span>
      <span className="font-semibold">{rendimento ?? 'sem pesagem'}</span>
    </p>
  );
}

export function CamposDoRomaneio({ tipo, valores, situacao, mudar }: PropsCamposDoRomaneio) {
  const abate = tipo === 'abate';
  return (
    <>
      <div className="flex flex-col gap-2">
        {abate ? <span className="text-base leading-5 font-semibold">Romaneio do frigorífico</span> : null}
        <div className="flex gap-2">
          <NumeroDoCampo
            estiloDoRotulo="leve"
            tamanho="compacto"
            rotulo={abate ? 'Peso vivo total' : 'Peso vivo total (opcional)'}
            unidade="kg"
            valor={valores.vivo}
            aoMudar={(vivo) => {
              mudar({ vivo });
            }}
          />
          {abate ? (
            <NumeroDoCampo
              estiloDoRotulo="leve"
              tamanho="compacto"
              rotulo="Peso de carcaça"
              unidade="kg"
              valor={valores.carcaca}
              aoMudar={(carcaca) => {
                mudar({ carcaca });
              }}
            />
          ) : null}
        </div>
        {abate ? <Rendimento rendimento={situacao.rendimento} /> : null}
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-base leading-5 font-semibold">Documentos</span>
        <TextoDoCampo
          rotulo="GTA (opcional)"
          valor={valores.gta}
          aoMudar={(gta) => {
            mudar({ gta });
          }}
        />
      </div>
    </>
  );
}
