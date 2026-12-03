import { TextoDoCampo } from './TextoDoCampo.tsx';

export type PropsCampoDeObservacao = {
  readonly rotulo?: string;
  readonly valor: string;
  readonly aoMudar: (texto: string) => void;
};

export function CampoDeObservacao({ rotulo = 'Observações', valor, aoMudar }: PropsCampoDeObservacao) {
  return (
    <TextoDoCampo
      rotulo={rotulo}
      complemento="(se quiser)"
      placeholder="Observações adicionais"
      valor={valor}
      aoMudar={aoMudar}
    />
  );
}
