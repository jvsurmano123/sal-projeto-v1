import { NumeroComUnidade } from '@central/ui';

export type PropsCampoDeCabecas = {
  readonly rotulo: string;
  readonly valor: string;
  readonly aoMudar: (texto: string) => void;
  readonly erro?: string | undefined;
};

export function CampoDeCabecas({ rotulo, valor, aoMudar, erro }: PropsCampoDeCabecas) {
  return (
    <NumeroComUnidade
      rotulo={rotulo}
      unidade="cab"
      inputMode="numeric"
      value={valor}
      onChange={(evento) => {
        aoMudar(evento.target.value);
      }}
      erro={erro}
    />
  );
}
