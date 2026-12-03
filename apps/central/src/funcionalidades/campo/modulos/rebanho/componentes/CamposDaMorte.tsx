import { CampoDeTexto } from '@central/ui';
import type { LoteDoCampo, PacoteDoCampo } from '@central/dominio';
import type { SituacaoDaMorte, ValoresDaMorte } from '../regrasDaMorte.ts';
import { CampoDeCabecas } from './CampoDeCabecas.tsx';
import { CampoDeObservacao } from './CampoDeObservacao.tsx';
import { CampoDeSelecao } from './CampoDeSelecao.tsx';
import { LinhaDoLote } from './LinhaDoLote.tsx';
import { LoteEDia } from './LoteEDia.tsx';

export type PropsCamposDaMorte = {
  readonly foto: PacoteDoCampo;
  readonly lotes: ReadonlyArray<LoteDoCampo>;
  readonly valores: ValoresDaMorte;
  readonly situacao: SituacaoDaMorte;
  readonly mudar: (mudanca: Partial<ValoresDaMorte>) => void;
};

export function CamposDaMorte({ foto, lotes, valores, situacao, mudar }: PropsCamposDaMorte) {
  return (
    <>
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
      />
      <CampoDeCabecas
        rotulo="Quantos morreram"
        valor={valores.quantidade}
        aoMudar={(quantidade) => {
          mudar({ quantidade });
        }}
        erro={situacao.erroDaQuantidade}
      />
      <CampoDeSelecao
        rotulo="Causa"
        valor={valores.causaId}
        aoMudar={(causaId) => {
          mudar({ causaId });
        }}
        vazio="Escolha a causa"
        opcoes={foto.causasDeMorte.map((causa) => ({ valor: causa.id, rotulo: causa.nome }))}
      />
      {situacao.causa?.exigeDescricao === true ? (
        <CampoDeTexto
          rotulo="Descreva a causa"
          value={valores.descricao}
          onChange={(evento) => {
            mudar({ descricao: evento.target.value });
          }}
        />
      ) : null}
      <CampoDeObservacao
        valor={valores.observacao}
        aoMudar={(observacao) => {
          mudar({ observacao });
        }}
      />
    </>
  );
}
