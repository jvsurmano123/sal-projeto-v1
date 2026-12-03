import type { LoteDoCampo, PacoteDoCampo } from '@central/dominio';
import type { SituacaoDaDesmama, ValoresDaDesmama } from '../regrasDaDesmama.ts';
import { CampoDeCabecas } from './CampoDeCabecas.tsx';
import { CampoDeSelecao } from './CampoDeSelecao.tsx';
import { LinhaDoLote } from './LinhaDoLote.tsx';
import { LoteEDia } from './LoteEDia.tsx';

export type PropsCamposDaDesmama = {
  readonly foto: PacoteDoCampo;
  readonly lotes: ReadonlyArray<LoteDoCampo>;
  readonly valores: ValoresDaDesmama;
  readonly situacao: SituacaoDaDesmama;
  readonly mudar: (mudanca: Partial<ValoresDaDesmama>) => void;
};

function Origem({ foto, lotes, valores, situacao, mudar }: PropsCamposDaDesmama) {
  return (
    <>
      <LoteEDia
        lotes={lotes}
        valor={valores.loteId}
        aoMudar={(loteId) => {
          mudar({ loteId, linhaId: '', paraId: '' });
        }}
      />
      <LinhaDoLote
        foto={foto}
        lote={situacao.lote}
        valor={valores.linhaId}
        aoMudar={(linhaId) => {
          mudar({ linhaId, paraId: '' });
        }}
        rotulo="Linha do lote"
      />
      <CampoDeCabecas
        rotulo="Quantos mudam"
        valor={valores.quantidade}
        aoMudar={(quantidade) => {
          mudar({ quantidade });
        }}
        erro={situacao.erroDaQuantidade}
      />
    </>
  );
}

function Destino({ lotes, valores, situacao, mudar }: PropsCamposDaDesmama) {
  return (
    <>
      <CampoDeSelecao
        rotulo="Categoria nova"
        valor={valores.paraId}
        aoMudar={(paraId) => {
          mudar({ paraId });
        }}
        vazio="Escolha a categoria"
        opcoes={situacao.categorias.map((categoria) => ({ valor: categoria.id, rotulo: categoria.nome }))}
      />
      {valores.modo === 'desmama' ? (
        <CampoDeSelecao
          rotulo="Lote de destino"
          valor={valores.destinoId}
          aoMudar={(destinoId) => {
            mudar({ destinoId });
          }}
          vazio="Fica no mesmo lote"
          opcoes={lotes
            .filter(({ id }) => id !== valores.loteId)
            .map((lote) => ({ valor: lote.id, rotulo: lote.nome }))}
        />
      ) : null}
    </>
  );
}

export function CamposDaDesmama(props: PropsCamposDaDesmama) {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Origem {...props} />
      <Destino {...props} />
    </div>
  );
}
