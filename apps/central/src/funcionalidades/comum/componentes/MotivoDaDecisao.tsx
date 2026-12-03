import { Botao } from '@central/ui';
import { useState } from 'react';
import { AvisoDoEnvio } from './AvisoDoEnvio.tsx';
import type { SituacaoDoEnvio } from '../dados/useEnvio.ts';
import { TextoLongo } from './Formulario.tsx';
import { Gaveta } from './Gaveta.tsx';

export function MotivoDaDecisao(props: {
  readonly titulo: string;
  readonly rotulo: string;
  readonly confirmar: string;
  readonly situacao: SituacaoDoEnvio;
  readonly aoConfirmar: (motivo: string) => void;
  readonly aoFechar: () => void;
}) {
  const [motivo, setMotivo] = useState('');
  return (
    <Gaveta
      forma="modal"
      titulo={props.titulo}
      aoFechar={props.aoFechar}
      rodape={
        <Botao
          disabled={motivo.trim() === ''}
          carregando={props.situacao.tipo === 'enviando'}
          onClick={() => {
            props.aoConfirmar(motivo);
          }}
        >
          {props.confirmar}
        </Botao>
      }
    >
      <TextoLongo rotulo={props.rotulo} valor={motivo} aoMudar={setMotivo} />
      <AvisoDoEnvio situacao={props.situacao} />
    </Gaveta>
  );
}
