import type { LoteDoCampo } from '@central/dominio';
import { CampoDeSelecao } from './CampoDeSelecao.tsx';
import { DiaDoFato } from './DiaDoFato.tsx';

export type PropsLoteEDia = {
  readonly lotes: ReadonlyArray<LoteDoCampo>;
  readonly valor: string;
  readonly aoMudar: (loteId: string) => void;
  readonly rotulo?: string;
};

export function LoteEDia({ lotes, valor, aoMudar, rotulo = 'Lote' }: PropsLoteEDia) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <CampoDeSelecao
        rotulo={rotulo}
        valor={valor}
        aoMudar={aoMudar}
        vazio="Escolha"
        opcoes={lotes.map((lote) => ({ valor: lote.id, rotulo: lote.nome }))}
      />
      <DiaDoFato />
    </div>
  );
}
