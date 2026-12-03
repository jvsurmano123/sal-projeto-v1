import type { LoteDoCampo } from '@central/dominio';
import { CampoDeSelecao } from '../../../componentes/CampoDeSelecao.tsx';
import { DiaDoFato } from './DiaDoFato.tsx';

export type PropsLoteEDia = {
  readonly lotes: ReadonlyArray<LoteDoCampo>;
  readonly valor: string;
  readonly aoMudar: (loteId: string) => void;
  readonly rotulo?: string;
  readonly rotuloDoDia?: string;
  readonly diaEstreito?: boolean;
};

export function LoteEDia({
  lotes,
  valor,
  aoMudar,
  rotulo = 'Lote',
  rotuloDoDia = 'Dia',
  diaEstreito = false,
}: PropsLoteEDia) {
  return (
    <div className="flex gap-2">
      <CampoDeSelecao
        className="min-w-0 flex-1"
        rotulo={rotulo}
        valor={valor}
        aoMudar={aoMudar}
        vazio="Escolha"
        opcoes={lotes.map((lote) => ({ valor: lote.id, rotulo: lote.nome }))}
      />
      <div className={diaEstreito ? 'w-30 shrink-0' : 'min-w-0 flex-1'}>
        <DiaDoFato rotulo={rotuloDoDia} />
      </div>
    </div>
  );
}
