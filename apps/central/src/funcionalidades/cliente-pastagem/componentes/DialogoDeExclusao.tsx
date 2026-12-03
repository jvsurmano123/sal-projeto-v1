import { Botao } from '@central/ui';
import { Dialogo } from '../../cliente/index.ts';

export function DialogoDeExclusao(props: {
  readonly quantidade: number;
  readonly aoFechar: () => void;
  readonly aoConfirmar: () => void;
}) {
  return (
    <Dialogo
      forma="modal"
      titulo="Excluir pastos selecionados?"
      aoFechar={props.aoFechar}
      rodape={
        <>
          <Botao variante="secundario" onClick={props.aoFechar}>
            Cancelar
          </Botao>
          <Botao variante="perigo" onClick={props.aoConfirmar}>
            Excluir {props.quantidade} pastos
          </Botao>
        </>
      }
    >
      <p className="text-sm leading-5">
        {props.quantidade} pastos saem do cadastro. Lote sem animais é encerrado; lote com animais continua e fica sem
        pasto.
      </p>
    </Dialogo>
  );
}
