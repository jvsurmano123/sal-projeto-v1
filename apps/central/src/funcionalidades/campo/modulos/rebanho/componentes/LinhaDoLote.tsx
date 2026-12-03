import type { LoteDoCampo, PacoteDoCampo } from '@central/dominio';
import { numero } from '../../../componentes/formatos.ts';
import { rotuloDaLinha } from '../apoioDoRebanho.ts';
import { CampoDeSelecao } from './CampoDeSelecao.tsx';

export type PropsLinhaDoLote = {
  readonly foto: PacoteDoCampo;
  readonly lote: LoteDoCampo | undefined;
  readonly valor: string;
  readonly aoMudar: (linhaId: string) => void;
  readonly rotulo: string;
};

export function LinhaDoLote({ foto, lote, valor, aoMudar, rotulo }: PropsLinhaDoLote) {
  const linhas = (lote?.composicao ?? []).filter(({ cabecas }) => cabecas > 0);
  return (
    <CampoDeSelecao
      rotulo={rotulo}
      valor={valor}
      aoMudar={aoMudar}
      vazio="Escolha a linha"
      opcoes={linhas.map((linha) => ({
        valor: linha.id,
        rotulo: `${rotuloDaLinha(foto, linha)} · ${numero(linha.cabecas)} cab`,
      }))}
    />
  );
}
