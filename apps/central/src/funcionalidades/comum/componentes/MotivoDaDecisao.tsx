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
  readonly aviso?: string;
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
      {props.aviso === undefined ? null : <p className="text-sm leading-5 text-muted-foreground">{props.aviso}</p>}
      <AvisoDoEnvio situacao={props.situacao} />
    </Gaveta>
  );
}
