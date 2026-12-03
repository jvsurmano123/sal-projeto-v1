import type { LoteDoCampo, PacoteDoCampo } from '@central/dominio';
import { mesEAno, rotuloDaLinha } from '../apoioDoRebanho.ts';
import { CampoDeSelecao } from '../../../componentes/CampoDeSelecao.tsx';

export type PropsLinhaDoLote = {
  readonly foto: PacoteDoCampo;
  readonly lote: LoteDoCampo | undefined;
  readonly valor: string;
  readonly aoMudar: (linhaId: string) => void;
  readonly rotulo: string;
  readonly dica?: string;
};

export function LinhaDoLote({ foto, lote, valor, aoMudar, rotulo, dica }: PropsLinhaDoLote) {
  const linhas = (lote?.composicao ?? []).filter(({ cabecas }) => cabecas > 0);
  return (
    <CampoDeSelecao
      rotulo={rotulo}
      valor={valor}
      aoMudar={aoMudar}
      vazio="Escolha a linha"
      opcoes={linhas.map((linha) => ({
        valor: linha.id,
        rotulo: `${rotuloDaLinha(foto, linha)} · ${linha.sexo === 'femea' ? 'fêmea' : 'macho'} · era ${mesEAno(linha.era)}`,
      }))}
      {...(dica === undefined ? {} : { dica })}
    />
  );
}
