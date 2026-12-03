import { NumeroDoCampo } from '../../../componentes/NumeroDoCampo.tsx';

export type PropsCampoDeCabecas = {
  readonly rotulo: string;
  readonly valor: string;
  readonly aoMudar: (texto: string) => void;
  readonly erro?: string | undefined;
};

export function CampoDeCabecas({ rotulo, valor, aoMudar, erro }: PropsCampoDeCabecas) {
  return (
    <NumeroDoCampo rotulo={rotulo} unidade="cab" inputMode="numeric" valor={valor} aoMudar={aoMudar} erro={erro} />
  );
}
