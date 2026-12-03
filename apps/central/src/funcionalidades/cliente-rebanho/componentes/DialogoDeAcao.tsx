import { Botao, CampoDeTexto } from '@central/ui';
import { Dialogo } from '../../cliente/index.ts';

export type CampoDaAcao = { readonly rotulo: string; readonly valor: string };

export function DialogoDeAcao(props: {
  readonly titulo: string;
  readonly descricao: string;
  readonly campos: readonly CampoDaAcao[];
  readonly rotuloDeConfirmar: string;
  readonly aoFechar: () => void;
  readonly aoConfirmar: () => void;
}) {
  return (
    <Dialogo
      forma="modal"
      titulo={props.titulo}
      aoFechar={props.aoFechar}
      rodape={
        <>
          <Botao variante="secundario" onClick={props.aoFechar}>
            Cancelar
          </Botao>
          <Botao
            onClick={() => {
              props.aoConfirmar();
              props.aoFechar();
            }}
          >
            {props.rotuloDeConfirmar}
          </Botao>
        </>
      }
    >
      <p className="text-sm leading-5 text-foreground">{props.descricao}</p>
      {props.campos.map((campo) => (
        <CampoDeTexto key={campo.rotulo} rotulo={campo.rotulo} defaultValue={campo.valor} />
      ))}
    </Dialogo>
  );
}
