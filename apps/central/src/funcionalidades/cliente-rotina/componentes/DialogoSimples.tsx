import { Botao, CampoDeTexto } from '@central/ui';
import { useState, type ReactNode } from 'react';
import { Dialogo } from '../../cliente/index.ts';

export function DialogoComMotivo(props: {
  readonly titulo: string;
  readonly rotuloDoCampo: string;
  readonly textoDoBotao: string;
  readonly exigeMotivo: 'sim' | 'nao';
  readonly mensagemDaFalta?: string;
  readonly aoFechar: () => void;
  readonly aoConfirmar: (motivo: string) => void;
  readonly children?: ReactNode;
}) {
  const [motivo, setMotivo] = useState('');
  const faltaMotivo = props.exigeMotivo === 'sim' && motivo.trim() === '';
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
            disabled={faltaMotivo}
            onClick={() => {
              props.aoConfirmar(motivo);
            }}
          >
            {faltaMotivo ? (props.mensagemDaFalta ?? 'Escreva o motivo') : props.textoDoBotao}
          </Botao>
        </>
      }
    >
      {props.children}
      <CampoDeTexto
        rotulo={props.rotuloDoCampo}
        value={motivo}
        onChange={(evento) => {
          setMotivo(evento.target.value);
        }}
      />
    </Dialogo>
  );
}
