import { CampoDeTexto } from '@central/ui';

export type PropsCampoDeObservacao = {
  readonly rotulo?: string;
  readonly valor: string;
  readonly aoMudar: (texto: string) => void;
};

export function CampoDeObservacao({ rotulo = 'Observações (opcional)', valor, aoMudar }: PropsCampoDeObservacao) {
  return (
    <CampoDeTexto
      rotulo={rotulo}
      value={valor}
      onChange={(evento) => {
        aoMudar(evento.target.value);
      }}
    />
  );
}
