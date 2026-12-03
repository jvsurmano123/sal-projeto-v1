import type { LoteDoCampo, PacoteDoCampo } from '@central/dominio';
import type { SituacaoDaMorte, ValoresDaMorte } from '../regrasDaMorte.ts';
import { CampoDeCabecas } from './CampoDeCabecas.tsx';
import { CampoDeObservacao } from './CampoDeObservacao.tsx';
import { CausasDaMorte } from './CausasDaMorte.tsx';
import { LinhaDoLote } from './LinhaDoLote.tsx';
import { LoteEDia } from './LoteEDia.tsx';
import { TextoDoCampo } from './TextoDoCampo.tsx';

export type PropsCamposDaMorte = {
  readonly foto: PacoteDoCampo;
  readonly lotes: ReadonlyArray<LoteDoCampo>;
  readonly valores: ValoresDaMorte;
  readonly situacao: SituacaoDaMorte;
  readonly mudar: (mudanca: Partial<ValoresDaMorte>) => void;
};

function Causa({ foto, valores, situacao, mudar }: Omit<PropsCamposDaMorte, 'lotes'>) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-base leading-5 font-semibold">Causa</span>
      <CausasDaMorte
        causas={foto.causasDeMorte}
        causaId={valores.causaId}
        aoEscolher={(causaId) => {
          mudar({ causaId });
        }}
      />
      {situacao.causa?.exigeDescricao === true ? (
        <TextoDoCampo
          rotulo="Descreva a causa"
          rotuloOculto
          valor={valores.descricao}
          aoMudar={(descricao) => {
            mudar({ descricao });
          }}
          dica="Se não está na lista, escolha Outra e escreva."
        />
      ) : null}
    </div>
  );
}

export function CamposDaMorte({ foto, lotes, valores, situacao, mudar }: PropsCamposDaMorte) {
  return (
    <div className="flex flex-col gap-4.5">
      <LoteEDia
        lotes={lotes}
        valor={valores.loteId}
        aoMudar={(loteId) => {
          mudar({ loteId, linhaId: '' });
        }}
      />
      <LinhaDoLote
        foto={foto}
        lote={situacao.lote}
        valor={valores.linhaId}
        aoMudar={(linhaId) => {
          mudar({ linhaId });
        }}
        rotulo="Linha da composição"
        dica='Raça e sexo podem ficar "não informar".'
      />
      <CampoDeCabecas
        rotulo="Quantas cabeças?"
        valor={valores.quantidade}
        aoMudar={(quantidade) => {
          mudar({ quantidade });
        }}
        erro={situacao.erroDaQuantidade}
      />
      <Causa foto={foto} valores={valores} situacao={situacao} mudar={mudar} />
      <CampoDeObservacao
        valor={valores.observacao}
        aoMudar={(observacao) => {
          mudar({ observacao });
        }}
      />
    </div>
  );
}
