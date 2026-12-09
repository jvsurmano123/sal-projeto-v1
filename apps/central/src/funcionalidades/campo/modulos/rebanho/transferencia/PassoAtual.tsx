import type { LancadoNoAparelho, SituacaoNaFila } from '@central/aplicacao';
import type { DecisaoDeAutorizacao, LoteDoCampo, PacoteDoCampo } from '@central/dominio';
import { PassoDestino } from './PassoDestino.tsx';
import { PassoOrigem } from './PassoOrigem.tsx';
import { PassoRevisao } from './PassoRevisao.tsx';
import { ResultadoDaTransferencia } from './ResultadoDaTransferencia.tsx';
import type { EstadoDaTransferencia } from './estadoDaTransferencia.ts';

export type PropsPassoAtual = {
  readonly foto: PacoteDoCampo;
  readonly lotes: ReadonlyArray<LoteDoCampo>;
  readonly origem: LoteDoCampo | undefined;
  readonly dia: string;
  readonly estado: EstadoDaTransferencia;
  readonly aoMudar: (estado: EstadoDaTransferencia) => void;
  readonly precisaDeAprovacao: boolean;
  readonly decisao: DecisaoDeAutorizacao | null;
  readonly online: boolean;
  readonly resultado: {
    readonly salvo: LancadoNoAparelho | null;
    readonly erro: string | null;
    readonly situacao: SituacaoNaFila | null;
    readonly aoCorrigir: () => void;
    readonly aoNova: () => void;
    readonly aoConcluir: () => void;
    readonly aoPendencias: () => void;
    readonly resumo: string;
  };
};

export function PassoAtual({
  foto,
  lotes,
  origem,
  dia,
  estado,
  aoMudar,
  precisaDeAprovacao,
  decisao,
  online,
  resultado,
}: PropsPassoAtual) {
  if (estado.passo === 'origem') {
    return (
      <PassoOrigem
        foto={foto}
        lotes={lotes}
        loteId={estado.loteId}
        aoEscolher={(loteId) => {
          aoMudar({ ...estado, loteId });
        }}
      />
    );
  }
  if (estado.passo === 'resultado') return <ResultadoDaTransferencia {...resultado} online={online} />;
  if (origem === undefined) return null;
  if (estado.passo === 'destino') {
    return <PassoDestino foto={foto} origem={origem} dia={dia} estado={estado} aoMudar={aoMudar} />;
  }
  return (
    <PassoRevisao
      foto={foto}
      origem={origem}
      dia={dia}
      estado={estado}
      precisaDeAprovacao={precisaDeAprovacao}
      decisao={decisao}
    />
  );
}
